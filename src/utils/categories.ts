/**
 * Categorías de alimento que el usuario puede elegir (ficha de producto y alta manual).
 * Viven aquí, y no dentro de un componente, para que todas las pantallas ofrezcan exactamente la misma lista.
 */
export const AVAILABLE_CATEGORIES = [
  'Carne',
  'Pescado',
  'Lácteos y Huevos',
  'Frutas y Verduras',
  'Bebidas',
  'Despensa y Conservas',
  'Limpieza y Hogar',
  'Refrigerados',
  'Congelados',
  'Otros Alimentos',
] as const;

export type FoodCategory = (typeof AVAILABLE_CATEGORIES)[number];
