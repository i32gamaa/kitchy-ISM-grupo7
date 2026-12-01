import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { Typography } from '../../theme';
import { InventoryItem } from '../../types';
import { SwipeablePantryRow } from '../../components/SwipeablePantryRow';

type CategoryGroup = { category: string; items: InventoryItem[] };

/** Lista de la despensa agrupada por categorías con filas deslizables. */
export const PantryCategoryList: React.FC<{
  groups: CategoryGroup[];
  isSelectionMode: boolean;
  selectedIds: Set<string>;
  onPressItem: (item: InventoryItem) => void;
  onQuickConsume: (item: InventoryItem) => void;
  onToggleSelect: (item: InventoryItem) => void;
}> = ({
  groups,
  isSelectionMode,
  selectedIds,
  onPressItem,
  onQuickConsume,
  onToggleSelect,
}) => {
  return (
    <ScrollView
      style={styles.scrollContent}
      contentContainerStyle={styles.scrollInner}
      showsVerticalScrollIndicator={false}
    >
      {groups.length === 0 ? (
        <View style={styles.emptyStateBox}>
          <Text style={styles.emptyStateTitle}>
            No se encontraron alimentos
          </Text>
          <Text style={styles.emptyStateSubtitle}>
            Intenta con otro término de búsqueda o escanea un nuevo ticket.
          </Text>
        </View>
      ) : (
        groups.map(group => (
          <View key={group.category} style={styles.categorySection}>
            {/* Cabecera de Categoría (Tipografía Poppins, cero emojis) */}
            <View style={styles.categoryHeaderRow}>
              <Text style={styles.categoryTitle}>{group.category}</Text>
              <View style={styles.categoryBadge}>
                <Text style={styles.categoryBadgeText}>
                  {group.items.length}{' '}
                  {group.items.length === 1 ? 'alimento' : 'alimentos'}
                </Text>
              </View>
            </View>

            {/* Tarjeta Glassmorphic con los Alimentos de la Categoría */}
            <View style={styles.categoryCard}>
              {group.items.map((item, index) => {
                const isLast = index === group.items.length - 1;

                return (
                  <SwipeablePantryRow
                    key={`${item.id}-${index}`}
                    item={item}
                    isLast={isLast}
                    onPress={onPressItem}
                    onQuickConsume={onQuickConsume}
                    isSelectionMode={isSelectionMode}
                    isSelected={selectedIds.has(item.id)}
                    onToggleSelect={onToggleSelect}
                  />
                );
              })}
            </View>
          </View>
        ))
      )}

      <View style={styles.bottomSpacer} />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    flex: 1,
  },
  scrollInner: {
    paddingHorizontal: 20,
    paddingBottom: 110,
  },
  categorySection: {
    marginBottom: 20,
  },
  categoryHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  categoryTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
    fontFamily: Typography.heading,
  },
  categoryBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  categoryBadgeText: {
    color: '#9CA3AF',
    fontSize: 11,
    fontWeight: '600',
  },
  categoryCard: {
    backgroundColor: '#1C1C1E',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 14,
  },
  emptyStateBox: {
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyStateTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 6,
  },
  emptyStateSubtitle: {
    color: '#9CA3AF',
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
  },
  bottomSpacer: {
    height: 20,
  },
});
