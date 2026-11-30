<script setup lang="ts">
/**
 * The proposed reference form (replaces the editor's default citation form
 * through `referenceForm`):
 * - fields from the template's TemplateData, in its order, with descriptions
 *   as help text;
 * - an options panel, with grey rows on hover and a blue row for the field
 *   you're in. Design change "panelRight" puts it on the right (off: left);
 *   "smartOptions" shows the options in use with "Show more options" and a
 *   search scoped to unused options (off: one list of all options, with a
 *   search);
 * - design change "formNotice": for PDFs Citoid could only read the link of,
 *   a notice at the top whose [words] jump to fields.
 * "Insert" for a new citation, "Apply changes" when editing one. Closing it
 * keeps the changes (they're shown in the Citoid popup it came from).
 */
import { computed, nextTick, ref, watch } from 'vue'
import {
  CdxButton,
  CdxCheckbox,
  CdxDialog,
  CdxField,
  CdxIcon,
  CdxMessage,
  CdxSearchInput,
  CdxTextInput,
} from '@wikimedia/codex'
import { cdxIconAdd, cdxIconClose, cdxIconPuzzle, cdxIconSubtract } from '@wikimedia/codex-icons'

import type { CitationValue } from '@/components/visual-editor/engine/extensions'

import { activeNotice, design, noticeParts, pdfUrls } from './state'
import { templateInfo, type TemplateField } from './templateData'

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

const template = ref('')
const description = ref('')
const fields = ref<TemplateField[]>([])
const values = ref<Record<string, string>>({})
/** Values for parameters the template data doesn't list: kept as they are. */
const extras = ref<[string, string][]>([])
const inUse = ref<Set<string>>(new Set())
/** Ticked from the unused list: stay there until the search clears or the list closes. */
const placed = ref<Set<string>>(new Set())
const moreOpen = ref(false)
const query = ref('')
const selected = ref<string | null>(null)
const loading = ref(false)

const formScroll = ref<HTMLElement | null>(null)
const panelScroll = ref<HTMLElement | null>(null)

const isMobile = computed(() => props.skin === 'mobile')
const byKey = computed(() => new Map(fields.value.map((f) => [f.key, f])))
const url = computed(() => values.value.url ?? '')
const formNotice = computed(() => activeNotice('formNotice'))
const showNotice = computed(() => pdfUrls.has(url.value) && !!formNotice.value?.text.trim())
const parts = computed(() => noticeParts(formNotice.value?.text ?? ''))
const smart = computed(() => design.smartOptions.on)

/** "All options" list (smartOptions off): every option in template order, filtered by the search. */
const allQuery = ref('')
const allOptions = computed(() => {
  const q = allQuery.value.trim().toLowerCase()
  if (!q) return fields.value
  return fields.value.filter((f) =>
    [f.label, f.key, ...f.aliases].some((s) => s.toLowerCase().includes(q)),
  )
})

watch(
  () => props.open,
  async (open) => {
    if (!open || !props.citation) return
    const c = props.citation
    template.value = c.template
    loading.value = true
    moreOpen.value = false
    query.value = ''
    selected.value = null
    const info = await templateInfo(props.host, c.template)
    description.value = info.description
    fields.value = info.fields
    const keys = new Map<string, string>()
    for (const f of info.fields) {
      keys.set(f.key, f.key)
      for (const a of f.aliases) keys.set(a, f.key)
    }
    const v: Record<string, string> = {}
    const ex: [string, string][] = []
    for (const [k, val] of c.params) {
      const key = keys.get(k)
      if (key) v[key] = val
      else ex.push([k, val])
    }
    values.value = v
    extras.value = ex
    const use = new Set(
      info.fields.filter((f) => f.required || f.suggested || v[f.key]).map((f) => f.key),
    )
    inUse.value = use
    placed.value = new Set(use)
    loading.value = false
    await nextTick()
    formScroll.value?.scrollTo({ top: 0 })
    if (!isMobile.value)
      (formScroll.value?.querySelector('input') as HTMLInputElement | null)?.focus({
        preventScroll: true,
      })
  },
  { immediate: true },
)

/** Fields shown in the form: in use, in the template's order. */
const formFields = computed(() => fields.value.filter((f) => inUse.value.has(f.key)))
/** "Current options": placed fields. */
const current = computed(() => fields.value.filter((f) => placed.value.has(f.key)))

const unused = computed(() => {
  const q = query.value.trim().toLowerCase()
  return fields.value.filter((f) => {
    if (placed.value.has(f.key)) return false
    if (!q) return true
    return [f.label, f.key, ...f.aliases].some((s) => s.toLowerCase().includes(q))
  })
})

/** A search term that matches an option already in use: say where it is. */
const alreadyInUse = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return []
  return current.value.filter((f) =>
    [f.label, f.key, ...f.aliases].some((s) => s.toLowerCase().includes(q)),
  )
})

function regroup() {
  placed.value = new Set(inUse.value)
}

function toggleMore() {
  moreOpen.value = !moreOpen.value
  if (!moreOpen.value) {
    query.value = ''
    regroup()
  }
}

watch(query, (q) => {
  if (!q.trim()) regroup()
})

async function setInUse(key: string, on: boolean, from: 'current' | 'unused') {
  const next = new Set(inUse.value)
  if (on) next.add(key)
  else next.delete(key)
  inUse.value = next
  if (from === 'current' && !on) {
    // Unticked in "Current options": stays in place until regrouping.
  }
  if (on) {
    await nextTick()
    scrollFormTo(key, false)
  }
}

function scrollFormTo(key: string, focus: boolean) {
  const el = formScroll.value?.querySelector<HTMLElement>(`[data-field="${key}"]`)
  if (!el || !formScroll.value) return
  const box = formScroll.value.getBoundingClientRect()
  const r = el.getBoundingClientRect()
  if (r.top < box.top || r.bottom > box.bottom) formScroll.value.scrollTop += r.top - box.top - 24
  if (focus) {
    const input = el.querySelector('input')
    input?.focus({ preventScroll: true })
    input?.select()
  }
}

/** A [word] in the notice: add the field if needed, then go to it. */
async function jumpTo(key: string) {
  if (!byKey.value.has(key)) return
  if (!inUse.value.has(key)) {
    inUse.value = new Set([...inUse.value, key])
    placed.value = new Set([...placed.value, key])
  }
  await nextTick()
  scrollFormTo(key, true)
}

/** The row of the field you're in turns blue; the list scrolls only when it's out of view. */
function onFormFocus(key: string) {
  selected.value = key
  nextTick(() => {
    const row = panelScroll.value?.querySelector<HTMLElement>(`[data-option="${key}"]`)
    const box = panelScroll.value?.getBoundingClientRect()
    if (!row || !box) return
    const r = row.getBoundingClientRect()
    if (r.top < box.top || r.bottom > box.bottom) row.scrollIntoView({ block: 'nearest' })
  })
}

function result(): CitationValue {
  const params = formFields.value
    .map((f) => [f.key, (values.value[f.key] ?? '').trim()] as [string, string])
    .filter(([, v]) => v)
  return { template: template.value, params: [...params, ...extras.value] }
}

const openModel = computed({
  get: () => props.open,
  set: (v: boolean) => {
    if (!v) emit('cancel', result())
  },
})
</script>

<template>
  <CdxDialog
    v-model:open="openModel"
    class="ref-form"
    :class="{ 'ref-form--mobile': isMobile, 'ref-form--panel-left': !design.panelRight.on }"
    title="Reference"
    hide-title
  >
    <template #header>
      <div class="ref-form__head">
        <CdxButton weight="quiet" aria-label="Close" @click="emit('cancel', result())">
          <CdxIcon :icon="cdxIconClose" />
        </CdxButton>
        <div class="ref-form__title">Reference</div>
        <CdxButton
          action="progressive"
          weight="primary"
          class="ref-form__primary"
          @click="emit('submit', result())"
        >
          {{ mode === 'edit' ? 'Apply changes' : 'Insert' }}
        </CdxButton>
      </div>
    </template>

    <div class="ref-form__split">
      <div ref="formScroll" class="ref-form__fields">
        <CdxMessage
          v-if="showNotice && formNotice"
          :type="formNotice.type"
          class="ref-form__notice"
        >
          <template v-for="(p, i) in parts" :key="i">
            <a v-if="p.field" href="#" class="ref-form__jump" @click.prevent="jumpTo(p.field)">{{
              p.text
            }}</a>
            <strong v-else-if="p.bracket">{{ p.text }}</strong>
            <template v-else>{{ p.text }}</template>
          </template>
        </CdxMessage>

        <div class="ref-form__template">
          <div class="ref-form__template-name">
            <CdxIcon :icon="cdxIconPuzzle" size="small" />
            <span>{{ template }}</span>
          </div>
          <p v-if="description" class="ref-form__template-description">{{ description }}</p>
        </div>

        <p v-if="loading" class="ref-form__loading">Loading the template's fields…</p>

        <CdxField v-for="f in formFields" :key="f.key" :data-field="f.key" class="ref-form__field">
          <template #label>{{ f.label }}</template>
          <CdxTextInput v-model="values[f.key]" @focus="onFormFocus(f.key)" />
          <template v-if="f.description" #help-text>{{ f.description }}</template>
        </CdxField>
      </div>

      <div v-if="!smart" ref="panelScroll" class="ref-form__panel" aria-label="Template options">
        <CdxSearchInput
          v-model="allQuery"
          placeholder="Search options"
          aria-label="Search options"
        />
        <p v-if="allQuery.trim() && !allOptions.length" class="ref-form__hint" aria-live="polite">
          No options match
        </p>
        <ul class="ref-form__options">
          <li
            v-for="f in allOptions"
            :key="f.key"
            :data-option="f.key"
            class="ref-form__option"
            :class="{ 'ref-form__option--selected': selected === f.key }"
          >
            <CdxCheckbox
              :model-value="inUse.has(f.key)"
              :disabled="f.required"
              @update:model-value="(v: boolean) => setInUse(f.key, v, 'unused')"
            >
              {{ f.label }}
            </CdxCheckbox>
          </li>
        </ul>
      </div>

      <div v-else ref="panelScroll" class="ref-form__panel" aria-label="Template options">
        <h3 class="ref-form__panel-title">Current options</h3>
        <ul class="ref-form__options">
          <li
            v-for="f in current"
            :key="f.key"
            :data-option="f.key"
            class="ref-form__option"
            :class="{ 'ref-form__option--selected': selected === f.key }"
          >
            <CdxCheckbox
              :model-value="inUse.has(f.key)"
              :disabled="f.required"
              @update:model-value="(v: boolean) => setInUse(f.key, v, 'current')"
            >
              {{ f.label }}
            </CdxCheckbox>
          </li>
        </ul>

        <CdxButton
          weight="quiet"
          action="progressive"
          class="ref-form__more"
          :aria-expanded="moreOpen"
          @click="toggleMore"
        >
          <CdxIcon :icon="moreOpen ? cdxIconSubtract : cdxIconAdd" />
          {{ moreOpen ? 'Hide unused options' : 'Show more options' }}
        </CdxButton>

        <div v-if="moreOpen" class="ref-form__more-body">
          <CdxSearchInput
            v-model="query"
            placeholder="Search options"
            aria-label="Search unused options"
          />
          <p v-if="alreadyInUse.length" class="ref-form__hint" aria-live="polite">
            Already in Current options: {{ alreadyInUse.map((f) => f.label).join(', ') }}
          </p>
          <p v-else-if="query.trim() && !unused.length" class="ref-form__hint" aria-live="polite">
            No options match
          </p>
          <ul class="ref-form__options" aria-label="Unused options">
            <li
              v-for="f in unused"
              :key="f.key"
              :data-option="f.key"
              class="ref-form__option"
              :class="{ 'ref-form__option--selected': selected === f.key }"
            >
              <CdxCheckbox
                :model-value="inUse.has(f.key)"
                @update:model-value="(v: boolean) => setInUse(f.key, v, 'unused')"
              >
                {{ f.label }}
              </CdxCheckbox>
            </li>
          </ul>
        </div>
      </div>
    </div>
  </CdxDialog>
</template>

<style>
.ref-form.cdx-dialog {
  width: min(920px, calc(100vw - 48px));
  max-width: none;
  height: min(640px, calc(100vh - 48px));
  max-height: none;
}

.ref-form .cdx-dialog__header {
  padding: 0;
}

.ref-form .cdx-dialog__body {
  padding: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  flex: 1 1 auto;
}

.ref-form--mobile.cdx-dialog {
  width: 100vw;
  height: 100vh;
  border-radius: 0;
}
</style>

<style scoped>
.ref-form__head {
  display: flex;
  align-items: center;
  gap: var(--spacing-50, 8px);
  width: 100%;
  padding-inline-start: var(--spacing-50, 8px);
  border-bottom: 1px solid var(--border-color-subtle, #c8ccd1);
}

.ref-form__title {
  flex: 1;
  text-align: center;
  font-weight: var(--font-weight-bold, 700);
}

/* Like VE's dialog: the primary action fills the header's height. */
.ref-form__primary {
  align-self: stretch;
  border-radius: 0;
  padding-inline: var(--spacing-125, 20px);
}

.ref-form__split {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 250px;
  flex: 1 1 auto;
  min-height: 0;
}

.ref-form__fields,
.ref-form__panel {
  min-width: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.ref-form__fields {
  padding: var(--spacing-125, 20px) var(--spacing-150, 24px) var(--spacing-175, 28px);
  display: flex;
  flex-direction: column;
  gap: var(--spacing-125, 20px);
}

.ref-form__field {
  margin: 0;
}

.ref-form__notice .ref-form__jump {
  font-weight: var(--font-weight-bold, 700);
  text-decoration: underline;
}

.ref-form__template-name {
  display: flex;
  align-items: center;
  gap: var(--spacing-50, 8px);
  font-weight: var(--font-weight-bold, 700);
}

.ref-form__template-description,
.ref-form__loading {
  margin: var(--spacing-25, 4px) 0 0;
  color: var(--color-subtle, #54595d);
  font-size: var(--font-size-small, 14px);
}

.ref-form__panel {
  padding: var(--spacing-100, 16px) var(--spacing-75, 12px);
  border-inline-start: 1px solid var(--border-color-subtle, #c8ccd1);
  display: flex;
  flex-direction: column;
  gap: var(--spacing-50, 8px);
}

.ref-form__panel > * {
  flex-shrink: 0;
}

.ref-form__panel-title {
  margin: 0 6px;
  font-size: var(--font-size-medium, 16px);
}

.ref-form__options {
  list-style: none;
  margin: 0;
  padding: 0;
}

.ref-form__option {
  padding: 4px 6px;
  border-radius: var(--border-radius-base, 2px);
}

.ref-form__option :deep(.cdx-checkbox) {
  margin: 0;
}

.ref-form__option:hover {
  background: var(--background-color-interactive-subtle--hover, #eaecf0);
}

.ref-form__option--selected {
  background: var(--background-color-progressive-subtle, #f1f4fd);
}

.ref-form__option--selected:hover {
  background: var(--background-color-progressive-subtle--hover, #dce3f9);
}

.ref-form__more {
  align-self: flex-start;
}

.ref-form__more-body {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-50, 8px);
}

/* Codex inputs default to a 256px minimum; the panel is narrower. */
.ref-form__panel :deep(.cdx-search-input),
.ref-form__panel :deep(.cdx-text-input) {
  min-width: 0;
}

/* Design change "panelRight" off: the options panel on the left. */
.ref-form--panel-left .ref-form__split {
  grid-template-columns: 250px minmax(0, 1fr);
}

.ref-form--panel-left .ref-form__panel {
  order: -1;
  border-inline-start: 0;
  border-inline-end: 1px solid var(--border-color-subtle, #c8ccd1);
}

.ref-form__hint {
  margin: 2px 6px;
  color: var(--color-subtle, #54595d);
  font-size: var(--font-size-small, 14px);
}

/* Phone: the options panel sits under the fields. */
.ref-form--mobile .ref-form__split {
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr) auto;
}

.ref-form--mobile .ref-form__panel {
  border-inline-start: 0;
  border-top: 1px solid var(--border-color-subtle, #c8ccd1);
  max-height: 200px;
}

.ref-form--mobile .ref-form__fields {
  padding: var(--spacing-100, 16px);
}
</style>
