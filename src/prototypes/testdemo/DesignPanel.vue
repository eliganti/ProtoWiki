<script setup lang="ts">
/**
 * "Design changes" panel (team controls, see `wmde-prototyping`): versions,
 * one numbered row per design change with its switch, choices, copy and an
 * eye button, the article, links and saved set-ups.
 */
import { computed, reactive, ref } from 'vue'
import {
  CdxButton,
  CdxField,
  CdxIcon,
  CdxRadio,
  CdxTextArea,
  CdxTextInput,
  CdxToggleButtonGroup,
  CdxToggleSwitch,
} from '@wikimedia/codex'
import { cdxIconClose, cdxIconCollapse, cdxIconEye, cdxIconExpand, cdxIconLink, cdxIconTrash } from '@wikimedia/codex-icons'

import {
  A2_SCREEN_NOTICE,
  applyVersion,
  CHANGES,
  currentVersion,
  DEFAULT_COPY,
  deleteSetup,
  design,
  designLink,
  isChangeOn,
  loadSetups,
  resetCopy,
  restoreSetup,
  saveSetup,
  VERSIONS,
  type ChangeId,
  type SavedSetup,
  type VersionId,
} from './design'

const props = defineProps<{
  /** Live article title, or null for the fixed test excerpt. */
  liveTitle: string | null
  fixedTitle: string
  closable?: boolean
}>()

const emit = defineEmits<{
  show: [change: ChangeId]
  openArticle: [title: string | null]
  close: []
}>()

const version = computed<VersionId | null>(() => currentVersion())
const versionButtons = VERSIONS.map((v) => ({ value: v.id, label: v.id === 'today' ? 'Today' : `Version ${v.label}` }))
const versionModel = computed({
  get: () => version.value,
  set: (v: VersionId | null) => v && applyVersion(v),
})
const versionLine = computed(() => VERSIONS.find((v) => v.id === version.value)?.line ?? 'Custom set-up.')

const open = reactive(new Set<ChangeId>())
function toggleRow(id: ChangeId) {
  if (open.has(id)) open.delete(id)
  else open.add(id)
}

function setChange(id: ChangeId, on: boolean) {
  switch (id) {
    case 'pdf-notice':
      design.pdfNotice = on
      break
    case 'form-notice':
      design.formNotice = on
      break
    case 'options-right':
      design.optionsRight = on
      break
    case 'options-list':
      design.optionsList = on ? (design.optionsList === 'today' ? 'a' : design.optionsList) : 'today'
      break
    case 'required-label':
      design.requiredLabel = on ? (design.requiredLabel === 'today' ? 'required' : design.requiredLabel) : 'today'
      break
  }
}

// ── Article ──────────────────────────────────────────────────────────────────

const articleInput = ref('')
function openArticle() {
  const t = articleInput.value.trim()
  if (t) emit('openArticle', t)
}

// ── Links ────────────────────────────────────────────────────────────────────

const copied = ref<string | null>(null)
async function copy(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text)
    copied.value = what
  } catch {
    window.prompt('Copy this link', text)
  }
  setTimeout(() => {
    if (copied.value === what) copied.value = null
  }, 2000)
}

// ── Saved set-ups ────────────────────────────────────────────────────────────

const setups = ref<SavedSetup[]>(loadSetups())
const setupName = ref('')
function save() {
  const name = setupName.value.trim()
  if (!name) return
  setups.value = saveSetup(name, props.liveTitle)
  setupName.value = ''
}
function restore(s: SavedSetup) {
  restoreSetup(s)
  emit('openArticle', s.title)
}
function remove(s: SavedSetup) {
  setups.value = deleteSetup(s.name)
}
</script>

<template>
  <section
    class="testdemo-panel"
    aria-label="Design changes"
  >
    <header class="testdemo-panel__head">
      <h2 class="testdemo-panel__title">
        Design changes
      </h2>
      <CdxButton
        v-if="closable"
        weight="quiet"
        aria-label="Close"
        @click="emit('close')"
      >
        <CdxIcon :icon="cdxIconClose" />
      </CdxButton>
    </header>

    <div class="testdemo-panel__section">
      <CdxToggleButtonGroup
        v-model="versionModel"
        :buttons="versionButtons"
      />
      <p class="testdemo-panel__hint">
        {{ versionLine }}
      </p>
      <CdxButton
        :disabled="version === 'today'"
        @click="applyVersion('today')"
      >
        Like Wikipedia today
      </CdxButton>
    </div>

    <ol class="testdemo-panel__changes">
      <li
        v-for="(c, i) in CHANGES"
        :key="c.id"
        class="testdemo-panel__change"
        :class="{ 'is-on': isChangeOn(c.id) }"
      >
        <div class="testdemo-panel__row">
          <button
            class="testdemo-panel__row-toggle"
            :aria-expanded="open.has(c.id)"
            @click="toggleRow(c.id)"
          >
            <span class="testdemo-panel__num">{{ i + 1 }}</span>
            <span class="testdemo-panel__change-title">{{ c.title }}</span>
            <CdxIcon
              :icon="open.has(c.id) ? cdxIconCollapse : cdxIconExpand"
              size="small"
            />
          </button>
          <CdxButton
            weight="quiet"
            :aria-label="`Show: ${c.title}`"
            :title="`Show: ${c.title}`"
            @click="emit('show', c.id)"
          >
            <CdxIcon :icon="cdxIconEye" />
          </CdxButton>
          <CdxToggleSwitch
            :model-value="isChangeOn(c.id)"
            :aria-label="c.title"
            @update:model-value="(v: boolean) => setChange(c.id, v)"
          />
        </div>

        <div
          v-if="open.has(c.id)"
          class="testdemo-panel__details"
        >
          <p class="testdemo-panel__hint">
            {{ c.today }} Screen {{ c.screen }}.
          </p>

          <template v-if="c.id === 'pdf-notice'">
            <CdxField>
              <template #label>
                Notice text
              </template>
              <CdxTextArea
                v-model="design.copy.pdfNotice"
                autosize
              />
            </CdxField>
            <CdxField>
              <template #label>
                Button
              </template>
              <CdxTextInput v-model="design.copy.pdfButton" />
            </CdxField>
            <div class="testdemo-panel__buttons">
              <CdxButton
                size="small"
                :disabled="design.copy.pdfNotice === DEFAULT_COPY.pdfNotice"
                @click="design.copy.pdfNotice = DEFAULT_COPY.pdfNotice"
              >
                Content's text
              </CdxButton>
              <CdxButton
                size="small"
                :disabled="design.copy.pdfNotice === A2_SCREEN_NOTICE"
                @click="design.copy.pdfNotice = A2_SCREEN_NOTICE"
              >
                Screen A2's text
              </CdxButton>
            </div>
          </template>

          <template v-else-if="c.id === 'form-notice'">
            <CdxField>
              <template #label>
                Notice text
              </template>
              <template #help-text>
                “title” and “website name” become links to those fields.
              </template>
              <CdxTextArea
                v-model="design.copy.formNotice"
                autosize
              />
            </CdxField>
          </template>

          <template v-else-if="c.id === 'options-list'">
            <CdxRadio
              v-model="design.optionsList"
              name="options-list"
              input-value="today"
            >
              Today: all listed, “Hide unused”
            </CdxRadio>
            <CdxRadio
              v-model="design.optionsList"
              name="options-list"
              input-value="a"
            >
              A: unused hidden at first, “Show all”
            </CdxRadio>
            <CdxRadio
              v-model="design.optionsList"
              name="options-list"
              input-value="b"
            >
              B: “Current options”, “Show more options”
            </CdxRadio>
          </template>

          <template v-else-if="c.id === 'required-label'">
            <CdxRadio
              v-model="design.requiredLabel"
              name="required-label"
              input-value="today"
            >
              Today: “Field is required.”
            </CdxRadio>
            <CdxRadio
              v-model="design.requiredLabel"
              name="required-label"
              input-value="required"
            >
              “(required)” after required labels
            </CdxRadio>
            <CdxRadio
              v-model="design.requiredLabel"
              name="required-label"
              input-value="optional"
            >
              “(optional)” after optional labels (open question)
            </CdxRadio>
          </template>
        </div>
      </li>
    </ol>

    <div class="testdemo-panel__section">
      <h3 class="testdemo-panel__subtitle">
        Article
      </h3>
      <p class="testdemo-panel__hint">
        <template v-if="liveTitle">
          Live: {{ liveTitle }}
        </template>
        <template v-else>
          Test excerpt: {{ fixedTitle }} (introduction and “Attestation”)
        </template>
      </p>
      <div class="testdemo-panel__inline">
        <CdxTextInput
          v-model="articleInput"
          placeholder="Any article"
          aria-label="Article title"
          @keydown.enter="openArticle"
        />
        <CdxButton
          :disabled="!articleInput.trim()"
          @click="openArticle"
        >
          Open
        </CdxButton>
      </div>
      <CdxButton
        v-if="liveTitle"
        @click="emit('openArticle', null)"
      >
        Back to the test excerpt
      </CdxButton>
    </div>

    <div class="testdemo-panel__section">
      <h3 class="testdemo-panel__subtitle">
        Links
      </h3>
      <div class="testdemo-panel__buttons">
        <CdxButton @click="copy(designLink({ title: liveTitle }), 'link')">
          <CdxIcon :icon="cdxIconLink" /> {{ copied === 'link' ? 'Copied' : 'Copy link' }}
        </CdxButton>
        <CdxButton @click="copy(designLink({ title: liveTitle, test: true }), 'test')">
          {{ copied === 'test' ? 'Copied' : 'Copy test link' }}
        </CdxButton>
      </div>
      <p class="testdemo-panel__hint">
        Test links leave this panel and the settings menu out.
      </p>
      <CdxButton
        size="small"
        weight="quiet"
        :disabled="design.copy.pdfNotice === DEFAULT_COPY.pdfNotice && design.copy.pdfButton === DEFAULT_COPY.pdfButton && design.copy.formNotice === DEFAULT_COPY.formNotice"
        @click="resetCopy"
      >
        Reset all copy to the request's
      </CdxButton>
    </div>

    <div class="testdemo-panel__section">
      <h3 class="testdemo-panel__subtitle">
        Saved set-ups
      </h3>
      <p class="testdemo-panel__hint">
        Saved in this browser only.
      </p>
      <div class="testdemo-panel__inline">
        <CdxTextInput
          v-model="setupName"
          placeholder="Name"
          aria-label="Set-up name"
          @keydown.enter="save"
        />
        <CdxButton
          :disabled="!setupName.trim()"
          @click="save"
        >
          Save
        </CdxButton>
      </div>
      <ul
        v-if="setups.length"
        class="testdemo-panel__setups"
      >
        <li
          v-for="s in setups"
          :key="s.name"
        >
          <CdxButton
            weight="quiet"
            action="progressive"
            @click="restore(s)"
          >
            {{ s.name }}
          </CdxButton>
          <CdxButton
            weight="quiet"
            :aria-label="`Delete ${s.name}`"
            @click="remove(s)"
          >
            <CdxIcon :icon="cdxIconTrash" />
          </CdxButton>
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.testdemo-panel {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-100, 16px);
  padding: var(--spacing-100, 16px);
  color: var(--color-base, #202122);
}

.testdemo-panel__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.testdemo-panel__title {
  margin: 0;
  font-family: inherit;
  font-size: var(--font-size-large, 18px);
  font-weight: var(--font-weight-bold, 700);
  line-height: var(--line-height-large, 1.6);
  border: 0;
  padding: 0;
}

.testdemo-panel__subtitle {
  margin: 0;
  font-size: var(--font-size-medium, 16px);
  font-weight: var(--font-weight-bold, 700);
}

.testdemo-panel__section {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--spacing-50, 8px);
}

.testdemo-panel__hint {
  margin: 0;
  color: var(--color-subtle, #54595d);
  font-size: var(--font-size-small, 14px);
}

.testdemo-panel__changes {
  list-style: none;
  margin: 0;
  padding: 0;
  border-top: 1px solid var(--border-color-subtle, #c8ccd1);
}

.testdemo-panel__change {
  margin: 0;
  border-bottom: 1px solid var(--border-color-subtle, #c8ccd1);
}

.testdemo-panel__row {
  display: flex;
  align-items: center;
  gap: var(--spacing-25, 4px);
  min-height: 44px;
}

.testdemo-panel__row-toggle {
  flex: 1;
  display: flex;
  align-items: center;
  gap: var(--spacing-50, 8px);
  background: none;
  border: 0;
  padding: var(--spacing-50, 8px) 0;
  color: inherit;
  font: inherit;
  text-align: start;
  cursor: pointer;
}

.testdemo-panel__num {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  font-size: var(--font-size-x-small, 12px);
  background-color: var(--background-color-interactive, #eaecf0);
}

.is-on .testdemo-panel__num {
  background-color: var(--background-color-progressive, #36c);
  color: var(--color-inverted, #fff);
}

.testdemo-panel__change-title {
  flex: 1;
}

.testdemo-panel__details {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-50, 8px);
  padding: 0 0 var(--spacing-100, 16px) 30px;
}

.testdemo-panel__details :deep(.cdx-field) {
  margin-top: 0;
}

.testdemo-panel__buttons,
.testdemo-panel__inline {
  display: flex;
  flex-wrap: wrap;
  gap: var(--spacing-50, 8px);
}

.testdemo-panel__inline {
  flex-wrap: nowrap;
  width: 100%;
}

.testdemo-panel__inline :deep(.cdx-text-input) {
  flex: 1;
  min-width: 0;
}

.testdemo-panel__setups {
  list-style: none;
  margin: 0;
  padding: 0;
  width: 100%;
}

.testdemo-panel__setups li {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin: 0;
}
</style>
