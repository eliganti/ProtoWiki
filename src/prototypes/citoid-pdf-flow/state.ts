/**
 * The design changes in this prototype, each switchable on its own and with
 * versions, plus the copy of the notices.
 *
 * Every change says what Wikipedia does today (`today`) and which switch
 * position matches it (`todayOn`). Everything is saved per person
 * (localStorage); a link carries the whole set-up, see `prototypeLink`. Each
 * change has its own link parameter (`param`): its `offValue` when off, else
 * the id of the version. The notices also carry custom copy:
 *   popup=off|<version>|custom (+ popup-text, popup-type, popup-button, popup-name)
 *   form=off|<version>|custom (+ form-text, form-type, form-name)
 * Other parameters: collapse-style=subtle|icon|text|more, reveal-show and
 * reveal-hide (the text link's words), demo-pdf (the demo PDF link, see
 * demoPdf.ts), exp=0|1, entry=suggestion|cite, test=1,
 * show=<change> (open the page where that change shows, see present.ts).
 *
 * To add a design change: add it to CHANGES and `defaults()` below (the panel
 * lists it), and read `design.<id>` where the change is drawn.
 */
import { reactive, watch } from 'vue'

/** The demo PDF link's default (see demoPdf.ts; kept here so the two files don't import each other). */
export const DEMO_PDF_DEFAULT = 'https://www.waterstones.com/special/pdf/9781782116295.pdf'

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
export type ChangeId =
  | 'panelRight'
  | 'hideUnused'
  | 'markRequired'
  | 'descBelow'
  | 'hideTemplateDesc'
  | 'collapseDesc'
  | 'revealStyle'
  | 'expandOnFocus'
  | 'searchAll'
  | 'refPreview'
  | NoticeId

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

export interface VersionInfo {
  id: string
  /** Short, for the list. */
  name: string
  /** What it looks like, for the panel. */
  description?: string
}

export interface ChangeInfo {
  id: ChangeId
  name: string
  /** What Wikipedia does today. */
  today: string
  /** Which switch position matches today's Wikipedia. */
  todayOn: boolean
  /** Link parameter, and its value when the change is off. */
  param: string
  offValue: string
  /** Versions (notices list theirs in TEAM_VERSIONS and `local`). */
  versions: VersionInfo[]
  /** How the panel shows the versions. */
  kind?: 'notice' | 'lines' | 'reveal'
}

export const LINE_CHOICES = ['0', '1', '2', '3', '4']

/** The design changes, in the order the panel lists them. */
export const CHANGES: ChangeInfo[] = [
  {
    id: 'panelRight',
    name: 'Options panel on the right',
    today: 'The options panel is on the left.',
    todayOn: false,
    param: 'panel',
    offValue: 'left',
    versions: [{ id: 'right', name: 'Right' }],
  },
  {
    id: 'hideUnused',
    name: 'Hide unused options',
    today:
      'All options are listed, with "Find field" and a "Hide unused" button (shown with 4 or more options).',
    todayOn: false,
    param: 'unused',
    offValue: 'off',
    versions: [
      {
        id: 'collapsed',
        name: 'Hidden at first',
        description: 'As today, but the unused options start hidden: the button says "Show all".',
      },
      {
        id: 'smart',
        name: 'Current options',
        description:
          '"Current options" lists the options in use; "Show more options" opens the unused ones.',
      },
    ],
  },
  {
    id: 'markRequired',
    name: 'Mark required fields clearly',
    today: 'Required fields say "Field is required." in their description.',
    todayOn: false,
    param: 'mark',
    offValue: 'off',
    versions: [
      {
        id: 'required',
        name: '(required)',
        description: '"(required)" after the label of each required field.',
      },
      {
        id: 'optional',
        name: '(optional)',
        description:
          'The Codex guideline: "(optional)" after the label of each optional field; required fields have no mark.',
      },
    ],
  },
  {
    id: 'descBelow',
    name: 'Descriptions below input fields',
    today: "A field's description is between its label and the input.",
    todayOn: false,
    param: 'desc',
    offValue: 'above',
    versions: [{ id: 'below', name: 'Below', description: 'Below the input, as Codex help text.' }],
  },
  {
    id: 'hideTemplateDesc',
    name: 'Hide template description',
    today:
      'The description shows under the template name ("Cite web"), followed by "Templates are user-generated…" with a link to the template\'s page.',
    todayOn: false,
    param: 'tdesc',
    offValue: 'off',
    versions: [
      {
        id: 'info',
        name: 'Info button, popover',
        description: 'An info button next to the template name opens the description in a popover.',
      },
      {
        id: 'inline',
        name: 'Info button, in place',
        description: 'An info button next to the template name opens the description under it.',
      },
      {
        id: 'toggle',
        name: 'Show description',
        description: 'A "Show description" button under the template name opens it in place.',
      },
      {
        id: 'more',
        name: 'First line, "More"',
        description:
          'The first line of the description, with "More" (as today\'s field descriptions).',
      },
      {
        id: 'accordion',
        name: 'Accordion',
        description: 'The template name is an accordion that opens the description.',
      },
      {
        id: 'link',
        name: 'Only a link',
        description:
          "No description in the form: a link next to the template name opens the template's page.",
      },
    ],
  },
  {
    id: 'collapseDesc',
    name: 'Collapse descriptions',
    today: 'Descriptions longer than 3 lines show 1 line, with "More".',
    todayOn: false,
    param: 'collapse',
    offValue: 'off',
    kind: 'lines',
    versions: LINE_CHOICES.map((n) => ({
      id: n,
      name: n === '1' ? 'After 1 line' : `After ${n} lines`,
    })),
  },
  {
    id: 'revealStyle',
    name: 'One way to show hidden descriptions',
    today:
      'Field descriptions use a blue "More" at the end of their first line; the template description isn\'t hidden.',
    todayOn: false,
    param: 'reveal',
    offValue: 'off',
    kind: 'reveal',
    versions: [
      {
        id: 'info',
        name: 'Info button',
        description:
          'An (i) button next to the template name and next to each field label opens the description in place.',
      },
      {
        id: 'link',
        name: 'Text link',
        description:
          'A text link under the template name and in each field opens the description; you can change its words.',
      },
      {
        id: 'popover',
        name: 'Info button, popover',
        description:
          'An (i) button next to the template name and next to each field label opens the description in a popover.',
      },
      {
        id: 'more',
        name: '"More" at the end of the line',
        description:
          'Today\'s pattern for field descriptions, also for the template: the first line, with a blue "More".',
      },
      {
        id: 'text',
        name: 'Click the text',
        description:
          'The visible part ends with "…" and opens when clicked, as VisualEditor does on small screens.',
      },
    ],
  },
  {
    id: 'expandOnFocus',
    name: 'Full description while a field is focused',
    today: 'Not in the product: a description stays as it is while you type in its field.',
    todayOn: false,
    param: 'focus',
    offValue: 'off',
    versions: [
      {
        id: 'on',
        name: 'On',
        description:
          'Clicking or tabbing into a field opens its whole description; it closes again when you leave the field.',
      },
    ],
  },
  {
    id: 'searchAll',
    name: 'Search all field',
    today: 'Shown: "Find field" at the top of the options panel.',
    todayOn: true,
    param: 'search',
    offValue: 'off',
    versions: [
      {
        id: 'on',
        name: 'Shown',
        description:
          'A search field at the top of the options panel that searches all options. With "Current options", it replaces the search under "Show more options".',
      },
    ],
  },
  {
    id: 'refPreview',
    name: 'Reference preview',
    today: 'No preview: the reference shows in the article after "Insert".',
    todayOn: false,
    param: 'preview',
    offValue: 'off',
    versions: [
      {
        id: 'panel',
        name: 'Bottom of the options panel',
        description:
          'The reference as it will look if you insert it now, with the error messages readers would see, at the bottom of the options panel.',
      },
      {
        id: 'form',
        name: 'Bottom of the form',
        description: 'The same preview, fixed at the bottom of the form, under the fields.',
      },
    ],
  },
  {
    id: 'popupNotice',
    name: 'Notice under a PDF in "Add a citation"',
    today: 'No notice.',
    todayOn: false,
    param: 'popup',
    offValue: 'off',
    versions: [],
    kind: 'notice',
  },
  {
    id: 'formNotice',
    name: 'Notice at the top of the reference form',
    today: 'No notice.',
    todayOn: false,
    param: 'form',
    offValue: 'off',
    versions: [],
    kind: 'notice',
  },
]

const INFO = new Map(CHANGES.map((c) => [c.id, c]))
export const changeInfo = (id: ChangeId) => INFO.get(id)!

type Entry = 'cite' | 'suggestion'

/** "Collapse descriptions": how the button that opens a description looks. */
export type CollapseStyle = 'more' | 'subtle' | 'icon' | 'text'
export const COLLAPSE_STYLES: { id: CollapseStyle; name: string; description: string }[] = [
  { id: 'subtle', name: 'Grey text', description: 'A small grey "More" (or "Show description").' },
  { id: 'icon', name: 'Icon', description: 'A small grey icon button; an info icon with 0 lines.' },
  {
    id: 'text',
    name: 'Click the text',
    description:
      'The description ends with "…" and opens when clicked. With 0 lines it opens only when the field is focused.',
  },
  { id: 'more', name: 'Blue "More"', description: 'As today: a blue "More" button with an icon.' },
]
const isCollapseStyle = (v: unknown): v is CollapseStyle => COLLAPSE_STYLES.some((c) => c.id === v)

/** "revealStyle": one way to open hidden descriptions, for the template and the fields. */
export type RevealStyle = 'info' | 'link' | 'popover' | 'more' | 'text'
export const REVEAL_LINK_DEFAULTS = { show: 'Show description', hide: 'Hide description' }
interface ChangeState {
  on: boolean
  version: string
}

const STORE = 'protowiki:citoid-pdf-flow:v3'
/** Saved before the list of changes; read once so your notice versions carry over. */
const OLD_STORE = 'protowiki:citoid-pdf-flow:v2'

function typeOf(v: unknown): MessageType {
  return v === 'warning' || v === 'error' ? v : 'notice'
}

function defaults() {
  return {
    design: {
      panelRight: { on: true, version: 'right' },
      hideUnused: { on: true, version: 'collapsed' },
      markRequired: { on: true, version: 'required' },
      descBelow: { on: true, version: 'below' },
      hideTemplateDesc: { on: true, version: 'info' },
      collapseDesc: { on: true, version: '2' },
      revealStyle: { on: true, version: 'info' },
      expandOnFocus: { on: true, version: 'on' },
      searchAll: { on: false, version: 'on' },
      refPreview: { on: true, version: 'panel' },
      popupNotice: { on: true, version: 'ek' },
      formNotice: { on: true, version: 'ek' },
    } as Record<ChangeId, ChangeState>,
    local: { popupNotice: [], formNotice: [] } as Record<NoticeId, NoticeVersion[]>,
    noticeForExperienced: true,
    entry: 'cite' as Entry,
    collapseStyle: 'subtle' as CollapseStyle,
    revealShow: REVEAL_LINK_DEFAULTS.show,
    revealHide: REVEAL_LINK_DEFAULTS.hide,
    demoPdf: DEMO_PDF_DEFAULT,
  }
}

function load() {
  const d = defaults()
  try {
    let saved = JSON.parse(localStorage.getItem(STORE) ?? 'null')
    if (!saved) {
      saved = JSON.parse(localStorage.getItem(OLD_STORE) ?? 'null')
      if (saved?.design?.smartOptions) {
        saved.design.hideUnused = { on: !!saved.design.smartOptions.on, version: 'smart' }
      }
    }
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
    if (isCollapseStyle(saved.collapseStyle)) d.collapseStyle = saved.collapseStyle
    // Saved before "expandOnFocus" became a change of its own.
    if (typeof saved.expandOnFocus === 'boolean' && !saved.design?.expandOnFocus)
      d.design.expandOnFocus.on = saved.expandOnFocus
    if (typeof saved.revealShow === 'string') d.revealShow = saved.revealShow.slice(0, 60)
    if (typeof saved.revealHide === 'string') d.revealHide = saved.revealHide.slice(0, 60)
    if (typeof saved.demoPdf === 'string') d.demoPdf = saved.demoPdf.slice(0, 500)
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
  collapseStyle: initial.collapseStyle,
  revealShow: initial.revealShow,
  revealHide: initial.revealHide,
  /** The demo PDF link (see demoPdf.ts). */
  demoPdf: initial.demoPdf,
  /** From a link with `show=<change>`: go to that change once the page is ready. */
  showOnLoad: null as ChangeId | null,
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
          collapseStyle: settings.collapseStyle,
          revealShow: settings.revealShow,
          revealHide: settings.revealHide,
          demoPdf: settings.demoPdf,
        }),
      )
    } catch {
      /* storage unavailable */
    }
  },
  { deep: true },
)

/** The chosen version of a change when it's on, else null. */
export function versionOf(id: ChangeId): string | null {
  return design[id].on ? design[id].version : null
}

/** How field descriptions collapse; today: longer than 3 lines show 1, with a blue "More". */
export function collapseRule(): {
  over: number
  show: number
  style: CollapseStyle
  onFocus: boolean
} {
  const onFocus = design.expandOnFocus.on
  const v = versionOf('collapseDesc')
  if (v === null) return { over: 3, show: 1, style: 'more', onFocus }
  const n = Math.min(4, Math.max(0, parseInt(v, 10) || 0))
  return { over: n, show: n, style: settings.collapseStyle, onFocus }
}

/** The shared way to open hidden descriptions, or null when each keeps its own. */
export function revealStyle(): RevealStyle | null {
  return versionOf('revealStyle') as RevealStyle | null
}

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
  design[id] = { on: design[id].on, version: v.id }
  return local[id][local[id].length - 1]
}

export function deleteVersion(id: NoticeId, versionId: string) {
  local[id] = local[id].filter((v) => v.id !== versionId)
  if (design[id].version === versionId) design[id].version = TEAM_VERSIONS[id][0].id
}

export function setAll(on: boolean) {
  for (const c of CHANGES) design[c.id].on = on
}

/** Every switch as Wikipedia works today. */
export function setToday() {
  for (const c of CHANGES) design[c.id].on = c.todayOn
}

const NOTICE_PARAM: Record<NoticeId, string> = { popupNotice: 'popup', formNotice: 'form' }

/** Apply link parameters (once, when the page opens). */
export function applyQuery(query: Record<string, unknown>) {
  const q = (k: string) => (typeof query[k] === 'string' ? (query[k] as string) : undefined)
  for (const id of ['popupNotice', 'formNotice'] as NoticeId[]) {
    const p = NOTICE_PARAM[id]
    const value = q(p)
    if (value === undefined) continue
    if (value === 'off') {
      design[id].on = false
    } else if (value === 'custom' && q(`${p}-text`) !== undefined) {
      const text = (q(`${p}-text`) ?? '').slice(0, 2000)
      const type = typeOf(q(`${p}-type`))
      const button = id === 'popupNotice' ? (q(`${p}-button`) ?? '').slice(0, 80) : undefined
      const name = (q(`${p}-name`) ?? 'From a link').slice(0, 60)
      const existing = local[id].find(
        (v) => v.text === text && v.type === type && (v.button ?? '') === (button ?? ''),
      )
      if (existing) design[id] = { on: true, version: existing.id }
      else {
        copyVersion(id, { id: '', name, text, type, button }, name)
        design[id].on = true
      }
    } else if (versionsOf(id).some((v) => v.id === value)) {
      design[id] = { on: true, version: value }
    }
  }
  for (const c of CHANGES) {
    if (c.kind === 'notice') continue
    const value = q(c.param)
    if (value === undefined) continue
    if (value === c.offValue) design[c.id].on = false
    else if (c.versions.some((v) => v.id === value)) design[c.id] = { on: true, version: value }
  }
  // Links made before the list of changes: options=smart|all.
  if (q('options') === 'all') design.hideUnused.on = false
  if (q('options') === 'smart') design.hideUnused = { on: true, version: 'smart' }
  const style = q('collapse-style')
  if (isCollapseStyle(style)) settings.collapseStyle = style
  // Links made before "expandOnFocus" was a change of its own: focus=0|1.
  if (q('focus') === '0') design.expandOnFocus.on = false
  if (q('focus') === '1') design.expandOnFocus.on = true
  if (q('reveal-show') !== undefined) settings.revealShow = q('reveal-show')!.slice(0, 60)
  if (q('reveal-hide') !== undefined) settings.revealHide = q('reveal-hide')!.slice(0, 60)
  if (q('demo-pdf') !== undefined) settings.demoPdf = q('demo-pdf')!.slice(0, 500)
  const show = q('show')
  if (show && CHANGES.some((c) => c.id === show)) settings.showOnLoad = show as ChangeId
  if (q('exp') === '0') settings.noticeForExperienced = false
  if (q('exp') === '1') settings.noticeForExperienced = true
  if (q('entry') === 'suggestion' || q('entry') === 'cite') settings.entry = q('entry') as Entry
  if (q('test') === '1') settings.test = true
}

/** A link to this prototype with the current set-up. */
export function prototypeLink(options: { test: boolean; show?: ChangeId | null }): string {
  const params = new URLSearchParams()
  for (const c of CHANGES) {
    if (c.kind === 'notice') {
      const id = c.id as NoticeId
      const p = NOTICE_PARAM[id]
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
    } else {
      params.set(c.param, design[c.id].on ? design[c.id].version : c.offValue)
    }
  }
  params.set('collapse-style', settings.collapseStyle)
  if (settings.revealShow !== REVEAL_LINK_DEFAULTS.show)
    params.set('reveal-show', settings.revealShow)
  if (settings.revealHide !== REVEAL_LINK_DEFAULTS.hide)
    params.set('reveal-hide', settings.revealHide)
  if (settings.demoPdf !== DEMO_PDF_DEFAULT) params.set('demo-pdf', settings.demoPdf)
  params.set('exp', settings.noticeForExperienced ? '1' : '0')
  if (settings.entry === 'suggestion') params.set('entry', 'suggestion')
  if (options.test) params.set('test', '1')
  if (options.show) params.set('show', options.show)
  const current = new URLSearchParams(window.location.search)
  for (const k of ['title', 'skin', 'theme']) if (current.get(k)) params.set(k, current.get(k)!)
  return `${window.location.origin}${window.location.pathname}?${params.toString()}`
}

/** A set-up saved under a name in this browser: the parameters of its link (with its article). */
export interface SavedSetup {
  id: string
  name: string
  query: string
  saved: string
}

const SETUPS = 'protowiki:citoid-pdf-flow:setups'
function loadSetups(): SavedSetup[] {
  try {
    const list = JSON.parse(localStorage.getItem(SETUPS) ?? '[]')
    return Array.isArray(list)
      ? list.filter((x) => x && typeof x.name === 'string' && typeof x.query === 'string')
      : []
  } catch {
    return []
  }
}
export const setups = reactive<SavedSetup[]>(loadSetups())
watch(
  setups,
  () => {
    try {
      localStorage.setItem(SETUPS, JSON.stringify(setups))
    } catch {
      /* storage unavailable */
    }
  },
  { deep: true },
)

/** The set-up's parameters, with the article (`title`), without the reader's skin and theme. */
function currentQuery(): string {
  const params = new URL(prototypeLink({ test: false })).searchParams
  for (const k of ['skin', 'theme']) params.delete(k)
  return params.toString()
}

/** Save the whole set-up (switches, versions, copy) under a name; the same name replaces it. */
export function saveSetup(name: string) {
  const clean = name.trim().slice(0, 60)
  if (!clean) return
  const existing = setups.find((x) => x.name === clean)
  const entry = { name: clean, query: currentQuery(), saved: new Date().toISOString() }
  if (existing) Object.assign(existing, entry)
  else setups.unshift({ id: newId(), ...entry })
}

export function loadSetup(setup: SavedSetup) {
  settings.entry = 'cite'
  settings.revealShow = REVEAL_LINK_DEFAULTS.show
  settings.revealHide = REVEAL_LINK_DEFAULTS.hide
  applyQuery(Object.fromEntries(new URLSearchParams(setup.query)))
}

export function deleteSetup(setup: SavedSetup) {
  const i = setups.indexOf(setup)
  if (i >= 0) setups.splice(i, 1)
}

/** Is the page showing this saved set-up right now? */
export function isCurrentSetup(setup: SavedSetup): boolean {
  return setup.query === currentQuery()
}

export function setupLink(setup: SavedSetup, test: boolean): string {
  const params = new URLSearchParams(setup.query)
  if (test) params.set('test', '1')
  const current = new URLSearchParams(window.location.search)
  for (const k of ['skin', 'theme']) if (current.get(k)) params.set(k, current.get(k)!)
  return `${window.location.origin}${window.location.pathname}?${params.toString()}`
}

/** The article a saved set-up opens: a live title, or null for the fixed excerpt. */
export function setupTitle(setup: SavedSetup): string | null {
  return new URLSearchParams(setup.query).get('title')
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
