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
 */
import { cdxIconMenu, cdxIconQuotes } from '@wikimedia/codex-icons'

definePage({
  meta: {
    category: 'prototype',
    platform: 'web',
    icon: cdxIconQuotes,
  },
})

import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { CdxButton, CdxIcon } from '@wikimedia/codex'

import ArticleLive from '@/components/article/ArticleLive.vue'
import ChromeWrapper from '@/components/chrome/ChromeWrapper.vue'
import SettingsPopover from '@/components/settings/SettingsPopover.vue'
import SuggestionSettingsPanel from '@/components/settings/SuggestionSettingsPanel.vue'
import { provideVeExtensions } from '@/components/visual-editor/engine/extensions'
import { useWikiPageTitleQuery } from '@/composables/useWikiPageTitleQuery'
import { globalSkin } from '@/theme'
import { ARTICLE_TEMPLATE_PATH, SAVED_PAGES_TEMPLATE_PATH } from '@/composables/webTemplatePaths'

import { ARTICLE_TITLE, articleHtml } from './article'
import DesignPanel from './DesignPanel.vue'
import PdfNotice from './PdfNotice.vue'
import ReferenceForm from './ReferenceForm.vue'
import { demoPdfFor, demoPdfLookup } from './demoPdf'
import { showChange } from './present'
import { applyQuery, settings } from './state'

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
})

const { titleFromQuery, setWikiPageTitle } = useWikiPageTitleQuery()
/** A live article only when the link names one. */
const liveTitle = titleFromQuery.value
const article = computed(() => liveTitle ?? ARTICLE_TITLE)
/** Fixed HTML; the entry point adds [citation needed] (the article reloads when it changes). */
const fixedHtml = computed(() =>
  liveTitle ? undefined : articleHtml({ citationNeeded: settings.entry === 'suggestion' }),
)

const isMobile = computed(() => globalSkin.value === 'mobile')
const editing = ref(false)
const suggestionCount = ref<number | null>(null)

function onTitleResolved(title: string) {
  if (liveTitle && title?.trim()) setWikiPageTitle(title)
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
      :key="settings.entry"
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

    <DesignPanel v-if="!settings.test" />
  </ChromeWrapper>
</template>
