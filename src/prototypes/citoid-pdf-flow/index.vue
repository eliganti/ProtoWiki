<script setup lang="ts">
/**
 * Citoid PDF flow (WMDE): cite a PDF in the Visual Editor, with Citoid's PDF
 * support (it reads only the link). The proposed changes (notices, options
 * panel side, options list) can each be switched on or off, with versions,
 * in the design changes panel (DesignPanel.vue, state.ts).
 *
 * Everything here is a proposal and lives in this folder; the editor gets it
 * through `provideVeExtensions`. Gallery title and description: to be written
 * by the designer (ProtoWiki asks that these aren't AI-generated).
 *
 * Starts on a fixed article (same for every participant). `?title=` opens a
 * live article instead. Other link options: see `state.ts`.
 *
 * Any template (not only references) can open in the same form, from the
 * design panel or a link (`?tpl=BS4&tpl-wiki=de`): see templateTry.ts.
 */
import { cdxIconMenu, cdxIconQuotes } from '@wikimedia/codex-icons'

definePage({
  meta: {
    category: 'prototype',
    platform: 'web',
    icon: cdxIconQuotes,
  },
})

import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { CdxButton, CdxIcon } from '@wikimedia/codex'

import ArticleLive from '@/components/article/ArticleLive.vue'
import ChromeWrapper from '@/components/chrome/ChromeWrapper.vue'
import SettingsPopover from '@/components/settings/SettingsPopover.vue'
import SuggestionSettingsPanel from '@/components/settings/SuggestionSettingsPanel.vue'
import { provideVeExtensions } from '@/components/visual-editor/engine/extensions'
import { provideChromeSearchHandlers } from '@/composables/useChromeSearch'
import { useWikiPageTitleQuery } from '@/composables/useWikiPageTitleQuery'
import { globalSkin } from '@/theme'
import { ARTICLE_TEMPLATE_PATH, SAVED_PAGES_TEMPLATE_PATH } from '@/composables/webTemplatePaths'

import { ARTICLE_TITLE, articleHtml } from './article'
import DesignPanel from './DesignPanel.vue'
import PdfNotice from './PdfNotice.vue'
import ReferenceForm from './ReferenceForm.vue'
import { demoPdfFor, demoPdfLookup } from './demoPdf'
import { useOpenArticle } from './openArticle'
import { showChange } from './present'
import { applyQuery, settings } from './state'
import { WIKIS, closeTemplate, openTemplate, templateFromQuery, templateTry } from './templateTry'

provideVeExtensions({
  citoidPdfSupport: true,
  // The demo PDF link is answered here; every other lookup goes to Citoid.
  citoidLookup: (query, lookup) => {
    const demo = demoPdfFor(query)
    return demo ? demoPdfLookup(demo) : lookup()
  },
  citoidResultFooter: PdfNotice,
  referenceForm: ReferenceForm,
})

const route = useRoute()
applyQuery(route.query)

/** A link with `show=<change>` opens the page where that change shows. */
onMounted(() => {
  if (settings.showOnLoad) void showChange(settings.showOnLoad)
  const tpl = templateFromQuery(route.query)
  if (tpl) openTemplate(tpl.name, tpl.wiki)
})

const { titleFromQuery, setWikiPageTitle } = useWikiPageTitleQuery()

/**
 * The article in the editor: a live one when the link names it (`?title=`),
 * else the fixed excerpt. A new title (header search, the design panel, the
 * browser's Back button) reloads the editor with it; the title Wikipedia
 * resolves it to (a redirect, say) only updates the address.
 */
const loadedTitle = ref<string | null>(titleFromQuery.value)
let resolvedTo: string | null = null
watch(titleFromQuery, (title) => {
  if (title && title === resolvedTo) return
  loadedTitle.value = title
})
const article = computed(() => loadedTitle.value ?? ARTICLE_TITLE)
/** Fixed HTML; the entry point adds [citation needed] (the article reloads when it changes). */
const fixedHtml = computed(() =>
  loadedTitle.value ? undefined : articleHtml({ citationNeeded: settings.entry === 'suggestion' }),
)

/** The header search (desktop and phone) opens articles here, not on ProtoWiki's article page. */
const openArticle = useOpenArticle()
provideChromeSearchHandlers({
  onSelect: (title) => openArticle(title),
  onSubmit: ({ title, query }) => openArticle(title ?? query),
})

const isMobile = computed(() => globalSkin.value === 'mobile')
const editing = ref(false)
const suggestionCount = ref<number | null>(null)

function onTitleResolved(title: string) {
  const trimmed = title?.trim()
  if (!loadedTitle.value || !trimmed || trimmed === titleFromQuery.value) return
  resolvedTo = trimmed
  setWikiPageTitle(trimmed)
}
</script>

<template>
  <ChromeWrapper
    :show-footer="!(isMobile && editing)"
    :saved-pages-route="SAVED_PAGES_TEMPLATE_PATH"
  >
    <template v-if="isMobile && editing" #header><span /></template>

    <template v-if="!settings.test" #menu>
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
      :key="`${settings.entry}|${article}`"
      v-model:editing="editing"
      v-model:suggestion-count="suggestionCount"
      editable
      start-in-edit-mode
      :read-route="ARTICLE_TEMPLATE_PATH"
      :wiki-link-route="ARTICLE_TEMPLATE_PATH"
      :saved-pages-route="SAVED_PAGES_TEMPLATE_PATH"
      :article="article"
      :html="fixedHtml"
      @title-resolved="onTitleResolved"
    />

    <!-- Any template, opened from the design panel or a link (templateTry.ts). -->
    <ReferenceForm
      :key="templateTry.key"
      kind="template"
      :open="templateTry.open"
      :mode="templateTry.mode"
      :citation="templateTry.citation"
      :host="WIKIS[templateTry.wiki]"
      :page-title="article"
      :skin="globalSkin === 'mobile' ? 'mobile' : 'desktop'"
      @submit="closeTemplate"
      @cancel="closeTemplate"
    />

    <DesignPanel v-if="!settings.test" />
  </ChromeWrapper>
</template>
