/**
 * The design changes in this prototype, each switchable on its own and with
 * versions, plus the copy of the notices.
 *
 * Off = as on Wikipedia today. Everything is saved per person (localStorage);
 * a link carries the whole set-up, see `prototypeLink`:
 *   popup=off|<version>   form=off|<version>   (custom copy: `custom` + popup-text,
 *   popup-type, popup-button, popup-name / form-text, form-type, form-name)
 *   panel=right|left   options=smart|all   exp=0   entry=suggestion   test=1
 *
 * To add a design change: add it to CHANGES and `design` below, give it a
 * section in DesignPanel.vue (it's generic for on/off + versions), and read
 * `design.<id>` where the change is drawn.
 */
import { reactive, watch } from 'vue'

export type MessageType = 'notice' | 'warning' | 'error'
export const MESSAGE_TYPES: { value: MessageType; label: string }[] = [
  { value: 'notice', label: 'Notice' },
  { value: 'warning', label: 'Warning' },
  { value: 'error', label: 'Error' },
]

/** A version of a notice's copy. `local` versions live in this browser and can be edited. */
export interface NoticeVersion {
  id: string
  name: string
  text: string
  type: MessageType
  /** Popup notice only: the button that opens the reference form; empty hides it. */
  button?: string
  local?: boolean
}

export type NoticeId = 'popupNotice' | 'formNotice'
export type ChangeId = NoticeId | 'panelRight' | 'smartOptions'

/** Team versions. Add one here (through a pull request) to share it with everyone. */
export const TEAM_VERSIONS: Record<NoticeId, NoticeVersion[]> = {
  popupNotice: [
    {
      id: 'ek',
      name: 'EK',
      text: 'You can edit the reference to add more information for readers.',
      type: 'notice',
      button: 'Edit reference',
    },
  ],
  formNotice: [
    {
      id: 'ek',
      name: 'EK',
      text: 'The [title] and [website name] might be incorrect. You can check and edit them, and add any other information you have about the source.',
      type: 'notice',
    },
  ],
}

export interface ChangeInfo {
  id: ChangeId
  name: string
  /** What "off" looks like. */
  off: string
  /** Versions of a layout change (notices list theirs in TEAM_VERSIONS and `local`). */
  versions?: { id: string; name: string }[]
}

export const CHANGES: ChangeInfo[] = [
  { id: 'popupNotice', name: 'Notice under a PDF in "Add a citation"', off: 'No notice' },
  { id: 'formNotice', name: 'Notice at the top of the reference form', off: 'No notice' },
  {
    id: 'panelRight',
    name: 'Options panel on the right',
    off: 'On the left, as in the template dialog today',
    versions: [{ id: 'right', name: 'Right' }],
  },
  {
    id: 'smartOptions',
    name: '"Current options" with "Show more options"',
    off: 'One list of all options, with a search',
    versions: [{ id: 'smart', name: 'Current options, then unused options with their own search' }],
  },
]

type Entry = 'cite' | 'suggestion'
interface ChangeState {
  on: boolean
  version: string
}

const STORE = 'protowiki:citoid-pdf-flow:v2'

function typeOf(v: unknown): MessageType {
  return v === 'warning' || v === 'error' ? v : 'notice'
}

function defaults() {
  return {
    design: {
      popupNotice: { on: true, version: 'ek' },
      formNotice: { on: true, version: 'ek' },
      panelRight: { on: true, version: 'right' },
      smartOptions: { on: true, version: 'smart' },
    } as Record<ChangeId, ChangeState>,
    local: { popupNotice: [], formNotice: [] } as Record<NoticeId, NoticeVersion[]>,
    noticeForExperienced: true,
    entry: 'cite' as Entry,
  }
}

function load() {
  const d = defaults()
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) ?? 'null')
    if (!saved) return d
    for (const id of Object.keys(d.design) as ChangeId[]) {
      const s = saved.design?.[id]
      if (s && typeof s.on === 'boolean' && typeof s.version === 'string')
        d.design[id] = { on: s.on, version: s.version }
    }
    for (const id of ['popupNotice', 'formNotice'] as NoticeId[]) {
      if (Array.isArray(saved.local?.[id])) {
        d.local[id] = saved.local[id]
          .filter((v: NoticeVersion) => v && typeof v.id === 'string' && typeof v.text === 'string')
          .map((v: NoticeVersion) => ({ ...v, type: typeOf(v.type), local: true }))
      }
    }
    d.noticeForExperienced = saved.noticeForExperienced !== false
    d.entry = saved.entry === 'suggestion' ? 'suggestion' : 'cite'
  } catch {
    /* storage unavailable */
  }
  return d
}

const initial = load()
export const design = reactive<Record<ChangeId, ChangeState>>(initial.design)
export const local = reactive<Record<NoticeId, NoticeVersion[]>>(initial.local)
export const settings = reactive({
  noticeForExperienced: initial.noticeForExperienced,
  entry: initial.entry,
  /** Opened from a test link: no design panel, no settings. */
  test: false,
})

watch(
  [design, local, settings],
  () => {
    if (settings.test) return
    try {
      localStorage.setItem(
        STORE,
        JSON.stringify({
          design,
          local,
          noticeForExperienced: settings.noticeForExperienced,
          entry: settings.entry,
        }),
      )
    } catch {
      /* storage unavailable */
    }
  },
  { deep: true },
)

export function versionsOf(id: NoticeId): NoticeVersion[] {
  return [...TEAM_VERSIONS[id], ...local[id]]
}

/** The notice's copy when it's switched on, else null. */
export function activeNotice(id: NoticeId): NoticeVersion | null {
  if (!design[id].on) return null
  return versionsOf(id).find((v) => v.id === design[id].version) ?? TEAM_VERSIONS[id][0]
}

let counter = 0
function newId() {
  counter += 1
  return `v${Date.now().toString(36)}${counter}`
}

/** A copy of a version in this browser, which can then be edited. */
export function copyVersion(id: NoticeId, from: NoticeVersion, name?: string): NoticeVersion {
  const v: NoticeVersion = {
    ...from,
    id: newId(),
    name: name ?? `${from.name} (copy)`,
    local: true,
  }
  local[id].push(v)
  design[id] = { on: true, version: v.id }
  return local[id][local[id].length - 1]
}

export function deleteVersion(id: NoticeId, versionId: string) {
  local[id] = local[id].filter((v) => v.id !== versionId)
  if (design[id].version === versionId) design[id].version = TEAM_VERSIONS[id][0].id
}

export function setAll(on: boolean) {
  for (const id of Object.keys(design) as ChangeId[]) design[id].on = on
}

const PARAM: Record<NoticeId, string> = { popupNotice: 'popup', formNotice: 'form' }

/** Apply link parameters (once, when the page opens). */
export function applyQuery(query: Record<string, unknown>) {
  const q = (k: string) => (typeof query[k] === 'string' ? (query[k] as string) : undefined)
  for (const id of ['popupNotice', 'formNotice'] as NoticeId[]) {
    const p = PARAM[id]
    const value = q(p)
    if (value === undefined) continue
    if (value === 'off') {
      design[id].on = false
    } else if (value === 'custom' && q(`${p}-text`) !== undefined) {
      const text = (q(`${p}-text`) ?? '').slice(0, 2000)
      const type = typeOf(q(`${p}-type`))
      const button = id === 'popupNotice' ? (q(`${p}-button`) ?? '').slice(0, 80) : undefined
      const existing = local[id].find(
        (v) => v.text === text && v.type === type && (v.button ?? '') === (button ?? ''),
      )
      if (existing) design[id] = { on: true, version: existing.id }
      else
        copyVersion(
          id,
          { id: '', name: (q(`${p}-name`) ?? 'From a link').slice(0, 60), text, type, button },
          (q(`${p}-name`) ?? 'From a link').slice(0, 60),
        )
    } else if (versionsOf(id).some((v) => v.id === value)) {
      design[id] = { on: true, version: value }
    }
  }
  if (q('panel') === 'left') design.panelRight.on = false
  if (q('panel') === 'right') design.panelRight.on = true
  if (q('options') === 'all') design.smartOptions.on = false
  if (q('options') === 'smart') design.smartOptions.on = true
  if (q('exp') === '0') settings.noticeForExperienced = false
  if (q('exp') === '1') settings.noticeForExperienced = true
  if (q('entry') === 'suggestion' || q('entry') === 'cite') settings.entry = q('entry') as Entry
  if (q('test') === '1') settings.test = true
}

/** A link to this prototype with the current set-up. */
export function prototypeLink(options: { test: boolean }): string {
  const params = new URLSearchParams()
  for (const id of ['popupNotice', 'formNotice'] as NoticeId[]) {
    const p = PARAM[id]
    const v = activeNotice(id)
    if (!v) params.set(p, 'off')
    else if (!v.local) params.set(p, v.id)
    else {
      params.set(p, 'custom')
      params.set(`${p}-name`, v.name)
      params.set(`${p}-text`, v.text)
      if (v.type !== 'notice') params.set(`${p}-type`, v.type)
      if (id === 'popupNotice') params.set(`${p}-button`, v.button ?? '')
    }
  }
  params.set('panel', design.panelRight.on ? 'right' : 'left')
  params.set('options', design.smartOptions.on ? 'smart' : 'all')
  params.set('exp', settings.noticeForExperienced ? '1' : '0')
  if (settings.entry === 'suggestion') params.set('entry', 'suggestion')
  if (options.test) params.set('test', '1')
  const current = new URLSearchParams(window.location.search)
  for (const k of ['title', 'skin', 'theme']) if (current.get(k)) params.set(k, current.get(k)!)
  return `${window.location.origin}${window.location.pathname}?${params.toString()}`
}

/** Links of PDF results seen in Citoid: their reference form shows the form notice. */
export const pdfUrls = reactive(new Set<string>())

/** Plain text of a notice: [words] lose their brackets. */
export function plainNotice(text: string): string {
  return text.replace(/\[([^\]]+)\]/g, '$1')
}

/** Notice parts: text, and [words] that link to a field. */
export function noticeParts(text: string): { text: string; field?: string; bracket?: boolean }[] {
  const parts: { text: string; field?: string; bracket?: boolean }[] = []
  let last = 0
  for (const m of text.matchAll(/\[([^\]]+)\]/g)) {
    if (m.index! > last) parts.push({ text: text.slice(last, m.index) })
    parts.push({ text: m[1], field: fieldFor(m[1]) ?? undefined, bracket: true })
    last = m.index! + m[0].length
  }
  if (last < text.length) parts.push({ text: text.slice(last) })
  return parts
}

/** Which Cite web field a word in the notice means. */
function fieldFor(words: string): string | null {
  const t = words.toLowerCase()
  if (/website|site/.test(t)) return 'website'
  if (/title/.test(t)) return 'title'
  if (/author|name/.test(t)) return 'last'
  if (/date/.test(t)) return 'date'
  if (/url|link|address/.test(t)) return 'url'
  if (/publisher/.test(t)) return 'publisher'
  return null
}
