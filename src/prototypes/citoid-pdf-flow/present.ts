/**
 * "Show" buttons in the design panel (and links with `show=<change>`): take
 * the prototype to a state where a change shows, the way a person gets there:
 * the cursor after the example sentence, Cite, an example PDF in "Add a
 * citation", then the reference form. Then it scrolls to the change and
 * outlines it for a moment.
 *
 * It uses the page's own buttons (and PdfNotice to open the form, also when
 * the notice is off), so it needs nothing from the shared editor. With a live
 * article (`?title=`) it uses the first sentence of the first long paragraph.
 */
import { reactive } from 'vue'

import { TARGET_TEXT } from './article'
import type { ChangeId } from './state'

/** The PDF looked up in "Add a citation"; Citoid's PDF support reads only its link. */
export const EXAMPLE_PDF = 'https://www.waterstones.com/special/pdf/9781782116295.pdf'

export const presenting = reactive({
  /** The change being shown. */
  busy: null as ChangeId | null,
  error: '',
  /** Bumped to ask PdfNotice to open the reference form for its result. */
  requestEdit: 0,
})

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

async function waitFor<T>(check: () => T | null | undefined | false, timeout = 8000): Promise<T> {
  const start = performance.now()
  for (;;) {
    const value = check()
    if (value) return value as T
    if (performance.now() - start > timeout) throw new Error('timeout')
    await wait(80)
  }
}

const $ = (selector: string) => document.querySelector<HTMLElement>(selector)
const outsidePanel = (el: Element) => !el.closest('.design-panel-root')

function findButton(scope: ParentNode, label: string): HTMLElement | null {
  return (
    [...scope.querySelectorAll<HTMLElement>('button, [role="button"]')].find(
      (b) =>
        outsidePanel(b) &&
        (b.textContent?.trim() === label || b.getAttribute('aria-label') === label),
    ) ?? null
  )
}

/** The prototype starts in the editor; if someone left it, open it again. */
async function ensureEditor() {
  try {
    await waitFor(() => $('.ve-editor__surface'), 5000)
  } catch {
    const edit = [...document.querySelectorAll<HTMLElement>('a, button')].find(
      (e) => outsidePanel(e) && e.textContent?.trim() === 'Edit',
    )
    edit?.click()
    await waitFor(() => $('.ve-editor__surface'), 10000)
  }
}

function setCaret(node: Text, offset: number) {
  const range = document.createRange()
  range.setStart(node, offset)
  range.collapse(true)
  const selection = window.getSelection()
  selection?.removeAllRanges()
  selection?.addRange(range)
  node.parentElement?.scrollIntoView({ block: 'center' })
}

/** The cursor after the example sentence (where the test asks for a citation). */
function placeCursor() {
  const root = $('.ve-editor__surface')
  if (!root) return
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let fallback: Text | null = null
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    if (node.parentElement?.closest('[contenteditable="false"]')) continue
    const text = node.textContent ?? ''
    const at = text.indexOf(TARGET_TEXT)
    if (at >= 0) return setCaret(node, at + TARGET_TEXT.length)
    if (!fallback && text.trim().length > 80 && node.parentElement?.closest('p')) fallback = node
  }
  if (fallback) {
    const text = fallback.textContent ?? ''
    const dot = text.indexOf('. ')
    setCaret(fallback, dot > 0 ? dot + 1 : text.length)
  }
}

/** "Add a citation" showing the example PDF's result. */
async function showCitoidResult() {
  if ($('.citoid .citoid__result')) return
  if (!$('.citoid')) {
    placeCursor()
    const cite = await waitFor(() => findButton(document, 'Cite'))
    cite.click()
  }
  const input = await waitFor(() => $('.citoid__lookup-input input') as HTMLInputElement | null)
  input.value = EXAMPLE_PDF
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await wait(60)
  const lookup = $('.citoid__lookup')
  const create = lookup && findButton(lookup, 'Create')
  if (!create) throw new Error('timeout')
  create.click()
  await waitFor(() => $('.citoid .citoid__result') || $('.citoid__error'), 25000)
  if ($('.citoid__error')) throw new Error('citoid')
}

/** The reference form, opened from the example PDF's result (the form notice shows for it). */
async function showForm() {
  if ($('.ref-form .ref-form__field')) return
  await showCitoidResult()
  presenting.requestEdit++
  await waitFor(() => $('.ref-form .ref-form__field'), 10000)
  await wait(250)
}

/** Back from the reference form to "Add a citation" (closing the form keeps the result). */
async function closeForm() {
  const form = $('.ref-form')
  if (!form) return
  findButton(form, 'Close')?.click()
  await waitFor(() => !$('.ref-form'), 5000)
  await wait(250)
}

/** The first field whose description is (partly) hidden; else the first field. */
function fieldWithHiddenDescription(): HTMLElement | null {
  const fields = [...document.querySelectorAll<HTMLElement>('.ref-form .ref-form__field')]
  return (
    fields.find((f) =>
      f.querySelector('.field-doc--collapsed, .field-doc__toggle, .ref-form__label-info'),
    ) ??
    fields.find((f) => f.querySelector('.field-doc')) ??
    fields[0] ??
    null
  )
}

/** Where each change shows in the reference form. */
const FORM_TARGETS: Partial<Record<ChangeId, () => HTMLElement | null>> = {
  panelRight: () => $('.ref-form__side'),
  hideUnused: () => $('.ref-form__panel'),
  searchAll: () => $('.ref-form__panel'),
  markRequired: () =>
    $('.ref-form [data-field="title"] .ref-form__label-row') ?? $('.ref-form__label-row'),
  descBelow: () => $('.ref-form .ref-form__doc'),
  hideTemplateDesc: () => $('.ref-form__template'),
  revealStyle: () => $('.ref-form__template'),
  collapseDesc: () =>
    fieldWithHiddenDescription()?.querySelector<HTMLElement>('.field-doc') ?? null,
  expandOnFocus: () => fieldWithHiddenDescription(),
  refPreview: () => $('.ref-preview'),
  formNotice: () => $('.ref-form__notice'),
}

function outline(el: HTMLElement | null) {
  if (!el) return
  el.classList.add('present-highlight')
  setTimeout(() => el.classList.remove('present-highlight'), 2200)
}

const MESSAGES: Record<string, string> = {
  citoid:
    '"Add a citation" couldn\'t look up the example PDF. Try again in a moment, or open the form by hand: Cite, paste a PDF link, Create.',
  timeout:
    "Couldn't get there automatically. Open it by hand: Cite, paste a PDF link, Create, then the notice's button.",
}

/** Go to a state of the prototype where this change shows. */
export async function showChange(id: ChangeId) {
  if (presenting.busy) return
  presenting.busy = id
  presenting.error = ''
  try {
    await ensureEditor()
    if (id === 'popupNotice') {
      await closeForm()
      await showCitoidResult()
      await wait(150)
      outline($('.pdf-notice') ?? $('.citoid__result'))
      return
    }
    await showForm()
    const target = FORM_TARGETS[id]?.() ?? null
    target?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    if (id === 'expandOnFocus') {
      await wait(350)
      target?.querySelector<HTMLInputElement>('input')?.focus({ preventScroll: true })
    }
    outline(target)
  } catch (err) {
    presenting.error = MESSAGES[(err as Error).message] ?? MESSAGES.timeout
  } finally {
    presenting.busy = null
  }
}
