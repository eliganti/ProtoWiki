/**
 * Design change "refPreview": the reference as readers will see it if it's
 * inserted now, rendered by the wiki (`action=parse`, as VE's previews are).
 *
 * Unlike the editor's own previews, this keeps the citation template's styles
 * (TemplateStyles), so its error messages look as they will in the article:
 * visible ones in red (e.g. "Missing or empty |title="), maintenance ones
 * hidden.
 */

export async function previewCitation(
  host: string,
  title: string,
  wikitext: string,
  signal?: AbortSignal,
  /** false for any other template: rendered as itself, not inside a reference. */
  asReference = true,
): Promise<string> {
  const body = new URLSearchParams({
    action: 'parse',
    format: 'json',
    formatversion: '2',
    origin: '*',
    contentmodel: 'wikitext',
    prop: 'text',
    disablelimitreport: '1',
    disableeditsection: '1',
    title,
    text: asReference ? `<ref>${wikitext}</ref>\n<references />` : wikitext,
  })
  // No Api-User-Agent here: on POST it triggers a CORS preflight the Action API rejects.
  const res = await fetch(`https://${host}/w/api.php`, { method: 'POST', body, signal })
  const data = await res.json()
  const html: string = data?.parse?.text ?? ''
  const doc = new DOMParser().parseFromString(html, 'text/html')
  // The reference as the reference list shows it.
  const text =
    (asReference
      ? doc.querySelector('ol.references .reference-text, .mw-references .reference-text')
      : null) ??
    (asReference ? doc.querySelector('.mw-parser-output > p') : null) ??
    doc.querySelector('.mw-parser-output')
  if (!text) throw new Error('No preview')
  // Keep the template's styles; drop COinS metadata and the "↑" back link.
  doc.querySelectorAll('.Z3988, .mw-cite-backlink').forEach((el) => el.remove())
  const styles = [...doc.querySelectorAll('style')]
    .filter((s) => !text.contains(s))
    .map((s) => s.outerHTML)
    .join('')
  text.querySelectorAll('a').forEach((a) => {
    a.setAttribute('target', '_blank')
    a.setAttribute('rel', 'noopener')
    const href = a.getAttribute('href') ?? ''
    if (href.startsWith('/')) a.setAttribute('href', `https://${host}${href}`)
  })
  return styles + text.innerHTML.trim()
}
