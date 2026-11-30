<script setup lang="ts">
/**
 * The team's control panel for this prototype (not part of the design):
 * switch each design change on or off, pick a version, edit the notices'
 * copy (saved in this browser), and copy a link with the whole set-up.
 * Collapses to a button at the bottom right. Not shown on test links.
 * On wide windows the open panel docks on the right and the page (dialogs
 * included) uses the rest of the window, as if the window were narrower, so
 * the panel never covers part of the design.
 * Mouse and focus events stop here, so using the panel doesn't close the
 * editor's popups (Codex popovers close on any mousedown or focus outside them),
 * and it stays usable while a dialog is open (see `keepUsable`).
 */
import { computed, onBeforeUnmount, onMounted, ref, watch, watchEffect } from 'vue'
import {
  CdxButton,
  CdxCheckbox,
  CdxField,
  CdxIcon,
  CdxRadio,
  CdxSelect,
  CdxTextArea,
  CdxTextInput,
  CdxToggleSwitch,
} from '@wikimedia/codex'
import { cdxIconClose, cdxIconCopy, cdxIconLabFlask, cdxIconTrash } from '@wikimedia/codex-icons'

import {
  CHANGES,
  MESSAGE_TYPES,
  copyVersion,
  deleteVersion,
  design,
  prototypeLink,
  setAll,
  settings,
  versionsOf,
  type NoticeId,
  type NoticeVersion,
} from './state'

const OPEN_KEY = 'protowiki:citoid-pdf-flow:panel-open'
const DOCK_QUERY = '(min-width: 1000px)'
/** Open by default on wide windows; on phones it starts as a button, so the page is visible. */
function readOpen(): boolean {
  const wideNow = typeof window !== 'undefined' && window.matchMedia(DOCK_QUERY).matches
  try {
    const saved = localStorage.getItem(OPEN_KEY)
    return saved === null ? wideNow : saved === '1'
  } catch {
    return wideNow
  }
}
const open = ref(readOpen())
watch(open, (v) => {
  try {
    localStorage.setItem(OPEN_KEY, v ? '1' : '0')
  } catch {
    /* ignore */
  }
})

const wide = ref(false)
let media: MediaQueryList | null = null
const onMedia = () => (wide.value = !!media?.matches)
onMounted(() => {
  media = window.matchMedia(DOCK_QUERY)
  onMedia()
  media.addEventListener('change', onMedia)
})
const docked = computed(() => open.value && wide.value)
watchEffect(() => document.documentElement.classList.toggle('design-panel-docked', docked.value))
onBeforeUnmount(() => {
  media?.removeEventListener('change', onMedia)
  document.documentElement.classList.remove('design-panel-docked')
})

/**
 * Codex dialogs make the rest of the page inert while open. This panel isn't
 * part of the design, so it stays usable next to the reference form.
 */
const rootEl = ref<HTMLElement | null>(null)
function keepUsable(el: Element) {
  if (el.hasAttribute('inert')) el.removeAttribute('inert')
  if (el.hasAttribute('aria-hidden')) el.removeAttribute('aria-hidden')
}
watch(rootEl, (el, _old, onCleanup) => {
  if (!el) return
  keepUsable(el)
  const observer = new MutationObserver(() => keepUsable(el))
  observer.observe(el, { attributes: true, attributeFilter: ['inert', 'aria-hidden'] })
  onCleanup(() => observer.disconnect())
})

const NOTICES: NoticeId[] = ['popupNotice', 'formNotice']
const isNotice = (id: string): id is NoticeId => (NOTICES as string[]).includes(id)

function versionItems(id: NoticeId) {
  const team = versionsOf(id).filter((v) => !v.local)
  const mine = versionsOf(id).filter((v) => v.local)
  return [
    ...team.map((v) => ({ value: v.id, label: `${v.name} (team)` })),
    ...mine.map((v) => ({ value: v.id, label: v.name })),
  ]
}

function selected(id: NoticeId): NoticeVersion | undefined {
  return versionsOf(id).find((v) => v.id === design[id].version)
}

/**
 * Editing a team version makes your own copy first (team versions only change
 * through the code); your own versions change as you type and are saved here.
 */
function edit(id: NoticeId, field: 'text' | 'type' | 'button' | 'name', value: string) {
  let v = selected(id)
  if (!v) return
  if (!v.local) v = copyVersion(id, v, `${v.name} (edited)`)
  ;(v as unknown as Record<string, string>)[field] = value
}

const forTest = ref(false)
const link = ref('')
const status = ref('')
async function copyLink() {
  link.value = prototypeLink({ test: forTest.value })
  try {
    await navigator.clipboard.writeText(link.value)
    status.value = forTest.value
      ? 'Copied a link for test participants.'
      : 'Copied a link with this set-up.'
  } catch {
    status.value = 'Copying was blocked. Copy the link below.'
  }
}
watch(
  [design, settings, forTest],
  () => {
    status.value = ''
    link.value = ''
  },
  { deep: true },
)

const onCount = computed(() => CHANGES.filter((c) => design[c.id].on).length)
</script>

<template>
  <Teleport to="body">
    <div ref="rootEl" class="design-panel-root">
      <CdxButton
        v-if="!open"
        class="design-panel__open"
        @mousedown.stop
        @focusin.stop
        @click="open = true"
      >
        <CdxIcon :icon="cdxIconLabFlask" />
        Design changes ({{ onCount }} on)
      </CdxButton>

      <aside
        v-else
        class="design-panel"
        :class="{ 'design-panel--docked': docked }"
        aria-labelledby="design-panel-title"
        @mousedown.stop
        @focusin.stop
      >
        <div class="design-panel__head">
          <h2 id="design-panel-title" class="design-panel__title">Design changes</h2>
          <CdxButton weight="quiet" aria-label="Hide panel" @click="open = false">
            <CdxIcon :icon="cdxIconClose" />
          </CdxButton>
        </div>
        <p class="design-panel__intro">
          Switch changes on or off to see them on the page. Off is how Wikipedia works today.
        </p>

        <section v-for="c in CHANGES" :key="c.id" class="design-panel__change">
          <CdxToggleSwitch v-model="design[c.id].on" align-switch>{{ c.name }}</CdxToggleSwitch>
          <p v-if="!design[c.id].on" class="design-panel__off">Off: {{ c.off }}</p>

          <template v-else-if="isNotice(c.id)">
            <CdxField>
              <template #label>Version</template>
              <CdxSelect v-model:selected="design[c.id].version" :menu-items="versionItems(c.id)" />
            </CdxField>
            <template v-if="selected(c.id)">
              <CdxField v-if="selected(c.id)!.local">
                <template #label>Name</template>
                <CdxTextInput
                  :model-value="selected(c.id)!.name"
                  @update:model-value="(v: string) => edit(c.id as NoticeId, 'name', v)"
                />
              </CdxField>
              <CdxField>
                <template #label>Text</template>
                <CdxTextArea
                  :model-value="selected(c.id)!.text"
                  autosize
                  @update:model-value="(v: string) => edit(c.id as NoticeId, 'text', v)"
                />
                <template v-if="c.id === 'formNotice'" #help-text>
                  Words in [square brackets] link to a field: title, website name, author, date, URL
                  or publisher.
                </template>
              </CdxField>
              <CdxField v-if="c.id === 'popupNotice'">
                <template #label>Button</template>
                <CdxTextInput
                  :model-value="selected(c.id)!.button ?? ''"
                  @update:model-value="(v: string) => edit(c.id as NoticeId, 'button', v)"
                />
                <template #help-text
                  >Opens the reference form. Leave it empty to hide the button.</template
                >
              </CdxField>
              <CdxField>
                <template #label>Message type</template>
                <CdxSelect
                  :selected="selected(c.id)!.type"
                  :menu-items="MESSAGE_TYPES"
                  @update:selected="(v: string) => edit(c.id as NoticeId, 'type', v)"
                />
              </CdxField>
              <p class="design-panel__note">
                <template v-if="selected(c.id)!.local"
                  >Your version: changes are saved in this browser.</template
                >
                <template v-else>Team version: editing it makes your own copy.</template>
              </p>
              <div v-if="selected(c.id)!.local" class="design-panel__row">
                <CdxButton
                  weight="quiet"
                  action="destructive"
                  @click="deleteVersion(c.id as NoticeId, selected(c.id as NoticeId)!.id)"
                >
                  <CdxIcon :icon="cdxIconTrash" />
                  Delete this version
                </CdxButton>
              </div>
            </template>
            <CdxField v-if="c.id === 'popupNotice'">
              <CdxToggleSwitch v-model="settings.noticeForExperienced"
                >Show to experienced editors</CdxToggleSwitch
              >
              <template #help-text
                >To see what they get, choose "Experienced editor" in the user menu.</template
              >
            </CdxField>
          </template>

          <CdxField v-else-if="c.versions && c.versions.length > 1">
            <template #label>Version</template>
            <CdxSelect
              v-model:selected="design[c.id].version"
              :menu-items="c.versions.map((v) => ({ value: v.id, label: v.name }))"
            />
          </CdxField>
        </section>

        <section class="design-panel__change">
          <CdxField is-fieldset>
            <template #label>Where people start</template>
            <CdxRadio v-model="settings.entry" name="citoid-pdf-entry" input-value="cite"
              >Cite button</CdxRadio
            >
            <CdxRadio v-model="settings.entry" name="citoid-pdf-entry" input-value="suggestion">
              Suggestion Mode: the sentence has "citation needed"
            </CdxRadio>
          </CdxField>
        </section>

        <div class="design-panel__row">
          <CdxButton @click="setAll(false)">All off (today)</CdxButton>
          <CdxButton @click="setAll(true)">All on</CdxButton>
        </div>

        <section class="design-panel__share">
          <h3 class="design-panel__subtitle">Share this set-up</h3>
          <CdxCheckbox v-model="forTest">For test participants (no panel or settings)</CdxCheckbox>
          <div>
            <CdxButton action="progressive" @click="copyLink">
              <CdxIcon :icon="cdxIconCopy" />
              Copy link
            </CdxButton>
          </div>
          <p v-if="status" class="design-panel__note" aria-live="polite">{{ status }}</p>
          <CdxTextInput
            v-if="link && status.startsWith('Copying was blocked')"
            :model-value="link"
            readonly
            aria-label="Link"
          />
        </section>
      </aside>
    </div>
  </Teleport>
</template>

<style>
/* Docked: the page and its dialogs leave room for the panel. */
html.design-panel-docked {
  --design-panel-space: 360px;
}

html.design-panel-docked body {
  margin-right: var(--design-panel-space);
}

html.design-panel-docked .cdx-dialog-backdrop {
  width: calc(100vw - var(--design-panel-space));
}
</style>

<style scoped>
.design-panel,
.design-panel__open {
  position: fixed;
  z-index: 600;
  right: max(16px, env(safe-area-inset-right, 0px));
  bottom: 16px;
}

.design-panel {
  top: 72px;
  width: min(360px, calc(100vw - 32px));
  overflow-y: auto;
  overscroll-behavior: contain;
  box-sizing: border-box;
  padding: var(--spacing-100, 16px);
  display: flex;
  flex-direction: column;
  gap: var(--spacing-100, 16px);
  background: var(--background-color-base, #fff);
  color: var(--color-base, #202122);
  border: 1px solid var(--border-color-base, #a2a9b1);
  border-radius: var(--border-radius-base, 2px);
  box-shadow: var(--box-shadow-drop-medium, 0 2px 8px rgba(0, 0, 0, 0.2));
  font-size: var(--font-size-small, 14px);
}

.design-panel--docked {
  top: 0;
  right: 0;
  bottom: 0;
  width: 360px;
  border-width: 0 0 0 1px;
  border-radius: 0;
  box-shadow: none;
}

.design-panel__open {
  box-shadow: var(--box-shadow-drop-medium, 0 2px 8px rgba(0, 0, 0, 0.2));
}

.design-panel__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.design-panel__title {
  margin: 0;
  border: 0;
  padding: 0;
  font-family: var(--font-family-base);
  font-size: var(--font-size-large, 18px);
  font-weight: var(--font-weight-bold, 700);
}

.design-panel__subtitle {
  margin: 0;
  font-size: var(--font-size-medium, 16px);
}

.design-panel__intro,
.design-panel__off,
.design-panel__note {
  margin: 0;
  color: var(--color-subtle, #54595d);
}

.design-panel__change {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-75, 12px);
  padding-top: var(--spacing-100, 16px);
  border-top: 1px solid var(--border-color-muted, #dadde3);
}

.design-panel__change :deep(.cdx-field) {
  margin: 0;
}

.design-panel__change :deep(.cdx-text-input),
.design-panel__change :deep(.cdx-text-area),
.design-panel__change :deep(.cdx-select-vue) {
  min-width: 0;
}

.design-panel__row {
  display: flex;
  flex-wrap: wrap;
  gap: var(--spacing-50, 8px);
}

.design-panel__share {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-75, 12px);
  padding-top: var(--spacing-100, 16px);
  border-top: 1px solid var(--border-color-muted, #dadde3);
}
</style>
