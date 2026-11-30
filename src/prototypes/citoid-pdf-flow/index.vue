<script setup lang="ts">
/**
 * Citoid PDF flow (WMDE): cite a PDF in the Visual Editor. Citoid's PDF
 * support reads only the link, a notice explains that and offers the
 * reference form, and the form has the proposed options panel.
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

import { computed, ref } from 'vue'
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
import NoticeSettingsPanel from './NoticeSettingsPanel.vue'
import PdfNotice from './PdfNotice.vue'
import PrototypeHints from './PrototypeHints.vue'
import ReferenceForm from './ReferenceForm.vue'
import { applyQuery, settings } from './state'

provideVeExtensions({
  citoidPdfSupport: true,
  citoidResultFooter: PdfNotice,
  referenceForm: ReferenceForm,
})

const route = useRoute()
applyQuery(route.query)

const { titleFromQuery, setWikiPageTitle } = useWikiPageTitleQuery()
/** A live article only when the link names one. */
const liveTitle = titleFromQuery.value
const article = computed(() => liveTitle ?? ARTICLE_TITLE)
/** Fixed HTML, chosen once: changing the entry point takes effect when the page reloads. */
const fixedHtml = liveTitle
  ? undefined
  : articleHtml({ citationNeeded: settings.entry === 'suggestion' })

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
          <NoticeSettingsPanel />
          <SuggestionSettingsPanel :detected-count="suggestionCount" />
        </template>
      </SettingsPopover>
    </template>

    <ArticleLive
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

    <PrototypeHints :fixed-article="!liveTitle" />
  </ChromeWrapper>
</template>
