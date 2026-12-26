<script setup lang="ts">
import { formatNutrient } from "../services/openFoodFactsApi";
import type { NutrientRow } from "../types/food";

defineProps<{ rows: NutrientRow[] }>();
</script>

<template>
  <table class="nutrition-table" data-testid="nutrition-table">
    <caption>Informação nutricional por 100 g / 100 ml</caption>
    <thead>
      <tr>
        <th scope="col">Nutriente</th>
        <th scope="col">Por 100 g</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="row in rows" :key="row.key" :class="{ indent: row.indent }">
        <th scope="row">{{ row.indent ? "dos quais " : "" }}{{ row.label.toLowerCase() === row.label ? row.label : row.label }}</th>
        <td>{{ formatNutrient(row.value, row.unit) }}</td>
      </tr>
    </tbody>
  </table>
</template>
