/**
 * The demo PDF link: a link (and the short code "demo.pdf") that always gives
 * Citoid's PDF result, without asking Citoid. So the PDF flow works when
 * Citoid is down, rate-limited or refuses a link, and the eye buttons in the
 * design panel always get there. Every other link goes to the real Citoid.
 *
 * The answer has the same shape as Citoid's own for a PDF with
 * `pdf-support=true` (checked on 30 November 2026): the hostname as title and
 * website, and `source: ["pdf-mvp"]`.
 */
import type { CitoidItem } from '@/components/visual-editor/engine/citoid'

import { DEMO_PDF_DEFAULT, settings } from './state'

export { DEMO_PDF_DEFAULT }
export const DEMO_CODE = 'demo.pdf'

/** The demo link; empty in the panel means the default. */
export function demoPdfLink(): string {
  return settings.demoPdf.trim() || DEMO_PDF_DEFAULT
}

/** The demo link a lookup asks for, or null for a real lookup. */
export function demoPdfFor(query: string): string | null {
  const q = query.trim()
  const demo = demoPdfLink()
  if (q.toLowerCase() === DEMO_CODE || q === demo) return demo
  return null
}

function hostnameOf(url: string): string {
  try {
    return new URL(url).hostname
  } catch {
    return url
  }
}

/** Citoid's answer for a PDF it can only read the link of. */
export async function demoPdfLookup(url: string): Promise<CitoidItem[]> {
  // As long as a real lookup often takes, so the pending look shows.
  await new Promise((resolve) => setTimeout(resolve, 700))
  const host = hostnameOf(url)
  return [
    {
      itemType: 'webpage',
      url,
      title: host,
      websiteTitle: host,
      accessDate: new Date().toISOString().slice(0, 10),
      source: ['pdf-mvp'],
    },
  ]
}
