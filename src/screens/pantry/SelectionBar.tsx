import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Colors, Typography } from '../../theme';
import { VectorIcon } from '../../components/VectorIcon';

/** Barra flotante de acciones en lote (eliminar seleccionados). */
export const SelectionBar: React.FC<{
  selectedCount: number;
  onDelete: () => void;
}> = ({ selectedCount, onDelete }) => {
  return (
    <View style={styles.selectionBottomBar}>
      <View style={styles.selectionCountBox}>
        <Text style={styles.selectionCountNumber}>{selectedCount}</Text>
        <Text style={styles.selectionCountLabel}>
          {selectedCount === 1 ? 'seleccionado' : 'seleccionados'}
        </Text>
      </View>

      <TouchableOpacity
        style={[
          styles.batchDeleteButton,
          selectedCount === 0 && styles.batchDeleteButtonDisabled,
        ]}
        disabled={selectedCount === 0}
        onPress={onDelete}
        activeOpacity={0.8}
      >
        <VectorIcon
          name="trash"
          size={16}
          color={selectedCount === 0 ? '#6B7280' : '#FFFFFF'}
        />
        <Text
          style={[
            styles.batchDeleteButtonText,
            selectedCount === 0 && styles.batchDeleteButtonTextDisabled,
          ]}
        >
          Eliminar alimentos
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  selectionBottomBar: {
    position: 'absolute',
    bottom: 24,
    left: 20,
    right: 20,
    backgroundColor: '#1A1A20',
    borderRadius: 20,
    paddingVertical: 12,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.45,
    shadowRadius: 16,
    elevation: 10,
  },
  selectionCountBox: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  selectionCountNumber: {
    color: '#FFFFFF',
    fontFamily: Typography.heading,
    fontSize: 18,
    fontWeight: '800',
  },
  selectionCountLabel: {
    color: '#9CA3AF',
    fontFamily: Typography.body,
    fontSize: 13,
  },
  batchDeleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.urgencyRed,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 14,
  },
  batchDeleteButtonDisabled: {
    backgroundColor: '#2A2A32',
  },
  batchDeleteButtonText: {
    color: '#FFFFFF',
    fontFamily: Typography.body,
    fontSize: 13,
    fontWeight: '700',
  },
  batchDeleteButtonTextDisabled: {
    color: '#6B7280',
  },
});
