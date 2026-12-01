import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Colors, Typography } from '../../theme';
import { HapticFeedback } from '../../services/haptics';

const PANTRY_FILTER_CHIPS = [
  'Todos',
  'Urgente',
  'Carne',
  'Pescado',
  'Lácteos y Huevos',
  'Frutas y Verduras',
  'Bebidas',
  'Despensa y Conservas',
  'Limpieza y Hogar',
  'Otros Alimentos',
] as const;

/** Chips horizontales de filtrado por categoría. */
export const PantryFilterChips: React.FC<{
  selected: string;
  onSelect: (chip: string) => void;
}> = ({ selected, onSelect }) => {
  return (
    <View style={styles.filterChipsWrapper}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterChipsScroll}
      >
        {PANTRY_FILTER_CHIPS.map(chip => {
          const isSelected = selected === chip;
          return (
            <TouchableOpacity
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              key={chip}
              style={[styles.filterChip, isSelected && styles.filterChipActive]}
              onPress={() => {
                HapticFeedback.selectionAsync();
                onSelect(chip);
              }}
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
  );
};

const styles = StyleSheet.create({
  filterChipsWrapper: {
    marginBottom: 10,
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
});
