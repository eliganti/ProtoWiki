<script setup lang="ts">
/**
 * Settings menu panel for the team: the PDF notices' text and type, who sees
 * them, the entry point, prototype hints, and links to share.
 */
import { computed, ref, watch } from 'vue'
import {
  CdxButton,
  CdxCheckbox,
  CdxField,
  CdxRadio,
  CdxSelect,
  CdxTextArea,
  CdxTextInput,
  CdxToggleSwitch,
} from '@wikimedia/codex'

import {
  MESSAGE_TYPES,
  VARIANTS,
  copy,
  loadVariant,
  matchingVariant,
  prototypeLink,
  settings,
} from './state'

const variantItems = VARIANTS.map((v) => ({ value: v.id, label: v.name }))
const variantModel = computed({
  get: () => settings.variant || null,
  set: (id: string | null) => {
    if (id) loadVariant(id)
  },
})
watch(copy, () => (settings.variant = matchingVariant()), { deep: true })

const forTest = ref(false)
const link = ref('')
const status = ref('')

async function copyLink() {
  link.value = prototypeLink({ test: forTest.value })
  try {
    await navigator.clipboard.writeText(link.value)
    status.value = forTest.value
      ? 'Copied a link for test participants.'
      : 'Copied a link with this text.'
  } catch {
    status.value = 'Copying was blocked. Copy the link below.'
  }
}
watch([copy, settings, forTest], () => {
  status.value = ''
  link.value = ''
})
</script>

<template>
  <div class="settings-panel notice-settings-panel">
    <div class="settings-panel__intro">
      <h2 class="settings-panel__title">PDF notice</h2>
      <p class="settings-panel__description">
        Change the notices people see after citing a PDF. Your changes are saved in this browser.
      </p>
    </div>

    <CdxField>
      <template #label>Start from</template>
      <CdxSelect
        v-model:selected="variantModel"
        :menu-items="variantItems"
        default-label="Your current text"
      />
    </CdxField>

    <CdxField>
      <template #label>Notice in the citation popup</template>
      <CdxTextArea v-model="copy.popup" autosize />
    </CdxField>
    <CdxField>
      <template #label>Message type</template>
      <CdxSelect v-model:selected="copy.popupType" :menu-items="MESSAGE_TYPES" />
    </CdxField>
    <CdxField>
      <template #label>Button in that notice</template>
      <CdxTextInput v-model="copy.button" />
      <template #help-text>Leave it empty to hide the button.</template>
    </CdxField>

    <CdxField>
      <template #label>Notice at the top of the reference form</template>
      <CdxTextArea v-model="copy.form" autosize />
      <template #help-text>
        Put words in [square brackets] to link them to a field: title, website name, author, date,
        URL or publisher.
      </template>
    </CdxField>
    <CdxField>
      <template #label>Message type</template>
      <CdxSelect v-model:selected="copy.formType" :menu-items="MESSAGE_TYPES" />
    </CdxField>

    <CdxField>
      <CdxToggleSwitch v-model="settings.noticeForExperienced"
        >Show the notices to experienced editors</CdxToggleSwitch
      >
      <template #help-text
        >To see what they get, choose "Experienced editor" in the user settings.</template
      >
    </CdxField>

    <CdxField is-fieldset>
      <template #label>Where people start</template>
      <CdxRadio v-model="settings.entry" name="citoid-pdf-entry" input-value="cite"
        >Cite button in the toolbar</CdxRadio
      >
      <CdxRadio v-model="settings.entry" name="citoid-pdf-entry" input-value="suggestion">
        Suggestion Mode: the sentence is tagged "citation needed"
      </CdxRadio>
    </CdxField>

    <CdxField>
      <CdxToggleSwitch v-model="settings.hints">Show hints</CdxToggleSwitch>
      <template #help-text
        >"Click Cite…" and "Click the field…" guide people through the prototype; they aren't part
        of the design.</template
      >
    </CdxField>
    <CdxField>
      <CdxToggleSwitch v-model="settings.autofill">Paste an example PDF link</CdxToggleSwitch>
      <template #help-text>When the empty "Add a citation" field is selected.</template>
    </CdxField>

    <CdxField is-fieldset>
      <template #label>Share</template>
      <CdxCheckbox v-model="forTest">For test participants (no settings menu)</CdxCheckbox>
      <div>
        <CdxButton @click="copyLink">Copy link</CdxButton>
      </div>
      <p v-if="status" class="notice-settings-panel__status" aria-live="polite">{{ status }}</p>
      <CdxTextInput
        v-if="link && status.startsWith('Copying was blocked')"
        :model-value="link"
        readonly
        aria-label="Link"
      />
    </CdxField>
  </div>
</template>

<style scoped>
.notice-settings-panel__status {
  margin: 0;
  color: var(--color-subtle, #54595d);
  font-size: var(--font-size-small, 14px);
}
</style>
