<script setup lang="ts">
/**
 * Design change "refPreview": the reference as it will look if it's inserted
 * now, with the citation template's error messages (see preview.ts).
 */
defineProps<{ html: string; state: 'idle' | 'loading' | 'error' }>()
</script>

<template>
  <section class="ref-preview" aria-label="Preview">
    <h3 class="ref-preview__title">Preview</h3>
    <p v-if="state === 'error' && !html" class="ref-preview__note">
      The preview isn't available right now.
    </p>
    <p v-else-if="!html" class="ref-preview__note">Loading the preview…</p>
    <!-- eslint-disable-next-line vue/no-v-html -->
    <div
      v-else
      class="ref-preview__body mw-parser-output"
      :class="{ 'ref-preview__body--loading': state === 'loading' }"
      v-html="html"
    />
  </section>
</template>

<style scoped>
.ref-preview {
  flex-shrink: 0;
  max-height: 40%;
  overflow-y: auto;
  padding: var(--spacing-75, 12px) var(--spacing-100, 16px);
  border-top: 1px solid var(--border-color-subtle, #c8ccd1);
  background: var(--background-color-neutral-subtle, #f8f9fa);
}

.ref-preview__title {
  margin: 0 0 var(--spacing-25, 4px);
  font-size: var(--font-size-small, 14px);
  font-weight: var(--font-weight-bold, 700);
  color: var(--color-subtle, #54595d);
}

.ref-preview__body,
.ref-preview__note {
  margin: 0;
  font-size: var(--font-size-small, 14px);
  line-height: var(--line-height-small, 22px);
  overflow-wrap: anywhere;
}

.ref-preview__note {
  color: var(--color-subtle, #54595d);
}

.ref-preview__body--loading {
  opacity: 0.6;
}
</style>
