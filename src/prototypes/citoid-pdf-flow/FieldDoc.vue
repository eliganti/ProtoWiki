<script setup lang="ts">
/**
 * A description that collapses when it's long, as VE's template dialog does
 * (`ve.ui.MWExpandableContentElement`). Today: longer than 3 lines shows 1
 * line, with a blue "More". Design change "collapseDesc": longer than N lines
 * shows N (0 to 4), with a button style (see COLLAPSE_STYLES), and optionally
 * the whole description while its field is focused. Props override the rule
 * (the template description uses 1 line).
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { CdxButton, CdxIcon } from '@wikimedia/codex'
import { cdxIconCollapse, cdxIconExpand, cdxIconInfo } from '@wikimedia/codex-icons'

import { collapseRule, type CollapseStyle } from './state'

const props = defineProps<{
  /** The field's input has focus. */
  focused?: boolean
  over?: number
  show?: number
  /** Don't open while focused (the template description has no field). */
  ignoreFocus?: boolean
}>()

const textEl = ref<HTMLElement | null>(null)
const lines = ref(0)
const lineHeight = ref(22)
const expanded = ref(false)

const rule = computed(() => {
  const r = collapseRule()
  return {
    over: props.over ?? r.over,
    show: props.show ?? r.show,
    style: r.style,
    onFocus: !props.ignoreFocus && r.onFocus,
  }
})
/** "Click the text" needs some text, or opening on focus; else it falls back to grey text. */
const style = computed<CollapseStyle>(() =>
  rule.value.style === 'text' && rule.value.show === 0 && !rule.value.onFocus
    ? 'subtle'
    : rule.value.style,
)
const focusOpen = computed(() => rule.value.onFocus && !!props.focused)
const collapsible = computed(() => lines.value > rule.value.over)
const collapsed = computed(() => collapsible.value && !expanded.value && !focusOpen.value)
/** No button while focus keeps it open: it closes again when the field loses focus. */
const showButton = computed(
  () => collapsible.value && style.value !== 'text' && !(focusOpen.value && !expanded.value),
)
const clickText = computed(() => collapsible.value && style.value === 'text')
const label = computed(() => {
  if (rule.value.show === 0) return collapsed.value ? 'Show description' : 'Hide description'
  return collapsed.value ? 'More' : 'Less'
})
const icon = computed(() => {
  if (style.value === 'icon' && rule.value.show === 0 && collapsed.value) return cdxIconInfo
  return collapsed.value ? cdxIconExpand : cdxIconCollapse
})

function toggle() {
  expanded.value = !expanded.value
}

function onTextClick() {
  // Don't toggle when someone selects text.
  if (clickText.value && !window.getSelection()?.toString()) toggle()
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
      `field-doc--${style}`,
      {
        'field-doc--collapsed': collapsed,
        'field-doc--inline': collapsed && rule.show > 0,
      },
    ]"
  >
    <div
      ref="textEl"
      class="field-doc__text"
      :style="collapsed ? { maxHeight: `${rule.show * lineHeight}px` } : undefined"
      :role="clickText && !(rule.show === 0 && collapsed) ? 'button' : undefined"
      :tabindex="clickText && !(rule.show === 0 && collapsed) ? 0 : undefined"
      :aria-expanded="clickText ? !collapsed : undefined"
      @click="onTextClick"
      @keydown.enter.prevent="clickText && toggle()"
      @keydown.space.prevent="clickText && toggle()"
    >
      <slot />
    </div>
    <span
      v-if="clickText && collapsed && rule.show > 0"
      class="field-doc__ellipsis"
      aria-hidden="true"
      >…</span
    >
    <div v-if="showButton" class="field-doc__toggle">
      <CdxButton
        v-if="style === 'icon'"
        weight="quiet"
        size="small"
        class="field-doc__icon"
        :aria-label="collapsed ? 'Show the full description' : 'Show less of the description'"
        :aria-expanded="!collapsed"
        @click="toggle"
      >
        <CdxIcon :icon="icon" size="small" />
      </CdxButton>
      <CdxButton
        v-else
        weight="quiet"
        :action="style === 'more' ? 'progressive' : 'default'"
        size="small"
        :class="{ 'field-doc__subtle': style === 'subtle' }"
        :aria-expanded="!collapsed"
        @click="toggle"
      >
        <CdxIcon v-if="style === 'more'" :icon="icon" />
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

.field-doc__toggle {
  display: flex;
  justify-content: flex-end;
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

/* Collapsed to no lines: only the button. */
.field-doc--collapsed:not(.field-doc--inline) .field-doc__toggle {
  justify-content: flex-start;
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
