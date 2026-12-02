<script setup>
import { ref, computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import Button from "primevue/button";
import Slider from "primevue/slider";
import Message from "primevue/message";
import Select from "primevue/select";
import Field from "../../shared/presentation/components/form-field.vue";
import { useWorkspace } from "../../shared/presentation/use-workspace.js";
import { useFormat } from "../../shared/presentation/format.js";
import { downloadFile } from "../../shared/presentation/download-file.js";
import { defaultCriteria } from "../domain/evaluation-scenario.entity.js";
import DistributionResult from "./distribution-result.vue";
import SensitivityPanel from "./sensitivity-panel.vue";
const props = defineProps({
  request: { type: Object, required: true },
  quotes: { type: Array, required: true },
  scenario: { type: Object, default: null },
  simulation: { type: Object, default: null },
  busy: Boolean,
  execute: { type: Function, required: true },
  acceptRun: { type: Function, required: true },
});
const emit = defineEmits(["scenario", "order"]);
const { t } = useI18n(),
  format = useFormat(),
  { services, session } = useWorkspace();
const criteria = ref(
    JSON.parse(
      JSON.stringify(
        props.scenario?.criteria ?? defaultCriteria(props.request),
      ),
    ),
  );
const weighted = computed(() =>
  criteria.value.filter((c) => c.mode === "Weighted"),
);
const price = computed(() => weighted.value.find((c) => c.category === "Price"));
const delivery = computed(() => weighted.value.find((c) => c.category === "DeliveryTime"));
function setPriceWeight(value) {
  if (price.value && delivery.value) {
    price.value.weight = value;
    delivery.value.weight = 100 - value;
  }
}
const weightSum = computed(() =>
  weighted.value.reduce((sum, c) => sum + (c.weight || 0), 0),
);
const dirty = computed(
  () =>
    JSON.stringify(criteria.value) !==
    JSON.stringify(props.scenario?.criteria ?? defaultCriteria(props.request)),
);
const verified = computed(() => props.quotes.filter((q) => q.verified));
const canRun = computed(
  () =>
    props.request.status === "Evaluation" &&
    verified.value.length >= 2 &&
    verified.value.every((q) => ["PEN", "USD"].includes(q.currency?.toUpperCase())) &&
    weightSum.value === 100,
);
const winner = computed(() =>
  props.quotes.find(
    (q) => q.quotationId === props.simulation?.recommendation?.quotationId,
  ),
);
const winnerEvaluation = computed(() =>
  props.simulation?.evaluations.find(
    (evaluation) => evaluation.quotationId === winner.value?.quotationId,
  ),
);
async function savedScenario() {
  let current = props.scenario;
  if (!current || dirty.value) {
    current = await services.value.evaluations.save(props.request.requestId, criteria.value, current);
    emit("scenario", current);
  }
  return current;
}
async function run() {
  await props.execute(async () => {
    const current = await savedScenario();
    await props.acceptRun(
      await services.value.evaluations.simulate(current.scenarioId),
    );
  });
}
// US21: one supplier per complete item instead of a single winner for the request.
async function runDistributed() {
  await props.execute(async () => {
    const current = await savedScenario();
    await props.acceptRun(
      await services.value.evaluations.simulateDistributed(current, props.request),
    );
  });
}
const name = (id) =>
  props.quotes.find((q) => q.quotationId === id)?.supplierBusinessName || id;
// US-TB03: let the purchase manager explain what changed between two saved simulations.
const historyRuns = ref([]),
  targetRunId = ref(null),
  comparison = ref(null);
async function loadHistory(event) {
  if (!event.target.open) return;
  await props.execute(async () => {
    historyRuns.value = await services.value.evaluations.listForRequest(props.request.requestId);
  });
}
async function compareRuns() {
  await props.execute(async () => {
    comparison.value = await services.value.evaluations.compare(
      props.simulation.simulationRunId,
      targetRunId.value,
    );
  });
}
const otherRuns = computed(() =>
  historyRuns.value.filter((run) => !run.distributed && run.simulationRunId !== props.simulation?.simulationRunId),
);
watch(() => props.simulation?.simulationRunId, () => {
  targetRunId.value = null;
  comparison.value = null;
});
watch(targetRunId, () => {
  comparison.value = null;
});
function leaderName(leader) {
  return comparison.value.suppliers.find(({ supplierKey }) => supplierKey === leader?.supplierKey)
    ?.supplierName ?? "—";
}
function delta(value, formatter = String) {
  return value == null ? "—" : (value > 0 ? "+" : "") + formatter(value);
}
// US-TB04: compare a variant that fixes one eligible supplier for a given item against the baseline.
const pinnedItemId = ref(null),
  pinnedQuotationId = ref(null),
  distributedPreview = ref(null);
watch([pinnedItemId, pinnedQuotationId, dirty, () => props.scenario?.version], () => {
  distributedPreview.value = null;
});
async function previewDistributed() {
  await props.execute(async () => {
    distributedPreview.value = await services.value.evaluations.previewDistributed(
      props.scenario.scenarioId,
      pinnedItemId.value,
      pinnedQuotationId.value,
    );
  });
}
// US-TB08
async function exportComparison() {
  await props.execute(async () => {
    downloadFile(await services.value.evaluations.exportComparison(props.simulation.simulationRunId));
  });
}
function friendlyExplanation(raw) {
  if (!raw) return t("criterionNoEvidence");
  const legacy = /^(.*?): '([^']*)' (satisfies|does not satisfy) (Equals|Contains|GreaterThanOrEqual|LessThanOrEqual) '([^']*)'\.$/.exec(raw);
  if (!legacy) return raw;
  const [, criterion, observed, outcome, operator, expected] = legacy;
  return `${criterion}: ${observed === "N/A" ? t("criterionNoEvidence") : `${t("criterionObserved")} ${observed}`}; ${t("criterionNeeds")} ${t("operators." + operator)} ${expected}. ${t(outcome === "satisfies" ? "criterionPass" : "criterionFail")}`;
}
</script>
<template>
  <div class="section-heading">
    <div>
      <h2>{{ t("criteria") }}</h2>
      <p class="muted">{{ t("criteriaIntro") }}</p>
    </div>
    <span v-if="scenario" class="muted"
      >{{ t("version") }} {{ scenario.version }}</span
    >
  </div>
  <section class="panel">
    <div v-if="price && delivery" class="weights-grid">
      <div>
        <label for="price-weight">{{ t('category.Price') }}: {{ price.weight }}%</label>
        <Slider
          id="price-weight"
          :model-value="price.weight"
          :min="0"
          :max="100"
          :step="5"
          :disabled="busy"
          :aria-label="t('priceWeight')"
          @update:model-value="setPriceWeight"
        />
        <span class="muted">{{ t('category.DeliveryTime') }}: {{ delivery.weight }}%</span>
      </div>
      <div class="weight-total">
        <small>{{ t("weightTotal") }}</small
        ><strong :class="{ invalid: weightSum !== 100 }"
          >{{ weightSum }}%</strong
        >
      </div>
    </div>
    <details class="technical-criteria">
      <summary>
        {{ t("mandatory") }} ·
        {{ criteria.filter((c) => c.mode === "Mandatory").length }}
      </summary>
      <ul class="requirements">
        <li
          v-for="criterion in criteria.filter((c) => c.mode === 'Mandatory')"
          :key="criterion.targetField"
        >
          <i class="pi pi-check-circle" />
          <div>
            <strong>{{ criterion.name }}</strong
            ><span
              >{{ t("operators." + criterion.operator) }}
              {{ criterion.expectedValue }} {{ criterion.unitOfMeasure }}</span
            >
          </div>
        </li>
      </ul>
    </details>
    <div class="actions">
      <Button
        :label="t('runComparison')"
        icon="pi pi-play"
        :disabled="busy || !canRun"
        @click="run"
      /><Button
        v-if="request.items.length > 1"
        :label="t('runDistributed')"
        icon="pi pi-sitemap"
        outlined
        :disabled="busy || !canRun"
        @click="runDistributed"
      />
    </div>
    <p class="help-text">{{ t("comparisonHelp") }}</p>
    <details v-if="request.items.length > 1" class="technical-criteria">
      <summary>{{ t("previewFixedSupplier") }}</summary>
      <p class="help-text">{{ t("previewFixedSupplierHelp") }}</p>
      <p v-if="!scenario || dirty" class="help-text">{{ t("previewNeedsSavedScenario") }}</p>
      <div class="form-grid">
        <Field :label="t('fixItem')" v-slot="{ id }"
          ><Select
            :input-id="id"
            v-model="pinnedItemId"
            :options="request.items.map((item) => ({ value: item.itemId, label: item.description }))"
            option-label="label"
            option-value="value"
            :placeholder="t('selectItem')" /></Field
        ><Field :label="t('fixSupplier')" v-slot="{ id }"
          ><Select
            :input-id="id"
            v-model="pinnedQuotationId"
            :options="
              verified.map((q) => ({ value: q.quotationId, label: q.supplierBusinessName }))
            "
            option-label="label"
            option-value="value"
            :placeholder="t('chooseSupplier')" /></Field
        >
      </div>
      <Button
        :label="t('previewVariant')"
        icon="pi pi-filter"
        outlined
        :disabled="busy || !canRun || !scenario || dirty || !pinnedItemId || !pinnedQuotationId"
        @click="previewDistributed"
      />
      <template v-if="distributedPreview">
        <Message v-if="!distributedPreview.canUseVariant" severity="warn">
          {{ t("fixedSupplierNotViable") }}
          <ul>
            <li v-for="(issue, index) in distributedPreview.issues" :key="index">
              <strong v-if="issue.requestedItemId">
                {{ request.items.find((item) => item.itemId === issue.requestedItemId)?.description ?? issue.requestedItemId }}:
              </strong>
              {{ issue.message }}
            </li>
          </ul>
        </Message>
        <template v-else>
          <p>
            {{ t("baselineTotal") }}: {{ format.money(distributedPreview.baseline.totalPen, "PEN") }}
            · {{ t("variantTotal") }}: {{ format.money(distributedPreview.variant.totalPen, "PEN") }}
            · {{ t("difference") }}:
            <strong>{{ format.money(distributedPreview.differencePen, "PEN") }}</strong>
          </p>
          <ul class="requirements">
            <li v-for="allocation in distributedPreview.variant.allocations" :key="allocation.requestedItemId">
              {{ allocation.description }} → <strong>{{ allocation.supplierBusinessName }}</strong>
              · {{ format.money(allocation.amountPen, "PEN") }}
            </li>
          </ul>
        </template>
      </template>
    </details>
  </section>
  <template v-if="simulation"
    ><div class="comparison-toolbar">
      <span class="muted"
        >{{ format.date(simulation.executedAt, true) }} · {{ t("version") }}
        {{ simulation.criteriaVersion }}</span
      ><Button
        :label="t('exportComparison')"
        icon="pi pi-file-excel"
        text
        size="small"
        :disabled="busy"
        @click="exportComparison"
      />
    </div>
    <Message v-if="!simulation.isCurrent" severity="warn">{{
      t("staleComparison")
    }}</Message>
    <section v-if="session.manager && !simulation.distributed" class="panel">
      <details @toggle="loadHistory">
        <summary>{{ t("compareSimulations") }}</summary>
        <p class="help-text">{{ t("compareSimulationsHelp") }}</p>
        <div class="inline-row">
          <Select
            v-model="targetRunId"
            :options="
              otherRuns.map((run) => ({
                value: run.simulationRunId,
                label: format.date(run.executedAt, true) + ' · ' + t('version') + ' ' + run.criteriaVersion,
              }))
            "
            option-label="label"
            option-value="value"
            :placeholder="t('selectSimulation')"
            :aria-label="t('selectSimulation')"
          /><Button
            :label="t('compare')"
            :disabled="busy || !targetRunId"
            @click="compareRuns"
          />
        </div>
        <template v-if="comparison">
          <Message v-if="comparison.warning" severity="warn">{{ comparison.warning }}</Message>
          <p>
            {{ t("comparisonLeaders") }}: {{ leaderName(comparison.baseLeader) }} → {{ leaderName(comparison.targetLeader) }}
          </p>
          <ul v-if="comparison.criteria.length" class="requirements">
            <li v-for="criterion in comparison.criteria" :key="criterion.key">
              {{ criterion.name }} · {{ t("comparisonWeight") }}:
              {{ criterion.baseWeight ?? "—" }} → {{ criterion.targetWeight ?? "—" }}
            </li>
          </ul>
          <p>
            {{ t("leaderChanged") }}:
            <strong>{{ comparison.leaderChanged ? t("yes") : t("no") }}</strong>
            · {{ t("weightsChanged") }}:
            <strong>{{ comparison.weightsChanged ? t("yes") : t("no") }}</strong>
            · {{ t("explainedByWeights") }}:
            <strong>{{ comparison.canAttributeChangesToWeights ? t("yes") : t("no") }}</strong>
          </p>
          <ul v-if="comparison.inputDifferences.length" class="requirements">
            <li v-for="(difference, index) in comparison.inputDifferences" :key="index">
              {{ difference.explanation }}
              <small v-if="difference.baseValue || difference.targetValue" class="muted block"
                >{{ difference.baseValue ?? "—" }} → {{ difference.targetValue ?? "—" }}</small
              >
            </li>
          </ul>
          <div class="table-scroll">
            <table class="comparison-table">
              <thead>
                <tr>
                  <th>{{ t("supplier") }}</th>
                  <th>{{ t("rank") }} ({{ t("version") }} {{ comparison.baseCriteriaVersion }})</th>
                  <th>{{ t("rank") }} ({{ t("version") }} {{ comparison.targetCriteriaVersion }})</th>
                  <th>{{ t("score") }} ({{ t("version") }} {{ comparison.baseCriteriaVersion }})</th>
                  <th>{{ t("score") }} ({{ t("version") }} {{ comparison.targetCriteriaVersion }})</th>
                  <th>{{ t("comparisonChange") }}</th>
                  <th>{{ t("comparisonContributions") }}</th>
                </tr>
              </thead>
              <tbody>
                <template v-for="supplier in comparison.suppliers" :key="supplier.supplierKey">
                  <tr v-for="quotation in supplier.quotations" :key="quotation.quotationId">
                    <td>
                      {{ supplier.supplierName }}
                      <small v-if="supplier.quotations.length > 1" class="block muted">{{ quotation.quotationId }}</small>
                    </td>
                    <td>{{ quotation.baseRank ?? "—" }}</td>
                    <td>{{ quotation.targetRank ?? "—" }}</td>
                    <td>{{ quotation.baseScore !== null ? format.score(quotation.baseScore) : "—" }}</td>
                    <td>{{ quotation.targetScore !== null ? format.score(quotation.targetScore) : "—" }}</td>
                    <td>
                      {{ t("rank") }}: {{ delta(quotation.rankChange) }}<br />
                      {{ t("score") }}: {{ delta(quotation.scoreChange, format.score) }}
                    </td>
                    <td>
                      <ul v-if="quotation.contributions?.length" class="requirements">
                        <li v-for="criterion in quotation.contributions" :key="criterion.key">
                          {{ criterion.name }}:
                          {{ criterion.baseContribution == null ? "—" : format.score(criterion.baseContribution) }} →
                          {{ criterion.targetContribution == null ? "—" : format.score(criterion.targetContribution) }}
                          ({{ delta(criterion.contributionChange, format.score) }})
                        </li>
                      </ul>
                      <span v-else>—</span>
                    </td>
                  </tr>
                </template>
              </tbody>
            </table>
          </div>
        </template>
      </details>
    </section>
    <section v-if="simulation.exchangeRate" class="exchange-rate-card" aria-live="polite">
      <i class="pi pi-arrow-right-arrow-left" />
      <div>
        <strong>{{ t("exchangeRateApplied") }}</strong>
        <p>
          1 {{ simulation.exchangeRate.sourceCurrency }} =
          {{ simulation.exchangeRate.rate }} {{ simulation.exchangeRate.targetCurrency }}
          · {{ t("saleRate") }}
        </p>
        <small>
          {{ simulation.exchangeRate.source }} ·
          {{ t("publishedOn") }} {{ format.date(simulation.exchangeRate.publishedOn) }} ·
          {{ t("retrievedAt") }} {{ format.date(simulation.exchangeRate.retrievedAt, true) }}
        </small>
      </div>
    </section>
    <DistributionResult
      v-if="simulation.distributed && simulation.distribution"
      :request="request"
      :quotes="quotes"
      :simulation="simulation"
      :busy="busy"
      @order="emit('order')"
    />
    <template v-else>
    <div v-if="winner" class="recommendation">
      <span class="recommendation-icon"><i class="pi pi-trophy" /></span>
      <div>
        <span class="eyebrow">{{ t("recommended") }}</span>
        <h3>{{ winner.supplierBusinessName }}</h3>
        <p>
          {{ format.money(winnerEvaluation?.comparisonTotal ?? winner.total, winnerEvaluation?.comparisonCurrency ?? winner.currency) }}
          <template v-if="winnerEvaluation?.conversionApplied">
            ({{ format.money(winnerEvaluation.originalTotal, winnerEvaluation.originalCurrency) }})
          </template>
          · {{ t("score") }}
          {{ format.score(simulation.recommendation.score) }} / 100
        </p>
      </div>
      <Button
        v-if="session.manager"
        :label="t('reviewOrder')"
        icon="pi pi-arrow-right"
        icon-pos="right"
        :disabled="busy || !simulation.isCurrent"
        @click="emit('order')"
      />
    </div>
    <section class="panel table-panel">
      <div class="table-scroll">
        <table class="comparison-table">
          <thead>
            <tr>
              <th>{{ t("supplier") }}</th>
              <th>{{ t("originalTotal") }}</th>
              <th>{{ t("comparisonTotal") }}</th>
              <th>{{ t("status") }}</th>
              <th>{{ t("score") }}</th>
              <th>{{ t("rank") }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="evaluation in simulation.evaluations"
              :key="evaluation.quotationId"
            >
              <td>{{ name(evaluation.quotationId) }}</td>
              <td>{{ format.money(evaluation.originalTotal, evaluation.originalCurrency) }}</td>
              <td>
                <strong>{{ format.money(evaluation.comparisonTotal, evaluation.comparisonCurrency) }}</strong>
                <small v-if="evaluation.conversionApplied" class="conversion-note">{{ t("convertedWithOfficialRate") }}</small>
              </td>
              <td :class="evaluation.isEligible ? 'eligible' : 'invalid'">
                {{ evaluation.isEligible ? t("eligible") : t("excluded") }}
              </td>
              <td>
                <strong class="score">{{
                  format.score(evaluation.totalScore)
                }}</strong>
                / 100
              </td>
              <td>{{ evaluation.rank ?? "—" }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
    <section class="panel">
      <h3>{{ t("details") }}</h3>
      <details
        v-for="evaluation in simulation.evaluations"
        :key="evaluation.quotationId"
        class="evaluation-details"
      >
        <summary>{{ name(evaluation.quotationId) }}</summary>
        <p
          v-for="(reason, index) in evaluation.exclusionReasons"
          :key="'reason' + index"
        >
          {{ friendlyExplanation(reason.explanation) }}
        </p>
        <div
          v-for="result in evaluation.criterionResults"
          :key="result.criterionId"
          class="criterion-result"
        >
          <span>{{ friendlyExplanation(result.explanation) }}</span
          ><strong>{{ format.score(result.weightedContribution) }}</strong>
        </div>
      </details>
    </section>
    </template></template
  >
  <p v-else class="empty-state">{{ t("emptyComparison") }}</p>
  <SensitivityPanel
    v-if="session.manager"
    :request="request"
    :quotes="quotes"
    :scenario="scenario"
    :busy="busy"
    :execute="execute"
    :accept-run="acceptRun"
    @scenario="(value) => emit('scenario', value)"
  />
</template>
