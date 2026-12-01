import { useMemo, useState } from 'react';
import { InventoryItem } from '../../types';
import {
  groupInventoryByCategory,
  determineCategory,
} from '../../utils/inventoryGrouping';

/** Búsqueda por texto + filtro por categoría de chips y agrupación por categorías de la despensa. */
export function usePantryFilter(inventoryItems: InventoryItem[]) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Todos');

  // Filtrado reactivo en vivo por texto y categoría de chips
  const filteredItems = useMemo(() => {
    let items = inventoryItems;

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      items = items.filter(
        item =>
          item.name.toLowerCase().includes(query) ||
          item.location.toLowerCase().includes(query),
      );
    }

    if (selectedCategory === 'Todos') return items;

    if (selectedCategory === 'Urgente') {
      return items.filter(
        i => i.urgencyLevel === 'Red' || i.urgencyLevel === 'Amber',
      );
    }

    return items.filter(item => {
      const cat = item.category || determineCategory(item);
      if (selectedCategory === 'Carne') return cat === 'Carne';
      if (selectedCategory === 'Pescado') return cat === 'Pescado';
      if (selectedCategory === 'Lácteos y Huevos')
        return cat === 'Lácteos y Huevos' || cat === 'Lácteos';
      if (selectedCategory === 'Frutas y Verduras')
        return cat === 'Frutas y Verduras';
      if (selectedCategory === 'Bebidas') return cat === 'Bebidas';
      if (selectedCategory === 'Despensa y Conservas')
        return cat === 'Despensa y Conservas' || cat === 'Conservas';
      if (selectedCategory === 'Limpieza y Hogar')
        return cat === 'Limpieza y Hogar';
      if (
        selectedCategory === 'Otros Alimentos' ||
        selectedCategory === 'Otros'
      ) {
        return (
          cat === 'Otros Alimentos' || cat === 'Otros' || cat === 'Desconocido'
        );
      }
      return cat === selectedCategory;
    });
  }, [inventoryItems, searchQuery, selectedCategory]);

  // Agrupamiento por categorías utilizando la función pura testeada
  const categoryGroups = useMemo(() => {
    return groupInventoryByCategory(filteredItems);
  }, [filteredItems]);

  const urgentCount = useMemo(() => {
    return inventoryItems.filter(
      i => i.urgencyLevel === 'Red' || i.urgencyLevel === 'Amber',
    ).length;
  }, [inventoryItems]);

  return {
    searchQuery,
    setSearchQuery,
    selectedCategory,
    setSelectedCategory,
    filteredItems,
    categoryGroups,
    urgentCount,
  };
}
