<script setup lang="ts">
/**
 * The template's description as today's template dialog shows it
 * (`ve.ui.MWTemplatePage`): the TemplateData description, then
 * "visualeditor-dialog-transclusion-see-template" with a link to the
 * template's page (opens in a new tab). Without a description:
 * "visualeditor-dialog-transclusion-no-template-description".
 */
import { computed } from 'vue'

import { templatePageUrl } from './templateData'

const props = defineProps<{ description: string; template: string; host: string }>()
const href = computed(() => templatePageUrl(props.host, props.template))
</script>

<template>
  <p v-if="!description.trim()" class="template-doc template-doc--extra">
    The “{{ template }}” template doesn't yet have a description, but there might be some
    information on the <a :href="href" target="_blank" rel="noopener">template's page</a>.
  </p>
  <template v-else>
    <p class="template-doc">{{ description }}</p>
    <p class="template-doc template-doc--extra">
      Templates are user-generated and may lack complete descriptions. There might be additional
      information on this <a :href="href" target="_blank" rel="noopener">template's page</a>.
    </p>
  </template>
</template>
