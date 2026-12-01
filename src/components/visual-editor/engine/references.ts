/**
 * Reference numbers and the reference list, kept in step while references are
 * added, re-used, edited or deleted, as Cite and VisualEditor do:
 *
 * - references are numbered in order of first appearance; a re-used
 *   reference keeps the number of its first use;
 * - the list at the bottom shows them in that order, with new references
 *   added and ones no marker cites any more removed.
 *
 * Only the default group (plain [1], [2], …) is renumbered; grouped references
 * ([a], [note 1], …) and their lists are left as they are.
 */

const MARKERS = 'sup.mw-ref, sup.reference'
const LISTS = 'ol.mw-references, ol.references'
/** Class of markers the editor inserted (engine/actions.ts). */
export const NEW_REFERENCE_CLASS = 'protowiki-ve-new-ref'

function dataMw(el: Element): Record<string, any> {
  try {
    return JSON.parse(el.getAttribute('data-mw') ?? '{}') ?? {}
  } catch {
    return {}
  }
}

function inDefaultGroup(marker: Element): boolean {
  return !dataMw(marker).attrs?.group
}

function isDefaultList(list: Element): boolean {
  if (list.getAttribute('data-mw-group')) return false
  const host = list.closest('[typeof~="mw:Extension/references"]')
  return !(host && dataMw(host).attrs?.group)
}

/** The list note a marker points to (`cite_note-…`). */
export function noteIdOf(marker: Element): string | null {
  const href = marker.querySelector('a[href*="#"]')?.getAttribute('href') ?? ''
  const id = href.slice(href.indexOf('#') + 1)
  if (!id) return null
  try {
    return decodeURIComponent(id)
  } catch {
    return id
  }
}

/** The article's default-group markers, in document order (not those inside reference lists). */
function markersOf(root: Element): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(MARKERS)].filter(
    (m) => !m.closest(LISTS) && inDefaultGroup(m),
  )
}

/** Note id → number, in order of first appearance. */
export function referenceNumbers(root: Element): Map<string, number> {
  const order = new Map<string, number>()
  for (const m of markersOf(root)) {
    const id = noteIdOf(m)
    if (id && !order.has(id)) order.set(id, order.size + 1)
  }
  return order
}

/** The note a label such as "[3]" stands for now (to re-use that reference). */
export function noteForLabel(root: Element, label: string): string | null {
  const n = Number(label.replace(/[^\d]/g, ''))
  for (const [id, number] of referenceNumbers(root)) if (number === n) return id
  return null
}

function setNumber(marker: HTMLElement, n: number) {
  const label = `[${n}]`
  const text = marker.querySelector<HTMLElement>('.mw-reflink-text') ?? marker.querySelector('a') ?? marker
  if (text.textContent?.trim() === label) return
  const brackets = text.querySelectorAll('.cite-bracket')
  if (brackets.length === 2) {
    // Parsoid: the brackets have their own spans; replace what's between them.
    let node = brackets[0].nextSibling
    while (node && node !== brackets[1]) {
      const next = node.nextSibling
      node.remove()
      node = next
    }
    brackets[1].before(String(n))
  } else {
    text.textContent = label
  }
}

/** The reference's text kept on its marker (`data-mw` body), without a wrapping reference-text span. */
function bodyHtml(marker: Element): string | null {
  const html = dataMw(marker).body?.html
  if (typeof html !== 'string') return null
  const wrap = marker.ownerDocument.createElement('div')
  wrap.innerHTML = html
  const only = wrap.firstElementChild
  if (
    wrap.childNodes.length === 1 &&
    only?.matches('.reference-text, .mw-reference-text')
  )
    return only.innerHTML
  return html
}

function newListItem(list: Element, id: string, marker: HTMLElement): HTMLLIElement {
  const doc = list.ownerDocument
  if (!marker.id) marker.id = `cite_ref-${id.replace(/^cite_note-/, '')}`
  const li = doc.createElement('li')
  li.id = id
  const back = doc.createElement('span')
  back.className = 'mw-cite-backlink'
  const link = doc.createElement('a')
  link.setAttribute('href', `#${marker.id}`)
  link.setAttribute('aria-label', 'Jump up')
  // The same arrow as the article's other references ("^" or "↑").
  link.textContent = list.querySelector('.mw-cite-backlink a')?.textContent?.trim() || '^'
  back.appendChild(link)
  const text = doc.createElement('span')
  text.className = 'mw-reference-text reference-text'
  li.append(back, ' ', text)
  return li
}

/** Renumber the markers and bring the reference list in line. Safe to call often. */
export function renumberReferences(root: Element) {
  const order = new Map<string, number>()
  const first = new Map<string, HTMLElement>()
  for (const m of markersOf(root)) {
    const id = noteIdOf(m)
    if (!id) continue
    if (!order.has(id)) {
      order.set(id, order.size + 1)
      first.set(id, m)
    }
    setNumber(m, order.get(id)!)
  }

  const list = [...root.querySelectorAll(LISTS)].find(isDefaultList)
  if (!list) return
  const items = new Map<string, HTMLLIElement>()
  for (const li of list.children) if (li.id) items.set(li.id, li as HTMLLIElement)

  const wanted: HTMLLIElement[] = []
  for (const id of order.keys()) {
    const marker = first.get(id)!
    let li = items.get(id)
    if (!li) {
      // Only references the editor added get a new entry.
      if (!marker.classList.contains(NEW_REFERENCE_CLASS)) continue
      li = newListItem(list, id, marker)
    }
    const body = bodyHtml(marker)
    const text = li.querySelector('.mw-reference-text, .reference-text')
    if (body !== null && text && li.getAttribute('data-ve-body') !== body) {
      text.innerHTML = body
      li.setAttribute('data-ve-body', body)
    }
    li.setAttribute('data-ve-cited', '')
    wanted.push(li)
  }
  // Entries no marker cites any more leave the list; ones never cited in this
  // page (from parts not shown) stay, after the others.
  const rest = [...list.children].filter(
    (li) => !wanted.includes(li as HTMLLIElement) && !li.hasAttribute('data-ve-cited'),
  )
  const next = [...wanted, ...rest]
  const unchanged =
    next.length === list.children.length && next.every((li, i) => list.children[i] === li)
  if (!unchanged) list.replaceChildren(...next)
}
