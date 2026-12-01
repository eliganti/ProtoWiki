<script setup lang="ts">
/**
 * A2: notice under a Citoid result that is only a PDF's link
 * (`source: ["pdf-mvp"]`), with a button that opens the reference form.
 * The button sits inside the message, under its text (as in the request).
 */
import { computed } from 'vue'
import { CdxButton, CdxMessage } from '@wikimedia/codex'

import type { CitoidResultInfo } from '@/components/visual-editor/engine/extensions'
import { design } from './design'

const props = defineProps<{ result: CitoidResultInfo }>()
const emit = defineEmits<{ edit: [] }>()

const show = computed(() => design.pdfNotice && props.result.source.includes('pdf-mvp'))
</script>

<template>
  <CdxMessage
    v-if="show"
    class="testdemo-pdf-notice"
    type="notice"
  >
    <p class="testdemo-pdf-notice__text">
      {{ design.copy.pdfNotice }}
    </p>
    <CdxButton
      class="testdemo-pdf-notice__button"
      data-testdemo="edit-reference"
      @click="emit('edit')"
    >
      {{ design.copy.pdfButton }}
    </CdxButton>
  </CdxMessage>
</template>

<style scoped>
.testdemo-pdf-notice {
  /* Full width of the popup, as in screen A2 (the result has 16px side padding). */
  margin: var(--spacing-75, 12px) -16px -0.5em;
  border-radius: 0;
  border-inline: 0;
  border-bottom: 0;
}

.testdemo-pdf-notice__text {
  margin: 0;
}

.testdemo-pdf-notice__button {
  margin-top: var(--spacing-75, 12px);
}
</style>
