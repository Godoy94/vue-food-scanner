import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  compareNutrient,
  compareNutriScore,
  extractNutrients,
  fetchFeatured,
  fetchProduct,
  formatNutrient,
  isBarcode,
  normalizeGrade,
  normalizeNova,
  normalizeProduct,
  novaLabel,
  nutriScoreLabel,
  searchByCategory,
  searchProducts,
  translateTag,
} from "./openFoodFactsApi";
import type { FoodProduct } from "../types/food";

function jsonResponse(body: unknown, status = 200, contentType = "application/json"): Response {
  return new Response(typeof body === "string" ? body : JSON.stringify(body), {
    status,
    headers: { "Content-Type": contentType },
  });
}

const rawNutella = {
  code: "3017620422003",
  product_name: "Nutella",
  brands: "Ferrero, Nutella",
  quantity: "350 g",
  image_front_small_url: "https://img/nutella.jpg",
  nutriscore_grade: "e",
  nova_group: 4,
  allergens_tags: ["en:milk", "en:nuts", "en:soybeans"],
  traces_tags: [],
  ingredients_text: "açúcar, óleo de palma",
  nutriments: { "energy-kcal_100g": 539, fat_100g: 30.9, sugars_100g: 56.3, proteins_100g: 6.3 },
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("normalização", () => {
  it("reconhece códigos de barras", () => {
    expect(isBarcode("3017620422003")).toBe(true);
    expect(isBarcode(" 78910001 ")).toBe(true);
    expect(isBarcode("nutella")).toBe(false);
    expect(isBarcode("123")).toBe(false);
  });

  it("normaliza Nutri-Score e grupo NOVA", () => {
    expect(normalizeGrade("A")).toBe("a");
    expect(normalizeGrade("unknown")).toBe("unknown");
    expect(normalizeGrade(undefined)).toBe("unknown");
    expect(normalizeNova("3")).toBe(3);
    expect(normalizeNova(7)).toBeNull();
    expect(normalizeNova(null)).toBeNull();
  });

  it("traduz tags de alérgenos", () => {
    expect(translateTag("en:milk")).toBe("Leite");
    expect(translateTag("en:soybeans")).toBe("Soja");
    expect(translateTag("fr:fruits-a-coque")).toBe("Fruits a coque");
    expect(translateTag("ovos")).toBe("Ovos");
  });

  it("extrai nutrientes por 100 g com valores ausentes", () => {
    const rows = extractNutrients(rawNutella.nutriments);
    expect(rows.find((row) => row.key === "energy-kcal")?.value).toBe(539);
    expect(rows.find((row) => row.key === "fiber")?.value).toBeNull();
    expect(extractNutrients(undefined).every((row) => row.value === null)).toBe(true);
  });

  it("normaliza um produto completo", () => {
    const product = normalizeProduct(rawNutella);
    expect(product).toMatchObject({
      code: "3017620422003",
      name: "Nutella",
      brands: "Ferrero, Nutella",
      nutriScore: "e",
      novaGroup: 4,
      allergens: ["Leite", "Frutas de casca rija", "Soja"],
    });
  });

  it("usa nome em português, marcas em lista e descarta produto sem código", () => {
    const product = normalizeProduct({ code: "1", product_name: "Milk", product_name_pt: "Leite", brands: ["xx:parmalat"] });
    expect(product?.name).toBe("Leite");
    expect(product?.brands).toBe("Parmalat");
    expect(normalizeProduct({ product_name: "Sem código" })).toBeNull();
    expect(normalizeProduct({ code: "2" })?.name).toBe("Produto sem nome");
  });
});

describe("fetchProduct", () => {
  it("consulta a API v2 de produto com os campos desejados", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ status: 1, product: rawNutella }));
    vi.stubGlobal("fetch", fetchMock);

    const product = await fetchProduct("3017620422003");

    expect(String(fetchMock.mock.calls[0][0])).toContain(
      "https://world.openfoodfacts.org/api/v2/product/3017620422003.json?fields=",
    );
    expect(product.name).toBe("Nutella");
  });

  it("informa quando o produto não existe", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ status: 0 })));
    await expect(fetchProduct("000")).rejects.toThrow("Nenhum produto encontrado");
  });

  it("trata respostas HTML de indisponibilidade (503)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse("<html></html>", 503, "text/html")));
    await expect(fetchProduct("123456")).rejects.toMatchObject({ name: "ApiError", status: 503 });
  });

  it("trata falha de rede", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    await expect(fetchProduct("123456")).rejects.toBeInstanceOf(ApiError);
  });
});

describe("buscas", () => {
  it("busca por código de barras usando o endpoint de produto", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ status: 1, product: rawNutella }));
    vi.stubGlobal("fetch", fetchMock);
    const results = await searchProducts("3017620422003");
    expect(results).toHaveLength(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain("/api/v2/product/3017620422003.json");
  });

  it("busca textual pelo serviço de busca e ignora produtos sem nome", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({ hits: [rawNutella, { code: "9", brands: ["xx:x"] }] }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const results = await searchProducts("nutella");
    expect(String(fetchMock.mock.calls[0][0])).toBe("https://search.openfoodfacts.org/search?q=nutella&page_size=18");
    expect(results.map((product) => product.code)).toEqual(["3017620422003"]);
  });

  it("retorna vazio para consulta em branco", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect(await searchProducts("   ")).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("usa a busca por marca na API v2 quando a busca textual falha", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("offline"))
      .mockResolvedValueOnce(jsonResponse({ products: [rawNutella] }));
    vi.stubGlobal("fetch", fetchMock);
    const results = await searchProducts("Nutella");
    expect(String(fetchMock.mock.calls[1][0])).toContain("/api/v2/search?brands_tags=nutella");
    expect(results).toHaveLength(1);
  });

  it("busca por categoria na API v2", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ products: [rawNutella] }));
    vi.stubGlobal("fetch", fetchMock);
    const results = await searchByCategory("en:chocolates");
    expect(String(fetchMock.mock.calls[0][0])).toContain("categories_tags=en%3Achocolates");
    expect(results).toHaveLength(1);
  });

  it("carrega destaques ignorando produtos com falha", async () => {
    const fetchMock = vi.fn(async (url: string) =>
      String(url).includes("3017620422003")
        ? jsonResponse({ status: 1, product: rawNutella })
        : jsonResponse({}, 404),
    );
    vi.stubGlobal("fetch", fetchMock);
    const featured = await fetchFeatured();
    expect(featured).toHaveLength(1);
  });

  it("falha nos destaques quando todos os produtos falham", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({}, 500)));
    await expect(fetchFeatured()).rejects.toBeInstanceOf(ApiError);
  });
});

describe("formatação e comparação", () => {
  function product(code: string, grade: FoodProduct["nutriScore"], nutrients: Record<string, number | null>): FoodProduct {
    return {
      code,
      name: code,
      brands: "",
      quantity: "",
      imageUrl: "",
      nutriScore: grade,
      novaGroup: null,
      allergens: [],
      traces: [],
      ingredients: "",
      categories: [],
      nutrients: Object.entries(nutrients).map(([key, value]) => ({ key, label: key, value, unit: "g" })),
    };
  }

  it("formata nutrientes e rótulos", () => {
    expect(formatNutrient(30.9, "g")).toBe("30,9 g");
    expect(formatNutrient(null, "g")).toBe("—");
    expect(nutriScoreLabel("b")).toBe("Nutri-Score B");
    expect(nutriScoreLabel("unknown")).toBe("Nutri-Score não informado");
    expect(novaLabel(4)).toContain("ultraprocessado");
    expect(novaLabel(null)).toBe("Grupo NOVA não informado");
  });

  it("compara Nutri-Score", () => {
    expect(compareNutriScore(product("a", "a", {}), product("b", "d", {}))).toBe("left");
    expect(compareNutriScore(product("a", "e", {}), product("b", "c", {}))).toBe("right");
    expect(compareNutriScore(product("a", "b", {}), product("b", "b", {}))).toBe("tie");
    expect(compareNutriScore(product("a", "unknown", {}), product("b", "b", {}))).toBe("none");
  });

  it("compara nutrientes considerando se menor é melhor", () => {
    const left = product("a", "a", { sugars: 5, proteins: 10, fat: null });
    const right = product("b", "a", { sugars: 20, proteins: 4, fat: 3 });
    expect(compareNutrient(left, right, "sugars")).toBe("left");
    expect(compareNutrient(left, right, "proteins", false)).toBe("left");
    expect(compareNutrient(right, left, "proteins", false)).toBe("right");
    expect(compareNutrient(left, right, "fat")).toBe("none");
    expect(compareNutrient(left, product("c", "a", { sugars: 5 }), "sugars")).toBe("tie");
  });
});
