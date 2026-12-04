/**
 * Any template in the form, not only references: to try the design changes
 * on other kinds of templates. From the review with the designer of today's
 * form: reference templates aren't typical, so always also try a template
 * with bad TemplateData and a complicated one.
 *
 * Opened from the design panel (a template name and wiki, or a preset), or
 * with a link: `tpl=<name>` and `tpl-wiki=en|de`. The template isn't added
 * to the article: "Insert" and closing both just close the form.
 *
 * Not covered yet: multi-template content (several templates and wikitext in
 * one transclusion, like a route diagram).
 */
import { reactive } from 'vue'

import type { CitationValue } from '@/components/visual-editor/engine/extensions'

import { prototypeLink } from './state'

export type Wiki = 'en' | 'de'
export const WIKIS: Record<Wiki, string> = { en: 'en.wikipedia.org', de: 'de.wikipedia.org' }

export interface TemplatePreset {
  template: string
  wiki: Wiki
  /** Why it's a useful test case. */
  note: string
  /** Values, as if the template were already in an article (empty: a new template). */
  params: [string, string][]
}

export const PRESETS: TemplatePreset[] = [
  { template: 'Cite web', wiki: 'en', note: 'A reference: long descriptions', params: [] },
  {
    template: 'Infobox person',
    wiki: 'en',
    note: 'Complicated: many parameters',
    params: [
      ['name', 'Ibn Abi Tahir Tayfur'],
      ['death_date', '893'],
      ['occupation', 'Writer'],
    ],
  },
  { template: 'N/A', wiki: 'en', note: 'A table cell: very short TemplateData', params: [] },
  {
    template: 'BS-daten',
    wiki: 'de',
    note: 'Route diagram data: TemplateData without a description',
    params: [
      ['DE-STRECKENNR', '3600'],
      ['DE-KBS', '610, 615, 540.1, 611, 613'],
      ['LÄNGE', '240'],
      ['SPURWEITE', '1435'],
      ['STROMW', '15 kV 16,7 Hz'],
      ['STRECKENKLASSE', 'D4'],
      ['V-MAX', '200'],
    ],
  },
  {
    template: 'BS4',
    wiki: 'de',
    note: 'Route diagram row: no TemplateData',
    params: [
      ['1', 'tKSTRa'],
      ['2', ''],
      ['3', ''],
      ['4', ''],
      ['5', ''],
      ['6', ''],
      ['7', '[[City-Tunnel Frankfurt|von Frankfurt (Main) Süd]] ([[S-Bahn Rhein-Main|S-Bahn]])'],
    ],
  },
]

export const templateTry = reactive({
  open: false,
  citation: null as CitationValue | null,
  wiki: 'en' as Wiki,
  mode: 'insert' as 'insert' | 'edit',
  /** New for every template opened, so the form reloads also when it's already open. */
  key: 0,
})

/** "Template:Cite web", "Vorlage:BS4" or "cite web" → the name the API wants. */
function cleanName(name: string): string {
  const n = name
    .trim()
    .replace(/^(template|vorlage)\s*:/i, '')
    .trim()
  return n ? n[0].toUpperCase() + n.slice(1) : ''
}

/** Open a template in the form; a preset's values when it's one of the presets. */
export function openTemplate(name: string, wiki: Wiki, params?: [string, string][]) {
  const template = cleanName(name)
  if (!template) return
  const preset = PRESETS.find((p) => p.template === template && p.wiki === wiki)
  const values = params ?? preset?.params ?? []
  templateTry.citation = { template, params: values }
  templateTry.wiki = wiki
  templateTry.mode = values.length ? 'edit' : 'insert'
  templateTry.key++
  templateTry.open = true
}

export function closeTemplate() {
  templateTry.open = false
}

/** A link `tpl=<name>&tpl-wiki=de` opens that template once the page is ready. */
export function templateFromQuery(
  query: Record<string, unknown>,
): { name: string; wiki: Wiki } | null {
  const name = typeof query.tpl === 'string' ? query.tpl.slice(0, 200) : ''
  if (!name.trim()) return null
  return { name, wiki: query['tpl-wiki'] === 'de' ? 'de' : 'en' }
}

/** A link to this prototype with the current set-up that opens this template. */
export function templateLink(name: string, wiki: Wiki): string {
  const url = new URL(prototypeLink({ test: false }))
  url.searchParams.set('tpl', cleanName(name))
  if (wiki !== 'en') url.searchParams.set('tpl-wiki', wiki)
  return url.toString()
}
