/**
 * A citation template's fields from its TemplateData, in the template's own
 * order (`paramOrder`), with labels, descriptions, aliases, and whether each
 * is required or suggested. Falls back to a copy of Cite web's TemplateData
 * (fetched 26 November 2026) when the wiki can't be reached.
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
        try {
          const params = new URLSearchParams({
            action: 'templatedata',
            titles: `Template:${template}`,
            lang: 'en',
            redirects: '1',
            format: 'json',
            formatversion: '2',
            origin: '*',
          })
          const res = await fetch(`https://${host}/w/api.php?${params}`)
          const data = await res.json()
          const page = Object.values<any>(data?.pages ?? {})[0]
          if (!page?.params) throw new Error('No TemplateData')
          const order: string[] = page.paramOrder ?? Object.keys(page.params)
          return {
            title: template,
            description: text(page.description),
            fields: order
              .filter((k) => page.params[k] && !page.params[k].deprecated)
              .map((k) => {
                const p = page.params[k]
                return {
                  key: k,
                  label: text(p.label) || k,
                  description: text(p.description),
                  required: !!p.required,
                  suggested: !!p.suggested,
                  aliases: Array.isArray(p.aliases) ? p.aliases : [],
                }
              }),
          }
        } catch {
          if (template === 'Cite web') return fallback(template)
          return { title: template, description: '', fields: [] }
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
