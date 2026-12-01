<script setup lang="ts">
/**
 * A description that collapses when it's long, as VE's template dialog does
 * (`ve.ui.MWExpandableContentElement`). Today: longer than 3 lines shows 1
 * line, with a blue "More".
 *
 * - How much shows: "collapseDesc" (N lines, 0 to 4), or the `over`/`show`
 *   props (the template description).
 * - How it opens: "revealStyle" when it's on (an (i) button next to the
 *   label, which the parent draws; a text link; "More"; or clicking the
 *   text), else "collapseDesc"'s button style.
 * - "expandOnFocus": the whole description while its field is focused.
 *
 * The parent owns the open state (`open`, `toggle`), so a button elsewhere
 * (next to the label) can open it; `collapsible` says whether anything is hidden.
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { CdxButton, CdxIcon } from '@wikimedia/codex'
import { cdxIconCollapse, cdxIconExpand, cdxIconInfo } from '@wikimedia/codex-icons'

import { collapseRule, revealStyle, settings } from './state'

const props = defineProps<{
  open: boolean
  /** The field's input has focus. */
  focused?: boolean
  over?: number
  show?: number
  /** Don't open while focused (the template description has no field). */
  ignoreFocus?: boolean
}>()
const emit = defineEmits<{ toggle: []; collapsible: [value: boolean] }>()

const textEl = ref<HTMLElement | null>(null)
const lines = ref(0)
const lineHeight = ref(22)

type Control = 'external' | 'link' | 'text' | 'more' | 'subtle' | 'icon'

const rule = computed(() => {
  const r = collapseRule()
  const reveal = revealStyle()
  const show = props.show ?? r.show
  const onFocus = !props.ignoreFocus && r.onFocus
  let control: Control =
    reveal === 'info' || reveal === 'popover'
      ? 'external'
      : reveal === 'link' || reveal === 'text' || reveal === 'more'
        ? reveal
        : r.style
  // "Click the text" needs some text, or opening on focus.
  if (control === 'text' && show === 0 && !onFocus) control = reveal ? 'link' : 'subtle'
  return { over: props.over ?? r.over, show, onFocus, control }
})

const focusOpen = computed(() => rule.value.onFocus && !!props.focused)
const collapsible = computed(() => lines.value > rule.value.over)
const collapsed = computed(() => collapsible.value && !props.open && !focusOpen.value)
/** No button while focus keeps it open: it closes again when the field loses focus. */
const showButton = computed(
  () =>
    collapsible.value &&
    !['external', 'text'].includes(rule.value.control) &&
    !(focusOpen.value && !props.open),
)
const clickText = computed(() => collapsible.value && rule.value.control === 'text')
const textFocusable = computed(() => clickText.value && !(rule.value.show === 0 && collapsed.value))
const label = computed(() => {
  if (rule.value.control === 'link')
    return collapsed.value ? settings.revealShow : settings.revealHide
  if (rule.value.show === 0) return collapsed.value ? 'Show description' : 'Hide description'
  return collapsed.value ? 'More' : 'Less'
})
const icon = computed(() => {
  if (rule.value.control === 'icon' && rule.value.show === 0 && collapsed.value) return cdxIconInfo
  return collapsed.value ? cdxIconExpand : cdxIconCollapse
})

watch(collapsible, (v) => emit('collapsible', v), { immediate: true })

function onTextClick() {
  // Don't toggle when someone selects text.
  if (clickText.value && !window.getSelection()?.toString()) emit('toggle')
}

function measure() {
  const el = textEl.value
  if (!el) return
  const first = el.firstElementChild as HTMLElement | null
  const lh = parseFloat(getComputedStyle(first ?? el).lineHeight) || 22
  lineHeight.value = lh
  // scrollHeight is the full height, also while collapsed.
  lines.value = Math.round(el.scrollHeight / lh)
}

let observer: ResizeObserver | null = null
let mutations: MutationObserver | null = null
onMounted(() => {
  measure()
  observer = new ResizeObserver(measure)
  if (textEl.value) {
    observer.observe(textEl.value)
    mutations = new MutationObserver(() => requestAnimationFrame(measure))
    mutations.observe(textEl.value, { childList: true, subtree: true, characterData: true })
  }
})
onBeforeUnmount(() => {
  observer?.disconnect()
  mutations?.disconnect()
})
</script>

<template>
  <div
    class="field-doc"
    :class="[
      `field-doc--${rule.control}`,
      {
        'field-doc--collapsed': collapsed,
        'field-doc--inline': collapsed && rule.show > 0,
        'field-doc--start': rule.show === 0,
      },
    ]"
  >
    <div
      ref="textEl"
      class="field-doc__text"
      :style="collapsed ? { maxHeight: `${rule.show * lineHeight}px` } : undefined"
      :role="textFocusable ? 'button' : undefined"
      :tabindex="textFocusable ? 0 : undefined"
      :aria-expanded="clickText ? !collapsed : undefined"
      @click="onTextClick"
      @keydown.enter.prevent="clickText && emit('toggle')"
      @keydown.space.prevent="clickText && emit('toggle')"
    >
      <slot />
    </div>
    <span
      v-if="collapsed && rule.show > 0 && (clickText || rule.control === 'external')"
      class="field-doc__ellipsis"
      aria-hidden="true"
      >…</span
    >
    <div v-if="showButton" class="field-doc__toggle">
      <!-- Text link ("revealStyle" link): a button that looks like a link. -->
      <button
        v-if="rule.control === 'link'"
        type="button"
        class="field-doc__link"
        :aria-expanded="!collapsed"
        @click="emit('toggle')"
      >
        {{ label }}
      </button>
      <CdxButton
        v-else-if="rule.control === 'icon'"
        weight="quiet"
        size="small"
        class="field-doc__icon"
        :aria-label="collapsed ? 'Show the full description' : 'Show less of the description'"
        :aria-expanded="!collapsed"
        @click="emit('toggle')"
      >
        <CdxIcon :icon="icon" size="small" />
      </CdxButton>
      <CdxButton
        v-else
        weight="quiet"
        :action="rule.control === 'more' ? 'progressive' : 'default'"
        size="small"
        :class="{ 'field-doc__subtle': rule.control === 'subtle' }"
        :aria-expanded="!collapsed"
        @click="emit('toggle')"
      >
        <CdxIcon v-if="rule.control === 'more'" :icon="icon" />
        {{ label }}
      </CdxButton>
    </div>
  </div>
</template>

<style scoped>
.field-doc {
  position: relative;
}

.field-doc__text {
  overflow: hidden;
}

.field-doc__text :deep(p) {
  margin: 0;
}

.field-doc__text :deep(p + p) {
  margin-top: var(--spacing-25, 4px);
}

/* The button stays on one side: the end of the line, or the start when no lines show. */
.field-doc__toggle {
  display: flex;
  justify-content: flex-end;
}

.field-doc--start .field-doc__toggle {
  justify-content: flex-start;
}

/* Collapsed to some lines: the button sits at the end of the last line, over a fade (as in VE). */
.field-doc--inline .field-doc__toggle,
.field-doc__ellipsis {
  position: absolute;
  right: 0;
  bottom: 0;
  background: linear-gradient(to right, transparent, var(--background-color-base, #fff) 24px);
}

.field-doc--inline .field-doc__toggle {
  padding-left: 40px;
}

.field-doc__ellipsis {
  padding-left: 32px;
  line-height: inherit;
}

.field-doc__toggle :deep(.cdx-button) {
  margin-inline: -6px;
}

/* Grey text: a quieter button, in the description's own colour and size. */
.field-doc__subtle.cdx-button {
  color: var(--color-subtle, #54595d);
  font-weight: var(--font-weight-normal, 400);
  font-size: var(--font-size-small, 14px);
  text-decoration: underline;
  text-decoration-color: var(--border-color-base, #a2a9b1);
  text-underline-offset: 3px;
}

.field-doc__icon.cdx-button {
  color: var(--color-subtle, #54595d);
}

.field-doc__icon :deep(.cdx-icon) {
  color: inherit;
}

/* Text link: Codex link colours on a button. */
.field-doc__link {
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 2px;
  background: none;
  color: var(--color-progressive, #36c);
  font: inherit;
  font-size: var(--font-size-small, 14px);
  cursor: pointer;
}

.field-doc__link:hover {
  color: var(--color-progressive--hover, #3056a9);
  text-decoration: underline;
}

.field-doc__link:active {
  color: var(--color-progressive--active, #233566);
}

.field-doc__link:focus-visible {
  outline: 2px solid var(--border-color-progressive--focus, #36c);
  outline-offset: 1px;
}

/* Click the text. */
.field-doc--text .field-doc__text[role='button'] {
  cursor: pointer;
}

.field-doc--text .field-doc__text[role='button']:hover {
  color: var(--color-base, #202122);
}

.field-doc--text .field-doc__text[role='button']:focus-visible {
  outline: 2px solid var(--border-color-progressive--focus, #36c);
  outline-offset: 2px;
  border-radius: 2px;
}
</style>
