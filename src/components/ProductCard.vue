<script setup lang="ts">
import ScoreBadges from "./ScoreBadges.vue";
import type { FoodProduct } from "../types/food";

defineProps<{
  product: FoodProduct;
  selected: boolean;
  compareDisabled: boolean;
}>();

const emit = defineEmits<{ open: [product: FoodProduct]; compare: [product: FoodProduct] }>();
</script>

<template>
  <article class="product-card" :class="{ selected }" data-testid="product-card">
    <button type="button" class="product-open" @click="emit('open', product)">
      <div class="product-thumb">
        <img v-if="product.imageUrl" :src="product.imageUrl" :alt="`Imagem de ${product.name}`" loading="lazy" />
        <span v-else aria-hidden="true">🍽️</span>
      </div>
      <div class="product-info">
        <h3>{{ product.name }}</h3>
        <p class="muted">{{ product.brands || "Marca não informada" }}</p>
        <ScoreBadges :grade="product.nutriScore" :nova="product.novaGroup" compact />
      </div>
    </button>
    <button
      type="button"
      class="btn btn-compare"
      :class="{ active: selected }"
      :disabled="!selected && compareDisabled"
      :aria-pressed="selected"
      @click="emit('compare', product)"
    >
      {{ selected ? "✓ No comparador" : "Comparar" }}
    </button>
  </article>
</template>
