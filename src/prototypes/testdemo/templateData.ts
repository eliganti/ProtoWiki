/**
 * TemplateData for the reference form: live from the wiki, with a stored copy
 * of Cite web's (fetched 1 December 2026) if the live request fails.
 */
import { wikimediaApiFetchHeaders } from '@/config'
import storedCiteWeb from './data/cite-web-templatedata.json'

export interface TemplateParam {
  name: string
  label: string
  description: string
  required: boolean
  suggested: boolean
  deprecated: boolean
  aliases: string[]
}

export interface TemplateInfo {
  title: string
  description: string
  params: TemplateParam[]
}

const cache = new Map<string, Promise<TemplateInfo>>()

const text = (v: unknown): string => (typeof v === 'string' ? v : ((v as Record<string, string> | null)?.en ?? ''))

function toInfo(page: any): TemplateInfo {
  const params = page?.params ?? {}
  const order: string[] = Array.isArray(page?.paramOrder) && page.paramOrder.length ? page.paramOrder : Object.keys(params)
  return {
    title: page?.title ?? '',
    description: text(page?.description),
    params: order
      .filter((name) => params[name])
      .map((name) => {
        const p = params[name]
        return {
          name,
          label: text(p.label) || name,
          description: text(p.description),
          required: !!p.required,
          suggested: !!p.suggested,
          deprecated: !!p.deprecated,
          aliases: Array.isArray(p.aliases) ? p.aliases : [],
        }
      }),
  }
}

async function fetchLive(host: string, template: string): Promise<TemplateInfo | null> {
  const url = new URL(`https://${host}/w/api.php`)
  url.search = new URLSearchParams({
    action: 'templatedata',
    format: 'json',
    formatversion: '2',
    origin: '*',
    lang: 'en',
    redirects: '1',
    titles: `Template:${template}`,
  }).toString()
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 10000)
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: wikimediaApiFetchHeaders('testdemo-templatedata'),
    })
    if (!res.ok) return null
    const data = await res.json()
    const pages = data?.pages ? Object.values<any>(data.pages) : []
    const page = pages.find((p) => p?.params)
    return page ? toInfo(page) : null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

export function loadTemplateData(host: string, template: string): Promise<TemplateInfo> {
  const key = `${host}|${template}`
  let p = cache.get(key)
  if (!p) {
    p = fetchLive(host, template).then((live) => {
      if (live) return live
      if (template === 'Cite web') return toInfo(storedCiteWeb)
      return { title: `Template:${template}`, description: '', params: [] }
    })
    cache.set(key, p)
  }
  return p
}
