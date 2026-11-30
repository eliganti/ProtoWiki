/**
 * Prototype state: the notice copy, team settings and links.
 *
 * - Copy and settings are saved per person (localStorage), as ProtoWiki's
 *   settings are.
 * - A link can carry a saved variant (`?copy=ek`) or the text itself
 *   (`?popup=…&button=…&form=…&pt=…&ft=…`), plus `?exp=0` (no notice for
 *   experienced editors), `?entry=suggestion` (the sentence is tagged
 *   [citation needed], for Suggestion Mode), `?hints=0` (no prototype hints),
 *   `?fill=0` (no example link) and `?test=1` (no settings menu, for test
 *   participants). Link values win over saved ones.
 */
import { reactive, watch } from 'vue'

export type MessageType = 'notice' | 'warning' | 'error'
export const MESSAGE_TYPES: { value: MessageType; label: string }[] = [
  { value: 'notice', label: 'Notice' },
  { value: 'warning', label: 'Warning' },
  { value: 'error', label: 'Error' },
]

export interface NoticeCopy {
  /** Notice under a PDF result in "Add a citation". */
  popup: string
  /** Its button, which opens the reference form; empty hides it. */
  button: string
  /** Notice at the top of the reference form; [words] link to fields. */
  form: string
  popupType: MessageType
  formType: MessageType
}

/** Saved variants. Add one here (through a pull request) to share it with the team. */
export const VARIANTS: { id: string; name: string; copy: NoticeCopy }[] = [
  {
    id: 'ek',
    name: 'EK',
    copy: {
      popup: 'You can edit the reference to add more information for readers.',
      button: 'Edit reference',
      form: 'The [title] and [website name] might be incorrect. You can check and edit them, and add any other information you have about the source.',
      popupType: 'notice',
      formType: 'notice',
    },
  },
]

/** A PDF that Citoid's PDF support can read; "pasted" when an empty field is selected. */
export const EXAMPLE_PDF = 'https://knowledge.uchicago.edu/record/1253/files/MSR-XXI-2018-Myrne.pdf'

const STORE = 'protowiki:citoid-pdf-flow:v1'

function typeOf(v: unknown): MessageType {
  return v === 'warning' || v === 'error' ? v : 'notice'
}

type Entry = 'cite' | 'suggestion'

interface Saved {
  copy: NoticeCopy
  variant: string
  noticeForExperienced: boolean
  hints: boolean
  autofill: boolean
  entry: Entry
}

function load(): Saved {
  const fallback: Saved = {
    copy: { ...VARIANTS[0].copy },
    variant: VARIANTS[0].id,
    noticeForExperienced: true,
    hints: true,
    autofill: true,
    entry: 'cite',
  }
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) ?? 'null')
    if (saved?.copy && typeof saved.copy.popup === 'string') {
      return {
        copy: {
          ...fallback.copy,
          ...saved.copy,
          popupType: typeOf(saved.copy.popupType),
          formType: typeOf(saved.copy.formType),
        },
        variant: typeof saved.variant === 'string' ? saved.variant : '',
        noticeForExperienced: saved.noticeForExperienced !== false,
        hints: saved.hints !== false,
        autofill: saved.autofill !== false,
        entry: saved.entry === 'suggestion' ? 'suggestion' : 'cite',
      }
    }
  } catch {
    /* storage unavailable */
  }
  return fallback
}

const initial = load()
export const copy = reactive<NoticeCopy>(initial.copy)
export const settings = reactive({
  /** The variant the copy came from; '' once it's edited. */
  variant: initial.variant,
  noticeForExperienced: initial.noticeForExperienced,
  hints: initial.hints,
  /** "Paste" the example PDF link when the empty Citoid field is selected. */
  autofill: initial.autofill,
  /** Entry point: the Cite button, or Suggestion Mode's "citation needed". */
  entry: initial.entry as Entry,
  /** Test link: no settings menu. */
  test: false,
})

/** Apply link parameters (once, when the page opens). */
export function applyQuery(query: Record<string, unknown>) {
  const q = (k: string) => (typeof query[k] === 'string' ? (query[k] as string) : undefined)
  const variant = VARIANTS.find((v) => v.id === q('copy'))
  if (variant) {
    Object.assign(copy, variant.copy)
    settings.variant = variant.id
  }
  const custom: [keyof NoticeCopy, string | undefined][] = [
    ['popup', q('popup')],
    ['button', q('button')],
    ['form', q('form')],
  ]
  let changed = false
  for (const [key, value] of custom) {
    if (value !== undefined) {
      ;(copy as Record<string, string>)[key] = value.slice(0, 2000)
      changed = true
    }
  }
  if (q('pt')) copy.popupType = typeOf(q('pt'))
  if (q('ft')) copy.formType = typeOf(q('ft'))
  if (changed || q('pt') || q('ft')) settings.variant = matchingVariant()
  if (q('exp') === '0') settings.noticeForExperienced = false
  if (q('hints') === '0') settings.hints = false
  if (q('fill') === '0') settings.autofill = false
  if (q('entry') === 'suggestion' || q('entry') === 'cite') settings.entry = q('entry') as Entry
  if (q('test') === '1') settings.test = true
}

export function matchingVariant(): string {
  const v = VARIANTS.find((x) =>
    (Object.keys(x.copy) as (keyof NoticeCopy)[]).every((k) => x.copy[k] === copy[k]),
  )
  return v?.id ?? ''
}

export function loadVariant(id: string) {
  const v = VARIANTS.find((x) => x.id === id)
  if (!v) return
  Object.assign(copy, v.copy)
  settings.variant = v.id
}

watch(
  [copy, settings],
  () => {
    if (settings.test) return
    try {
      localStorage.setItem(
        STORE,
        JSON.stringify({
          copy: { ...copy },
          variant: settings.variant,
          noticeForExperienced: settings.noticeForExperienced,
          hints: settings.hints,
          autofill: settings.autofill,
          entry: settings.entry,
        }),
      )
    } catch {
      /* storage unavailable */
    }
  },
  { deep: true },
)

/** A link to this prototype: the saved variant when the text matches one, else the text itself. */
export function prototypeLink(options: { test: boolean }): string {
  const params = new URLSearchParams()
  const variant = matchingVariant()
  if (variant) params.set('copy', variant)
  else {
    params.set('popup', copy.popup)
    params.set('button', copy.button)
    params.set('form', copy.form)
    if (copy.popupType !== 'notice') params.set('pt', copy.popupType)
    if (copy.formType !== 'notice') params.set('ft', copy.formType)
  }
  if (!settings.noticeForExperienced) params.set('exp', '0')
  if (!settings.hints) params.set('hints', '0')
  if (!settings.autofill) params.set('fill', '0')
  if (settings.entry === 'suggestion') params.set('entry', 'suggestion')
  if (options.test) params.set('test', '1')
  const current = new URLSearchParams(window.location.search)
  if (current.get('title')) params.set('title', current.get('title')!)
  if (current.get('skin')) params.set('skin', current.get('skin')!)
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
