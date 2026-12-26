import { computed, ref } from "vue";
import type { FoodProduct } from "../types/food";

export const MAX_COMPARE = 2;

export function useComparator() {
  const selection = ref<FoodProduct[]>([]);

  const isFull = computed(() => selection.value.length >= MAX_COMPARE);
  const canCompare = computed(() => selection.value.length === MAX_COMPARE);

  function isSelected(code: string): boolean {
    return selection.value.some((product) => product.code === code);
  }

  function add(product: FoodProduct): boolean {
    if (isSelected(product.code) || isFull.value) return false;
    selection.value = [...selection.value, product];
    return true;
  }

  function remove(code: string): void {
    selection.value = selection.value.filter((product) => product.code !== code);
  }

  function toggle(product: FoodProduct): boolean {
    if (isSelected(product.code)) {
      remove(product.code);
      return false;
    }
    return add(product);
  }

  function replace(product: FoodProduct): void {
    selection.value = selection.value.map((item) => (item.code === product.code ? product : item));
  }

  function clear(): void {
    selection.value = [];
  }

  return { selection, isFull, canCompare, isSelected, add, remove, toggle, replace, clear };
}
