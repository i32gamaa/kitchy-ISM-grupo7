import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Colors, Typography } from '../../theme';
import { VectorIcon } from '../../components/VectorIcon';

/** Barra superior: volver y menú, o cancelar / seleccionar todos en modo selección. */
export const PantryTopBar: React.FC<{
  isSelectionMode: boolean;
  selectedCount: number;
  filteredCount: number;
  houseName?: string;
  totalItems: number;
  onCancelSelection: () => void;
  onSelectAll: () => void;
  onBack: () => void;
  onOpenMenu: () => void;
  onAddFood: () => void;
  onDictate: () => void;
}> = ({
  isSelectionMode,
  selectedCount,
  filteredCount,
  houseName,
  totalItems,
  onCancelSelection,
  onSelectAll,
  onBack,
  onOpenMenu,
  onAddFood,
  onDictate,
}) => {
  return (
    <View style={styles.topBar}>
      {isSelectionMode ? (
        <>
          <TouchableOpacity
            style={styles.cancelSelectBtn}
            onPress={onCancelSelection}
            activeOpacity={0.7}
          >
            <Text style={styles.cancelSelectBtnText}>Cancelar</Text>
          </TouchableOpacity>

          <View style={styles.titleCenter}>
            <Text style={styles.screenTitle}>Seleccionar</Text>
            <Text style={styles.screenSubtitle}>
              {selectedCount} de {filteredCount} seleccionados
            </Text>
          </View>

          <TouchableOpacity
            style={styles.selectAllBtn}
            onPress={onSelectAll}
            activeOpacity={0.7}
          >
            <Text style={styles.selectAllBtnText}>
              {selectedCount === filteredCount && filteredCount > 0
                ? 'Desmarcar'
                : 'Todos'}
            </Text>
          </TouchableOpacity>
        </>
      ) : (
        <>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => onBack()}
            activeOpacity={0.7}
          >
            <Text style={styles.backButtonText}>←</Text>
          </TouchableOpacity>

          <View style={styles.titleCenter}>
            <Text style={styles.screenTitle} numberOfLines={1}>
              Despensa Completa
            </Text>
            <Text style={styles.screenSubtitle} numberOfLines={1}>
              {houseName || 'Sin hogar'} • {totalItems} alimentos
            </Text>
          </View>

          <View style={styles.rightActions}>
            <TouchableOpacity
              style={styles.micBtn}
              onPress={onDictate}
              activeOpacity={0.7}
              accessibilityLabel="Añadir alimentos por voz"
              testID="btn-pantry-dictate"
            >
              <VectorIcon name="mic" size={18} color={Colors.primaryGreen} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.addFoodBtn}
              onPress={onAddFood}
              activeOpacity={0.7}
              accessibilityLabel="Añadir alimento a mano"
              testID="btn-pantry-add-food"
            >
              <VectorIcon name="plus" size={20} color="#000000" />
            </TouchableOpacity>

            {/* Acceso directo cambiado a 3 puntos verticales para abrir opciones */}
            <TouchableOpacity
              style={styles.menuDotsBtn}
              onPress={onOpenMenu}
              activeOpacity={0.7}
              accessibilityLabel="Opciones de despensa"
            >
              <VectorIcon name="more-vertical" size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 10,
  },
  titleCenter: {
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
    marginHorizontal: 6,
  },
  screenTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
    fontFamily: Typography.heading,
  },
  screenSubtitle: {
    color: '#9CA3AF',
    fontSize: 11,
    marginTop: 2,
    fontFamily: Typography.bodyMedium,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#1C1C22',
    justifyContent: 'center',
    alignItems: 'center',
  },
  backButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: 'bold',
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  micBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#1C1C22',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0, 230, 118, 0.35)',
    marginLeft: 8,
  },
  addFoodBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.primaryGreen,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
  menuDotsBtn: {
    marginLeft: 8,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#1C1C22',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  cancelSelectBtn: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 14,
    backgroundColor: '#1C1C22',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  cancelSelectBtnText: {
    color: '#9CA3AF',
    fontFamily: Typography.body,
    fontSize: 13,
    fontWeight: '600',
  },
  selectAllBtn: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: 'rgba(0, 230, 118, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(0, 230, 118, 0.3)',
  },
  selectAllBtnText: {
    color: Colors.primaryGreen,
    fontFamily: Typography.body,
    fontSize: 13,
    fontWeight: '700',
  },
});
