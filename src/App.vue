<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import ComparePanel from "./components/ComparePanel.vue";
import ProductCard from "./components/ProductCard.vue";
import ProductDetail from "./components/ProductDetail.vue";
import StatePanel from "./components/StatePanel.vue";
import { useComparator } from "./composables/useComparator";
import { fetchFeatured, fetchProduct, isBarcode, searchProducts } from "./services/openFoodFactsApi";
import type { FoodProduct } from "./types/food";

const SUGGESTIONS = ["Nutella", "biscoito", "leite", "aveia", "iogurte", "chocolate"];

const query = ref("");
const activeQuery = ref("");
const results = ref<FoodProduct[]>([]);
const loading = ref(false);
const error = ref("");
const detail = ref<FoodProduct | null>(null);
const detailLoading = ref(false);
const detailError = ref("");

const comparator = useComparator();

const heading = computed(() =>
  activeQuery.value ? `Resultados para “${activeQuery.value}”` : "Produtos em destaque",
);

let requestId = 0;

async function runSearch(term: string) {
  const id = ++requestId;
  activeQuery.value = term.trim();
  loading.value = true;
  error.value = "";
  try {
    const data = term.trim() ? await searchProducts(term) : await fetchFeatured();
    if (id !== requestId) return;
    results.value = data;
    if (isBarcode(term) && data.length === 1) {
      detail.value = data[0];
    }
  } catch (err) {
    if (id !== requestId) return;
    results.value = [];
    error.value = err instanceof Error ? err.message : "Erro inesperado ao buscar produtos.";
  } finally {
    if (id === requestId) loading.value = false;
  }
}

function submitSearch() {
  void runSearch(query.value);
}

function useSuggestion(term: string) {
  query.value = term;
  void runSearch(term);
}

function resetSearch() {
  query.value = "";
  detail.value = null;
  void runSearch("");
}

function retry() {
  void runSearch(activeQuery.value);
}

let detailRequest = 0;
async function openProduct(product: FoodProduct) {
  const id = ++detailRequest;
  detail.value = product;
  detailError.value = "";
  detailLoading.value = true;
  try {
    const full = await fetchProduct(product.code);
    if (id !== detailRequest) return;
    detail.value = full;
    comparator.replace(full);
  } catch (err) {
    if (id !== detailRequest) return;
    detailError.value = err instanceof Error ? err.message : "Não foi possível carregar os detalhes.";
  } finally {
    if (id === detailRequest) detailLoading.value = false;
  }
}

function closeDetail() {
  detail.value = null;
  detailError.value = "";
}

onMounted(() => {
  void runSearch("");
});
</script>

<template>
  <div class="app-shell">
    <header class="hero">
      <div class="container hero-inner">
        <div class="brand">
          <span class="brand-mark" aria-hidden="true">🥑</span>
          <div>
            <p class="eyebrow">Open Food Facts · dados abertos</p>
            <h1>Food Scanner</h1>
          </div>
        </div>
        <p class="hero-text">
          Consultor nutricional de alimentos: busque por nome ou código de barras, veja Nutri-Score, grupo NOVA,
          tabela nutricional e alertas de alérgenos, e compare dois produtos lado a lado.
        </p>
        <form class="search" role="search" @submit.prevent="submitSearch">
          <label class="sr-only" for="food-search">Buscar produto ou código de barras</label>
          <input
            id="food-search"
            v-model="query"
            type="search"
            placeholder="Ex.: Nutella, biscoito ou 3017620422003"
            autocomplete="off"
            data-testid="search-input"
          />
          <button type="submit" class="btn btn-primary" data-testid="search-button">Buscar</button>
          <button v-if="activeQuery" type="button" class="btn btn-ghost" @click="resetSearch">Limpar</button>
        </form>
        <div class="suggestions" aria-label="Sugestões de busca">
          <span class="muted small">Sugestões:</span>
          <button v-for="term in SUGGESTIONS" :key="term" type="button" class="chip" @click="useSuggestion(term)">
            {{ term }}
          </button>
        </div>
      </div>
    </header>

    <main class="container layout" :class="{ 'with-detail': detail }">
      <section class="results" aria-labelledby="results-title">
        <div class="section-head">
          <h2 id="results-title">{{ heading }}</h2>
          <span v-if="!loading && !error" class="muted small">{{ results.length }} produto(s)</span>
        </div>

        <StatePanel v-if="loading" kind="loading" message="Consultando o Open Food Facts…" />
        <StatePanel v-else-if="error" kind="error" :message="error" data-testid="results-error" @retry="retry" />
        <StatePanel
          v-else-if="results.length === 0"
          kind="empty"
          :message="`Nenhum produto encontrado para “${activeQuery}”. Tente outro termo ou um código de barras.`"
          data-testid="results-empty"
        />
        <div v-else class="product-grid" data-testid="product-grid">
          <ProductCard
            v-for="product in results"
            :key="product.code"
            :product="product"
            :selected="comparator.isSelected(product.code)"
            :compare-disabled="comparator.isFull.value"
            @open="openProduct"
            @compare="comparator.toggle"
          />
        </div>
      </section>

      <aside class="side">
        <div v-if="detail" class="detail-wrap">
          <p v-if="detailLoading" class="muted small loading-note" role="status">Atualizando detalhes…</p>
          <p v-if="detailError" class="inline-error" role="alert">
            {{ detailError }}
            <button type="button" class="link-btn" @click="openProduct(detail)">Tentar novamente</button>
          </p>
          <ProductDetail
            :product="detail"
            :selected="comparator.isSelected(detail.code)"
            :compare-disabled="comparator.isFull.value"
            @close="closeDetail"
            @compare="comparator.toggle"
          />
        </div>
        <ComparePanel
          :products="comparator.selection.value"
          @remove="comparator.remove"
          @clear="comparator.clear"
        />
      </aside>
    </main>

    <footer class="footer">
      <div class="container">
        Dados fornecidos pelo
        <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener noreferrer">Open Food Facts</a>
        sob licença ODbL. Informações apenas orientativas.
      </div>
    </footer>
  </div>
</template>
