/**
 * The demo PDF link: answered here, so the flow works when Citoid is down or
 * can't load the link (it couldn't on 1 December 2026). Every other input goes
 * to the real Citoid service, with `pdf-support=true`.
 */
import type { CitoidItem } from '@/components/visual-editor/engine/citoid'
import type { CitationValue } from '@/components/visual-editor/engine/extensions'

export const DEMO_LINK = 'https://www.waterstones.com/special/pdf/9781782116295.pdf'
const DEMO_SHORTCUT = 'demo.pdf'

function isDemo(query: string): boolean {
  const q = query.trim().toLowerCase()
  return q === DEMO_SHORTCUT || q === DEMO_LINK || q === DEMO_LINK.replace(/^https:\/\//, '')
}

function today(): string {
  return new Date().toISOString().slice(0, 10)
}

/**
 * What Citoid answers for a PDF it can't read (`pdf-support=true`): the
 * hostname as both title and website title, `source: ["pdf-mvp"]`.
 */
function demoItem(): CitoidItem {
  const host = new URL(DEMO_LINK).hostname
  return {
    itemType: 'webpage',
    title: host,
    websiteTitle: host,
    url: DEMO_LINK,
    accessDate: today(),
    source: ['pdf-mvp'],
  }
}

export async function citoidLookup(query: string, lookup: () => Promise<CitoidItem[]>): Promise<CitoidItem[]> {
  if (isDemo(query)) return [demoItem()]
  return lookup()
}

/**
 * A citation that still looks like Citoid's PDF result: title and website are
 * both just the link's hostname. Used to show the form's notice.
 */
export function looksLikePdfResult(citation: CitationValue | null): boolean {
  if (!citation) return false
  const get = (name: string) => citation.params.find(([k]) => k === name)?.[1]?.trim() ?? ''
  const url = get('url')
  if (!url) return false
  let host = ''
  try {
    host = new URL(url).hostname
  } catch {
    return false
  }
  const title = get('title')
  const website = get('website') || get('work')
  return title === host && (!website || website === host)
}
