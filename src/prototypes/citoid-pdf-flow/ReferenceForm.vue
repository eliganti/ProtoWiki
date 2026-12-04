<script setup lang="ts">
/**
 * The proposed reference form (replaces the editor's default citation form
 * through `referenceForm`):
 * - fields from the template's TemplateData, in its order;
 * - an options panel, with grey rows on hover and a blue row for the field
 *   you're in.
 * Each design change (see CHANGES in state.ts) is switchable; off is today's
 * template dialog unless its `today` says otherwise:
 * - "panelRight": the options panel on the right (today: left);
 * - "hideUnused": "Current options" with "Show more options", or today's list
 *   with unused options hidden at first (today: all listed, "Hide unused");
 * - "searchAll": the search at the top of the options panel (today: shown);
 * - "markRequired": "(required)" or "(optional)" after labels (today: "Field
 *   is required." in the description);
 * - "descBelow": descriptions under the input (today: above it);
 * - "hideTemplateDesc": the template description behind an info button, a
 *   "Show description" button or an accordion (today: shown);
 * - "collapseDesc": long descriptions collapse after N lines (today: longer
 *   than 3 lines show 1), see FieldDoc.vue;
 * - "formNotice": for PDFs Citoid could only read the link of, a notice at
 *   the top whose [words] jump to fields.
 * "Insert" for a new citation, "Apply changes" when editing one. Closing it
 * keeps the changes (they're shown in the Citoid popup it came from).
 *
 * `kind: 'template'` opens any template (templateTry.ts), with VisualEditor's
 * title ("Insert: X" / "Edit: X") and its messages for templates without
 * TemplateData, without a description, without parameters, or that don't
 * exist. Parameters already in the template show even when they're empty.
 */
import { computed, nextTick, ref, watch } from 'vue'
import {
  CdxButton,
  CdxCheckbox,
  CdxDialog,
  CdxIcon,
  CdxLabel,
  CdxMessage,
  CdxPopover,
  CdxSearchInput,
  CdxTextInput,
} from '@wikimedia/codex'
import {
  cdxIconAdd,
  cdxIconClose,
  cdxIconInfo,
  cdxIconPuzzle,
  cdxIconSubtract,
} from '@wikimedia/codex-icons'

import type { CitationValue } from '@/components/visual-editor/engine/extensions'

import { citationWikitext } from '@/components/visual-editor/engine/citoid'

import FieldDoc from './FieldDoc.vue'
import { previewCitation } from './preview'
import { templatePageUrl } from './templateData'
import RefPreview from './RefPreview.vue'
import { activeNotice, design, noticeParts, pdfUrls, revealStyle, versionOf } from './state'
import TemplateDoc from './TemplateDoc.vue'
import { templateInfo, type TemplateField } from './templateData'

const props = defineProps<{
  open: boolean
  mode: 'insert' | 'edit'
  citation: CitationValue | null
  host: string
  pageTitle: string
  skin: 'desktop' | 'mobile'
  /** A reference (default), or any template. */
  kind?: 'reference' | 'template'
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
/** The template has no TemplateData; its parameters were generated from its code. */
const noTemplateData = ref(false)
/** The template doesn't exist on this wiki. */
const missing = ref(false)
/** The wiki couldn't be reached. */
const unavailable = ref(false)
const isTemplate = computed(() => props.kind === 'template')
/** VisualEditor's titles: "Insert: Cite web" / "Edit: Cite web" for a template. */
const title = computed(() =>
  isTemplate.value
    ? `${props.mode === 'edit' ? 'Edit' : 'Insert'}: ${template.value}`
    : 'Reference',
)
const pageHref = computed(() => templatePageUrl(props.host, template.value))

const formScroll = ref<HTMLElement | null>(null)
const panelScroll = ref<HTMLElement | null>(null)

const isMobile = computed(() => props.skin === 'mobile')
const byKey = computed(() => new Map(fields.value.map((f) => [f.key, f])))
const url = computed(() => values.value.url ?? '')
const formNotice = computed(() => activeNotice('formNotice'))
const showNotice = computed(() => pdfUrls.has(url.value) && !!formNotice.value?.text.trim())
const parts = computed(() => noticeParts(formNotice.value?.text ?? ''))

/** "hideUnused": 'smart' (Current options), 'collapsed' (today's list, hidden at first) or 'off' (today). */
const unusedMode = computed(() => versionOf('hideUnused') ?? 'off')
const smart = computed(() => unusedMode.value === 'smart')
const searchAll = computed(() => design.searchAll.on)
const q = computed(() => query.value.trim().toLowerCase())
/** Searching from the search at the top of the panel. */
const searchingAll = computed(() => searchAll.value && !!q.value)
const mark = computed(() => versionOf('markRequired'))
const below = computed(() => design.descBelow.on)
const templateDesc = computed(() => versionOf('hideTemplateDesc'))

/**
 * Hidden descriptions. "revealStyle" (when on) is one way for the template
 * and the fields; else the template follows "hideTemplateDesc" and the fields
 * "collapseDesc". Open state per field key; TEMPLATE for the template's.
 */
const TEMPLATE = '#template'
const reveal = computed(() => revealStyle())
const docOpen = ref<Record<string, boolean>>({})
const docCollapsible = ref<Record<string, boolean>>({})
const docPopover = ref<{ key: string; anchor: HTMLElement } | null>(null)
const labelInfo = computed(() => reveal.value === 'info' || reveal.value === 'popover')

function toggleDoc(key: string) {
  docOpen.value = { ...docOpen.value, [key]: !docOpen.value[key] }
}
function setCollapsible(key: string, value: boolean) {
  if (docCollapsible.value[key] !== value)
    docCollapsible.value = { ...docCollapsible.value, [key]: value }
}
/** Does this (i) open a popover (else it opens the description in place)? */
function infoIsPopover(_key: string) {
  return reveal.value === 'popover'
}
function onInfo(key: string, event: MouseEvent) {
  if (!infoIsPopover(key)) return toggleDoc(key)
  const anchor = event.currentTarget as HTMLElement
  docPopover.value = docPopover.value?.key === key ? null : { key, anchor }
}
function isInfoOpen(key: string) {
  return infoIsPopover(key) ? docPopover.value?.key === key : !!docOpen.value[key]
}

/**
 * How the template description shows: as today, or hidden ("hideTemplateDesc")
 * and opened the same way as the fields' descriptions ("revealStyle"; while
 * that's off, today's "More").
 */
const tplMode = computed(() => {
  if (!description.value || !templateDesc.value) return 'shown'
  return reveal.value === 'popover' ? 'popover' : 'doc'
})
/** Lines of the template description that show: none for buttons and links, the first line otherwise. */
const tplShow = computed(() =>
  reveal.value === 'info' || reveal.value === 'popover' || reveal.value === 'link' ? 0 : 1,
)
const tplInfo = computed(
  () => tplMode.value === 'popover' || (tplMode.value === 'doc' && reveal.value === 'info'),
)

/** Today's options list: "Hide unused" hides the options not in use; "Show all" shows them again. */
const hidingUnused = ref(false)

function matches(f: TemplateField, text: string, withDescription = false) {
  const names = [f.label, f.key, ...f.aliases]
  if (withDescription) names.push(f.description)
  return names.some((s) => s.toLowerCase().includes(text))
}

/** Today's list (VE searches names, aliases, labels and descriptions). */
const listOptions = computed(() => {
  if (searchingAll.value) return fields.value.filter((f) => matches(f, q.value, true))
  if (hidingUnused.value) return fields.value.filter((f) => placed.value.has(f.key))
  return fields.value
})
const hasUnused = computed(() => fields.value.some((f) => !inUse.value.has(f.key)))

function toggleHiding() {
  hidingUnused.value = !hidingUnused.value
  regroup()
}

/** A field's description, as today's dialog shows it: plus "Field is required." unless labels mark it. */
function docFor(f: TemplateField): string[] {
  const out: string[] = []
  if (f.description) out.push(f.description)
  if (f.required && !mark.value) out.push('Field is required.')
  return out
}

/** "(required)" or "(optional)" after the label, shown with Codex's optional flag. */
function flagFor(f: TemplateField): string | undefined {
  if (mark.value === 'required' && f.required) return '(required)'
  if (mark.value === 'optional' && !f.required) return '(optional)'
  return undefined
}

function resetPanel() {
  query.value = ''
  moreOpen.value = false
  hidingUnused.value = unusedMode.value === 'collapsed'
  regroup()
}
watch(unusedMode, resetPanel)
watch(searchAll, () => (query.value = ''))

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
    docOpen.value = {}
    docPopover.value = null
    hidingUnused.value = unusedMode.value === 'collapsed'
    const info = await templateInfo(props.host, c.template)
    description.value = info.description
    fields.value = info.fields
    noTemplateData.value = !!info.noTemplateData
    missing.value = !!info.missing
    unavailable.value = !!info.unavailable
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
    // As VE: required and suggested fields, and every parameter already in the template (also empty ones).
    const use = new Set(
      info.fields.filter((f) => f.required || f.suggested || f.key in v).map((f) => f.key),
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
/** "Current options": placed fields (while searching from the top, the ones that match). */
const current = computed(() =>
  fields.value.filter(
    (f) => placed.value.has(f.key) && (!searchingAll.value || matches(f, q.value)),
  ),
)

const unused = computed(() =>
  fields.value.filter((f) => !placed.value.has(f.key) && (!q.value || matches(f, q.value))),
)
/** Searching from the top opens the unused options too. */
const showMore = computed(() => moreOpen.value || searchingAll.value)

/** The search under "Show more options" matches an option already in use: say where it is. */
const alreadyInUse = computed(() => {
  if (!q.value || searchAll.value) return []
  return fields.value.filter((f) => placed.value.has(f.key) && matches(f, q.value))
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

/** The field whose input has focus ("collapseDesc" can open its description). */
const focusedKey = ref<string | null>(null)

function onFormBlur(key: string) {
  if (focusedKey.value === key) focusedKey.value = null
}

/** The row of the field you're in turns blue; the list scrolls only when it's out of view. */
function onFormFocus(key: string) {
  selected.value = key
  focusedKey.value = key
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

/** "refPreview": the reference as it will look, rendered by the wiki while you type. */
const previewMode = computed(() => versionOf('refPreview'))
const previewHtml = ref('')
const previewState = ref<'idle' | 'loading' | 'error'>('idle')
const previewWikitext = computed(() =>
  props.open && template.value && !loading.value
    ? citationWikitext(template.value, result().params)
    : '',
)
let previewTimer: ReturnType<typeof setTimeout> | undefined
let previewController: AbortController | null = null
watch(
  [previewWikitext, previewMode],
  ([wikitext, mode]) => {
    clearTimeout(previewTimer)
    previewController?.abort()
    if (!mode || !wikitext) return
    previewState.value = 'loading'
    previewTimer = setTimeout(
      async () => {
        const controller = new AbortController()
        previewController = controller
        try {
          const html = await previewCitation(
            props.host,
            props.pageTitle,
            wikitext,
            controller.signal,
            !isTemplate.value,
          )
          if (previewController === controller) {
            previewHtml.value = html
            previewState.value = 'idle'
          }
        } catch {
          if (previewController === controller && !controller.signal.aborted)
            previewState.value = 'error'
        }
      },
      previewHtml.value ? 500 : 0,
    )
  },
  { immediate: true },
)
watch(
  () => props.open,
  (open) => {
    if (!open) previewHtml.value = ''
  },
)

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
    :title="title"
    hide-title
  >
    <template #header>
      <div class="ref-form__head">
        <CdxButton weight="quiet" aria-label="Close" @click="emit('cancel', result())">
          <CdxIcon :icon="cdxIconClose" />
        </CdxButton>
        <div class="ref-form__title">{{ title }}</div>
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
      <div class="ref-form__main">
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
              <!-- "revealStyle" (i): a popover, or the description under the name. -->
              <CdxButton
                v-if="tplInfo"
                weight="quiet"
                size="small"
                class="ref-form__template-info"
                :aria-label="`About ${template}`"
                :aria-expanded="isInfoOpen(TEMPLATE)"
                @click="onInfo(TEMPLATE, $event)"
              >
                <CdxIcon :icon="cdxIconInfo" />
              </CdxButton>
            </div>

            <!-- Today: shown. -->
            <div v-if="tplMode === 'shown'" class="ref-form__template-doc">
              <TemplateDoc :description="description" :template="template" :host="host" />
            </div>

            <!-- "hideTemplateDesc": hidden or cut to its first line, opened as "revealStyle" says. -->
            <FieldDoc
              v-else-if="tplMode === 'doc'"
              :over="tplShow"
              :show="tplShow"
              ignore-focus
              :open="!!docOpen[TEMPLATE]"
              class="ref-form__template-doc"
              @toggle="toggleDoc(TEMPLATE)"
              @collapsible="(v: boolean) => setCollapsible(TEMPLATE, v)"
            >
              <TemplateDoc :description="description" :template="template" :host="host" />
            </FieldDoc>

            <!-- VisualEditor's messages (visualeditor-dialog-transclusion-…). -->
            <CdxMessage v-if="noTemplateData" type="warning" class="ref-form__template-message">
              This template is missing
              <a
                href="https://www.mediawiki.org/wiki/Special:MyLanguage/Help:VisualEditor/User_guide#Template_parameters"
                target="_blank"
                rel="noopener"
                >TemplateData</a
              >, and its parameters have been
              <a
                href="https://www.mediawiki.org/wiki/Special:MyLanguage/Help:VisualEditor/User_guide#Autogenerated_parameters"
                target="_blank"
                rel="noopener"
                >autogenerated</a
              >. As a result the template and its parameters lack descriptions. There might be
              additional information on the
              <a :href="pageHref" target="_blank" rel="noopener">template's page</a>.
            </CdxMessage>
            <CdxMessage v-if="missing" type="error" class="ref-form__template-message">
              This template doesn't exist.
            </CdxMessage>
            <CdxMessage v-else-if="unavailable" type="error" class="ref-form__template-message">
              The template's fields couldn't be loaded from {{ host }}. Close the form and try
              again.
            </CdxMessage>
            <p v-else-if="!loading && !fields.length && !noTemplateData" class="ref-form__loading">
              This template has no documented parameters and may be intended for use without them.
            </p>
          </div>

          <!-- One popover for every (i) that opens a description in a popover. -->
          <CdxPopover
            v-if="docPopover"
            :open="true"
            :anchor="docPopover.anchor"
            placement="bottom-start"
            :title="
              docPopover.key === TEMPLATE ? template : (byKey.get(docPopover.key)?.label ?? '')
            "
            use-close-button
            class="ref-form__doc-popover"
            @update:open="(v: boolean) => !v && (docPopover = null)"
          >
            <div class="ref-form__template-doc">
              <TemplateDoc
                v-if="docPopover.key === TEMPLATE"
                :description="description"
                :template="template"
                :host="host"
              />
              <template v-else>
                <p
                  v-for="(d, i) in docFor(byKey.get(docPopover.key)!)"
                  :key="i"
                  class="template-doc"
                >
                  {{ d }}
                </p>
              </template>
            </div>
          </CdxPopover>

          <p v-if="loading" class="ref-form__loading">Loading the template's fields…</p>

          <div v-for="f in formFields" :key="f.key" :data-field="f.key" class="ref-form__field">
            <div class="ref-form__label-row">
              <CdxLabel
                :input-id="`ref-form-${f.key}`"
                :optional="!!flagFor(f)"
                :optional-flag="flagFor(f)"
              >
                {{ f.label }}
              </CdxLabel>
              <!-- "revealStyle" info / popover: an (i) next to the label when part is hidden. -->
              <CdxButton
                v-if="labelInfo && docFor(f).length && docCollapsible[f.key]"
                weight="quiet"
                size="small"
                class="ref-form__label-info"
                :aria-label="`About ${f.label}`"
                :aria-expanded="isInfoOpen(f.key)"
                @click="onInfo(f.key, $event)"
              >
                <CdxIcon :icon="cdxIconInfo" size="small" />
              </CdxButton>
            </div>
            <FieldDoc
              v-if="!below && docFor(f).length"
              :id="`ref-form-${f.key}-doc`"
              class="ref-form__doc ref-form__doc--above"
              :open="!!docOpen[f.key]"
              :focused="focusedKey === f.key"
              @toggle="toggleDoc(f.key)"
              @collapsible="(v: boolean) => setCollapsible(f.key, v)"
            >
              <p v-for="(d, i) in docFor(f)" :key="i">{{ d }}</p>
            </FieldDoc>
            <CdxTextInput
              :id="`ref-form-${f.key}`"
              v-model="values[f.key]"
              :aria-describedby="docFor(f).length ? `ref-form-${f.key}-doc` : undefined"
              @focus="onFormFocus(f.key)"
              @blur="onFormBlur(f.key)"
            />
            <FieldDoc
              v-if="below && docFor(f).length"
              :id="`ref-form-${f.key}-doc`"
              class="ref-form__doc ref-form__doc--below"
              :open="!!docOpen[f.key]"
              :focused="focusedKey === f.key"
              @toggle="toggleDoc(f.key)"
              @collapsible="(v: boolean) => setCollapsible(f.key, v)"
            >
              <p v-for="(d, i) in docFor(f)" :key="i">{{ d }}</p>
            </FieldDoc>
          </div>
        </div>
        <!-- "refPreview" at the bottom of the form. -->
        <RefPreview v-if="previewMode === 'form'" :html="previewHtml" :state="previewState" />
      </div>

      <div class="ref-form__side">
        <div ref="panelScroll" class="ref-form__panel" aria-label="Template options">
          <!-- "searchAll": the search at the top of the panel. -->
          <CdxSearchInput
            v-if="searchAll"
            v-model="query"
            :placeholder="smart ? 'Search all options' : 'Find field'"
            :aria-label="smart ? 'Search all options' : 'Find field'"
          />

          <!-- Today's list ("hideUnused" off), or with unused options hidden at first ('collapsed'). -->
          <template v-if="!smart">
            <CdxButton
              v-if="!searchingAll"
              weight="quiet"
              action="progressive"
              class="ref-form__more"
              :disabled="!hasUnused && !hidingUnused"
              @click="toggleHiding"
            >
              {{ hidingUnused ? 'Show all' : 'Hide unused' }}
            </CdxButton>
            <p v-if="searchingAll && !listOptions.length" class="ref-form__hint" aria-live="polite">
              No options match
            </p>
            <ul class="ref-form__options">
              <li
                v-for="f in listOptions"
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
          </template>

          <!-- "hideUnused" 'smart': Current options, then "Show more options". -->
          <template v-else>
            <h3 class="ref-form__panel-title">Current options</h3>
            <p
              v-if="searchingAll && !current.length && !unused.length"
              class="ref-form__hint"
              aria-live="polite"
            >
              No options match
            </p>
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
              v-if="!searchingAll"
              weight="quiet"
              action="progressive"
              class="ref-form__more"
              :aria-expanded="moreOpen"
              @click="toggleMore"
            >
              <CdxIcon :icon="moreOpen ? cdxIconSubtract : cdxIconAdd" />
              {{ moreOpen ? 'Hide unused options' : 'Show more options' }}
            </CdxButton>

            <div v-if="showMore" class="ref-form__more-body">
              <template v-if="!searchAll">
                <CdxSearchInput
                  v-model="query"
                  placeholder="Search options"
                  aria-label="Search unused options"
                />
                <p v-if="alreadyInUse.length" class="ref-form__hint" aria-live="polite">
                  Already in Current options: {{ alreadyInUse.map((f) => f.label).join(', ') }}
                </p>
                <p v-else-if="q && !unused.length" class="ref-form__hint" aria-live="polite">
                  No options match
                </p>
              </template>
              <h3 v-else-if="unused.length" class="ref-form__panel-title">Unused options</h3>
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
          </template>
        </div>
        <!-- "refPreview" at the bottom of the options panel. -->
        <RefPreview v-if="previewMode === 'panel'" :html="previewHtml" :state="previewState" />
      </div>
    </div>
  </CdxDialog>
</template>

<style>
/*
 * The (i) popover's arrow opens into the popover, without the border line
 * between them (as VE's popups, and "Add a citation" in this editor). Codex
 * rotates the arrow by side: 45deg when it's on top, 225deg at the bottom.
 */
.ref-form__doc-popover .cdx-popover__arrow[style*='rotate(45deg)'] {
  margin-top: 2px;
}

.ref-form__doc-popover .cdx-popover__arrow[style*='rotate(225deg)'] {
  margin-bottom: 2px;
}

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

.ref-form__template-message {
  margin-top: var(--spacing-75, 12px);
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

/* Each column scrolls on its own; "refPreview" can sit at the bottom of either. */
.ref-form__main,
.ref-form__side {
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.ref-form__fields,
.ref-form__panel {
  min-width: 0;
  flex: 1 1 auto;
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

.ref-form__template-info {
  margin-inline-start: -4px;
}

/* The template's description (TemplateDoc): small and subtle, as in today's dialog. */
.ref-form__template-doc {
  margin-top: var(--spacing-25, 4px);
  color: var(--color-subtle, #54595d);
  font-size: var(--font-size-small, 14px);
  line-height: var(--line-height-small, 22px);
}

.ref-form__template-doc :deep(.template-doc) {
  margin: 0;
}

.ref-form__template-doc :deep(.template-doc + .template-doc) {
  margin-top: var(--spacing-50, 8px);
}

.ref-form__template-popover .ref-form__template-doc {
  margin: 0;
  color: inherit;
}

/* A field: label (with an (i) when "revealStyle" puts it there), description, input. */
.ref-form__field {
  display: flex;
  flex-direction: column;
}

.ref-form__label-row {
  display: flex;
  align-items: center;
  gap: 2px;
  margin-bottom: var(--spacing-25, 4px);
}

.ref-form--mobile .ref-form__label-row {
  margin-bottom: var(--spacing-50, 8px);
}

.ref-form__label-info {
  margin-block: -4px;
}

.ref-form__label-info :deep(.cdx-icon) {
  color: var(--color-subtle, #54595d);
}

/* Descriptions as Codex shows them: subtle, above the input (description) or below it (help text). */
.ref-form__doc {
  color: var(--color-subtle, #54595d);
  font-size: var(--font-size-medium, 16px);
  line-height: var(--line-height-small, 22px);
}

.ref-form__doc--above {
  margin-bottom: var(--spacing-25, 4px);
}

.ref-form__doc--below {
  margin-top: var(--spacing-25, 4px);
}

.ref-form__template-description,
.ref-form__loading {
  margin: var(--spacing-25, 4px) 0 0;
  color: var(--color-subtle, #54595d);
  font-size: var(--font-size-small, 14px);
}

.ref-form__side {
  border-inline-start: 1px solid var(--border-color-subtle, #c8ccd1);
}

.ref-form__panel {
  padding: var(--spacing-100, 16px) var(--spacing-75, 12px);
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

/* Quiet buttons in the list line up with the checkboxes (icon over checkbox). */
.ref-form__more {
  align-self: flex-start;
  margin-inline-start: -6px;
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

.ref-form--panel-left .ref-form__side {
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

.ref-form--mobile .ref-form__side {
  border-inline-start: 0;
  border-top: 1px solid var(--border-color-subtle, #c8ccd1);
  max-height: 45vh;
}

.ref-form--mobile .ref-form__panel {
  max-height: 200px;
}

.ref-form--mobile .ref-form__fields {
  padding: var(--spacing-100, 16px);
}
</style>
