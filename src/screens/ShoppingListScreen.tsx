import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Switch,
} from 'react-native';
import { Colors, Typography } from '../theme';
import { useAppDispatch, useAppSelector } from '../store';
import { toggleUrgencyManual } from '../store/shoppingListSlice';
import { ShoppingListSync } from '../services/shoppingListSync';
import { setRadarEnabled } from '../store/hardwareSlice';
import { ShoppingItem } from '../types';
import { KitchyAlert } from '../services/kitchyAlert';
import { determineCategory } from '../utils/inventoryGrouping';
import { HapticFeedback } from '../services/haptics';
import { keyboardScrollProps } from '../components/KeyboardSafeView';
import { VectorIcon } from '../components/VectorIcon';
import { SupermarketRadarService } from '../services/supermarketRadarService';
import { RadarDeactivationModal } from '../components/RadarDeactivationModal';
import { ApiService } from '../services/api';
import { usePagerLockProps } from '../hooks/usePagerLockProps';
import { VoiceDictationSheet } from '../components/VoiceDictationSheet';
import { useUserNameResolver } from '../utils/userNames';

const FILTER_CHIPS = [
  'Todos',
  'Urgente',
  'Carne',
  'Pescado',
  'Lácteos y Huevos',
  'Frutas y Verduras',
  'Despensa y Conservas',
  'Limpieza y Hogar',
] as const;

export const ShoppingListScreen: React.FC = () => {
  const dispatch = useAppDispatch();
  const pagerLockProps = usePagerLockProps();
  const userNameOf = useUserNameResolver();
  const auth = useAppSelector(state => state.auth);
  const shoppingItems = useAppSelector(state => state.shoppingList.items);
  const activeHouse = useAppSelector(state => state.auth.activeHouse);
  const isUrgent = useAppSelector(state => state.shoppingList.isUrgent);
  const urgentModeSource = useAppSelector(
    state => state.shoppingList.urgentModeSource,
  );
  const focusTrigger = useAppSelector(
    state => state.hardware.focusShoppingInputTrigger,
  );
  const inputRef = useRef<any>(null);
  const [newItemName, setNewItemName] = useState('');
  const [isDictateOpen, setIsDictateOpen] = useState(false);
  const [selectedFilter, setSelectedFilter] = useState<string>('Todos');
  const isRadarEnabled = useAppSelector(state => state.hardware.isRadarEnabled);
  const [isDeactivationModalVisible, setIsDeactivationModalVisible] =
    useState(false);

  // Recarga la lista compartida del hogar (refleja lo que han añadido o marcado otros miembros)
  useEffect(() => {
    ShoppingListSync.load(dispatch, activeHouse?.id || '');
  }, [dispatch, activeHouse?.id]);

  // El rastreo GPS del radar se orquesta a nivel de App (useEffect en MainNavigator), no desde esta pantalla

  // Enfoque automático al llegar mediante redirección NFC o atajo
  useEffect(() => {
    if (focusTrigger > 0) {
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 350);
      return () => clearTimeout(timer);
    }
  }, [focusTrigger]);

  // Filtrado instantáneo local con memoización
  const filteredShoppingItems = useMemo(() => {
    if (selectedFilter === 'Todos') return shoppingItems;

    if (selectedFilter === 'Urgente') {
      return shoppingItems.filter(
        i =>
          i.source === 'RecipeDelta' ||
          i.name.toLowerCase().includes('pollo') ||
          i.name.toLowerCase().includes('leche') ||
          i.name.toLowerCase().includes('huevo'),
      );
    }

    return shoppingItems.filter(item => {
      const cat = item.category || determineCategory({ name: item.name });
      if (selectedFilter === 'Carne') return cat === 'Carne';
      if (selectedFilter === 'Pescado') return cat === 'Pescado';
      if (selectedFilter === 'Lácteos y Huevos')
        return cat === 'Lácteos y Huevos';
      if (selectedFilter === 'Frutas y Verduras')
        return cat === 'Frutas y Verduras';
      if (selectedFilter === 'Despensa y Conservas')
        return cat === 'Despensa y Conservas';
      if (selectedFilter === 'Limpieza y Hogar')
        return cat === 'Limpieza y Hogar';
      return cat === selectedFilter;
    });
  }, [shoppingItems, selectedFilter]);

  const activeItems = filteredShoppingItems.filter(i => !i.isChecked);
  const completedItems = filteredShoppingItems.filter(i => i.isChecked);

  const handleFilterSelect = (filter: string) => {
    HapticFeedback.selectionAsync();
    setSelectedFilter(filter);
  };

  const handleAddItem = (customName?: string) => {
    const name = (
      typeof customName === 'string' && customName !== 'Manual'
        ? customName
        : newItemName
    ).trim();
    if (!name) return;

    const newItem: ShoppingItem = {
      id: `shop-${Date.now()}`,
      houseId: activeHouse.id,
      name,
      quantity: 1,
      unit: 'ud',
      isChecked: false,
      source: 'Manual',
      addedByUserId: auth.userId,
      createdAt: new Date().toISOString(),
      category: determineCategory({ name }),
    };

    ShoppingListSync.add(dispatch, activeHouse.id, newItem);
    setNewItemName('');
    HapticFeedback.selectionAsync();
  };

  /** Dictado por voz: «añade huevos, leche y pan». Los nombres ya revisados se añaden a la lista compartida. */
  const handleDictatedNames = (names: string[]) => {
    const pending = new Set(
      shoppingItems.filter(i => !i.isChecked).map(i => i.name.trim().toLowerCase()),
    );
    const now = Date.now();
    const fresh: ShoppingItem[] = names
      .filter(name => !pending.has(name.trim().toLowerCase()))
      .map((name, idx) => ({
        id: `shop-${now}-${idx}`,
        houseId: activeHouse.id,
        name,
        quantity: 1,
        unit: 'ud',
        isChecked: false,
        source: 'Voice',
        addedByUserId: auth.userId,
        createdAt: new Date().toISOString(),
        category: determineCategory({ name }),
      }));
    if (fresh.length > 0) ShoppingListSync.addMany(dispatch, activeHouse.id, fresh);
    HapticFeedback.selectionAsync();
  };

  const handleOpenDictation = () => {
    if (!activeHouse?.id) {
      KitchyAlert.show(
        'Sin hogar',
        'Crea un hogar o únete a uno con un código antes de añadir productos a la lista.',
      );
      return;
    }
    setIsDictateOpen(true);
  };

  const handleToggleUrgency = () => {
    HapticFeedback.selectionAsync();
    const nextUrgent = !isUrgent;
    dispatch(toggleUrgencyManual());
    if (activeHouse?.id) {
      ApiService.updateShoppingListUrgency(activeHouse.id, nextUrgent).catch(
        () => {},
      );
    }
  };

  const handleToggleRadar = (nextValue: boolean) => {
    HapticFeedback.selectionAsync();
    if (!nextValue) {
      // Directiva UX: Interceptar desactivación y mostrar modal de confirmación glassmorphism
      setIsDeactivationModalVisible(true);
    } else {
      dispatch(setRadarEnabled(true));
      SupermarketRadarService.setRadarEnabled(true);
      SupermarketRadarService.requestNativePermissions();
    }
  };

  const handleConfirmDeactivateRadar = async () => {
    HapticFeedback.selectionAsync();
    setIsDeactivationModalVisible(false);
    dispatch(setRadarEnabled(false));
    await SupermarketRadarService.setRadarEnabled(false);
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Lista de la Compra</Text>
          <View style={styles.subRow}>
            <Text style={styles.subtitle}>
              Colaborativa en {activeHouse.name}
            </Text>
            <View style={styles.signalrBadge}>
              <View style={styles.signalrDot} />
              <Text style={styles.signalrText}>SignalR Activo</Text>
            </View>
          </View>
        </View>

        {completedItems.length > 0 && (
          <TouchableOpacity
            onPress={() =>
              ShoppingListSync.clearChecked(
                dispatch,
                activeHouse.id,
                completedItems,
              )
            }
            style={styles.clearBtn}
          >
            <Text style={styles.clearBtnText}>Limpiar listos</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Controles de ubicación compactos: radar y compra urgente en una sola fila para dejar sitio a la lista */}
      <View style={styles.controlsRow}>
        <View
          style={[styles.controlChip, isRadarEnabled && styles.controlChipRadarOn]}
        >
          <VectorIcon
            name="radar"
            size={18}
            color={isRadarEnabled ? '#10B981' : '#6B7280'}
          />
          <View style={styles.controlTextCol}>
            <Text
              style={[
                styles.controlTitle,
                isRadarEnabled && styles.controlTitleOn,
              ]}
              numberOfLines={1}
            >
              Radar de Supermercados
            </Text>
            <Text style={styles.controlSub} numberOfLines={1}>
              {isRadarEnabled ? '< 150 m • Cooldown 1 h' : 'Inactivo'}
            </Text>
          </View>
          <Switch
            value={isRadarEnabled}
            onValueChange={handleToggleRadar}
            trackColor={{ false: '#3A3A3C', true: '#10B981' }}
            thumbColor="#FFFFFF"
            testID="switch-radar-shopping"
          />
        </View>

        <View
          style={[styles.controlChip, isUrgent && styles.controlChipUrgentOn]}
        >
          <VectorIcon
            name="location"
            size={18}
            color={isUrgent ? '#00E676' : '#6B7280'}
          />
          <View style={styles.controlTextCol}>
            <Text
              style={[styles.controlTitle, isUrgent && styles.controlTitleUrgent]}
              numberOfLines={1}
            >
              {isUrgent ? 'COMPRA URGENTE ACTIVA' : 'Compra urgente'}
            </Text>
            <Text style={styles.controlSub} numberOfLines={1}>
              {isUrgent
                ? urgentModeSource === 'AUTO_LOW_STOCK'
                  ? 'Stock crítico • GPS activo'
                  : 'Manual • GPS activo'
                : 'GPS inactivo'}
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.urgencyToggleBtn, isUrgent && styles.urgencyToggleBtnActive]}
            onPress={handleToggleUrgency}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.urgencyToggleText,
                isUrgent && styles.urgencyToggleTextActive,
              ]}
            >
              {isUrgent ? 'Desactivar' : 'Activar'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Input para añadir rápido */}
      <View style={styles.inputBar}>
        <TextInput
          ref={inputRef}
          style={styles.textInput}
          placeholder="Añadir producto a la lista..."
          placeholderTextColor="#6B7280"
          value={newItemName}
          onChangeText={setNewItemName}
          onSubmitEditing={() => handleAddItem()}
        />

        <TouchableOpacity
          style={styles.micBtn}
          onPress={handleOpenDictation}
          accessibilityLabel="Añadir a la lista por voz"
          testID="btn-shopping-dictate"
        >
          <VectorIcon name="mic" size={16} color={Colors.primaryGreen} />
        </TouchableOpacity>

        <TouchableOpacity style={styles.addBtn} onPress={() => handleAddItem()}>
          <Text style={styles.addBtnText}>+</Text>
        </TouchableOpacity>
      </View>

      {/* 4. ScrollView Horizontal con Chips de Filtrado Interactivo */}
      <View style={styles.filterChipsWrapper}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterChipsScroll}
          {...pagerLockProps}
        >
          {FILTER_CHIPS.map(chip => {
            const isSelected = selectedFilter === chip;
            return (
              <TouchableOpacity
                key={chip}
                style={[
                  styles.filterChip,
                  isSelected && styles.filterChipActive,
                ]}
                onPress={() => handleFilterSelect(chip)}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    isSelected && styles.filterChipTextActive,
                  ]}
                >
                  {chip}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        {...keyboardScrollProps}
        style={styles.scrollContent}
        contentContainerStyle={styles.scrollInner}
        showsVerticalScrollIndicator={false}
      >
        {/* Ítems pendientes */}
        <Text style={styles.groupHeader}>
          POR COMPRAR ({activeItems.length})
        </Text>
        {activeItems.map(item => (
          <TouchableOpacity
            key={item.id}
            style={styles.itemRow}
            onPress={() =>
              ShoppingListSync.toggle(dispatch, activeHouse.id, item)
            }
            activeOpacity={0.7}
          >
            <View style={styles.itemLeft}>
              <View style={styles.checkbox}>
                {item.isChecked && <Text style={styles.checkIcon}>✓</Text>}
              </View>
              <View>
                <Text style={styles.itemName}>{item.name}</Text>
                <Text style={styles.itemMeta}>
                  Añadido por {userNameOf(item.addedByUserId)}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              onPress={() =>
                ShoppingListSync.remove(dispatch, activeHouse.id, item)
              }
              style={styles.deleteBtn}
            >
              <Text style={styles.deleteBtnText}>✕</Text>
            </TouchableOpacity>
          </TouchableOpacity>
        ))}

        {/* Ítems comprados */}
        {completedItems.length > 0 && (
          <>
            <Text style={[styles.groupHeader, { marginTop: 24 }]}>
              COMPRADOS ({completedItems.length})
            </Text>
            {completedItems.map(item => (
              <TouchableOpacity
                key={item.id}
                style={[styles.itemRow, styles.itemRowCompleted]}
                onPress={() =>
                  ShoppingListSync.toggle(dispatch, activeHouse.id, item)
                }
                activeOpacity={0.7}
              >
                <View style={styles.itemLeft}>
                  <View style={[styles.checkbox, styles.checkboxChecked]}>
                    <Text style={styles.checkIcon}>✓</Text>
                  </View>
                  <Text style={[styles.itemName, styles.itemNameCompleted]}>
                    {item.name}
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={() =>
                    ShoppingListSync.remove(dispatch, activeHouse.id, item)
                  }
                  style={styles.deleteBtn}
                >
                  <Text style={styles.deleteBtnText}>✕</Text>
                </TouchableOpacity>
              </TouchableOpacity>
            ))}
          </>
        )}
      </ScrollView>

      <VoiceDictationSheet
        visible={isDictateOpen}
        mode="shopping"
        onClose={() => setIsDictateOpen(false)}
        onConfirmShopping={handleDictatedNames}
      />

      {/* Modal Kitchy de Confirmación Glassmorphism para Desactivar Radar */}
      <RadarDeactivationModal
        visible={isDeactivationModalVisible}
        onCancel={() => setIsDeactivationModalVisible(false)}
        onConfirmDeactivate={handleConfirmDeactivateRadar}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    gap: 8,
  },
  subtitle: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  signalrBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 230, 118, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(0, 230, 118, 0.25)',
  },
  signalrDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.primaryGreen,
    marginRight: 5,
  },
  signalrText: {
    color: Colors.primaryGreen,
    fontSize: 10,
    fontWeight: '700',
  },
  clearBtn: {
    backgroundColor: '#26262E',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  clearBtnText: {
    color: '#9CA3AF',
    fontSize: 12,
    fontWeight: '600',
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginBottom: 16,
    backgroundColor: '#1E1E24',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  textInput: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 14,
    paddingVertical: 10,
  },
  micBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 6,
    backgroundColor: 'rgba(0, 230, 118, 0.12)',
  },
  addBtn: {
    backgroundColor: Colors.primaryGreen,
    width: 32,
    height: 32,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 6,
  },
  addBtnText: {
    color: '#000000',
    fontSize: 20,
    fontWeight: 'bold',
  },
  scrollContent: {
    flex: 1,
  },
  scrollInner: {
    paddingHorizontal: 20,
    paddingBottom: 95,
  },
  groupHeader: {
    fontSize: 11,
    fontWeight: '800',
    color: '#6B7280',
    letterSpacing: 1,
    marginBottom: 10,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1A1A20',
    borderRadius: 16,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  itemRowCompleted: {
    opacity: 0.5,
  },
  itemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: '#4B5563',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  checkboxChecked: {
    backgroundColor: Colors.primaryGreen,
    borderColor: Colors.primaryGreen,
  },
  checkIcon: {
    color: '#000000',
    fontSize: 12,
    fontWeight: 'bold',
  },
  itemName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  itemNameCompleted: {
    textDecorationLine: 'line-through',
    color: '#9CA3AF',
  },
  itemMeta: {
    fontSize: 11,
    color: '#8E8E93',
    marginTop: 2,
  },
  deleteBtn: {
    padding: 6,
  },
  deleteBtnText: {
    color: '#6B7280',
    fontSize: 14,
  },
  filterChipsWrapper: {
    marginBottom: 12,
  },
  filterChipsScroll: {
    paddingHorizontal: 20,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#1C1C1E',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  filterChipActive: {
    backgroundColor: Colors.primaryGreen,
    borderColor: Colors.primaryGreen,
  },
  filterChipText: {
    fontFamily: Typography.body,
    fontSize: 12,
    fontWeight: '600',
    color: '#9CA3AF',
  },
  filterChipTextActive: {
    color: '#000000',
    fontWeight: '700',
  },
  controlsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginHorizontal: 20,
    marginBottom: 10,
  },
  controlChip: {
    flexGrow: 1,
    flexBasis: 290,
    minWidth: 270,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    backgroundColor: '#1C1C1E',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  controlChipRadarOn: {
    backgroundColor: 'rgba(16, 185, 129, 0.06)',
    borderColor: 'rgba(16, 185, 129, 0.35)',
  },
  controlChipUrgentOn: {
    backgroundColor: '#12241A',
    borderColor: 'rgba(0, 230, 118, 0.45)',
  },
  controlTextCol: {
    flex: 1,
  },
  controlTitle: {
    fontFamily: Typography.headingSemiBold,
    fontSize: 13,
    fontWeight: '700',
    color: '#D1D5DB',
  },
  controlTitleOn: {
    color: '#FFFFFF',
  },
  controlTitleUrgent: {
    color: Colors.primaryGreen,
  },
  controlSub: {
    fontFamily: Typography.body,
    fontSize: 11,
    color: '#6B7280',
    marginTop: 1,
  },
  urgencyToggleBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: '#2A2A30',
  },
  urgencyToggleBtnActive: {
    backgroundColor: Colors.primaryGreen,
  },
  urgencyToggleText: {
    fontFamily: Typography.body,
    fontSize: 11,
    fontWeight: '700',
    color: '#9CA3AF',
  },
  urgencyToggleTextActive: {
    color: '#000000',
  },
});
