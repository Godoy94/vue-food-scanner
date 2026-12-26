import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "./App.vue";
import ProductCard from "./components/ProductCard.vue";
import ScoreBadges from "./components/ScoreBadges.vue";
import StatePanel from "./components/StatePanel.vue";
import ComparePanel from "./components/ComparePanel.vue";
import { normalizeProduct } from "./services/openFoodFactsApi";
import type { FoodProduct } from "./types/food";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const products: Record<string, Record<string, unknown>> = {
  "3017620422003": {
    code: "3017620422003",
    product_name: "Nutella",
    brands: "Ferrero",
    nutriscore_grade: "e",
    nova_group: 4,
    allergens_tags: ["en:milk", "en:nuts"],
    nutriments: { sugars_100g: 56.3, proteins_100g: 6.3 },
  },
  "7891000100103": {
    code: "7891000100103",
    product_name: "Leite Condensado",
    brands: "Moça",
    nutriscore_grade: "d",
    nova_group: 4,
    allergens_tags: ["en:milk"],
    nutriments: { sugars_100g: 55, proteins_100g: 7 },
  },
  "8076809513388": {
    code: "8076809513388",
    product_name: "Molho Arrabbiata",
    brands: "Barilla",
    nutriscore_grade: "a",
    nova_group: 3,
    allergens_tags: [],
    nutriments: { sugars_100g: 5, proteins_100g: 1.5 },
  },
};

interface Options {
  failFeatured?: boolean;
  failSearch?: boolean;
  emptySearch?: boolean;
}

function mockApi(options: Options = {}) {
  const fetchMock = vi.fn(async (input: string) => {
    const url = String(input);
    const productMatch = /\/product\/(\d+)\.json/.exec(url);
    if (productMatch) {
      if (options.failFeatured) return jsonResponse({}, 503);
      const product = products[productMatch[1]];
      return product ? jsonResponse({ status: 1, product }) : jsonResponse({ status: 0 });
    }
    if (url.includes("search.openfoodfacts.org")) {
      if (options.failSearch) throw new TypeError("offline");
      if (options.emptySearch) return jsonResponse({ hits: [] });
      return jsonResponse({ hits: [products["3017620422003"], products["8076809513388"]] });
    }
    if (url.includes("/api/v2/search")) {
      if (options.failSearch) return jsonResponse({}, 503);
      return jsonResponse({ products: [] });
    }
    return jsonResponse({}, 404);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

async function mountApp(options: Options = {}) {
  const fetchMock = mockApi(options);
  const wrapper = mount(App);
  await flushPromises();
  return { wrapper, fetchMock };
}

describe("App", () => {
  it("carrega os produtos em destaque", async () => {
    const { wrapper } = await mountApp();
    expect(wrapper.find("h1").text()).toBe("Food Scanner");
    expect(wrapper.text()).toContain("Produtos em destaque");
    expect(wrapper.findAll('[data-testid="product-card"]')).toHaveLength(3);
    expect(wrapper.text()).toContain("Nutella");
  });

  it("busca por nome e mostra os resultados", async () => {
    const { wrapper, fetchMock } = await mountApp();
    await wrapper.get('[data-testid="search-input"]').setValue("chocolate");
    await wrapper.get("form.search").trigger("submit");
    await flushPromises();

    expect(fetchMock.mock.calls.some(([url]) => String(url).includes("q=chocolate"))).toBe(true);
    expect(wrapper.text()).toContain("Resultados para “chocolate”");
    expect(wrapper.findAll('[data-testid="product-card"]')).toHaveLength(2);
  });

  it("busca por código de barras e abre os detalhes", async () => {
    const { wrapper } = await mountApp();
    await wrapper.get('[data-testid="search-input"]').setValue("7891000100103");
    await wrapper.get('form.search').trigger('submit');
    await flushPromises();

    expect(wrapper.get('[data-testid="product-detail"]').text()).toContain("Leite Condensado");
  });

  it("usa sugestões de busca", async () => {
    const { wrapper, fetchMock } = await mountApp();
    const chip = wrapper.findAll(".chip").find((item) => item.text() === "aveia");
    await chip?.trigger("click");
    await flushPromises();
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes("q=aveia"))).toBe(true);
  });

  it("mostra estado vazio quando nada é encontrado", async () => {
    const { wrapper } = await mountApp({ emptySearch: true });
    await wrapper.get('[data-testid="search-input"]').setValue("xyzabc");
    await wrapper.get("form.search").trigger("submit");
    await flushPromises();
    expect(wrapper.get('[data-testid="results-empty"]').text()).toContain("Nenhum produto encontrado");
  });

  it("mostra erro com nova tentativa", async () => {
    const options: Options = { failFeatured: true };
    mockApi(options);
    const wrapper = mount(App);
    await flushPromises();
    expect(wrapper.get('[data-testid="results-error"]').text()).toContain("Tentar novamente");
  });

  it("abre detalhes com tabela nutricional e alérgenos", async () => {
    const { wrapper } = await mountApp();
    await wrapper.findAll(".product-open")[0].trigger("click");
    await flushPromises();

    const detail = wrapper.get('[data-testid="product-detail"]');
    expect(detail.text()).toContain("Nutella");
    expect(detail.get('[data-testid="nutrition-table"]').text()).toContain("56,3 g");
    expect(detail.get('[data-testid="allergen-box"]').text()).toContain("Leite");
    expect(detail.get('[data-testid="allergen-box"]').text()).toContain("Frutas de casca rija");

    await detail.get('[aria-label="Fechar detalhes"]').trigger("click");
    expect(wrapper.find('[data-testid="product-detail"]').exists()).toBe(false);
  });

  it("compara dois produtos lado a lado", async () => {
    const { wrapper } = await mountApp();
    expect(wrapper.get('[data-testid="compare-hint"]').text()).toContain("Selecione 2 produtos");

    const buttons = wrapper.findAll(".btn-compare");
    await buttons[0].trigger("click");
    expect(wrapper.get('[data-testid="compare-hint"]').text()).toContain("Selecione 1 produto");
    await buttons[2].trigger("click");

    const panel = wrapper.get('[data-testid="compare-panel"]');
    expect(panel.find(".compare-table").exists()).toBe(true);
    expect(wrapper.get('[data-testid="compare-verdict"]').text()).toContain("Melhor opção: Molho Arrabbiata");

    await panel.get(".link-btn").trigger("click");
    expect(wrapper.find(".compare-table").exists()).toBe(false);
  });

  it("volta aos destaques ao limpar a busca", async () => {
    const { wrapper } = await mountApp();
    await wrapper.get('[data-testid="search-input"]').setValue("chocolate");
    await wrapper.get("form.search").trigger("submit");
    await flushPromises();
    const clear = wrapper.findAll("button").find((button) => button.text() === "Limpar");
    await clear?.trigger("click");
    await flushPromises();
    expect(wrapper.text()).toContain("Produtos em destaque");
  });
});

describe("componentes", () => {
  const nutella = normalizeProduct(products["3017620422003"]) as FoodProduct;

  it("ProductCard emite eventos de abrir e comparar", async () => {
    const wrapper = mount(ProductCard, { props: { product: nutella, selected: false, compareDisabled: false } });
    await wrapper.get(".product-open").trigger("click");
    await wrapper.get(".btn-compare").trigger("click");
    expect(wrapper.emitted("open")).toHaveLength(1);
    expect(wrapper.emitted("compare")).toHaveLength(1);
    expect(wrapper.text()).toContain("Comparar");
  });

  it("ProductCard desabilita comparação quando o comparador está cheio", () => {
    const wrapper = mount(ProductCard, { props: { product: nutella, selected: false, compareDisabled: true } });
    expect(wrapper.get(".btn-compare").attributes("disabled")).toBeDefined();
  });

  it("ScoreBadges mostra notas e valores desconhecidos", () => {
    const known = mount(ScoreBadges, { props: { grade: "e", nova: 4 } });
    expect(known.get('[data-testid="nutri-badge"]').text()).toContain("E");
    expect(known.get('[data-testid="nova-badge"]').classes()).toContain("nova-4");
    const unknown = mount(ScoreBadges, { props: { grade: "unknown", nova: null, compact: true } });
    expect(unknown.text()).toContain("?");
  });

  it("StatePanel emite retry", async () => {
    const wrapper = mount(StatePanel, { props: { kind: "error", message: "Falhou" } });
    await wrapper.get("button").trigger("click");
    expect(wrapper.emitted("retry")).toHaveLength(1);
  });

  it("ComparePanel remove produto selecionado", async () => {
    const wrapper = mount(ComparePanel, { props: { products: [nutella] } });
    expect(wrapper.text()).toContain("Selecionado: Nutella");
    expect(wrapper.find(".compare-grid").exists()).toBe(false);
  });
});
