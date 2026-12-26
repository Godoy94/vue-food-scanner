import { describe, expect, it } from "vitest";
import { useComparator } from "./useComparator";
import type { FoodProduct } from "../types/food";

function make(code: string, name = code): FoodProduct {
  return {
    code,
    name,
    brands: "",
    quantity: "",
    imageUrl: "",
    nutriScore: "unknown",
    novaGroup: null,
    allergens: [],
    traces: [],
    ingredients: "",
    categories: [],
    nutrients: [],
  };
}

describe("useComparator", () => {
  it("adiciona até dois produtos e bloqueia o terceiro", () => {
    const comparator = useComparator();
    expect(comparator.add(make("1"))).toBe(true);
    expect(comparator.add(make("1"))).toBe(false);
    expect(comparator.add(make("2"))).toBe(true);
    expect(comparator.isFull.value).toBe(true);
    expect(comparator.add(make("3"))).toBe(false);
    expect(comparator.canCompare.value).toBe(true);
  });

  it("alterna e remove produtos", () => {
    const comparator = useComparator();
    expect(comparator.toggle(make("1"))).toBe(true);
    expect(comparator.isSelected("1")).toBe(true);
    expect(comparator.toggle(make("1"))).toBe(false);
    comparator.add(make("2"));
    comparator.remove("2");
    expect(comparator.selection.value).toEqual([]);
  });

  it("substitui um produto selecionado por versão detalhada", () => {
    const comparator = useComparator();
    comparator.add(make("1", "Resumo"));
    comparator.replace(make("1", "Detalhado"));
    expect(comparator.selection.value[0].name).toBe("Detalhado");
  });

  it("limpa a seleção", () => {
    const comparator = useComparator();
    comparator.add(make("1"));
    comparator.clear();
    expect(comparator.selection.value).toEqual([]);
    expect(comparator.canCompare.value).toBe(false);
  });
});
