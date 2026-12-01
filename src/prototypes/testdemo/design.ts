/**
 * Design state for this prototype: one switch per design change, the
 * request's versions (Today, A, B) and the copy fields. Saved per person in
 * the browser; links carry it in query parameters ("Copy link").
 *
 * Proposal code: lives only in this prototype's folder.
 */
import { reactive, watch } from 'vue'

export type OptionsList = 'today' | 'a' | 'b'
export type RequiredLabel = 'today' | 'required' | 'optional'
export type VersionId = 'today' | 'a' | 'b'

export interface DesignState {
  /** A2: notice with "Edit reference" under a PDF result. */
  pdfNotice: boolean
  /** A3: notice at the top of the reference form, for PDF results. */
  formNotice: boolean
  /** A3: options panel on the right (today: left). */
  optionsRight: boolean
  /** A3 / B3: how the options panel lists options. */
  optionsList: OptionsList
  /** A3: how required (or optional) fields are marked. */
  requiredLabel: RequiredLabel
  copy: {
    pdfNotice: string
    pdfButton: string
    formNotice: string
  }
}

/** The request's Content section, word for word. */
export const DEFAULT_COPY: DesignState['copy'] = {
  pdfNotice: 'You can edit the reference to add more information for readers.',
  pdfButton: 'Edit reference',
  formNotice:
    'The title and website name might be incorrect. You can check and edit them, and add any other information you have about the source.',
}

/** Text drawn in screen A2 (differs from the Content section); offered as a preset. */
export const A2_SCREEN_NOTICE =
  'No more information about this link was found. Edit the reference to add more information for readers.'

type Switches = Omit<DesignState, 'copy'>

export const VERSIONS: { id: VersionId; label: string; line: string; switches: Switches }[] = [
  {
    id: 'today',
    label: 'Today',
    line: 'As Wikipedia works now.',
    switches: { pdfNotice: false, formNotice: false, optionsRight: false, optionsList: 'today', requiredLabel: 'today' },
  },
  {
    id: 'a',
    label: 'A',
    line: 'Options panel on the right; unused options hidden at first; “(required)” after required labels; a notice under the PDF result; a notice at the top of the reference form.',
    switches: { pdfNotice: true, formNotice: true, optionsRight: true, optionsList: 'a', requiredLabel: 'required' },
  },
  {
    id: 'b',
    label: 'B',
    line: 'As A, but the options panel shows “Current options”, with the others under “Show more options”.',
    switches: { pdfNotice: true, formNotice: true, optionsRight: true, optionsList: 'b', requiredLabel: 'required' },
  },
]

/** The request's "Shown first". */
export const FIRST_VERSION: VersionId = 'a'

export type ChangeId = 'pdf-notice' | 'form-notice' | 'options-right' | 'options-list' | 'required-label'

/** Where each change shows: the eye button and `?show=` take the page there. */
export type ShowTarget = 'result' | 'form'

export const CHANGES: { id: ChangeId; title: string; today: string; screen: string; show: ShowTarget }[] = [
  {
    id: 'pdf-notice',
    title: 'Notice under the PDF result',
    today: 'Today: no notice; the result only has Insert.',
    screen: 'A2',
    show: 'result',
  },
  {
    id: 'form-notice',
    title: 'Notice at the top of the reference form',
    today: 'Today: no notice.',
    screen: 'A3',
    show: 'form',
  },
  {
    id: 'options-right',
    title: 'Options panel on the right',
    today: 'Today: on the left.',
    screen: 'A3',
    show: 'form',
  },
  {
    id: 'options-list',
    title: 'Options list',
    today: 'Today: all options listed, with “Find field” and “Hide unused”.',
    screen: 'A3, B3',
    show: 'form',
  },
  {
    id: 'required-label',
    title: 'Required fields',
    today: 'Today: “Field is required.” in the description.',
    screen: 'A3',
    show: 'form',
  },
]

const STORAGE_KEY = 'protowiki:testdemo:design'
const SETUPS_KEY = 'protowiki:testdemo:setups'

function versionSwitches(id: VersionId): Switches {
  return { ...(VERSIONS.find((v) => v.id === id) ?? VERSIONS[1]).switches }
}

export const design = reactive<DesignState>({ ...versionSwitches(FIRST_VERSION), copy: { ...DEFAULT_COPY } })

export function isChangeOn(id: ChangeId, s: DesignState = design): boolean {
  switch (id) {
    case 'pdf-notice':
      return s.pdfNotice
    case 'form-notice':
      return s.formNotice
    case 'options-right':
      return s.optionsRight
    case 'options-list':
      return s.optionsList !== 'today'
    case 'required-label':
      return s.requiredLabel !== 'today'
  }
}

export function applyVersion(id: VersionId) {
  Object.assign(design, versionSwitches(id))
}

/** The version the switches match, or null for a custom set-up. Copy doesn't count. */
export function currentVersion(): VersionId | null {
  for (const v of VERSIONS) {
    const s = v.switches
    if (
      s.pdfNotice === design.pdfNotice &&
      s.formNotice === design.formNotice &&
      s.optionsRight === design.optionsRight &&
      s.optionsList === design.optionsList &&
      s.requiredLabel === design.requiredLabel
    )
      return v.id
  }
  return null
}

// ── Query parameters ─────────────────────────────────────────────────────────

const bool = (v: string | null) => (v === null ? undefined : v === '1' || v === 'true' || v === 'on')

type DesignPatch = Partial<Switches> & { copy?: Partial<DesignState['copy']> }

function readParams(params: URLSearchParams): DesignPatch {
  const out: DesignPatch = {}
  const version = params.get('version')?.toLowerCase()
  if (version === 'today' || version === 'a' || version === 'b') Object.assign(out, versionSwitches(version))
  const pdf = bool(params.get('pdf-notice'))
  if (pdf !== undefined) out.pdfNotice = pdf
  const form = bool(params.get('form-notice'))
  if (form !== undefined) out.formNotice = form
  const right = bool(params.get('options-right'))
  if (right !== undefined) out.optionsRight = right
  const list = params.get('options-list')
  if (list === 'today' || list === 'a' || list === 'b') out.optionsList = list
  const req = params.get('required-label')
  if (req === 'today' || req === 'required' || req === 'optional') out.requiredLabel = req
  const copy: Partial<DesignState['copy']> = {}
  if (params.has('copy-pdf-notice')) copy.pdfNotice = params.get('copy-pdf-notice')!
  if (params.has('copy-pdf-button')) copy.pdfButton = params.get('copy-pdf-button')!
  if (params.has('copy-form-notice')) copy.formNotice = params.get('copy-form-notice')!
  if (Object.keys(copy).length) out.copy = copy
  return out
}

/** True when the link sets any design value (then the link wins over what's saved). */
function hasDesignParams(params: URLSearchParams): boolean {
  return [
    'version',
    'pdf-notice',
    'form-notice',
    'options-right',
    'options-list',
    'required-label',
    'copy-pdf-notice',
    'copy-pdf-button',
    'copy-form-notice',
  ].some((k) => params.has(k))
}

/** A link with every switch and custom copy (and the article, if one is open). */
export function designLink(options: { version?: VersionId; test?: boolean; title?: string | null } = {}): string {
  const url = new URL(window.location.href)
  const keep = new URLSearchParams()
  // Keep appearance parameters (skin, theme…) the person has in the link.
  for (const [k, v] of url.searchParams) if (['skin', 'theme'].includes(k)) keep.set(k, v)
  if (options.title) keep.set('title', options.title)
  if (options.version) {
    keep.set('version', options.version)
  } else {
    const v = currentVersion()
    if (v) keep.set('version', v)
    else {
      keep.set('pdf-notice', design.pdfNotice ? '1' : '0')
      keep.set('form-notice', design.formNotice ? '1' : '0')
      keep.set('options-right', design.optionsRight ? '1' : '0')
      keep.set('options-list', design.optionsList)
      keep.set('required-label', design.requiredLabel)
    }
    if (design.copy.pdfNotice !== DEFAULT_COPY.pdfNotice) keep.set('copy-pdf-notice', design.copy.pdfNotice)
    if (design.copy.pdfButton !== DEFAULT_COPY.pdfButton) keep.set('copy-pdf-button', design.copy.pdfButton)
    if (design.copy.formNotice !== DEFAULT_COPY.formNotice) keep.set('copy-form-notice', design.copy.formNotice)
  }
  if (options.test) keep.set('test', '1')
  url.search = keep.toString()
  return url.toString()
}

// ── Saving ───────────────────────────────────────────────────────────────────

function storage(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

function snapshot(): DesignState {
  return JSON.parse(JSON.stringify(design))
}

function assignState(value: DesignPatch) {
  const { copy, ...switches } = value
  Object.assign(design, switches)
  if (copy) Object.assign(design.copy, copy)
}

/**
 * Sets the state from the link (if it has design values) or what this person
 * saved; then keeps saving changes, except on test links.
 */
export function initDesign(params: URLSearchParams, options: { save: boolean }) {
  if (hasDesignParams(params)) {
    assignState({ ...versionSwitches(FIRST_VERSION), copy: { ...DEFAULT_COPY } })
    assignState(readParams(params))
  } else {
    try {
      const raw = storage()?.getItem(STORAGE_KEY)
      if (raw) assignState(JSON.parse(raw))
    } catch {
      /* ignore */
    }
  }
  if (options.save)
    watch(
      design,
      () => {
        try {
          storage()?.setItem(STORAGE_KEY, JSON.stringify(design))
        } catch {
          /* ignore */
        }
      },
      { deep: true },
    )
}

export interface SavedSetup {
  name: string
  state: DesignState
  title: string | null
}

export function loadSetups(): SavedSetup[] {
  try {
    const list = JSON.parse(storage()?.getItem(SETUPS_KEY) ?? '[]')
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

export function saveSetup(name: string, title: string | null): SavedSetup[] {
  const list = loadSetups().filter((s) => s.name !== name)
  list.push({ name, state: snapshot(), title })
  try {
    storage()?.setItem(SETUPS_KEY, JSON.stringify(list))
  } catch {
    /* ignore */
  }
  return list
}

export function deleteSetup(name: string): SavedSetup[] {
  const list = loadSetups().filter((s) => s.name !== name)
  try {
    storage()?.setItem(SETUPS_KEY, JSON.stringify(list))
  } catch {
    /* ignore */
  }
  return list
}

export function restoreSetup(setup: SavedSetup) {
  assignState({ ...versionSwitches('today'), copy: { ...DEFAULT_COPY } })
  assignState(setup.state)
}

export function resetCopy() {
  Object.assign(design.copy, DEFAULT_COPY)
}
