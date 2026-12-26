import type { FoodProduct, NutrientDefinition, NutrientRow, NutriScoreGrade } from "../types/food";

export const OFF_V2_BASE = "https://world.openfoodfacts.org/api/v2";
export const OFF_SEARCH_BASE = "https://search.openfoodfacts.org";

export const PRODUCT_FIELDS = [
  "code",
  "product_name",
  "product_name_pt",
  "brands",
  "quantity",
  "image_front_url",
  "image_front_small_url",
  "image_url",
  "nutriscore_grade",
  "nova_group",
  "allergens_tags",
  "traces_tags",
  "ingredients_text",
  "ingredients_text_pt",
  "nutriments",
  "categories_tags",
].join(",");

export const FEATURED_CODES = [
  "3017620422003",
  "7891000100103",
  "5449000000996",
  "7622210449283",
  "8076809513388",
  "7891910000197",
];

export const NUTRIENTS: NutrientDefinition[] = [
  { key: "energy-kcal", label: "Valor energético", unit: "kcal" },
  { key: "fat", label: "Gorduras totais", unit: "g" },
  { key: "saturated-fat", label: "Gorduras saturadas", unit: "g", indent: true },
  { key: "carbohydrates", label: "Carboidratos", unit: "g" },
  { key: "sugars", label: "Açúcares", unit: "g", indent: true },
  { key: "fiber", label: "Fibra alimentar", unit: "g" },
  { key: "proteins", label: "Proteínas", unit: "g" },
  { key: "salt", label: "Sal", unit: "g" },
  { key: "sodium", label: "Sódio", unit: "g", indent: true },
];

export const ALLERGEN_LABELS_PT: Record<string, string> = {
  milk: "Leite",
  nuts: "Frutas de casca rija",
  peanuts: "Amendoim",
  soybeans: "Soja",
  gluten: "Glúten",
  eggs: "Ovos",
  fish: "Peixe",
  crustaceans: "Crustáceos",
  molluscs: "Moluscos",
  sesame: "Gergelim",
  "sesame-seeds": "Gergelim",
  celery: "Aipo",
  mustard: "Mostarda",
  lupin: "Tremoço",
  sulphites: "Sulfitos",
  "sulphur-dioxide-and-sulphites": "Sulfitos",
};

export const NOVA_LABELS: Record<number, string> = {
  1: "Não processado ou minimamente processado",
  2: "Ingrediente culinário processado",
  3: "Alimento processado",
  4: "Alimento ultraprocessado",
};

interface RawProduct {
  code?: string;
  product_name?: string;
  product_name_pt?: string;
  brands?: string | string[];
  quantity?: string;
  image_front_url?: string;
  image_front_small_url?: string;
  image_url?: string;
  nutriscore_grade?: string;
  nova_group?: number | string | null;
  allergens_tags?: string[];
  traces_tags?: string[];
  allergens?: string[];
  ingredients_text?: string;
  ingredients_text_pt?: string;
  nutriments?: Record<string, unknown>;
  categories_tags?: string[];
  categories?: string[];
}

export class ApiError extends Error {
  status: number;

  constructor(message: string, status = 0) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, { signal, headers: { Accept: "application/json" } });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError("Não foi possível conectar ao Open Food Facts. Verifique sua conexão.");
  }
  const contentType = response.headers.get("content-type") ?? "";
  if (!response.ok || !contentType.includes("json")) {
    throw new ApiError(
      `O Open Food Facts está indisponível no momento (HTTP ${response.status}). Tente novamente em instantes.`,
      response.status,
    );
  }
  return (await response.json()) as T;
}

export function isBarcode(value: string): boolean {
  return /^\d{6,14}$/.test(value.trim());
}

export function normalizeGrade(grade: unknown): NutriScoreGrade {
  if (typeof grade !== "string") return "unknown";
  const lower = grade.toLowerCase();
  return lower === "a" || lower === "b" || lower === "c" || lower === "d" || lower === "e" ? lower : "unknown";
}

export function normalizeNova(value: unknown): number | null {
  const parsed = typeof value === "string" ? Number.parseInt(value, 10) : value;
  return typeof parsed === "number" && [1, 2, 3, 4].includes(parsed) ? parsed : null;
}

export function translateTag(tag: string): string {
  const clean = tag.includes(":") ? tag.split(":").slice(1).join(":") : tag;
  const known = ALLERGEN_LABELS_PT[clean];
  if (known) return known;
  const words = clean.replace(/-/g, " ").trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : tag;
}

function brandsToString(brands: string | string[] | undefined): string {
  if (Array.isArray(brands)) {
    return brands.map((brand) => translateTag(brand)).join(", ");
  }
  return brands?.trim() ?? "";
}

function nutrientValue(nutriments: Record<string, unknown> | undefined, key: string): number | null {
  if (!nutriments) return null;
  const raw = nutriments[`${key}_100g`] ?? nutriments[key];
  const value = typeof raw === "string" ? Number.parseFloat(raw) : raw;
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function extractNutrients(nutriments: Record<string, unknown> | undefined): NutrientRow[] {
  return NUTRIENTS.map((definition) => ({
    key: definition.key,
    label: definition.label,
    unit: definition.unit,
    indent: definition.indent,
    value: nutrientValue(nutriments, definition.key),
  }));
}

export function normalizeProduct(raw: RawProduct): FoodProduct | null {
  if (!raw.code) return null;
  const name = raw.product_name_pt?.trim() || raw.product_name?.trim() || "Produto sem nome";
  const allergens = raw.allergens_tags ?? raw.allergens ?? [];
  return {
    code: String(raw.code),
    name,
    brands: brandsToString(raw.brands),
    quantity: raw.quantity?.trim() ?? "",
    imageUrl: raw.image_front_small_url || raw.image_front_url || raw.image_url || "",
    nutriScore: normalizeGrade(raw.nutriscore_grade),
    novaGroup: normalizeNova(raw.nova_group),
    allergens: allergens.map(translateTag),
    traces: (raw.traces_tags ?? []).map(translateTag),
    ingredients: raw.ingredients_text_pt?.trim() || raw.ingredients_text?.trim() || "",
    nutrients: extractNutrients(raw.nutriments),
    categories: (raw.categories_tags ?? raw.categories ?? []).map(translateTag).slice(0, 6),
  };
}

export async function fetchProduct(code: string, signal?: AbortSignal): Promise<FoodProduct> {
  const clean = code.trim();
  const data = await getJson<{ status?: number; product?: RawProduct }>(
    `${OFF_V2_BASE}/product/${encodeURIComponent(clean)}.json?fields=${PRODUCT_FIELDS}`,
    signal,
  );
  if (data.status === 0 || !data.product) {
    throw new ApiError(`Nenhum produto encontrado para o código ${clean}.`, 404);
  }
  const product = normalizeProduct({ ...data.product, code: data.product.code ?? clean });
  if (!product) throw new ApiError(`Nenhum produto encontrado para o código ${clean}.`, 404);
  return product;
}

export async function searchByText(query: string, signal?: AbortSignal, pageSize = 18): Promise<FoodProduct[]> {
  const params = new URLSearchParams({ q: query.trim(), page_size: String(pageSize) });
  const data = await getJson<{ hits?: RawProduct[] }>(`${OFF_SEARCH_BASE}/search?${params.toString()}`, signal);
  return (data.hits ?? [])
    .map(normalizeProduct)
    .filter((product): product is FoodProduct => product !== null && product.name !== "Produto sem nome");
}

export async function searchByCategory(category: string, signal?: AbortSignal, pageSize = 18): Promise<FoodProduct[]> {
  const params = new URLSearchParams({
    categories_tags: category,
    page_size: String(pageSize),
    fields: PRODUCT_FIELDS,
  });
  const data = await getJson<{ products?: RawProduct[] }>(`${OFF_V2_BASE}/search?${params.toString()}`, signal);
  return (data.products ?? [])
    .map(normalizeProduct)
    .filter((product): product is FoodProduct => product !== null && product.name !== "Produto sem nome");
}

export async function searchProducts(query: string, signal?: AbortSignal): Promise<FoodProduct[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  if (isBarcode(trimmed)) {
    return [await fetchProduct(trimmed, signal)];
  }
  try {
    return await searchByText(trimmed, signal);
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    // Alternativa: busca por marca na API v2 (a busca textual v2 pode exigir login).
    const brand = trimmed.toLowerCase().replace(/\s+/g, "-");
    const params = new URLSearchParams({ brands_tags: brand, page_size: "18", fields: PRODUCT_FIELDS });
    const data = await getJson<{ products?: RawProduct[] }>(`${OFF_V2_BASE}/search?${params.toString()}`, signal);
    return (data.products ?? [])
      .map(normalizeProduct)
      .filter((product): product is FoodProduct => product !== null);
  }
}

export async function fetchFeatured(signal?: AbortSignal): Promise<FoodProduct[]> {
  const results = await Promise.allSettled(FEATURED_CODES.map((code) => fetchProduct(code, signal)));
  const products = results
    .filter((result): result is PromiseFulfilledResult<FoodProduct> => result.status === "fulfilled")
    .map((result) => result.value);
  if (products.length === 0) {
    const reason = results.find((result) => result.status === "rejected") as PromiseRejectedResult | undefined;
    throw reason?.reason instanceof Error ? reason.reason : new ApiError("Não foi possível carregar os destaques.");
  }
  return products;
}

export function formatNutrient(value: number | null, unit: string): string {
  if (value === null) return "—";
  return `${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(value)} ${unit}`;
}

export function nutriScoreLabel(grade: NutriScoreGrade): string {
  return grade === "unknown" ? "Nutri-Score não informado" : `Nutri-Score ${grade.toUpperCase()}`;
}

export function novaLabel(group: number | null): string {
  return group === null ? "Grupo NOVA não informado" : `NOVA ${group} · ${NOVA_LABELS[group]}`;
}

export type ComparisonWinner = "left" | "right" | "tie" | "none";

const GRADE_ORDER: Record<NutriScoreGrade, number> = { a: 1, b: 2, c: 3, d: 4, e: 5, unknown: 99 };

export function compareNutriScore(left: FoodProduct, right: FoodProduct): ComparisonWinner {
  const a = GRADE_ORDER[left.nutriScore];
  const b = GRADE_ORDER[right.nutriScore];
  if (a === 99 || b === 99) return "none";
  if (a === b) return "tie";
  return a < b ? "left" : "right";
}

export function compareNutrient(
  left: FoodProduct,
  right: FoodProduct,
  key: string,
  lowerIsBetter = true,
): ComparisonWinner {
  const a = left.nutrients.find((row) => row.key === key)?.value ?? null;
  const b = right.nutrients.find((row) => row.key === key)?.value ?? null;
  if (a === null || b === null) return "none";
  if (a === b) return "tie";
  const leftBetter = lowerIsBetter ? a < b : a > b;
  return leftBetter ? "left" : "right";
}
