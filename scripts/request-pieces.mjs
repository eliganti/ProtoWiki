#!/usr/bin/env node
/**
 * Cut large PNG exports of a prototype request into pieces an AI model can
 * read. Models shrink every image to roughly 1,500 pixels on its longest
 * side, so a full-size export of a Figma request (often 6,000+ pixels)
 * becomes unreadable as one image.
 *
 *   npm run request:pieces -- requests/<name>            (every .png in the folder)
 *   npm run request:pieces -- requests/<name>/setup.png  (one image)
 *
 * For each image it writes requests/<name>/pieces/<image>/r<row>-c<column>.png
 * (at most 1500 × 1500 pixels, overlapping by 100 pixels, rows from the top,
 * columns from the left) and pieces.txt with where each piece sits. Pieces
 * that show only background are left out. Pieces are generated, not committed
 * (see .gitignore).
 *
 * No dependencies: reads and writes 8-bit PNGs with Node's own zlib, as Figma
 * exports them.
 */
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'

const SIZE = 1500
const OVERLAP = 100
const STEP = SIZE - OVERLAP
/** A piece is kept when at least this many of its pixels differ from the background. */
const MIN_CONTENT = 20
/** Pixels this close to the image's edge don't count (a section's border runs there). */
const EDGE = 4

// ---------- PNG reading ----------
const CHANNELS = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }

function readPng(file) {
  const buf = fs.readFileSync(file)
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error(`${file}: not a PNG`)
  let pos = 8
  let width, height, depth, type, interlace
  let palette = null
  let alphas = null
  const idat = []
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos)
    const kind = buf.toString('ascii', pos + 4, pos + 8)
    const data = buf.subarray(pos + 8, pos + 8 + len)
    if (kind === 'IHDR') {
      width = data.readUInt32BE(0)
      height = data.readUInt32BE(4)
      depth = data[8]
      type = data[9]
      interlace = data[12]
    } else if (kind === 'PLTE') palette = data
    else if (kind === 'tRNS') alphas = data
    else if (kind === 'IDAT') idat.push(data)
    else if (kind === 'IEND') break
    pos += 12 + len
  }
  if (!(type in CHANNELS) || interlace || ![1, 2, 4, 8, 16].includes(depth)) {
    throw new Error(
      `${file}: unsupported PNG (${depth}-bit, colour type ${type}${interlace ? ', interlaced' : ''}). Export it from Figma as PNG again.`,
    )
  }
  const channels = CHANNELS[type]
  const bitsPerPixel = channels * depth
  const bpp = Math.max(1, bitsPerPixel >> 3)
  const raw = zlib.inflateSync(Buffer.concat(idat))
  const stride = Math.ceil((width * bitsPerPixel) / 8)
  const px = Buffer.alloc(stride * height)
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)]
    const src = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1))
    const row = px.subarray(y * stride, (y + 1) * stride)
    const up = y ? px.subarray((y - 1) * stride, y * stride) : null
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? row[i - bpp] : 0
      const b = up ? up[i] : 0
      const c = up && i >= bpp ? up[i - bpp] : 0
      let v = src[i]
      if (filter === 1) v += a
      else if (filter === 2) v += b
      else if (filter === 3) v += (a + b) >> 1
      else if (filter === 4) {
        const p = a + b - c
        const pa = Math.abs(p - a)
        const pb = Math.abs(p - b)
        const pc = Math.abs(p - c)
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c
      }
      row[i] = v & 255
    }
  }
  // One sample (channel value) of pixel x in row y, as 0–255 (palette: the index).
  const maxSample = (1 << depth) - 1
  function sample(y, x, c) {
    const row = y * stride
    if (depth === 8) return px[row + x * channels + c]
    if (depth === 16) return px[row + (x * channels + c) * 2]
    const bit = (x * channels + c) * depth
    const v = (px[row + (bit >> 3)] >> (8 - depth - (bit & 7))) & maxSample
    return type === 3 ? v : Math.round((v * 255) / maxSample)
  }
  // To RGBA.
  const rgba = Buffer.alloc(width * height * 4)
  for (let y = 0, j = 0; y < height; y++) {
    for (let x = 0; x < width; x++, j += 4) {
      if (type === 6 || type === 2) {
        rgba[j] = sample(y, x, 0)
        rgba[j + 1] = sample(y, x, 1)
        rgba[j + 2] = sample(y, x, 2)
        rgba[j + 3] = type === 6 ? sample(y, x, 3) : 255
      } else if (type === 0 || type === 4) {
        rgba[j] = rgba[j + 1] = rgba[j + 2] = sample(y, x, 0)
        rgba[j + 3] = type === 4 ? sample(y, x, 1) : 255
      } else {
        const p = sample(y, x, 0)
        rgba[j] = palette[p * 3]
        rgba[j + 1] = palette[p * 3 + 1]
        rgba[j + 2] = palette[p * 3 + 2]
        rgba[j + 3] = alphas && p < alphas.length ? alphas[p] : 255
      }
    }
  }
  return { width, height, rgba }
}

// ---------- PNG writing ----------
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
function crc32(buf) {
  let c = 0xffffffff
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 255] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
function chunk(kind, data) {
  const out = Buffer.alloc(12 + data.length)
  out.writeUInt32BE(data.length, 0)
  out.write(kind, 4, 'ascii')
  data.copy(out, 8)
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length)
  return out
}
function writePng(file, width, height, rgba) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  const stride = width * 4
  const raw = Buffer.alloc((stride + 1) * height)
  for (let y = 0; y < height; y++) {
    // Filter "Sub": smaller files for flat UI areas.
    const o = y * (stride + 1)
    raw[o] = 1
    for (let i = 0; i < stride; i++) {
      raw[o + 1 + i] = (rgba[y * stride + i] - (i >= 4 ? rgba[y * stride + i - 4] : 0)) & 255
    }
  }
  fs.writeFileSync(
    file,
    Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      chunk('IHDR', ihdr),
      chunk('IDAT', zlib.deflateSync(raw, { level: 6 })),
      chunk('IEND', Buffer.alloc(0)),
    ]),
  )
}

// ---------- cutting ----------
function background({ width, height, rgba }) {
  const counts = new Map()
  for (let y = 0; y < height; y += 16) {
    for (let x = 0; x < width; x += 16) {
      const key = rgba.readUInt32BE((y * width + x) * 4)
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
  }
  const key = [...counts].sort((a, b) => b[1] - a[1])[0][0]
  return [key >>> 24, (key >>> 16) & 255, (key >>> 8) & 255, key & 255]
}

/** Does this area show anything but background? Checks every pixel, so a single word counts. */
function hasContent(img, bg, x0, y0, w, h) {
  let differ = 0
  const yEnd = Math.min(y0 + h, img.height - EDGE)
  const xEnd = Math.min(x0 + w, img.width - EDGE)
  for (let y = Math.max(y0, EDGE); y < yEnd; y++) {
    for (let x = Math.max(x0, EDGE); x < xEnd; x++) {
      const j = (y * img.width + x) * 4
      for (let c = 0; c < 4; c++) {
        if (Math.abs(img.rgba[j + c] - bg[c]) > 12) {
          if (++differ >= MIN_CONTENT) return true
          break
        }
      }
    }
  }
  return false
}

function cut(file) {
  const img = readPng(file)
  const bg = background(img)
  const name = path.basename(file, path.extname(file))
  const outDir = path.join(path.dirname(file), 'pieces', name)
  fs.rmSync(outDir, { recursive: true, force: true })
  fs.mkdirSync(outDir, { recursive: true })
  const lines = [`${path.basename(file)}: ${img.width} × ${img.height} pixels`]
  let kept = 0
  let row = 0
  for (let y = 0; y < img.height; y += STEP) {
    row++
    let col = 0
    for (let x = 0; x < img.width; x += STEP) {
      col++
      const w = Math.min(SIZE, img.width - x)
      const h = Math.min(SIZE, img.height - y)
      if (!hasContent(img, bg, x, y, w, h)) continue
      const piece = Buffer.alloc(w * h * 4)
      for (let r = 0; r < h; r++) {
        img.rgba.copy(piece, r * w * 4, ((y + r) * img.width + x) * 4, ((y + r) * img.width + x + w) * 4)
      }
      const pieceName = `r${row}-c${col}.png`
      writePng(path.join(outDir, pieceName), w, h, piece)
      lines.push(`${pieceName}  x=${x} y=${y}  ${w} × ${h}`)
      kept++
      if (x + w >= img.width) break
    }
    if (y + SIZE >= img.height) break
  }
  fs.writeFileSync(path.join(outDir, 'pieces.txt'), lines.join('\n') + '\n')
  return { outDir, kept, width: img.width, height: img.height }
}

const args = process.argv.slice(2)
if (!args.length) {
  console.error('Usage: npm run request:pieces -- <folder or .png file> [...]')
  process.exit(1)
}
const files = args.flatMap((a) =>
  fs.statSync(a).isDirectory()
    ? fs
        .readdirSync(a)
        .filter((f) => f.toLowerCase().endsWith('.png') && !f.startsWith('.'))
        .map((f) => path.join(a, f))
    : [a],
)
if (!files.length) {
  console.error('No .png files found in ' + args.join(', '))
  process.exit(1)
}
for (const file of files) {
  const { outDir, kept, width, height } = cut(file)
  console.log(`${file} (${width} × ${height}): ${kept} ${kept === 1 ? 'piece' : 'pieces'} in ${outDir}`)
  if (Math.max(width, height) <= SIZE) console.log('  Small enough to read whole; the piece is the same image.')
}
