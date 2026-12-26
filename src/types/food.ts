export type NutriScoreGrade = "a" | "b" | "c" | "d" | "e" | "unknown";

export interface NutrientRow {
  key: string;
  label: string;
  value: number | null;
  unit: string;
  indent?: boolean;
}

export interface FoodProduct {
  code: string;
  name: string;
  brands: string;
  quantity: string;
  imageUrl: string;
  nutriScore: NutriScoreGrade;
  novaGroup: number | null;
  allergens: string[];
  traces: string[];
  ingredients: string;
  nutrients: NutrientRow[];
  categories: string[];
}

export interface NutrientDefinition {
  key: string;
  label: string;
  unit: string;
  indent?: boolean;
}
