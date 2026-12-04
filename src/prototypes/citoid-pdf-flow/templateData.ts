/**
 * A template's fields from its TemplateData, in the template's own order
 * (`paramOrder`), with labels, descriptions, aliases, and whether each is
 * required or suggested; in the wiki's language (German on de.wikipedia).
 *
 * Templates without TemplateData get the parameters the wiki generates from
 * the template's code (`includeMissingTitles`), as VisualEditor shows them:
 * named by their key, without descriptions, and `noTemplateData` set so the
 * form can show VE's warning. Numbered parameters come first, in order.
 *
 * Falls back to a copy of Cite web's TemplateData (fetched 26 November 2026)
 * when the wiki can't be reached.
 */
import citeWebFields from './cite-web-fields.json'

export interface TemplateField {
  /** Parameter name. */
  key: string
  label: string
  description: string
  required: boolean
  suggested: boolean
  aliases: string[]
}

export interface TemplateInfo {
  title: string
  description: string
  fields: TemplateField[]
  /** The template has no TemplateData: its parameters were generated from its code. */
  noTemplateData?: boolean
  /** The template doesn't exist on this wiki. */
  missing?: boolean
  /** The wiki couldn't be reached (tried again next time). */
  unavailable?: boolean
}

/** The wiki's language, for TemplateData's labels and descriptions: "de" for de.wikipedia.org. */
function langOf(host: string): string {
  const sub = host.split('.')[0]
  return /^[a-z]{2,3}(-[a-z]+)?$/.test(sub) && sub !== 'www' ? sub : 'en'
}

/** Numbered parameters (1, 2, 3…) first, in order; the others as the wiki lists them. */
function autoOrder(keys: string[]): string[] {
  const num = keys.filter((k) => /^\d+$/.test(k)).sort((a, b) => Number(a) - Number(b))
  return [...num, ...keys.filter((k) => !/^\d+$/.test(k))]
}

const cache = new Map<string, Promise<TemplateInfo>>()

function text(v: unknown, lang = 'en'): string {
  if (typeof v === 'string') return v
  if (v && typeof v === 'object') {
    const o = v as Record<string, string>
    return o[lang] ?? o.en ?? Object.values(o)[0] ?? ''
  }
  return ''
}

function fallback(template: string): TemplateInfo {
  return {
    title: template,
    description:
      'Formats a citation to a website using the provided information such as URL and title. Used only for sources that are not correctly described by the specific citation templates for books, journals, news sources, etc.',
    fields: (
      citeWebFields as { k: string; l: string; r: number; s: number; a: string; d: string }[]
    ).map((f) => ({
      key: f.k,
      label: f.l,
      description: f.d,
      required: !!f.r,
      suggested: !!f.s,
      aliases: f.a ? f.a.split(' ') : [],
    })),
  }
}

export function templateInfo(host: string, template: string): Promise<TemplateInfo> {
  const key = `${host}|${template}`
  if (!cache.has(key)) {
    cache.set(
      key,
      (async () => {
        const lang = langOf(host)
        try {
          const params = new URLSearchParams({
            action: 'templatedata',
            titles: `Template:${template}`,
            lang,
            redirects: '1',
            includeMissingTitles: '1',
            format: 'json',
            formatversion: '2',
            origin: '*',
          })
          const res = await fetch(`https://${host}/w/api.php?${params}`)
          const data = await res.json()
          const page = Object.values<any>(data?.pages ?? {})[0]
          if (!page) throw new Error('No answer')
          if (page.missing) return { title: template, description: '', fields: [], missing: true }
          // An empty list comes back as [] rather than {}.
          const all: Record<string, any> = Array.isArray(page.params) ? {} : (page.params ?? {})
          const noTemplateData = !!page.notemplatedata
          const order: string[] = noTemplateData
            ? autoOrder(Object.keys(all))
            : (page.paramOrder ?? Object.keys(all))
          return {
            title: template,
            description: text(page.description, lang),
            noTemplateData,
            fields: order
              .filter((k) => all[k] && !all[k].deprecated)
              .map((k) => {
                const p = all[k]
                return {
                  key: k,
                  label: text(p.label, lang) || k,
                  description: text(p.description, lang),
                  required: !!p.required,
                  suggested: !!p.suggested,
                  aliases: Array.isArray(p.aliases) ? p.aliases : [],
                }
              }),
          }
        } catch {
          if (template === 'Cite web') return fallback(template)
          cache.delete(key)
          return { title: template, description: '', fields: [], unavailable: true }
        }
      })(),
    )
  }
  return cache.get(key)!
}

/** The template's page on the wiki, e.g. https://en.wikipedia.org/wiki/Template:Cite_web. */
export function templatePageUrl(host: string, template: string): string {
  const title = `Template:${template.trim().replace(/ /g, '_')}`
  return `https://${host}/wiki/${encodeURIComponent(title).replace(/%3A/g, ':')}`
}
