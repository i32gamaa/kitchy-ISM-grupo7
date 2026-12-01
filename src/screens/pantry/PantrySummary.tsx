import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors } from '../../theme';

/** Resumen rápido: total, urgentes y categorías. */
export const PantrySummary: React.FC<{
  total: number;
  urgentCount: number;
  categoryCount: number;
}> = ({ total, urgentCount, categoryCount }) => {
  return (
    <View style={styles.summaryRow}>
      <View style={styles.summaryChip}>
        <View
          style={[styles.statusDot, { backgroundColor: Colors.primaryGreen }]}
        />
        <Text style={styles.summaryChipText}>{total} en total</Text>
      </View>
      <View style={styles.summaryChip}>
        <View
          style={[styles.statusDot, { backgroundColor: Colors.urgencyRed }]}
        />
        <Text style={styles.summaryChipText}>{urgentCount} urgentes</Text>
      </View>
      <View style={styles.summaryChip}>
        <Text style={styles.summaryChipText}>{categoryCount} categorías</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  summaryRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    marginBottom: 14,
    gap: 8,
  },
  summaryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1C1C22',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  summaryChipText: {
    color: '#D1D5DB',
    fontSize: 11,
    fontWeight: '500',
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
});
