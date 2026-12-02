<script setup>
import { ref, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute, useRouter } from "vue-router";
import Button from "primevue/button";
import InputText from "primevue/inputtext";
import Select from "primevue/select";
import Field from "../../../shared/presentation/components/form-field.vue";
import Feedback from "../../../shared/presentation/components/feedback-notice.vue";
import ItemsEditor from "../components/request-items-editor.vue";
import { newItem } from "../components/request-item-defaults.js";
import {
  useWorkspace,
  useFeedback,
} from "../../../shared/presentation/use-workspace.js";
// US-TB09: save and resume an incomplete purchase request. Unlike a regular
// request, the draft accepts missing fields and is only validated by the
// server at the point of submission.
const { t } = useI18n(),
  route = useRoute(),
  router = useRouter(),
  { session, services } = useWorkspace();
const { busy, error, success, execute } = useFeedback();
const draftId = route.params.id === "new" ? null : route.params.id;
const draft = ref(null);
let savedContent;
const content = ref({ requiredDate: null, priority: "Normal", items: [newItem()] });
const todayIso = new Date().toLocaleDateString("en-CA");
onMounted(() => {
  if (draftId)
    execute(async () => {
      draft.value = await services.value.drafts.get(draftId);
      content.value = {
        requiredDate: draft.value.content.requiredDate,
        priority: draft.value.content.priority ?? "Normal",
        items: draft.value.content.items?.length ? draft.value.content.items : [newItem()],
      };
      savedContent = JSON.stringify(content.value);
    });
});
async function persistDraft() {
  const store = services.value.drafts;
  const isNew = !draft.value;
  draft.value = isNew
    ? await store.create(content.value)
    : await store.edit(draft.value, content.value);
  savedContent = JSON.stringify(content.value);
  if (isNew) await router.replace("/requests/drafts/" + draft.value.draftId);
}
async function save() {
  await execute(persistDraft, t("draftSaved"));
}
async function submit() {
  const result = await execute(async () => {
    if (savedContent !== JSON.stringify(content.value)) await persistDraft();
    return services.value.drafts.submit(draft.value);
  });
  if (result) router.push("/requests/" + result.requestId);
}
</script>
<template>
  <Button
    :label="t('back')"
    icon="pi pi-arrow-left"
    text
    :disabled="busy"
    @click="router.push('/requests/drafts')"
  />
  <div class="page-heading">
    <div>
      <h1>{{ t("manualDraftTitle") }}</h1>
      <p class="muted">{{ t("manualDraftIntro") }}</p>
    </div>
  </div>
  <Feedback :error="error" :success="success" />
  <p v-if="!session.production" class="empty-state">{{ t("productionOnly") }}</p>
  <p v-else-if="draftId && !draft" class="empty-state" role="status">
    {{ busy ? t("loading") : t("draftUnavailable") }}
  </p>
  <form v-else @submit.prevent="save" class="stack">
    <fieldset :disabled="busy" class="form-fieldset">
      <div class="panel form-grid">
        <Field :label="t('requiredDate')" v-slot="{ id }"
          ><InputText
            :id="id"
            v-model="content.requiredDate"
            type="date"
            :min="todayIso" /></Field
        ><Field :label="t('priority')" v-slot="{ id }"
          ><Select
            :input-id="id"
            :aria-label="t('priority')"
            v-model="content.priority"
            :options="
              ['Normal', 'High', 'Emergency'].map((value) => ({
                value,
                label: t('priorities.' + value),
              }))
            "
            option-label="label"
            option-value="value"
        /></Field>
      </div>
      <ItemsEditor v-model="content.items" :strict="false" />
    </fieldset>
    <p class="help-text">{{ t("draftHelp") }}</p>
    <div class="actions">
      <Button
        type="submit"
        :label="t('saveDraft')"
        icon="pi pi-save"
        outlined
        :loading="busy"
      /><Button
        v-if="draft"
        :label="t('submitDraft')"
        icon="pi pi-check"
        :disabled="busy"
        @click="submit"
      />
    </div>
  </form>
</template>
