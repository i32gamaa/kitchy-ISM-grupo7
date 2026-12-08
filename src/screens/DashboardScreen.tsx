import React, { useState } from 'react';
import { View, ScrollView, StyleSheet, Linking } from 'react-native';
import { Colors } from '../theme';
import { useAppDispatch, useAppSelector } from '../store';
import { setActiveHouse } from '../store/authSlice';
import {
  updateInventoryItemQuantity,
  updateInventoryItemDetails,
  removeInventoryItem,
  setSelectedPantryItemId,
  confirmItemExpiration,
} from '../store/inventorySlice';
import { markHouseAsRead } from '../store/houseSocialSlice';
import { ShoppingListSync } from '../services/shoppingListSync';
import { switchActiveHouse } from '../services/sessionBootstrap';
import {
  setCurrentTab,
  setPagerScrollEnabled,
} from '../store/hardwareSlice';
import { InventoryItem } from '../types';
import { ProductDetailSheet } from '../components/ProductDetailSheet';
import { ProductDepletedModal } from '../components/ProductDepletedModal';
import { KitchyApiClient } from '../services/kitchyApi';
import { HapticFeedback } from '../services/haptics';
import { determineCategory } from '../utils/inventoryGrouping';
import { DashboardHeader } from './dashboard/DashboardHeader';
import { UrgentSection } from './dashboard/UrgentSection';
import { PantrySection } from './dashboard/PantrySection';
import { ScanBanner } from './dashboard/ScanBanner';
import { HousePickerModal } from './dashboard/HousePickerModal';
import { NotificationsModal } from './dashboard/NotificationsModal';
import { useDashboardNotifications } from './dashboard/useDashboardNotifications';

/** Inicio: hogar activo, alimentos urgentes, últimos productos y notificaciones. La parte visual vive en ./dashboard/*. */
export const DashboardScreen: React.FC = () => {
  const dispatch = useAppDispatch();
  const auth = useAppSelector(state => state.auth);
  const inventoryItems = useAppSelector(state => state.inventory.items);

  const [housePickerVisible, setHousePickerVisible] = useState(false);
  const [selectedPantryItem, setSelectedPantryItem] =
    useState<InventoryItem | null>(null);
  const [depletedItem, setDepletedItem] = useState<InventoryItem | null>(null);
  const [isNotificationsModalOpen, setIsNotificationsModalOpen] =
    useState(false);

  const {
    expiringNotificationItems,
    compactChatNotifications,
    locationNeedsAttention,
    totalNotificationsCount,
  } = useDashboardNotifications();

  const handleGoToSetExpiration = (item: InventoryItem) => {
    HapticFeedback.selectionAsync();
    setIsNotificationsModalOpen(false);
    dispatch(setSelectedPantryItemId(item.id));
    dispatch(setCurrentTab('pantry'));
  };

  const handleConfirmExpiration = (item: InventoryItem) => {
    HapticFeedback.selectionAsync();
    dispatch(confirmItemExpiration(item.id));
  };

  const handleGoToChat = (houseId: string) => {
    HapticFeedback.selectionAsync();
    setIsNotificationsModalOpen(false);
    dispatch(setActiveHouse(houseId));
    dispatch(markHouseAsRead(houseId));
    dispatch(setCurrentTab('social'));
  };

  // Solo se muestran los 4 productos añadidos más recientemente
  const recentPantryItems = [...inventoryItems]
    .sort((a, b) => {
      const timeA = new Date(a.purchaseDate || a.expirationDate || 0).getTime();
      const timeB = new Date(b.purchaseDate || b.expirationDate || 0).getTime();
      return timeB - timeA;
    })
    .slice(0, 4);

  const urgentItems = inventoryItems.filter(
    item => item.urgencyLevel === 'Red' || item.urgencyLevel === 'Amber',
  );

  const handleHouseSelect = async (houseId: string) => {
    setHousePickerVisible(false);
    await switchActiveHouse(dispatch, houseId);
  };

  const handlePressPantryItem = (item: InventoryItem) => {
    HapticFeedback.selectionAsync();
    setSelectedPantryItem(item);
  };

  const handleUpdateQuantity = (item: InventoryItem, newQuantity: number) => {
    dispatch(
      updateInventoryItemQuantity({ id: item.id, quantity: newQuantity }),
    );
    if (selectedPantryItem && selectedPantryItem.id === item.id) {
      setSelectedPantryItem({ ...selectedPantryItem, quantity: newQuantity });
    }
    if (auth.activeHouse?.id) {
      KitchyApiClient.updateInventoryItem(auth.activeHouse.id, item.id, {
        quantity: newQuantity,
      });
    }
  };

  // Manejador: cambiar la unidad (kg, l, g, ml, ud) desde la ficha de producto
  const handleUpdateUnit = (item: InventoryItem, newUnit: string) => {
    dispatch(updateInventoryItemDetails({ id: item.id, changes: { unit: newUnit } }));
    if (selectedPantryItem && selectedPantryItem.id === item.id) {
      setSelectedPantryItem({ ...selectedPantryItem, unit: newUnit });
    }
    if (auth.activeHouse?.id) {
      KitchyApiClient.updateInventoryItem(auth.activeHouse.id, item.id, { unit: newUnit });
    }
  };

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
    if (selectedPantryItem && selectedPantryItem.id === item.id) {
      setSelectedPantryItem({
        ...selectedPantryItem,
        expirationDate: newDate,
        hasUserSetExpiration: true,
        expirationConfirmed: true,
      });
    }
    if (auth.activeHouse?.id) {
      KitchyApiClient.updateInventoryItem(auth.activeHouse.id, item.id, {
        expirationDate: newDate,
      });
    }
  };

  const handleUpdateCategory = (item: InventoryItem, newCategory: string) => {
    dispatch(
      updateInventoryItemDetails({
        id: item.id,
        changes: { category: newCategory },
      }),
    );
    if (selectedPantryItem && selectedPantryItem.id === item.id) {
      setSelectedPantryItem({ ...selectedPantryItem, category: newCategory });
    }
    if (auth.activeHouse?.id) {
      KitchyApiClient.updateInventoryItem(auth.activeHouse.id, item.id, {
        category: newCategory,
      });
    }
  };

  const handleDepleted = (item: InventoryItem) => {
    setSelectedPantryItem(null);
    setDepletedItem(item);
  };

  const handleConfirmDepletedAddShopping = (item: InventoryItem) => {
    dispatch(removeInventoryItem(item.id));
    if (auth.activeHouse?.id) {
      ShoppingListSync.add(dispatch, auth.activeHouse.id, {
        id: `depleted-${Date.now()}`,
        houseId: auth.activeHouse.id,
        name: item.name,
        category: item.category || determineCategory(item),
        quantity: 1,
        unit: item.unit || 'ud',
        isChecked: false,
        source: 'Manual',
        addedByUserId: auth.userId,
        createdAt: new Date().toISOString(),
      });
    }
    setDepletedItem(null);
    HapticFeedback.impactAsync();
  };

  const handleDismissDepleted = () => {
    if (depletedItem) {
      dispatch(removeInventoryItem(depletedItem.id));
    }
    setDepletedItem(null);
  };

  return (
    <View style={styles.container}>
      <DashboardHeader
        fullName={auth.fullName}
        houseName={auth.activeHouse.name}
        houses={auth.availableHouses}
        activeHouseId={auth.activeHouse.id}
        avatarUrl={auth.avatarUrl}
        totalNotificationsCount={totalNotificationsCount}
        onOpenHousePicker={() => setHousePickerVisible(true)}
        onOpenNotifications={() => {
          HapticFeedback.selectionAsync();
          setIsNotificationsModalOpen(true);
        }}
        onOpenProfile={() => dispatch(setCurrentTab('profile'))}
      />

      <ScrollView
        style={styles.scrollContent}
        contentContainerStyle={styles.scrollInner}
        showsVerticalScrollIndicator={false}
        directionalLockEnabled={true}
        nestedScrollEnabled={true}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={16}
      >
        <UrgentSection
          urgentItems={urgentItems}
          onCook={() => dispatch(setCurrentTab('cook'))}
          onPressItem={handlePressPantryItem}
          onPagerScrollChange={enabled =>
            dispatch(setPagerScrollEnabled(enabled))
          }
        />
        <PantrySection
          items={recentPantryItems}
          onSeeAll={() => dispatch(setCurrentTab('pantry'))}
          onPressItem={handlePressPantryItem}
        />
        <ScanBanner onPress={() => dispatch(setCurrentTab('scan'))} />
      </ScrollView>

      <HousePickerModal
        visible={housePickerVisible}
        onClose={() => setHousePickerVisible(false)}
        houses={auth.availableHouses}
        activeHouseId={auth.activeHouse.id}
        onSelect={handleHouseSelect}
        onManage={() => {
          setHousePickerVisible(false);
          dispatch(setCurrentTab('houses'));
        }}
      />

      {/* Ficha de producto detallada (bottom sheet) */}
      {selectedPantryItem && (
        <ProductDetailSheet
          visible={!!selectedPantryItem}
          item={selectedPantryItem}
          onClose={() => setSelectedPantryItem(null)}
          onUpdateQuantity={handleUpdateQuantity}
          onUpdateExpiration={handleUpdateExpiration}
          onDepleted={handleDepleted}
          onUpdateCategory={handleUpdateCategory}
          onUpdateUnit={handleUpdateUnit}
        />
      )}

      {/* Alimento agotado (prompt para añadir a la lista de la compra) */}
      {depletedItem && (
        <ProductDepletedModal
          visible={!!depletedItem}
          item={depletedItem}
          onConfirmAddToList={handleConfirmDepletedAddShopping}
          onDismiss={handleDismissDepleted}
        />
      )}

      <NotificationsModal
        visible={isNotificationsModalOpen}
        onClose={() => setIsNotificationsModalOpen(false)}
        totalNotificationsCount={totalNotificationsCount}
        expiringNotificationItems={expiringNotificationItems}
        compactChatNotifications={compactChatNotifications}
        onConfirm={handleConfirmExpiration}
        onSetDate={handleGoToSetExpiration}
        onGoToChat={handleGoToChat}
        onMarkChatRead={houseId => dispatch(markHouseAsRead(houseId))}
        locationNeedsAttention={locationNeedsAttention}
        onOpenLocationSettings={() => Linking.openSettings().catch(() => {})}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    flex: 1,
  },
  scrollInner: {
    paddingHorizontal: 20,
    paddingBottom: 95,
  },
});
