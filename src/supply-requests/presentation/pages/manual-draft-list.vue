<script setup>
import { ref, onMounted, onUnmounted } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import Button from "primevue/button";
import DataTable from "primevue/datatable";
import Column from "primevue/column";
import Feedback from "../../../shared/presentation/components/feedback-notice.vue";
import {
  useWorkspace,
  useFeedback,
} from "../../../shared/presentation/use-workspace.js";
import { useFormat } from "../../../shared/presentation/format.js";
// US-TB09: drafts the specialist started and has not submitted yet.
const { t } = useI18n(),
  router = useRouter(),
  format = useFormat(),
  { services } = useWorkspace();
const { busy, error, execute } = useFeedback();
const drafts = ref([]);
let controller;
async function load() {
  controller?.abort();
  controller = new AbortController();
  await execute(async () => {
    drafts.value = await services.value.drafts.list(controller.signal);
  });
}
function label(draft) {
  return draft.content?.items?.[0]?.description || t("draftWithoutDescription");
}
onMounted(load);
onUnmounted(() => controller?.abort());
</script>
<template>
  <Button
    :label="t('back')"
    icon="pi pi-arrow-left"
    text
    :disabled="busy"
    @click="router.push('/requests')"
  />
  <div class="page-heading">
    <div>
      <p class="eyebrow">SMARTQUOTE</p>
      <h1>{{ t("myDrafts") }}</h1>
      <p class="muted">{{ t("myDraftsIntro") }}</p>
    </div>
    <Button
      :label="t('newDraft')"
      icon="pi pi-plus"
      @click="router.push('/requests/drafts/new')"
    />
  </div>
  <Feedback :error="error" />
  <section class="panel">
    <DataTable :value="drafts" :loading="busy" responsive-layout="scroll"
      ><template #empty
        ><div class="empty-state">{{ t("emptyDrafts") }}</div></template
      ><Column :header="t('description')"
        ><template #body="{ data: row }"
          ><button
            class="text-button request-title"
            @click="router.push('/requests/drafts/' + row.draftId)"
          >
            {{ label(row) }}</button
          ></template
        ></Column
      ><Column :header="t('updatedAt')"
        ><template #body="{ data: row }">{{
          format.date(row.updatedAt, true)
        }}</template></Column
      ><Column>
        <template #body="{ data: row }">
          <Button
            :label="t('continueDraft')"
            icon="pi pi-arrow-right"
            text
            @click="router.push('/requests/drafts/' + row.draftId)"
          />
        </template>
      </Column>
    </DataTable>
  </section>
</template>
