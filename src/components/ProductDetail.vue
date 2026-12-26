<script setup lang="ts">
import NutritionTable from "./NutritionTable.vue";
import ScoreBadges from "./ScoreBadges.vue";
import { novaLabel } from "../services/openFoodFactsApi";
import type { FoodProduct } from "../types/food";

defineProps<{
  product: FoodProduct;
  selected: boolean;
  compareDisabled: boolean;
}>();

const emit = defineEmits<{ close: []; compare: [product: FoodProduct] }>();
</script>

<template>
  <section class="detail card" aria-labelledby="detail-title" data-testid="product-detail">
    <div class="card-head">
      <h2 id="detail-title">Detalhes do produto</h2>
      <button type="button" class="icon-btn" aria-label="Fechar detalhes" @click="emit('close')">×</button>
    </div>
    <div class="detail-hero">
      <div class="detail-thumb">
        <img v-if="product.imageUrl" :src="product.imageUrl" :alt="`Imagem de ${product.name}`" />
        <span v-else aria-hidden="true">🍽️</span>
      </div>
      <div>
        <h3>{{ product.name }}</h3>
        <p class="muted">
          {{ product.brands || "Marca não informada" }}
          <template v-if="product.quantity"> · {{ product.quantity }}</template>
        </p>
        <p class="muted small">Código de barras: {{ product.code }}</p>
        <ScoreBadges :grade="product.nutriScore" :nova="product.novaGroup" />
        <p class="muted small">{{ novaLabel(product.novaGroup) }}</p>
      </div>
    </div>

    <div class="allergen-box" :class="{ danger: product.allergens.length > 0 }" data-testid="allergen-box">
      <strong>⚠️ Alérgenos</strong>
      <ul v-if="product.allergens.length" class="tag-list">
        <li v-for="allergen in product.allergens" :key="allergen">{{ allergen }}</li>
      </ul>
      <p v-else class="muted">Nenhum alérgeno declarado.</p>
      <p v-if="product.traces.length" class="muted small">Pode conter traços de: {{ product.traces.join(", ") }}</p>
    </div>

    <NutritionTable :rows="product.nutrients" />

    <details v-if="product.ingredients" class="ingredients">
      <summary>Ingredientes</summary>
      <p>{{ product.ingredients }}</p>
    </details>

    <button
      type="button"
      class="btn btn-primary full"
      :disabled="!selected && compareDisabled"
      @click="emit('compare', product)"
    >
      {{ selected ? "Remover do comparador" : "Adicionar ao comparador" }}
    </button>
  </section>
</template>
