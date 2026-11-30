<script setup lang="ts">
/**
 * A field's description, collapsed when it's long, as VE's template dialog
 * does (`ve.ui.MWExpandableContentElement`): today, a description longer than
 * 3 lines shows 1 line with a "More" button. Design change "collapseDesc":
 * longer than N lines shows N lines (0 to 4; with 0, only the button shows).
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { CdxButton, CdxIcon } from '@wikimedia/codex'
import { cdxIconCollapse, cdxIconExpand } from '@wikimedia/codex-icons'

import { collapseRule } from './state'

const props = defineProps<{ paragraphs: string[] }>()

const textEl = ref<HTMLElement | null>(null)
const lines = ref(0)
const lineHeight = ref(22)
const expanded = ref(false)

const rule = computed(() => collapseRule())
const collapsible = computed(() => lines.value > rule.value.over)
const collapsed = computed(() => collapsible.value && !expanded.value)
const label = computed(() => {
  if (rule.value.show === 0) return collapsed.value ? 'Show description' : 'Hide description'
  return collapsed.value ? 'More' : 'Less'
})

function measure() {
  const el = textEl.value
  if (!el) return
  const lh = parseFloat(getComputedStyle(el).lineHeight) || 22
  lineHeight.value = lh
  // scrollHeight is the full height, also while collapsed.
  lines.value = Math.round(el.scrollHeight / lh)
}

let observer: ResizeObserver | null = null
onMounted(() => {
  measure()
  observer = new ResizeObserver(measure)
  if (textEl.value) observer.observe(textEl.value)
})
onBeforeUnmount(() => observer?.disconnect())
watch(
  () => props.paragraphs.join('\n'),
  () => requestAnimationFrame(measure),
)
</script>

<template>
  <div
    class="field-doc"
    :class="{
      'field-doc--collapsed': collapsed,
      'field-doc--inline-toggle': collapsed && rule.show > 0,
    }"
  >
    <div
      ref="textEl"
      class="field-doc__text"
      :style="collapsed ? { maxHeight: `${rule.show * lineHeight}px` } : undefined"
    >
      <p v-for="(p, i) in paragraphs" :key="i">{{ p }}</p>
    </div>
    <div v-if="collapsible" class="field-doc__toggle">
      <CdxButton
        weight="quiet"
        action="progressive"
        size="small"
        :aria-expanded="!collapsed"
        @click="expanded = !expanded"
      >
        <CdxIcon :icon="collapsed ? cdxIconExpand : cdxIconCollapse" />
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

.field-doc__text p {
  margin: 0;
}

.field-doc__toggle {
  display: flex;
  justify-content: flex-end;
}

/* Collapsed to some lines: the button sits at the end of the last line, over a fade (as in VE). */
.field-doc--inline-toggle .field-doc__toggle {
  position: absolute;
  right: 0;
  bottom: 0;
  padding-left: 48px;
  background: linear-gradient(to right, transparent, var(--background-color-base, #fff) 40px);
}

/* Collapsed to no lines: only the button. */
.field-doc--collapsed:not(.field-doc--inline-toggle) .field-doc__toggle {
  justify-content: flex-start;
}

.field-doc__toggle :deep(.cdx-button) {
  margin-inline: -6px;
}
</style>
