import React, { useState, useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import { useAppDispatch, useAppSelector } from '../store';
import { setCurrentTab } from '../store/hardwareSlice';
import {
  updateInventoryItemQuantity,
  updateInventoryItemDetails,
  removeInventoryItem,
  removeMultipleInventoryItems,
  setSelectedPantryItemId,
  confirmItemExpiration,
} from '../store/inventorySlice';
import { ShoppingListSync } from '../services/shoppingListSync';
import { determineCategory } from '../utils/inventoryGrouping';
import { ProductDetailSheet } from '../components/ProductDetailSheet';
import { ProductDepletedModal } from '../components/ProductDepletedModal';
import { getProductImageUrl } from '../utils/receiptOcrParser';
import { KitchyApiClient } from '../services/kitchyApi';
import { KitchyAlert } from '../services/kitchyAlert';
import { HapticFeedback } from '../services/haptics';
import { DetectedProduct, InventoryItem, ShoppingItem } from '../types';
import { PantryTopBar } from './pantry/PantryTopBar';
import { FeedbackBanner } from './pantry/FeedbackBanner';
import { PantrySearchBar } from './pantry/PantrySearchBar';
import { PantryFilterChips } from './pantry/PantryFilterChips';
import { PantrySummary } from './pantry/PantrySummary';
import { PantryCategoryList } from './pantry/PantryCategoryList';
import { SelectionBar } from './pantry/SelectionBar';
import { OptionsMenuModal } from './pantry/OptionsMenuModal';
import { usePantryFilter } from './pantry/usePantryFilter';
import { ManualEntryModal } from './scanner/ManualEntryModal';
import { VoiceDictationSheet } from '../components/VoiceDictationSheet';
import {
  ensureActiveHouse,
  saveDetectedProducts,
} from './scanner/saveDetectedProducts';

/**
 * FullPantryScreen - Vista completa de la despensa agrupada por categorías.
 * Orquesta las acciones sobre los alimentos; la parte visual vive en ./pantry/* y el filtrado en usePantryFilter.
 */
export const FullPantryScreen: React.FC = () => {
  const dispatch = useAppDispatch();
  const activeHouse = useAppSelector(state => state.auth.activeHouse);
  const currentUserId = useAppSelector(state => state.auth.userId);
  const inventoryItems = useAppSelector(state => state.inventory.items);
  const selectedPantryItemId = useAppSelector(
    state => state.inventory.selectedPantryItemId,
  );

  const {
    searchQuery,
    setSearchQuery,
    selectedCategory,
    setSelectedCategory,
    filteredItems,
    categoryGroups,
    urgentCount,
  } = usePantryFilter(inventoryItems);

  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);
  const [depletedItem, setDepletedItem] = useState<InventoryItem | null>(null);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);
  const [isAddFoodOpen, setIsAddFoodOpen] = useState(false);
  const [isDictateOpen, setIsDictateOpen] = useState(false);

  // Apertura directa si se solicita desde la campanita de notificaciones
  useEffect(() => {
    if (selectedPantryItemId) {
      const itemToOpen = inventoryItems.find(
        i => i.id === selectedPantryItemId,
      );
      if (itemToOpen) {
        setSelectedItem(itemToOpen);
      }
      dispatch(setSelectedPantryItemId(null));
    }
  }, [selectedPantryItemId, inventoryItems, dispatch]);

  // Estados para Menú de Opciones y Modo Selección Múltiple
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const handleToggleSelect = (item: InventoryItem) => {
    HapticFeedback.selectionAsync();
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(item.id)) {
        next.delete(item.id);
      } else {
        next.add(item.id);
      }
      return next;
    });
  };

  const handleSelectAll = () => {
    HapticFeedback.selectionAsync();
    if (selectedIds.size === filteredItems.length && filteredItems.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredItems.map(i => i.id)));
    }
  };

  const handleCancelSelection = () => {
    HapticFeedback.selectionAsync();
    setIsSelectionMode(false);
    setSelectedIds(new Set());
  };

  const handleOpenMenu = () => {
    HapticFeedback.selectionAsync();
    setIsMenuOpen(true);
  };

  const handleStartSelectionMode = () => {
    setIsMenuOpen(false);
    setIsSelectionMode(true);
    setSelectedIds(new Set());
  };

  const handleBatchDelete = () => {
    if (selectedIds.size === 0) return;

    const count = selectedIds.size;
    KitchyAlert.show(
      '¿Eliminar alimentos?',
      '¿Estás seguro de que quieres borrar esos alimentos de la despensa?',
      [
        {
          text: 'Cancelar',
          style: 'cancel',
        },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => {
            HapticFeedback.selectionAsync();
            const idsToDelete = Array.from(selectedIds);
            dispatch(removeMultipleInventoryItems(idsToDelete));

            if (activeHouse?.id) {
              idsToDelete.forEach(id => {
                KitchyApiClient.deleteInventoryItem(activeHouse.id, id);
              });
            }

            setIsSelectionMode(false);
            setSelectedIds(new Set());
            showFeedback(
              `${count} ${
                count === 1 ? 'alimento eliminado' : 'alimentos eliminados'
              }`,
            );
          },
        },
      ],
    );
  };

  const showFeedback = (msg: string) => {
    setStatusFeedback(msg);
    setTimeout(() => {
      setStatusFeedback(null);
    }, 2800);
  };

  // Manejador: Pulsación para abrir Ficha de Producto (Bottom Sheet)
  const handlePressItem = (item: InventoryItem) => {
    HapticFeedback.selectionAsync();
    setSelectedItem(item);
  };

  // Manejador: Consumo Rápido desde gesto deslizante (-1 unidad)
  const handleQuickConsume = (item: InventoryItem) => {
    if (item.quantity <= 1) {
      // Si baja a 0 -> Flujo de Alimento Agotado
      setDepletedItem(item);
    } else {
      dispatch(updateInventoryItemQuantity({ id: item.id, delta: -1 }));
      showFeedback(`Consumida 1 ud de ${item.name}`);
      if (activeHouse?.id) {
        KitchyApiClient.updateInventoryItem(activeHouse.id, item.id, {
          quantity: item.quantity - 1,
        });
      }
    }
  };

  // Manejador: Actualizar cantidad desde la ficha modal
  const handleUpdateQuantity = (item: InventoryItem, newQuantity: number) => {
    dispatch(
      updateInventoryItemQuantity({ id: item.id, quantity: newQuantity }),
    );
    if (selectedItem && selectedItem.id === item.id) {
      setSelectedItem({ ...selectedItem, quantity: newQuantity });
    }
    if (activeHouse?.id) {
      KitchyApiClient.updateInventoryItem(activeHouse.id, item.id, {
        quantity: newQuantity,
      });
    }
  };

  // Manejador: cambiar la unidad (kg, l, g, ml, ud) desde la ficha de producto
  const handleUpdateUnit = (item: InventoryItem, newUnit: string) => {
    dispatch(updateInventoryItemDetails({ id: item.id, changes: { unit: newUnit } }));
    if (selectedItem && selectedItem.id === item.id) {
      setSelectedItem({ ...selectedItem, unit: newUnit });
    }
    if (activeHouse?.id) {
      KitchyApiClient.updateInventoryItem(activeHouse.id, item.id, { unit: newUnit });
    }
  };

  // Manejador: Actualizar fecha de caducidad desde el DatePicker
  const handleUpdateExpiration = (item: InventoryItem, newDate: string) => {
    dispatch(
      updateInventoryItemDetails({
        id: item.id,
        changes: {
          expirationDate: newDate,
          hasUserSetExpiration: true,
          expirationConfirmed: true,
        },
      }),
    );
    dispatch(confirmItemExpiration(item.id));
    if (selectedItem && selectedItem.id === item.id) {
      setSelectedItem({
        ...selectedItem,
        expirationDate: newDate,
        hasUserSetExpiration: true,
        expirationConfirmed: true,
      });
    }
    showFeedback(`Fecha actualizada para ${item.name}`);
    if (activeHouse?.id) {
      KitchyApiClient.updateInventoryItem(activeHouse.id, item.id, {
        expirationDate: newDate,
      });
    }
  };

  // Manejador: Actualizar categoría manualmente desde la ficha de producto
  const handleUpdateCategory = (item: InventoryItem, newCategory: string) => {
    const updatedImageUrl = getProductImageUrl(item.name, newCategory);
    dispatch(
      updateInventoryItemDetails({
        id: item.id,
        changes: { category: newCategory, imageUrl: updatedImageUrl },
      }),
    );
    if (selectedItem && selectedItem.id === item.id) {
      setSelectedItem({
        ...selectedItem,
        category: newCategory,
        imageUrl: updatedImageUrl,
      });
    }
    showFeedback(`Categoría cambiada a «${newCategory}»`);
    if (activeHouse?.id) {
      KitchyApiClient.updateInventoryItem(activeHouse.id, item.id, {
        category: newCategory,
      });
    }
  };

  // Manejador: Producto Agotado (activado desde ficha o swipe)
  const handleDepleted = (item: InventoryItem) => {
    setDepletedItem(item);
  };

  // Manejador Smart Prompt: Aceptar añadir a la lista de la compra
  const handleConfirmAddToList = (item: InventoryItem) => {
    // 1. Eliminar de la despensa
    dispatch(removeInventoryItem(item.id));

    // 2. Insertar en la lista colaborativa de la compra
    const newShoppingItem: ShoppingItem = {
      id: `shop-${Date.now()}`,
      houseId: activeHouse?.id || item.houseId,
      name: item.name,
      quantity: 1,
      unit: item.unit || 'ud',
      isChecked: false,
      source: 'Manual',
      addedByUserId: currentUserId,
      createdAt: new Date().toISOString(),
      category: item.category || determineCategory(item),
      imageUrl: item.imageUrl,
    };
    if (activeHouse?.id) {
      ShoppingListSync.add(dispatch, activeHouse.id, newShoppingItem);
    }

    // 3. Sincronizar en segundo plano con el backend
    if (activeHouse?.id) {
      KitchyApiClient.deleteInventoryItem(activeHouse.id, item.id);
    }

    setDepletedItem(null);
    showFeedback(`«${item.name}» añadido a la Lista de la Compra`);
  };

  // Manejador Smart Prompt: Descartar (solo eliminar del inventario)
  const handleDismissDepleted = () => {
    if (depletedItem) {
      dispatch(removeInventoryItem(depletedItem.id));
      if (activeHouse?.id) {
        KitchyApiClient.deleteInventoryItem(activeHouse.id, depletedItem.id);
      }
      showFeedback(`«${depletedItem.name}» eliminado de la despensa`);
    }
    setDepletedItem(null);
  };

  /** Alta manual: cada producto va directo a la despensa del hogar activo (Redux + caché + backend). */
  const handleAddManualFood = (product: DetectedProduct) => {
    if (!ensureActiveHouse(activeHouse?.id, 'añadir alimentos')) return;
    saveDetectedProducts(
      dispatch,
      [product],
      activeHouse.id,
      currentUserId || '',
    );
    showFeedback(`«${product.name}» añadido a la despensa`);
  };

  /** Dictado por voz: los productos ya revisados por el usuario van directos a la despensa del hogar activo. */
  const handleDictatedProducts = (products: DetectedProduct[]) => {
    if (products.length === 0 || !ensureActiveHouse(activeHouse?.id, 'añadir alimentos')) return;
    saveDetectedProducts(dispatch, products, activeHouse.id, currentUserId || '');
    showFeedback(
      products.length === 1
        ? `«${products[0].name}» añadido a la despensa`
        : `${products.length} productos añadidos a la despensa`,
    );
  };

  return (
    <View style={styles.container}>
      <PantryTopBar
        isSelectionMode={isSelectionMode}
        selectedCount={selectedIds.size}
        filteredCount={filteredItems.length}
        houseName={activeHouse?.name}
        totalItems={inventoryItems.length}
        onCancelSelection={handleCancelSelection}
        onSelectAll={handleSelectAll}
        onBack={() => dispatch(setCurrentTab('home'))}
        onOpenMenu={handleOpenMenu}
        onAddFood={() => setIsAddFoodOpen(true)}
        onDictate={() => {
          if (ensureActiveHouse(activeHouse?.id, 'añadir alimentos')) setIsDictateOpen(true);
        }}
      />

      {statusFeedback && <FeedbackBanner message={statusFeedback} />}

      <PantrySearchBar value={searchQuery} onChange={setSearchQuery} />
      <PantryFilterChips
        selected={selectedCategory}
        onSelect={setSelectedCategory}
      />
      <PantrySummary
        total={inventoryItems.length}
        urgentCount={urgentCount}
        categoryCount={categoryGroups.length}
      />

      <PantryCategoryList
        groups={categoryGroups}
        isSelectionMode={isSelectionMode}
        selectedIds={selectedIds}
        onPressItem={handlePressItem}
        onQuickConsume={handleQuickConsume}
        onToggleSelect={handleToggleSelect}
      />

      {isSelectionMode && (
        <SelectionBar
          selectedCount={selectedIds.size}
          onDelete={handleBatchDelete}
        />
      )}

      <OptionsMenuModal
        visible={isMenuOpen}
        onClose={() => setIsMenuOpen(false)}
        onStartSelection={handleStartSelectionMode}
        onScan={() => {
          setIsMenuOpen(false);
          dispatch(setCurrentTab('scan'));
        }}
      />

      <VoiceDictationSheet
        visible={isDictateOpen}
        mode="pantry"
        onClose={() => setIsDictateOpen(false)}
        onConfirmPantry={handleDictatedProducts}
      />

      <ManualEntryModal
        visible={isAddFoodOpen}
        onClose={() => setIsAddFoodOpen(false)}
        onAdd={handleAddManualFood}
      />

      {/* Ficha de producto en bottom sheet */}
      <ProductDetailSheet
        visible={!!selectedItem}
        item={selectedItem}
        onClose={() => setSelectedItem(null)}
        onUpdateQuantity={handleUpdateQuantity}
        onUpdateExpiration={handleUpdateExpiration}
        onDepleted={handleDepleted}
        onUpdateCategory={handleUpdateCategory}
        onUpdateUnit={handleUpdateUnit}
      />

      {/* Smart prompt al agotar un producto */}
      <ProductDepletedModal
        visible={!!depletedItem}
        item={depletedItem}
        onDismiss={handleDismissDepleted}
        onConfirmAddToList={handleConfirmAddToList}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0B0E',
  },
});
