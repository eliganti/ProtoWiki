<script setup lang="ts">
/**
 * The template's description as today's template dialog shows it
 * (`ve.ui.MWTemplatePage`): the TemplateData description, then
 * "visualeditor-dialog-transclusion-see-template" with a link to the
 * template's page (opens in a new tab).
 */
import { computed } from 'vue'

import { templatePageUrl } from './templateData'

const props = defineProps<{ description: string; template: string; host: string }>()
const href = computed(() => templatePageUrl(props.host, props.template))
</script>

<template>
  <p class="template-doc">{{ description }}</p>
  <p class="template-doc template-doc--extra">
    Templates are user-generated and may lack complete descriptions. There might be additional
    information on this <a :href="href" target="_blank" rel="noopener">template's page</a>.
  </p>
</template>
