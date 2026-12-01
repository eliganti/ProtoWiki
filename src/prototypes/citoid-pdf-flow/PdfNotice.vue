<script setup lang="ts">
/**
 * Design change "popupNotice": under a Citoid result for a PDF it could only
 * read the link of (`source: ["pdf-mvp"]`), a notice with a button that opens
 * the reference form. Hidden for experienced editors when that's switched off.
 */
import { computed, watch, watchEffect } from 'vue'
import { CdxButton, CdxMessage } from '@wikimedia/codex'

import type { CitoidResultInfo } from '@/components/visual-editor/engine/extensions'
import { useEffectiveEditorEditCount } from '@/composables/useEffectiveEditorEditCount'
import { editorIsExperienced } from '@/config'

import { presenting } from './present'
import { activeNotice, pdfUrls, plainNotice, settings } from './state'

const props = defineProps<{ result: CitoidResultInfo }>()
const emit = defineEmits<{ edit: [] }>()

const { editCount } = useEffectiveEditorEditCount()

const isPdf = computed(() => props.result.source.includes('pdf-mvp'))
const url = computed(() => props.result.params.find(([k]) => k === 'url')?.[1] ?? '')
const notice = computed(() => activeNotice('popupNotice'))
const show = computed(
  () =>
    isPdf.value &&
    !!notice.value &&
    (settings.noticeForExperienced || !editorIsExperienced(editCount.value)) &&
    !!(notice.value.text.trim() || notice.value.button?.trim()),
)

watchEffect(() => {
  if (isPdf.value && url.value) pdfUrls.add(url.value)
})

/** A "Show" button in the design panel asks for the reference form (also when the notice is off). */
watch(
  () => presenting.requestEdit,
  () => {
    if (isPdf.value) emit('edit')
  },
)
</script>

<template>
  <CdxMessage v-if="show && notice" :type="notice.type" class="pdf-notice">
    <p v-if="notice.text.trim()" class="pdf-notice__text">{{ plainNotice(notice.text) }}</p>
    <CdxButton v-if="notice.button?.trim()" @click="emit('edit')">{{ notice.button }}</CdxButton>
  </CdxMessage>
</template>

<style scoped>
/* Full width under the result, as in the Figma frames. */
.pdf-notice {
  margin: var(--spacing-75, 12px) calc(-1 * var(--spacing-100, 16px)) -0.5em;
  border-left: 0;
  border-right: 0;
  border-bottom: 0;
  border-radius: 0;
}

.pdf-notice__text {
  margin: 0 0 var(--spacing-50, 8px);
}
</style>
