<script setup lang="ts">
/**
 * Prototype request "testdemo" (requests/request-1/): citing a PDF that
 * Citoid can only read the link of. A notice under the result (A2) and a
 * reference form with its options on the right and a notice at the top (A3),
 * in versions Today, A and B (B3).
 *
 * Gallery title and description: empty in the request's Setup, so left out.
 */
definePage({
  meta: {
    platform: 'web',
  },
})

import { computed, markRaw, nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import { CdxButton, CdxIcon } from '@wikimedia/codex'
import { cdxIconMenu, cdxIconSettings } from '@wikimedia/codex-icons'

import { removeUrlQueryParam } from '@/appearance/url-query'
import ArticleLive from '@/components/article/ArticleLive.vue'
import ChromeWrapper from '@/components/chrome/ChromeWrapper.vue'
import SettingsPopover from '@/components/settings/SettingsPopover.vue'
import SuggestionSettingsPanel from '@/components/settings/SuggestionSettingsPanel.vue'
import { provideVeExtensions } from '@/components/visual-editor/engine/extensions'
import { provideChromeSearchHandlers } from '@/composables/useChromeSearch'
import { useWikiPageTitleQuery } from '@/composables/useWikiPageTitleQuery'
import { globalSkin } from '@/theme'

import fixedHtml from './data/article.html?raw'
import { CHANGES, initDesign, type ChangeId } from './design'
import { citoidLookup, DEMO_LINK } from './demo'
import DesignPanel from './DesignPanel.vue'
import PdfResultNotice from './PdfResultNotice.vue'
import ReferenceForm from './ReferenceForm.vue'

const FIXED_TITLE = 'Medieval Arabic female poets'

const route = useRoute()
const params = new URLSearchParams(window.location.search)
/** Test links (`test=1`) leave the design panel and the settings menu out. */
const testMode = params.get('test') === '1' || params.get('test') === 'true'
initDesign(params, { save: !testMode })

const isMobile = computed(() => globalSkin.value === 'mobile')

// ── Article: the fixed test excerpt, or any live article (`?title=`) ────────

const { titleFromQuery, setWikiPageTitle } = useWikiPageTitleQuery()
const liveTitle = computed(() => (route.query.title ? titleFromQuery.value : null))

function openArticle(title: string | null) {
  if (title?.trim()) setWikiPageTitle(title.trim())
  else removeUrlQueryParam('title')
}

provideChromeSearchHandlers({
  onSelect: (title) => openArticle(title),
  onSubmit: ({ title }) => openArticle(title),
})

// ── Editor extensions (all proposals live in this folder) ───────────────────

provideVeExtensions(
  reactive({
    citoidPdfSupport: true,
    citoidLookup,
    citoidResultFooter: markRaw(PdfResultNotice),
    referenceForm: markRaw(ReferenceForm),
  }),
)

const editing = ref(false)
const suggestionCount = ref<number | null>(null)

// ── Design panel ────────────────────────────────────────────────────────────

const wide = ref(window.matchMedia('(min-width: 1100px)').matches)
const panelOpen = ref(false)
let mq: MediaQueryList | null = null
const onMq = (e: MediaQueryListEvent) => (wide.value = e.matches)
onMounted(() => {
  mq = window.matchMedia('(min-width: 1100px)')
  mq.addEventListener('change', onMq)
})
onBeforeUnmount(() => mq?.removeEventListener('change', onMq))

const docked = computed(() => !testMode && wide.value)

// ── "Show": takes the page to where a change shows (eye button, `?show=`) ───

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms))
}

async function waitFor<T>(find: () => T | null | undefined, timeout = 20000): Promise<T | null> {
  const end = Date.now() + timeout
  while (Date.now() < end) {
    const found = find()
    if (found) return found
    await sleep(100)
  }
  return null
}

function buttonWithText(root: ParentNode, text: string): HTMLElement | null {
  return (
    Array.from(root.querySelectorAll<HTMLElement>('button')).find(
      (b) => b.textContent?.trim() === text || b.getAttribute('aria-label') === text,
    ) ?? null
  )
}

function pressEscape() {
  document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
}

let showing = false
async function show(id: ChangeId) {
  if (showing) return
  showing = true
  try {
    if (!wide.value) panelOpen.value = false
    const target = CHANGES.find((c) => c.id === id)?.show ?? 'form'
    // Close what's open (reference form, "Add a citation").
    for (let i = 0; i < 3 && document.querySelector('.cdx-dialog, .citoid'); i++) {
      const close =
        document.querySelector<HTMLElement>('.testdemo-form__head-btn') ??
        document.querySelector<HTMLElement>('.citoid__head-btn')
      if (close) close.click()
      else pressEscape()
      await sleep(250)
    }
    const surface = await waitFor(() => document.querySelector<HTMLElement>('.ve-editor__surface'))
    if (!surface) return
    await waitFor(() => !document.querySelector('.ve-editor--loading') && surface.textContent?.trim())
    // Cursor at the end of the first sentence of the introduction, as in screen A2.
    const p = Array.from(surface.querySelectorAll('p')).find(
      (el) => !el.closest('[contenteditable="false"]') && (el.textContent?.trim().length ?? 0) > 80,
    )
    if (p) {
      const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT)
      let node: Text | null = null
      let offset = 0
      while (walker.nextNode()) {
        const t = walker.currentNode as Text
        if (t.parentElement?.closest('sup')) continue
        const dot = t.data.indexOf('. ')
        if (dot >= 0) {
          node = t
          offset = dot + 1
          break
        }
      }
      const range = document.createRange()
      if (node) range.setStart(node, offset)
      else range.selectNodeContents(p)
      range.collapse(!node ? false : true)
      surface.focus({ preventScroll: true })
      const sel = window.getSelection()
      sel?.removeAllRanges()
      sel?.addRange(range)
      document.dispatchEvent(new Event('selectionchange'))
      await sleep(50)
    }
    let cite = buttonWithText(document, 'Cite')
    if (!cite) {
      // Phone: Cite sits in the toolbar's "+" menu.
      const plus = document.querySelector<HTMLElement>('.ve-toolbar [aria-label="Insert"], .ve-toolbar [aria-label="More"]')
      plus?.click()
      cite = await waitFor(() => buttonWithText(document, 'Cite') ?? document.querySelector<HTMLElement>('[role="option"][data-value="cite"], .cdx-menu-item'), 2000)
    }
    cite?.click()
    const input = await waitFor(() => document.querySelector<HTMLInputElement>('.citoid input'))
    if (!input) return
    input.value = DEMO_LINK
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()
    const create = buttonWithText(document.querySelector('.citoid') ?? document, 'Create')
    create?.click()
    const result = await waitFor(() => document.querySelector<HTMLElement>('.citoid__result'))
    if (!result) return
    result.scrollIntoView({ block: 'nearest' })
    if (target === 'result') return
    const edit = document.querySelector<HTMLElement>('[data-testdemo="edit-reference"]')
    if (edit) {
      edit.click()
      return
    }
    // Notice switched off: insert the result, then edit the new reference.
    const before = new Set(surface.querySelectorAll('[data-ve-citation]'))
    document.querySelector<HTMLElement>('.citoid__insert')?.click()
    const added = await waitFor(() =>
      Array.from(surface.querySelectorAll<HTMLElement>('[data-ve-citation]')).find((el) => !before.has(el)),
    )
    if (!added) return
    added.click()
    const editBtn = await waitFor(() => buttonWithText(document.querySelector('.ve-ref-context') ?? document, 'Edit'))
    editBtn?.click()
  } finally {
    showing = false
  }
}

const initialShow = params.get('show') as ChangeId | null
onMounted(() => {
  if (initialShow && CHANGES.some((c) => c.id === initialShow)) {
    removeUrlQueryParam('show')
    void sleep(300).then(() => show(initialShow))
  }
})
</script>

<template>
  <div
    class="testdemo"
    :class="{ 'testdemo--docked': docked }"
  >
    <div class="testdemo__page">
      <ChromeWrapper
        :show-footer="!(isMobile && editing)"
        :prototyping-settings="!testMode"
      >
        <template
          v-if="isMobile && editing"
          #header
        >
          <span />
        </template>

        <template
          v-if="!testMode"
          #menu
        >
          <SettingsPopover>
            <template #default="{ toggle }">
              <CdxButton
                v-if="!isMobile"
                class="chrome-header__menu-btn"
                weight="quiet"
                aria-label="Main menu"
                aria-haspopup="dialog"
                @click="toggle"
              >
                <CdxIcon :icon="cdxIconMenu" />
              </CdxButton>
              <CdxButton
                v-else
                weight="quiet"
                size="large"
                aria-label="Main menu"
                aria-haspopup="dialog"
                @click="toggle"
              >
                <CdxIcon :icon="cdxIconMenu" />
              </CdxButton>
            </template>
            <template #panel>
              <SuggestionSettingsPanel :detected-count="suggestionCount" />
            </template>
          </SettingsPopover>
        </template>

        <ArticleLive
          :key="liveTitle ?? 'fixed'"
          v-model:editing="editing"
          v-model:suggestion-count="suggestionCount"
          editable
          start-in-edit-mode
          :article="liveTitle ?? FIXED_TITLE"
          :html="liveTitle ? undefined : fixedHtml"
        />
      </ChromeWrapper>
    </div>

    <aside
      v-if="docked"
      class="testdemo__dock"
    >
      <DesignPanel
        :live-title="liveTitle"
        :fixed-title="FIXED_TITLE"
        @show="show"
        @open-article="openArticle"
      />
    </aside>

    <template v-else-if="!testMode">
      <CdxButton
        v-if="!panelOpen"
        class="testdemo__panel-button"
        action="progressive"
        weight="primary"
        aria-label="Design changes"
        title="Design changes"
        @click="panelOpen = true"
      >
        <CdxIcon :icon="cdxIconSettings" />
      </CdxButton>
      <div
        v-else
        class="testdemo__sheet"
      >
        <DesignPanel
          :live-title="liveTitle"
          :fixed-title="FIXED_TITLE"
          closable
          @close="panelOpen = false"
          @show="show"
          @open-article="openArticle"
        />
      </div>
    </template>
  </div>
</template>

<style scoped>
.testdemo--docked .testdemo__page {
  margin-inline-end: 360px;
}

.testdemo__dock {
  position: fixed;
  top: 0;
  bottom: 0;
  inset-inline-end: 0;
  width: 360px;
  overflow-y: auto;
  background-color: var(--background-color-base, #fff);
  border-inline-start: 1px solid var(--border-color-subtle, #c8ccd1);
  z-index: 50;
}

.testdemo__panel-button {
  position: fixed;
  /* Bottom start: the editor's "View suggestions" sits bottom centre. */
  inset-inline-start: 16px;
  bottom: 16px;
  /* Above the editor's bottom banner (70), below dialogs. */
  z-index: 80;
  box-shadow: var(--box-shadow-medium, 0 2px 6px rgba(0, 0, 0, 0.2));
}

.testdemo__sheet {
  position: fixed;
  inset: 0;
  overflow-y: auto;
  background-color: var(--background-color-base, #fff);
  z-index: 400;
}
</style>
