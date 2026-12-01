<script setup lang="ts">
/**
 * Citation form (stand-in for VE's `MWCitationDialog`): the template's
 * required and suggested fields, plus any field the citation already has.
 * "Insert" for a new citation, "Apply changes" when editing one. A prototype
 * can replace it through `referenceForm` (see `engine/extensions.ts`).
 */
import { computed, ref, watch } from 'vue'
import { CdxDialog, CdxField, CdxProgressBar, CdxTextInput } from '@wikimedia/codex'

import { fetchTemplateData } from './engine/api'
import { citationToolFor } from './engine/citoid'
import type { CitationValue } from './engine/extensions'

const props = defineProps<{
  open: boolean
  mode: 'insert' | 'edit'
  citation: CitationValue | null
  host: string
  pageTitle: string
  skin: 'desktop' | 'mobile'
}>()

const emit = defineEmits<{
  submit: [citation: CitationValue]
  cancel: [citation?: CitationValue]
}>()

const fields = ref<{ name: string; label: string; required: boolean }[]>([])
const values = ref<Record<string, string>>({})
const loading = ref(false)

const title = computed(() => citationToolFor(props.citation?.template ?? '').label)

watch(
  () => props.open,
  async (open) => {
    if (!open || !props.citation) return
    const { template, params } = props.citation
    values.value = Object.fromEntries(params)
    fields.value = params.map(([name]) => ({ name, label: name, required: false }))
    loading.value = true
    const specs = await fetchTemplateData(props.host, [`Template:${template}`])
    const spec = specs.get(`Template:${template}`) ?? {}
    const has = new Set(params.map(([name]) => name))
    const list = Object.entries(spec)
      .filter(([name, p]: [string, any]) => p?.required || p?.suggested || has.has(name))
      .map(([name, p]: [string, any]) => ({
        name,
        label: (typeof p.label === 'string' ? p.label : p.label?.en) ?? name,
        required: !!p.required,
      }))
    // Values for fields the template data doesn't list stay at the end.
    for (const [name] of params)
      if (!list.some((f) => f.name === name)) list.push({ name, label: name, required: false })
    if (list.length) fields.value = list
    loading.value = false
  },
  { immediate: true },
)

function current(): CitationValue {
  const params = fields.value
    .map((f) => [f.name, (values.value[f.name] ?? '').trim()] as [string, string])
    .filter(([, v]) => v)
  return { template: props.citation?.template ?? '', params }
}

const openModel = computed({
  get: () => props.open,
  set: (v: boolean) => {
    if (!v) emit('cancel', current())
  },
})
</script>

<template>
  <CdxDialog
    v-model:open="openModel"
    class="ve-reference-form"
    :class="{ 've-reference-form--mobile': skin === 'mobile' }"
    :title="title"
    use-close-button
    :primary-action="{
      label: mode === 'edit' ? 'Apply changes' : 'Insert',
      actionType: 'progressive',
    }"
    @primary="emit('submit', current())"
  >
    <CdxProgressBar v-if="loading" inline aria-label="Loading template" />
    <div class="ve-reference-form__fields">
      <CdxField v-for="f in fields" :key="f.name">
        <template #label>{{ f.label }}</template>
        <CdxTextInput v-model="values[f.name]" />
      </CdxField>
    </div>
  </CdxDialog>
</template>

<style>
.ve-reference-form.cdx-dialog {
  max-width: 640px;
}

.ve-reference-form--mobile.cdx-dialog {
  width: 100vw;
  max-width: none;
  height: 100vh;
  max-height: none;
  border-radius: 0;
}

.ve-reference-form__fields {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-100, 16px);
}
</style>
