<script setup lang="ts">
/**
 * The reference form (VE's citation dialog, `MWTemplateDialog` for one
 * template), with this request's design changes as switches:
 *
 * - options panel left (today) or right;
 * - options list: today (all listed, "Find field", "Hide unused"),
 *   A (unused hidden at first, "Show all"), B ("Current options" and
 *   "Show more options");
 * - required fields: "Field is required." in the description (today),
 *   "(required)" after the label, or "(optional)" after optional labels;
 * - a notice at the top for PDF results.
 *
 * Today's parts, checked in VisualEditor's code (see `wmde-prototyping`): the
 * template's description and the "Templates are user-generated…" line under
 * its name; field descriptions between label and input; descriptions over 3
 * lines show 1 line with "More".
 *
 * Props and events follow `referenceForm` in `engine/extensions.ts`.
 */
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { CdxButton, CdxCheckbox, CdxDialog, CdxField, CdxIcon, CdxMessage, CdxProgressBar, CdxSearchInput, CdxTextInput } from '@wikimedia/codex'
import { cdxIconClose, cdxIconPrevious, cdxIconPuzzle, cdxIconSettings, cdxIconSubtract } from '@wikimedia/codex-icons'

import { citationToolFor } from '@/components/visual-editor/engine/citoid'
import type { CitationValue } from '@/components/visual-editor/engine/extensions'
import { design, isChangeOn } from './design'
import { looksLikePdfResult } from './demo'
import { loadTemplateData, type TemplateInfo, type TemplateParam } from './templateData'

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

const isMobile = computed(() => props.skin === 'mobile')
const loading = ref(false)
const info = ref<TemplateInfo | null>(null)
const values = reactive<Record<string, string>>({})
/** Fields in the form (ticked options). */
const selected = ref<Set<string>>(new Set())
/** Values for parameters the template data doesn't know: kept, shown at the end. */
const extraNames = ref<string[]>([])
const showPdfNotice = ref(false)
/** Phone: the options panel, opened from "Options". */
const mobileOptions = ref(false)

const templateName = computed(() => props.citation?.template ?? '')
const anyFormChange = computed(
  () =>
    isChangeOn('form-notice') || isChangeOn('options-right') || isChangeOn('options-list') || isChangeOn('required-label'),
)
const title = computed(() => (anyFormChange.value ? 'Reference' : citationToolFor(templateName.value).label))

const params = computed<TemplateParam[]>(() => info.value?.params ?? [])
const byName = computed(() => new Map(params.value.map((p) => [p.name, p])))


const fields = computed(() => params.value.filter((p) => selected.value.has(p.name)))

function current(): CitationValue {
  const out: [string, string][] = []
  for (const f of fields.value) {
    const v = (values[f.name] ?? '').trim()
    if (v) out.push([f.name, v])
  }
  for (const name of extraNames.value) {
    const v = (values[name] ?? '').trim()
    if (v) out.push([name, v])
  }
  return { template: templateName.value, params: out }
}

function submit() {
  emit('submit', current())
}

/** "×": back to where the form came from; changes made here are discarded. */
function cancel() {
  emit('cancel')
}

const openModel = computed({
  get: () => props.open,
  set: (v: boolean) => {
    if (!v) cancel()
  },
})

// ── Fields ──────────────────────────────────────────────────────────────────

const fieldEls = new Map<string, HTMLElement>()
function setFieldEl(name: string, el: unknown) {
  const node = (el as { $el?: HTMLElement } | null)?.$el ?? (el as HTMLElement | null)
  if (node) fieldEls.set(name, node)
  else fieldEls.delete(name)
}

async function focusField(name: string) {
  if (!selected.value.has(name) && byName.value.has(name)) toggle(name, true)
  mobileOptions.value = false
  await nextTick()
  const el = fieldEls.get(name)
  if (!el) return
  el.scrollIntoView({ block: 'center', behavior: 'smooth' })
  el.querySelector<HTMLInputElement>('input, textarea')?.focus({ preventScroll: true })
}

/** Codex's label flag (it shows whenever the flag text is set). */
function labelFlag(p: TemplateParam): { optional: boolean; flag: string } {
  if (design.requiredLabel === 'required' && p.required) return { optional: true, flag: '(required)' }
  if (design.requiredLabel === 'optional' && !p.required) return { optional: true, flag: '(optional)' }
  return { optional: false, flag: '' }
}

function descriptionOf(p: TemplateParam): string {
  // Today VE adds "Field is required." to a required field's description.
  if (design.requiredLabel === 'today' && p.required) return [p.description, 'Field is required.'].filter(Boolean).join(' ')
  return p.description
}

/** Descriptions longer than 3 lines show 1 line, with "More" / "Less". */
const longDescriptions = reactive(new Set<string>())
const expanded = reactive(new Set<string>())
const descEls = new Map<string, HTMLElement>()
function setDescEl(name: string, el: unknown) {
  if (el) descEls.set(name, el as HTMLElement)
  else descEls.delete(name)
}

function measureDescriptions() {
  for (const [name, el] of descEls) {
    if (longDescriptions.has(name)) continue
    const lh = parseFloat(getComputedStyle(el).lineHeight) || 20
    if (el.scrollHeight > lh * 3 + 2) longDescriptions.add(name)
  }
}

watch([fields, () => design.requiredLabel], () => nextTick(measureDescriptions))

// ── Template description ────────────────────────────────────────────────────

const templatePageUrl = computed(() => `https://${props.host}/wiki/Template:${encodeURIComponent(templateName.value.replace(/ /g, '_'))}`)
const templateDescEl = ref<HTMLElement | null>(null)
const templateDescLong = ref(false)
const templateDescOpen = ref(false)
watch(info, () =>
  nextTick(() => {
    templateDescOpen.value = false
    const el = templateDescEl.value
    if (!el) return (templateDescLong.value = false)
    const lh = parseFloat(getComputedStyle(el).lineHeight) || 20
    templateDescLong.value = el.scrollHeight > lh * 3 + 2
  }),
)

// ── Notice (PDF results) ────────────────────────────────────────────────────

/** The notice's copy, with "title" and "website name" as links to those fields. */
const noticeParts = computed(() => {
  const text = design.copy.formNotice
  const parts: { text: string; field?: string }[] = []
  const targets: [string, string][] = [
    ['title', 'title'],
    ['website name', 'website'],
  ]
  let rest = text
  while (rest) {
    let best: { at: number; word: string; field: string } | null = null
    for (const [word, field] of targets) {
      if (parts.some((p) => p.field === field)) continue
      const at = rest.indexOf(word)
      if (at >= 0 && (!best || at < best.at)) best = { at, word, field }
    }
    if (!best) {
      parts.push({ text: rest })
      break
    }
    if (best.at) parts.push({ text: rest.slice(0, best.at) })
    parts.push({ text: best.word, field: best.field })
    rest = rest.slice(best.at + best.word.length)
  }
  return parts
})

// ── Options panel ───────────────────────────────────────────────────────────

/** Options at the last regroup: a ticked or unticked option stays in place until then. */
const group = ref<Set<string>>(new Set())
const touched = ref<Set<string>>(new Set())
const showUnused = ref(true)
const moreOpen = ref(false)
const findQuery = ref('')
const moreQuery = ref('')

function regroup() {
  group.value = new Set(selected.value)
  touched.value = new Set()
}

function toggle(name: string, on: boolean) {
  const next = new Set(selected.value)
  if (on) next.add(name)
  else next.delete(name)
  selected.value = next
  touched.value = new Set(touched.value).add(name)
  if (on) nextTick(() => focusField(name))
}

function matches(p: TemplateParam, q: string): boolean {
  const s = q.trim().toLowerCase()
  if (!s) return true
  return [p.name, p.label, p.description, ...p.aliases].some((t) => t.toLowerCase().includes(s))
}

/** Options people can add: deprecated ones only when already in use. */
const listable = computed(() => params.value.filter((p) => !p.deprecated || selected.value.has(p.name)))

/** Today and A: one list. */
const singleList = computed(() => {
  if (findQuery.value.trim()) return listable.value.filter((p) => matches(p, findQuery.value))
  if (showUnused.value) return listable.value
  return listable.value.filter((p) => group.value.has(p.name) || touched.value.has(p.name))
})

function toggleUnused() {
  showUnused.value = !showUnused.value
  regroup()
}

/** B: "Current options" and the unused ones under "Show more options". */
const currentList = computed(() =>
  listable.value.filter((p) => group.value.has(p.name) && matches(p, findQuery.value)),
)
const unusedList = computed(() =>
  listable.value.filter(
    (p) => !group.value.has(p.name) && matches(p, findQuery.value) && matches(p, moreQuery.value),
  ),
)
/** The search at the top searches all options; unused options that match open too. */
const unusedShown = computed(() => moreOpen.value || !!findQuery.value.trim())

function toggleMore() {
  moreOpen.value = !moreOpen.value
  moreQuery.value = ''
  regroup()
}

const showOptionsToggle = computed(() => listable.value.length >= 4)

watch(
  () => props.open,
  async (open) => {
    if (!open || !props.citation) return
    const { template, params: given } = props.citation
    for (const k of Object.keys(values)) delete values[k]
    for (const [k, v] of given) values[k] = v
    showPdfNotice.value = looksLikePdfResult(props.citation)
    mobileOptions.value = false
    expanded.clear()
    loading.value = true
    info.value = null
    const loaded = await loadTemplateData(props.host, template)
    if (!props.open) return
    info.value = loaded
    // Resolve aliases (e.g. `accessdate`) to the template's own names.
    const alias = new Map<string, string>()
    for (const p of loaded.params) for (const a of p.aliases) alias.set(a, p.name)
    for (const [k, v] of given) {
      const name = alias.get(k)
      if (name && !values[name]) {
        values[name] = v
        delete values[k]
      }
    }
    const known = new Set(loaded.params.map((p) => p.name))
    extraNames.value = Object.keys(values).filter((k) => !known.has(k) && !alias.has(k))
    // Selected at opening: required and suggested fields, and fields with a value.
    selected.value = new Set(
      loaded.params.filter((p) => p.required || p.suggested || (values[p.name] ?? '').trim()).map((p) => p.name),
    )
    loading.value = false
    regroup()
    showUnused.value = design.optionsList === 'today'
    moreOpen.value = false
    findQuery.value = ''
    moreQuery.value = ''
    nextTick(measureDescriptions)
  },
  { immediate: true },
)
</script>

<template>
  <CdxDialog
    v-model:open="openModel"
    class="testdemo-form"
    :class="{
      'testdemo-form--mobile': isMobile,
      'testdemo-form--options-right': design.optionsRight,
    }"
    :title="title"
  >
    <template #header>
      <div class="testdemo-form__head">
        <CdxButton
          class="testdemo-form__head-btn"
          weight="quiet"
          aria-label="Close"
          title="Close"
          @click="cancel"
        >
          <CdxIcon :icon="cdxIconClose" />
        </CdxButton>
        <div class="testdemo-form__title">
          {{ title }}
        </div>
        <CdxButton
          class="testdemo-form__primary"
          action="progressive"
          weight="primary"
          :disabled="loading"
          @click="submit"
        >
          {{ mode === 'edit' ? 'Apply changes' : 'Insert' }}
        </CdxButton>
      </div>
    </template>

    <CdxProgressBar
      v-if="loading"
      inline
      aria-label="Loading template"
    />
    <div
      v-else
      class="testdemo-form__layout"
    >
      <!-- Options panel -->
      <aside
        v-show="!isMobile || mobileOptions"
        class="testdemo-form__options"
        :class="{ 'testdemo-form__options--b': design.optionsList === 'b' }"
        aria-label="Options"
      >
        <CdxButton
          v-if="isMobile"
          class="testdemo-form__options-back"
          weight="quiet"
          @click="mobileOptions = false"
        >
          <CdxIcon :icon="cdxIconPrevious" /> Back to the form
        </CdxButton>

        <template v-if="design.optionsList !== 'b'">
          <CdxSearchInput
            v-model="findQuery"
            placeholder="Find field"
            aria-label="Find field"
          />
          <CdxButton
            v-if="showOptionsToggle && !findQuery.trim()"
            class="testdemo-form__options-toggle"
            action="progressive"
            weight="quiet"
            @click="toggleUnused"
          >
            {{ showUnused ? 'Hide unused' : 'Show all' }}
          </CdxButton>
          <div class="testdemo-form__option-list">
            <CdxCheckbox
              v-for="p in singleList"
              :key="p.name"
              :model-value="selected.has(p.name)"
              :disabled="p.required"
              @update:model-value="(v: boolean) => toggle(p.name, v)"
            >
              {{ p.label }}
            </CdxCheckbox>
            <p
              v-if="!singleList.length"
              class="testdemo-form__options-empty"
            >
              No matching fields
            </p>
          </div>
        </template>

        <template v-else>
          <CdxSearchInput
            v-model="findQuery"
            placeholder="Search all options"
            aria-label="Search all options"
          />
          <div
            v-if="currentList.length || !findQuery.trim()"
            class="testdemo-form__group-title"
          >
            Current options
          </div>
          <div class="testdemo-form__option-list">
            <CdxCheckbox
              v-for="p in currentList"
              :key="p.name"
              :model-value="selected.has(p.name)"
              :disabled="p.required"
              @update:model-value="(v: boolean) => toggle(p.name, v)"
            >
              {{ p.label }}
            </CdxCheckbox>
          </div>
          <CdxButton
            v-if="!findQuery.trim()"
            class="testdemo-form__options-toggle"
            action="progressive"
            weight="quiet"
            @click="toggleMore"
          >
            <CdxIcon
              v-if="moreOpen"
              :icon="cdxIconSubtract"
              size="small"
            />
            {{ moreOpen ? 'Hide unused options' : 'Show more options' }}
          </CdxButton>
          <template v-if="unusedShown">
            <CdxSearchInput
              v-if="moreOpen"
              v-model="moreQuery"
              placeholder="Search"
              aria-label="Search unused options"
            />
            <div class="testdemo-form__option-list">
              <CdxCheckbox
                v-for="p in unusedList"
                :key="p.name"
                :model-value="selected.has(p.name)"
                @update:model-value="(v: boolean) => toggle(p.name, v)"
              >
                {{ p.label }}
              </CdxCheckbox>
              <p
                v-if="!unusedList.length && !currentList.length"
                class="testdemo-form__options-empty"
              >
                No matching options
              </p>
            </div>
          </template>
        </template>
      </aside>

      <!-- Fields -->
      <div
        v-show="!isMobile || !mobileOptions"
        class="testdemo-form__main"
      >
        <div
          v-if="isMobile"
          class="testdemo-form__mobile-bar"
        >
          <CdxButton
            weight="quiet"
            @click="mobileOptions = true"
          >
            <CdxIcon :icon="cdxIconSettings" /> Options
          </CdxButton>
        </div>

        <CdxMessage
          v-if="design.formNotice && showPdfNotice"
          class="testdemo-form__notice"
          type="notice"
        >
          <template
            v-for="(part, i) in noticeParts"
            :key="i"
          >
            <a
              v-if="part.field"
              href="#"
              @click.prevent="focusField(part.field)"
            >{{ part.text }}</a>
            <template v-else>
              {{ part.text }}
            </template>
          </template>
        </CdxMessage>

        <div class="testdemo-form__template">
          <CdxIcon
            :icon="cdxIconPuzzle"
            size="small"
          />
          <span>{{ templateName }}</span>
        </div>
        <p
          v-if="info?.description"
          ref="templateDescEl"
          class="testdemo-form__template-desc"
          :class="{ 'testdemo-form__clamp': templateDescLong && !templateDescOpen }"
        >
          {{ info.description }}
        </p>
        <CdxButton
          v-if="templateDescLong"
          class="testdemo-form__more"
          weight="quiet"
          size="small"
          @click="templateDescOpen = !templateDescOpen"
        >
          {{ templateDescOpen ? 'Less' : 'More' }}
        </CdxButton>
        <p class="testdemo-form__template-note">
          Templates are user-generated and may lack complete descriptions. There might be additional information on
          this
          <a
            :href="templatePageUrl"
            target="_blank"
            rel="noopener"
          >template’s page</a>.
        </p>

        <CdxField
          v-for="p in fields"
          :key="p.name"
          :ref="(el: unknown) => setFieldEl(p.name, el)"
          class="testdemo-form__field"
          :optional="labelFlag(p).optional"
          :optional-flag="labelFlag(p).flag"
        >
          <template #label>
            {{ p.label }}
          </template>
          <template
            v-if="descriptionOf(p)"
            #description
          >
            <span
              :ref="(el: unknown) => setDescEl(p.name, el)"
              class="testdemo-form__desc"
              :class="{ 'testdemo-form__clamp': longDescriptions.has(p.name) && !expanded.has(p.name) }"
            >{{ descriptionOf(p) }}</span>
            <CdxButton
              v-if="longDescriptions.has(p.name)"
              class="testdemo-form__more"
              weight="quiet"
              size="small"
              @click="expanded.has(p.name) ? expanded.delete(p.name) : expanded.add(p.name)"
            >
              {{ expanded.has(p.name) ? 'Less' : 'More' }}
            </CdxButton>
          </template>
          <CdxTextInput v-model="values[p.name]" />
        </CdxField>

        <CdxField
          v-for="name in extraNames"
          :key="name"
          class="testdemo-form__field"
        >
          <template #label>
            {{ name }}
          </template>
          <CdxTextInput v-model="values[name]" />
        </CdxField>
      </div>
    </div>
  </CdxDialog>
</template>

<style>
/* Unscoped: CdxDialog teleports, and these size the dialog itself. */
.testdemo-form.cdx-dialog {
  width: calc(100vw - 64px);
  max-width: 1000px;
  height: min(86vh, 800px);
  max-height: none;
}

.testdemo-form .cdx-dialog__header {
  padding: 0;
}

.testdemo-form .cdx-dialog__body {
  padding: 0;
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.testdemo-form--mobile.cdx-dialog {
  width: 100vw;
  max-width: none;
  height: 100vh;
  max-height: none;
  border-radius: 0;
}
</style>

<style scoped>
/* VE's dialog head (OOUI), as today: close on the left, centred bold title, the primary action filling the height. */
.testdemo-form__head {
  display: grid;
  grid-template-columns: 44px 1fr auto;
  align-items: stretch;
  width: 100%;
  min-height: 42px;
  border-bottom: 1px solid var(--border-color-subtle, #c8ccd1);
}

.testdemo-form__head-btn {
  justify-self: center;
  align-self: center;
}

.testdemo-form__title {
  align-self: center;
  text-align: center;
  font-weight: var(--font-weight-bold, 700);
  font-size: var(--font-size-medium, 16px);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.testdemo-form__primary.cdx-button {
  min-height: 42px;
  border-radius: 0;
  padding-inline: 20px;
}

.testdemo-form__layout {
  display: flex;
  flex: 1;
  min-height: 0;
}

.testdemo-form--options-right .testdemo-form__layout {
  flex-direction: row-reverse;
}

.testdemo-form__options {
  box-sizing: border-box;
  flex: 0 0 240px;
  min-width: 0;
  overflow-y: auto;
  padding: var(--spacing-100, 16px);
  border-inline-end: 1px solid var(--border-color-subtle, #c8ccd1);
  display: flex;
  flex-direction: column;
  gap: var(--spacing-75, 12px);
}

.testdemo-form--options-right .testdemo-form__options {
  border-inline-end: 0;
  border-inline-start: 1px solid var(--border-color-subtle, #c8ccd1);
}

.testdemo-form--mobile .testdemo-form__options {
  flex: 1;
  border: 0;
}

.testdemo-form__options > * {
  flex-shrink: 0;
}

.testdemo-form__options :deep(.cdx-search-input),
.testdemo-form__options :deep(.cdx-text-input) {
  width: 100%;
  min-width: 0;
}

.testdemo-form__options-back,
.testdemo-form__options-toggle.cdx-button {
  align-self: flex-start;
}

.testdemo-form__options-toggle.cdx-button {
  padding-inline: 0;
  min-height: auto;
}

.testdemo-form__option-list {
  display: flex;
  flex-direction: column;
}

.testdemo-form__option-list :deep(.cdx-checkbox) {
  margin-bottom: var(--spacing-25, 4px);
}

.testdemo-form__group-title {
  font-weight: var(--font-weight-bold, 700);
}

.testdemo-form__options-empty {
  margin: 0;
  color: var(--color-subtle, #54595d);
}

.testdemo-form__main {
  flex: 1;
  min-width: 0;
  overflow-y: auto;
  padding: var(--spacing-150, 24px);
}

.testdemo-form--mobile .testdemo-form__main {
  padding: var(--spacing-100, 16px);
}

.testdemo-form__mobile-bar {
  display: flex;
  justify-content: flex-end;
  margin: calc(-1 * var(--spacing-50, 8px)) 0 var(--spacing-50, 8px);
}

.testdemo-form__notice {
  margin-bottom: var(--spacing-100, 16px);
}

.testdemo-form__template {
  display: flex;
  align-items: center;
  gap: var(--spacing-50, 8px);
  font-weight: var(--font-weight-bold, 700);
}

.testdemo-form__template-desc {
  margin: var(--spacing-75, 12px) 0 0;
}

.testdemo-form__template-note {
  margin: var(--spacing-75, 12px) 0 var(--spacing-150, 24px);
  color: var(--color-subtle, #54595d);
}

.testdemo-form__field {
  margin-top: var(--spacing-100, 16px);
}

.testdemo-form__desc {
  display: block;
}

.testdemo-form__clamp {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 1;
  line-clamp: 1;
  overflow: hidden;
}

.testdemo-form__more.cdx-button {
  padding-inline: 0;
  min-height: auto;
}
</style>
