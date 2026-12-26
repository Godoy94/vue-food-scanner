# Food Scanner

Consultor nutricional de alimentos construído com **Vue 3.5.48** (`<script setup lang="ts">`, Composition API + composables) e **TypeScript**, consumindo a **Open Food Facts API** (pública e sem chave de API).

![Captura de tela do Food Scanner](docs/screenshot.png)

## Funcionalidades

- **Busca por nome de produto ou código de barras** (`/api/v2/product/{código}.json`), com sugestões rápidas.
- **Produtos em destaque** carregados a partir de códigos de barras conhecidos.
- **Badges Nutri-Score (A–E) e grupo NOVA (1–4)** com cores e descrições em português.
- **Detalhes do produto** com tabela nutricional por 100 g/ml (energia, gorduras, carboidratos, açúcares, fibras, proteínas, sal e sódio) e lista de ingredientes.
- **Alertas de alérgenos** e traços traduzidos para pt-BR.
- **Comparador lado a lado** de dois produtos, com veredito pelo Nutri-Score e destaque do melhor valor por nutriente.
- **Estados de carregamento, erro com nova tentativa e estado vazio**.

> Observação: a busca textual `/api/v2/search?search_terms=` do Open Food Facts passou a exigir login (HTTP 503). Por isso a busca por nome usa o serviço público de busca do Open Food Facts (`search.openfoodfacts.org`) e, se ele falhar, recorre à busca por marca em `/api/v2/search?brands_tags=`.

## Stack

- **Vue 3.5.48** (Composition API + `<script setup lang="ts">`)
- **TypeScript 6** (modo estrito + `vue-tsc`)
- **Vite 8** + `@vitejs/plugin-vue`
- **Vitest 5** + `@vue/test-utils` + jsdom (testes com `fetch` mockado)
- **ESLint 10** + `eslint-plugin-vue` + `typescript-eslint`
- **GitHub Actions** (CI em Node 22: lint, testes e build)

## Estrutura de pastas

```text
src/
├── components/
│   ├── ComparePanel.vue
│   ├── NutritionTable.vue
│   ├── ProductCard.vue
│   ├── ProductDetail.vue
│   ├── ScoreBadges.vue
│   └── StatePanel.vue
├── composables/
│   └── useComparator.ts
├── services/
│   └── openFoodFactsApi.ts
├── types/
│   └── food.ts
├── App.vue
├── main.ts
└── style.css
```

## Como rodar

```bash
npm install
npm run dev      # servidor de desenvolvimento
npm run lint     # ESLint
npm test         # testes unitários e de componente
npm run build    # checagem de tipos + build de produção
npm run preview  # pré-visualiza o build
```

## API

- `https://world.openfoodfacts.org/api/v2/product/{código}.json`
- `https://world.openfoodfacts.org/api/v2/search`
- `https://search.openfoodfacts.org/search?q=...`

Nenhuma chave de API é necessária.
