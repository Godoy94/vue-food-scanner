<script setup lang="ts">
import { novaLabel, nutriScoreLabel } from "../services/openFoodFactsApi";
import type { NutriScoreGrade } from "../types/food";

defineProps<{
  grade: NutriScoreGrade;
  nova: number | null;
  compact?: boolean;
}>();
</script>

<template>
  <div class="badges">
    <span class="badge nutri" :class="`nutri-${grade}`" :title="nutriScoreLabel(grade)" data-testid="nutri-badge">
      <small v-if="!compact">Nutri-Score</small>
      <strong>{{ grade === "unknown" ? "?" : grade.toUpperCase() }}</strong>
    </span>
    <span
      class="badge nova"
      :class="nova ? `nova-${nova}` : 'nova-unknown'"
      :title="novaLabel(nova)"
      data-testid="nova-badge"
    >
      <small v-if="!compact">NOVA</small>
      <strong>{{ nova ?? "?" }}</strong>
    </span>
  </div>
</template>
