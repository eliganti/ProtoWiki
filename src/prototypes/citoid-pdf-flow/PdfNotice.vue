<script setup lang="ts">
/**
 * Under a Citoid result: the notice for PDFs Citoid could only read the link
 * of (`source: ["pdf-mvp"]`), with a button that opens the reference form.
 * Hidden for experienced editors when the team switched that off.
 */
import { computed, watchEffect } from 'vue'
import { CdxButton, CdxMessage } from '@wikimedia/codex'

import type { CitoidResultInfo } from '@/components/visual-editor/engine/extensions'
import { useEffectiveEditorEditCount } from '@/composables/useEffectiveEditorEditCount'
import { editorIsExperienced } from '@/config'

import { copy, pdfUrls, plainNotice, settings } from './state'

const props = defineProps<{ result: CitoidResultInfo }>()
const emit = defineEmits<{ edit: [] }>()

const { editCount } = useEffectiveEditorEditCount()

const isPdf = computed(() => props.result.source.includes('pdf-mvp'))
const url = computed(() => props.result.params.find(([k]) => k === 'url')?.[1] ?? '')
const show = computed(
  () =>
    isPdf.value &&
    (settings.noticeForExperienced || !editorIsExperienced(editCount.value)) &&
    !!(copy.popup.trim() || copy.button.trim()),
)

watchEffect(() => {
  if (isPdf.value && url.value) pdfUrls.add(url.value)
})
</script>

<template>
  <CdxMessage v-if="show" :type="copy.popupType" class="pdf-notice">
    <p v-if="copy.popup.trim()" class="pdf-notice__text">{{ plainNotice(copy.popup) }}</p>
    <CdxButton v-if="copy.button.trim()" @click="emit('edit')">{{ copy.button }}</CdxButton>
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
