<script setup lang="ts">
import { computed } from "vue";
import ScoreBadges from "./ScoreBadges.vue";
import { compareNutrient, compareNutriScore, formatNutrient } from "../services/openFoodFactsApi";
import type { ComparisonWinner } from "../services/openFoodFactsApi";
import type { FoodProduct } from "../types/food";

const props = defineProps<{ products: FoodProduct[] }>();
const emit = defineEmits<{ remove: [code: string]; clear: [] }>();

const pair = computed(() => (props.products.length === 2 ? [props.products[0], props.products[1]] : null));

const rows = computed(() => {
  if (!pair.value) return [];
  const [left, right] = pair.value;
  const keys = left.nutrients.map((row) => ({
    key: row.key,
    label: row.label,
    unit: row.unit,
    lowerIsBetter: row.key !== "proteins" && row.key !== "fiber",
  }));
  return keys.map((item) => ({
    ...item,
    left: left.nutrients.find((row) => row.key === item.key)?.value ?? null,
    right: right.nutrients.find((row) => row.key === item.key)?.value ?? null,
    winner: compareNutrient(left, right, item.key, item.lowerIsBetter),
  }));
});

const scoreWinner = computed<ComparisonWinner>(() =>
  pair.value ? compareNutriScore(pair.value[0], pair.value[1]) : "none",
);

function winnerText(winner: ComparisonWinner): string {
  if (!pair.value) return "";
  if (winner === "left") return `Melhor opção: ${pair.value[0].name}`;
  if (winner === "right") return `Melhor opção: ${pair.value[1].name}`;
  if (winner === "tie") return "Empate no Nutri-Score";
  return "Nutri-Score indisponível para comparação";
}
</script>

<template>
  <section class="card compare" aria-labelledby="compare-title" data-testid="compare-panel">
    <div class="card-head">
      <h2 id="compare-title">Comparador lado a lado</h2>
      <button v-if="products.length" type="button" class="link-btn" @click="emit('clear')">Limpar</button>
    </div>

    <p v-if="products.length < 2" class="muted" data-testid="compare-hint">
      Selecione {{ 2 - products.length }} produto{{ 2 - products.length > 1 ? "s" : "" }} para comparar.
      <template v-if="products.length === 1"> Selecionado: <strong>{{ products[0].name }}</strong>.</template>
    </p>

    <div v-if="pair" class="compare-grid">
      <div
        v-for="(product, index) in pair"
        :key="product.code"
        class="compare-col"
        :class="{ winner: (index === 0 && scoreWinner === 'left') || (index === 1 && scoreWinner === 'right') }"
      >
        <button type="button" class="icon-btn small" :aria-label="`Remover ${product.name} do comparador`" @click="emit('remove', product.code)">
          ×
        </button>
        <div class="compare-thumb">
          <img v-if="product.imageUrl" :src="product.imageUrl" :alt="`Imagem de ${product.name}`" />
          <span v-else aria-hidden="true">🍽️</span>
        </div>
        <h3>{{ product.name }}</h3>
        <p class="muted small">{{ product.brands || "Marca não informada" }}</p>
        <ScoreBadges :grade="product.nutriScore" :nova="product.novaGroup" compact />
        <p class="small" :class="{ danger: product.allergens.length }">
          {{ product.allergens.length ? `Alérgenos: ${product.allergens.join(", ")}` : "Sem alérgenos declarados" }}
        </p>
      </div>
    </div>

    <p v-if="pair" class="compare-verdict" data-testid="compare-verdict">{{ winnerText(scoreWinner) }}</p>

    <table v-if="pair" class="nutrition-table compare-table">
      <thead>
        <tr>
          <th scope="col">Nutriente (100 g)</th>
          <th scope="col">{{ pair[0].name }}</th>
          <th scope="col">{{ pair[1].name }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="row.key">
          <th scope="row">{{ row.label }}</th>
          <td :class="{ best: row.winner === 'left' }">{{ formatNutrient(row.left, row.unit) }}</td>
          <td :class="{ best: row.winner === 'right' }">{{ formatNutrient(row.right, row.unit) }}</td>
        </tr>
      </tbody>
    </table>
  </section>
</template>
