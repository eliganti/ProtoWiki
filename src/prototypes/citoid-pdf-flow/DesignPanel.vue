<script setup lang="ts">
/**
 * The team's control panel for this prototype (not part of the design): a
 * list of the design changes, each with a switch; open a change (whether it's
 * on or off) to see what Wikipedia does today, pick a version, set the number
 * of lines or edit a notice's copy (saved in this browser). Also: where people
 * start, and a link with the whole set-up.
 * Collapses to a button at the bottom right. Not shown on test links.
 * On wide windows the open panel docks on the right and the page (dialogs
 * included) uses the rest of the window, as if the window were narrower, so
 * the panel never covers part of the design.
 * Mouse and focus events stop here, so using the panel doesn't close the
 * editor's popups (Codex popovers close on any mousedown or focus outside them),
 * and it stays usable while a dialog is open (see `keepUsable`).
 */
import { computed, onBeforeUnmount, onMounted, ref, watch, watchEffect } from 'vue'
import { useRoute } from 'vue-router'
import {
  CdxButton,
  CdxCheckbox,
  CdxField,
  CdxIcon,
  CdxMessage,
  CdxRadio,
  CdxSelect,
  CdxTextArea,
  CdxTextInput,
  CdxToggleSwitch,
  CdxTooltip,
} from '@wikimedia/codex'
import {
  cdxIconClose,
  cdxIconCopy,
  cdxIconExpand,
  cdxIconEye,
  cdxIconLabFlask,
  cdxIconTrash,
} from '@wikimedia/codex-icons'

import { ARTICLE_TITLE } from './article'
import { DEMO_CODE, DEMO_PDF_DEFAULT } from './demoPdf'
import { useOpenArticle } from './openArticle'
import { PRESETS, WIKIS, openTemplate, templateLink, templateTry, type Wiki } from './templateTry'
import { presenting, showChange } from './present'
import {
  CHANGES,
  MESSAGE_TYPES,
  changeInfo,
  deleteSetup,
  isCurrentSetup,
  loadSetup,
  saveSetup,
  setupLink,
  setupTitle,
  setups,
  copyVersion,
  deleteVersion,
  design,
  prototypeLink,
  setAll,
  setToday,
  settings,
  versionsOf,
  type ChangeId,
  type ChangeInfo,
  type SavedSetup,
  type NoticeId,
  type NoticeVersion,
} from './state'

const vTooltip = CdxTooltip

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

/** Which changes are open in the list (saved in this browser); closed at first. */
const EXPANDED_KEY = 'protowiki:citoid-pdf-flow:panel-expanded'
function readExpanded(): Record<string, boolean> {
  try {
    const saved = JSON.parse(localStorage.getItem(EXPANDED_KEY) ?? '{}')
    return saved && typeof saved === 'object' ? saved : {}
  } catch {
    return {}
  }
}
const expanded = ref<Record<string, boolean>>(readExpanded())
function toggleExpanded(id: ChangeId) {
  expanded.value = { ...expanded.value, [id]: !expanded.value[id] }
  try {
    localStorage.setItem(EXPANDED_KEY, JSON.stringify(expanded.value))
  } catch {
    /* ignore */
  }
}

/** Under the name in the list: the version in use, when there's a choice. */
function summary(c: ChangeInfo): string {
  if (!design[c.id].on) return ''
  if (c.kind === 'notice') return selected(c.id as NoticeId)?.name ?? ''
  if (c.versions.length < 2) return ''
  return c.versions.find((v) => v.id === design[c.id].version)?.name ?? ''
}

/** Choosing a version (or lines, a style, wording) switches the change on: what you pick is what you see. */
function switchOn(id: ChangeId) {
  design[id].on = true
}

/** "Collapse descriptions": a number from 0 to 4. */
function setLines(c: ChangeInfo, value: string) {
  const n = parseInt(value, 10)
  if (Number.isNaN(n)) return
  design[c.id] = { on: true, version: String(Math.min(4, Math.max(0, n))) }
}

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
  design[id].on = true
}

const forTest = ref(false)
const link = ref('')
const status = ref('')
/** "Open the link at": a change, or '' for the article. */
const openAt = ref('')
const openAtItems = computed(() => [
  { value: '', label: 'The article' },
  ...CHANGES.map((c, i) => ({ value: c.id, label: `${i + 1}. ${c.name}` })),
])

async function copyText(text: string, message: string) {
  link.value = text
  try {
    await navigator.clipboard.writeText(text)
    status.value = message
  } catch {
    status.value = 'Copying was blocked. Copy the link below.'
  }
}

function copyLink() {
  const url = prototypeLink({
    test: forTest.value,
    show: (openAt.value || null) as ChangeId | null,
  })
  void copyText(
    url,
    forTest.value ? 'Copied a link for test participants.' : 'Copied a link with this set-up.',
  )
}

/** Eye buttons: go to the change on the page (on a phone, the panel steps aside). */
function show(id: ChangeId) {
  if (!docked.value) open.value = false
  void showChange(id)
}

/** Article: a live one (`?title=`) or the fixed excerpt. */
const route = useRoute()
const openArticle = useOpenArticle()
const currentTitle = computed(() =>
  typeof route.query.title === 'string' && route.query.title.trim() ? route.query.title : null,
)
const articleInput = ref('')
function openTyped() {
  if (!articleInput.value.trim()) return
  openArticle(articleInput.value)
  articleInput.value = ''
}

/** Template: any template in the form (templateTry.ts). */
const templateInput = ref('')
const templateWiki = ref<Wiki>('en')
const wikiItems = (Object.keys(WIKIS) as Wiki[]).map((w) => ({ value: w, label: WIKIS[w] }))
function openTypedTemplate() {
  if (!templateInput.value.trim()) return
  openTemplate(templateInput.value, templateWiki.value)
}
const templateStatus = ref('')
async function copyTemplateLink() {
  const c = templateTry.citation
  if (!c) return
  const url = templateLink(c.template, templateTry.wiki)
  try {
    await navigator.clipboard.writeText(url)
    templateStatus.value = `Copied: a link that opens “${c.template}” in the form.`
  } catch {
    templateStatus.value = url
  }
}

/** Loading a set-up also opens its article. */
function load(setup: SavedSetup) {
  loadSetup(setup)
  const title = setupTitle(setup)
  if (title !== currentTitle.value) openArticle(title)
}

const setupName = ref('')
function save() {
  saveSetup(setupName.value)
  setupName.value = ''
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
const asToday = computed(() => CHANGES.every((c) => design[c.id].on === c.todayOn))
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
          Switch a change on or off to see it on the page. Open a change for its versions and what
          Wikipedia does today.
        </p>

        <p v-if="presenting.busy" class="design-panel__note" aria-live="polite">
          Going to “{{ changeInfo(presenting.busy).name }}”…
        </p>
        <CdxMessage v-if="presenting.error" type="warning" inline>
          {{ presenting.error }}
        </CdxMessage>

        <ol class="design-panel__list">
          <li v-for="(c, i) in CHANGES" :key="c.id" class="design-panel__change">
            <div class="design-panel__row">
              <button
                type="button"
                class="design-panel__expand"
                :aria-expanded="!!expanded[c.id]"
                :aria-controls="`design-change-${c.id}`"
                @click="toggleExpanded(c.id)"
              >
                <CdxIcon
                  :icon="cdxIconExpand"
                  size="small"
                  class="design-panel__chevron"
                  :class="{ 'design-panel__chevron--open': expanded[c.id] }"
                />
                <span class="design-panel__name">
                  <span class="design-panel__number">{{ i + 1 }}.</span>
                  <span>
                    {{ c.name }}
                    <span v-if="summary(c)" class="design-panel__summary">{{ summary(c) }}</span>
                  </span>
                </span>
              </button>
              <CdxButton
                v-tooltip="'Show on the page'"
                weight="quiet"
                size="small"
                class="design-panel__show"
                :disabled="!!presenting.busy"
                :aria-label="`Show “${c.name}” on the page`"
                @click="show(c.id)"
              >
                <CdxIcon :icon="cdxIconEye" size="small" />
              </CdxButton>
              <CdxToggleSwitch v-model="design[c.id].on" :aria-label="c.name" />
            </div>

            <div v-if="expanded[c.id]" :id="`design-change-${c.id}`" class="design-panel__body">
              <p class="design-panel__today"><strong>Today:</strong> {{ c.today }}</p>
              <p v-if="!design[c.id].on" class="design-panel__note">
                Off. Choosing a version below switches it on.
              </p>
              <p
                v-if="c.id === 'hideTemplateDesc' || c.id === 'collapseDesc'"
                class="design-panel__note"
              >
                How hidden text opens is set in “{{ changeInfo('revealStyle').name }}”, for the
                template and the fields together.
              </p>

              <!-- Collapse descriptions: the number of lines, the button, opening on focus. -->
              <template v-if="c.kind === 'lines'">
                <CdxField>
                  <template #label>Collapse after (lines)</template>
                  <CdxTextInput
                    :model-value="design[c.id].version"
                    input-type="number"
                    min="0"
                    max="4"
                    class="design-panel__lines"
                    @update:model-value="(v: string) => setLines(c, v)"
                  />
                  <template #help-text>
                    0 to 4. Longer descriptions show this many lines and a button; with 0, only the
                    button.
                  </template>
                </CdxField>
              </template>

              <!-- Notices: versions and their copy. -->
              <template v-else-if="c.kind === 'notice'">
                <CdxField>
                  <template #label>Version</template>
                  <CdxSelect
                    v-model:selected="design[c.id].version"
                    @update:selected="switchOn(c.id)"
                    :menu-items="versionItems(c.id as NoticeId)"
                  />
                </CdxField>
                <template v-if="selected(c.id as NoticeId)">
                  <CdxField v-if="selected(c.id as NoticeId)!.local">
                    <template #label>Name</template>
                    <CdxTextInput
                      :model-value="selected(c.id as NoticeId)!.name"
                      @update:model-value="(v: string) => edit(c.id as NoticeId, 'name', v)"
                    />
                  </CdxField>
                  <CdxField>
                    <template #label>Text</template>
                    <CdxTextArea
                      :model-value="selected(c.id as NoticeId)!.text"
                      autosize
                      @update:model-value="(v: string) => edit(c.id as NoticeId, 'text', v)"
                    />
                    <template v-if="c.id === 'formNotice'" #help-text>
                      Words in [square brackets] link to a field: title, website name, author, date,
                      URL or publisher.
                    </template>
                  </CdxField>
                  <CdxField v-if="c.id === 'popupNotice'">
                    <template #label>Button</template>
                    <CdxTextInput
                      :model-value="selected(c.id as NoticeId)!.button ?? ''"
                      @update:model-value="(v: string) => edit(c.id as NoticeId, 'button', v)"
                    />
                    <template #help-text
                      >Opens the reference form. Leave it empty to hide the button.</template
                    >
                  </CdxField>
                  <CdxField>
                    <template #label>Message type</template>
                    <CdxSelect
                      :selected="selected(c.id as NoticeId)!.type"
                      :menu-items="MESSAGE_TYPES"
                      @update:selected="(v: string) => edit(c.id as NoticeId, 'type', v)"
                    />
                  </CdxField>
                  <p class="design-panel__note">
                    <template v-if="selected(c.id as NoticeId)!.local"
                      >Your version: changes are saved in this browser.</template
                    >
                    <template v-else>Team version: editing it makes your own copy.</template>
                  </p>
                  <div v-if="selected(c.id as NoticeId)!.local" class="design-panel__buttons">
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

              <!-- Several versions: pick one. -->
              <CdxField v-else-if="c.versions.length > 1" is-fieldset>
                <template #label>Version</template>
                <CdxRadio
                  v-for="v in c.versions"
                  :key="v.id"
                  v-model="design[c.id].version"
                  @update:model-value="switchOn(c.id)"
                  :name="`design-version-${c.id}`"
                  :input-value="v.id"
                >
                  {{ v.name }}
                  <template v-if="v.description" #description>{{ v.description }}</template>
                </CdxRadio>
              </CdxField>

              <!-- One version: what "on" looks like. -->
              <p v-else-if="c.versions.length === 1" class="design-panel__on">
                <strong>On:</strong> {{ c.versions[0].description ?? c.versions[0].name }}
              </p>

              <!-- "More": its words. -->
              <template v-if="c.kind === 'reveal' && design[c.id].version === 'more'">
                <CdxField>
                  <template #label>Button text to show</template>
                  <CdxTextInput
                    v-model="settings.moreShow"
                    @update:model-value="switchOn('revealStyle')"
                  />
                </CdxField>
                <CdxField>
                  <template #label>Button text to hide</template>
                  <CdxTextInput
                    v-model="settings.moreHide"
                    @update:model-value="switchOn('revealStyle')"
                  />
                </CdxField>
              </template>

              <!-- "Text link": its words. -->
              <template v-if="c.kind === 'reveal' && design[c.id].version === 'link'">
                <CdxField>
                  <template #label>Link text to show</template>
                  <CdxTextInput
                    v-model="settings.revealShow"
                    @update:model-value="switchOn('revealStyle')"
                  />
                </CdxField>
                <CdxField>
                  <template #label>Link text to hide</template>
                  <CdxTextInput
                    v-model="settings.revealHide"
                    @update:model-value="switchOn('revealStyle')"
                  />
                </CdxField>
              </template>
            </div>
          </li>
        </ol>

        <div class="design-panel__buttons">
          <CdxButton :disabled="asToday" @click="setToday">Like Wikipedia today</CdxButton>
          <CdxButton @click="setAll(true)">All on</CdxButton>
          <CdxButton @click="setAll(false)">All off</CdxButton>
        </div>

        <section class="design-panel__section">
          <h3 class="design-panel__subtitle">Article</h3>
          <p class="design-panel__note">
            <template v-if="currentTitle">
              Showing “{{ currentTitle }}”, live from Wikipedia.
            </template>
            <template v-else>
              Showing the fixed excerpt of “{{ ARTICLE_TITLE }}”: the same for everyone, also when
              Wikipedia is slow or down. Best for tests.
            </template>
          </p>
          <div class="design-panel__save">
            <CdxTextInput
              v-model="articleInput"
              placeholder="Article title, for example Fula language"
              aria-label="Wikipedia article to open"
              @keydown.enter="openTyped"
            />
            <CdxButton :disabled="!articleInput.trim()" @click="openTyped">Open</CdxButton>
          </div>
          <div v-if="currentTitle">
            <CdxButton weight="quiet" action="progressive" @click="openArticle(null)">
              Back to the fixed excerpt
            </CdxButton>
          </div>
          <p class="design-panel__note">
            The search at the top of the page opens articles here too. Links and saved set-ups keep
            the article.
          </p>
        </section>

        <section class="design-panel__section">
          <h3 class="design-panel__subtitle">Template</h3>
          <p class="design-panel__note">
            Try the changes with other kinds of templates than references. The template opens in the
            form; it isn't added to the article.
          </p>
          <ul class="design-panel__presets">
            <li v-for="p in PRESETS" :key="`${p.wiki}|${p.template}`">
              <CdxButton
                weight="quiet"
                action="progressive"
                @click="openTemplate(p.template, p.wiki)"
              >
                {{ p.template }}
              </CdxButton>
              <span class="design-panel__preset-note">{{ p.note }} ({{ p.wiki }})</span>
            </li>
          </ul>
          <div class="design-panel__save">
            <CdxTextInput
              v-model="templateInput"
              placeholder="Template name, for example Infobox album"
              aria-label="Template to open"
              @keydown.enter="openTypedTemplate"
            />
            <CdxSelect
              v-model:selected="templateWiki"
              :menu-items="wikiItems"
              aria-label="Wiki"
              class="design-panel__wiki"
            />
            <CdxButton :disabled="!templateInput.trim()" @click="openTypedTemplate">Open</CdxButton>
          </div>
          <div v-if="templateTry.citation">
            <CdxButton weight="quiet" @click="copyTemplateLink">
              <CdxIcon :icon="cdxIconCopy" />
              Copy a link that opens “{{ templateTry.citation.template }}”
            </CdxButton>
            <p v-if="templateStatus" class="design-panel__note" aria-live="polite">
              {{ templateStatus }}
            </p>
          </div>
          <p class="design-panel__note">
            Not yet: several templates in one (multi-template content, like a route diagram).
          </p>
        </section>

        <section class="design-panel__section">
          <CdxField>
            <template #label>Demo PDF link</template>
            <CdxTextInput v-model="settings.demoPdf" :placeholder="DEMO_PDF_DEFAULT" />
            <template #help-text>
              This link, or typing “{{ DEMO_CODE }}”, always gives Citoid's PDF result without
              asking Citoid, so the PDF flow works when Citoid is down or refuses a link. The eye
              buttons use it. Other links go to the real Citoid.
            </template>
          </CdxField>
        </section>

        <section class="design-panel__section">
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

        <section class="design-panel__section">
          <h3 class="design-panel__subtitle">Share this set-up</h3>
          <CdxCheckbox v-model="forTest">For test participants (no panel or settings)</CdxCheckbox>
          <CdxField>
            <template #label>Open the link at</template>
            <CdxSelect v-model:selected="openAt" :menu-items="openAtItems" />
            <template #help-text>
              Goes to that change once the page has loaded, as the eye buttons do.
            </template>
          </CdxField>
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

        <section class="design-panel__section">
          <h3 class="design-panel__subtitle">Saved set-ups</h3>
          <p class="design-panel__note">
            Save the whole set-up (switches, versions and wording) under a name, in this browser.
            Its link shares it with others.
          </p>
          <div class="design-panel__save">
            <CdxTextInput
              v-model="setupName"
              placeholder="Name, for example Test A"
              aria-label="Name of the set-up"
              @keydown.enter="save"
            />
            <CdxButton :disabled="!setupName.trim()" @click="save">Save</CdxButton>
          </div>
          <ul v-if="setups.length" class="design-panel__setups">
            <li v-for="s in setups" :key="s.id" class="design-panel__setup">
              <span class="design-panel__setup-name">
                {{ s.name }}
                <span v-if="isCurrentSetup(s)" class="design-panel__summary">Showing now</span>
              </span>
              <div class="design-panel__buttons">
                <CdxButton size="small" @click="load(s)">Load</CdxButton>
                <CdxButton
                  size="small"
                  weight="quiet"
                  @click="copyText(setupLink(s, forTest), `Copied the link to “${s.name}”.`)"
                >
                  <CdxIcon :icon="cdxIconCopy" />
                  Copy link
                </CdxButton>
                <CdxButton
                  size="small"
                  weight="quiet"
                  action="destructive"
                  :aria-label="`Delete ${s.name}`"
                  @click="deleteSetup(s)"
                >
                  <CdxIcon :icon="cdxIconTrash" />
                </CdxButton>
              </div>
            </li>
          </ul>
        </section>
      </aside>
    </div>
  </Teleport>
</template>

<style>
/* Eye buttons: the change they went to is outlined for a moment. */
.present-highlight {
  outline: 2px solid var(--border-color-progressive--focus, #36c);
  outline-offset: 4px;
  border-radius: 2px;
}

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
.design-panel__note {
  margin: 0;
  color: var(--color-subtle, #54595d);
}

/* The list of changes: one row each, with a line between rows. */
.design-panel__list {
  list-style: none;
  margin: 0;
  padding: 0;
  border-top: 1px solid var(--border-color-muted, #dadde3);
}

.design-panel__change {
  margin: 0;
  border-bottom: 1px solid var(--border-color-muted, #dadde3);
}

.design-panel__row {
  display: flex;
  align-items: center;
  gap: var(--spacing-50, 8px);
}

.design-panel__expand {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: flex-start;
  gap: var(--spacing-50, 8px);
  margin: 0;
  padding: var(--spacing-75, 12px) 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: start;
  cursor: pointer;
}

.design-panel__expand:focus-visible {
  outline: 2px solid var(--border-color-progressive--focus, #36c);
  outline-offset: -2px;
}

.design-panel__chevron {
  flex-shrink: 0;
  margin-top: 3px;
  color: var(--color-subtle, #54595d);
  transition: transform 100ms;
}

.design-panel__chevron--open {
  transform: rotate(180deg);
}

.design-panel__name {
  display: flex;
  gap: var(--spacing-25, 4px);
  font-weight: var(--font-weight-bold, 700);
}

.design-panel__number {
  min-width: 1.4em;
  color: var(--color-subtle, #54595d);
}

.design-panel__summary {
  display: block;
  font-weight: var(--font-weight-normal, 400);
  color: var(--color-subtle, #54595d);
}

.design-panel__body {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-75, 12px);
  padding: 0 0 var(--spacing-100, 16px) calc(16px + var(--spacing-50, 8px));
}

.design-panel__today,
.design-panel__on {
  margin: 0;
}

.design-panel__body :deep(.cdx-field) {
  margin: 0;
}

.design-panel__body :deep(.cdx-text-input),
.design-panel__body :deep(.cdx-text-area),
.design-panel__body :deep(.cdx-select-vue) {
  min-width: 0;
}

.design-panel__lines {
  max-width: 96px;
}

.design-panel__buttons {
  display: flex;
  flex-wrap: wrap;
  gap: var(--spacing-50, 8px);
}

.design-panel__section {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-75, 12px);
  padding-top: var(--spacing-100, 16px);
  border-top: 1px solid var(--border-color-muted, #dadde3);
}

.design-panel__section :deep(.cdx-field) {
  margin: 0;
}
.design-panel__show {
  flex-shrink: 0;
}

.design-panel__show :deep(.cdx-icon) {
  color: var(--color-subtle, #54595d);
}

.design-panel__save {
  display: flex;
  gap: var(--spacing-50, 8px);
}

.design-panel__presets {
  list-style: none;
  margin: 0;
  padding: 0;
}

.design-panel__presets li {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  column-gap: var(--spacing-50, 8px);
}

.design-panel__presets :deep(.cdx-button) {
  margin-inline-start: -6px;
}

.design-panel__preset-note {
  color: var(--color-subtle, #54595d);
  font-size: var(--font-size-small, 14px);
}

.design-panel__wiki {
  flex-shrink: 0;
}

.design-panel__save :deep(.cdx-text-input) {
  flex: 1;
  min-width: 0;
}

.design-panel__setups {
  list-style: none;
  margin: 0;
  padding: 0;
}

.design-panel__setup {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-25, 4px);
  padding: var(--spacing-50, 8px) 0;
  border-top: 1px solid var(--border-color-muted, #dadde3);
}

.design-panel__setup-name {
  font-weight: var(--font-weight-bold, 700);
}
</style>
