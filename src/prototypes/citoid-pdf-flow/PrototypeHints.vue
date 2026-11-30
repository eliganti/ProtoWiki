<script setup lang="ts">
/**
 * Prototype guidance, not part of the design (switchable in the settings menu):
 * - places the cursor after the sentence that needs a reference (desktop),
 *   with a bubble "Click Cite in the toolbar…";
 * - a bubble under the empty "Add a citation" field;
 * - "pastes" an example PDF link when that empty field is selected.
 * Works on the page's DOM from outside the editor, so the editor code stays as it is.
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

import { globalSkin } from '@/theme'

import { TARGET_TEXT } from './article'
import { EXAMPLE_PDF, settings } from './state'

const props = defineProps<{ fixedArticle: boolean }>()

const isMobile = computed(() => globalSkin.value === 'mobile')
const citeHint = ref<{ top: number; left: number } | null>(null)
const fieldHint = ref<{ top: number; left: number } | null>(null)
let citoidSeen = false
let caretPlaced = false
let frame = 0

const FIELD = '.citoid__lookup-input input'

function surface(): HTMLElement | null {
  return document.querySelector('.ve-editor__surface')
}

/** The text node and offset right after the target sentence. */
function targetPoint(root: HTMLElement): { node: Text; offset: number } | null {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let n: Node | null
  while ((n = walker.nextNode())) {
    const i = (n.textContent ?? '').indexOf(TARGET_TEXT)
    if (i >= 0) return { node: n as Text, offset: i + TARGET_TEXT.length }
  }
  return null
}

function placeCaret() {
  const root = surface()
  if (!root || caretPlaced || isMobile.value || !props.fixedArticle || settings.entry !== 'cite')
    return
  // The editor shows its content once loading is done.
  if (getComputedStyle(root).visibility === 'hidden' || !root.offsetHeight) return
  const point = targetPoint(root)
  if (!point) return
  caretPlaced = true
  root.focus({ preventScroll: true })
  const sel = window.getSelection()
  sel?.collapse(point.node, point.offset)
  const rect = sel?.rangeCount ? sel.getRangeAt(0).getBoundingClientRect() : null
  if (rect && (rect.top < 120 || rect.bottom > window.innerHeight - 80)) {
    window.scrollBy({ top: rect.top - window.innerHeight * 0.45 })
  }
}

function caretRect(): DOMRect | null {
  const root = surface()
  const sel = window.getSelection()
  if (!root || !sel?.rangeCount || !root.contains(sel.anchorNode)) return null
  const r = sel.getRangeAt(0).getBoundingClientRect()
  return r.height ? r : null
}

function tick() {
  frame = requestAnimationFrame(tick)
  if (!settings.hints) {
    citeHint.value = fieldHint.value = null
    return
  }
  placeCaret()
  const citoid = document.querySelector('.citoid')
  if (citoid) citoidSeen = true

  // "Click Cite": until Citoid has been opened once, desktop only, Cite entry point.
  const r = !citoidSeen && !isMobile.value && settings.entry === 'cite' ? caretRect() : null
  citeHint.value = r ? { top: r.top - 12, left: r.left } : null

  // Under the empty "Add a citation" field.
  const input = document.querySelector<HTMLInputElement>(FIELD)
  if (
    input &&
    settings.autofill &&
    !input.value &&
    document.activeElement !== input &&
    !input.disabled
  ) {
    const b = input.getBoundingClientRect()
    fieldHint.value = b.width ? { top: b.bottom + 12, left: b.left + 16 } : null
  } else fieldHint.value = null
}

/** Selecting the empty field "pastes" the example PDF link. */
function onFocusIn(e: FocusEvent) {
  const t = e.target as HTMLInputElement | null
  if (!settings.autofill || !t?.matches?.(FIELD) || t.value) return
  t.value = EXAMPLE_PDF
  t.dispatchEvent(new Event('input', { bubbles: true }))
  t.setSelectionRange(t.value.length, t.value.length)
}

onMounted(() => {
  frame = requestAnimationFrame(tick)
  document.addEventListener('focusin', onFocusIn)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  document.removeEventListener('focusin', onFocusIn)
})
</script>

<template>
  <Teleport to="body">
    <div
      v-if="citeHint"
      class="proto-hint proto-hint--above"
      role="note"
      :style="{ top: `${citeHint.top}px`, left: `${citeHint.left}px` }"
    >
      Click <b>Cite</b> in the toolbar to add a reference here
    </div>
    <div
      v-if="fieldHint"
      class="proto-hint proto-hint--below"
      role="note"
      :style="{ top: `${fieldHint.top}px`, left: `${fieldHint.left}px` }"
    >
      Click the field to paste a link to a PDF
    </div>
  </Teleport>
</template>

<style>
/* Prototype guidance: dark bubbles, styled apart from Wikipedia's interface. */
.proto-hint {
  position: fixed;
  z-index: 500;
  max-width: 240px;
  padding: 6px 10px;
  border-radius: var(--border-radius-base, 2px);
  background: var(--background-color-inverted, #101418);
  color: var(--color-inverted, #fff);
  font-size: var(--font-size-small, 14px);
  line-height: var(--line-height-small, 1.4);
  box-shadow: var(--box-shadow-drop-medium, 0 2px 6px rgba(0, 0, 0, 0.2));
  pointer-events: none;
  animation: proto-hint-bounce 1.4s ease-in-out infinite;
}

.proto-hint--above {
  transform: translate(-40px, -100%);
}

.proto-hint::after {
  content: '';
  position: absolute;
  left: 34px;
  border: 6px solid transparent;
}

.proto-hint--above::after {
  top: 100%;
  border-top-color: var(--background-color-inverted, #101418);
}

.proto-hint--below::after {
  left: 18px;
  bottom: 100%;
  border-bottom-color: var(--background-color-inverted, #101418);
}

@keyframes proto-hint-bounce {
  50% {
    margin-top: -6px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .proto-hint {
    animation: none;
  }
}
</style>
