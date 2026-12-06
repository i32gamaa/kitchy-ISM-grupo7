import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Colors, Typography } from '../../theme';
import { VectorIcon } from '../../components/VectorIcon';
import { HapticFeedback } from '../../services/haptics';
import { RecipeFilterType } from '../../store/recipesSlice';

const FILTER_PILLS: Array<{ id: RecipeFilterType; label: string }> = [
  { id: 'all', label: 'Todas' },
  { id: 'available', label: 'Con lo que tengo' },
  { id: 'urgent', label: 'Aprovechar Urgentes' },
  { id: 'favorites', label: 'Favoritas' },
  { id: 'quick', label: 'Rápidas (<20m)' },
];

/** Cabecera del hub de recetas: selector de raciones, botones de IA / crear y píldoras de filtro. */
export const CookingHeader: React.FC<{
  targetPersons: number;
  isGenerating: boolean;
  activeFilter: RecipeFilterType;
  onChangeServings: (n: number) => void;
  onChangeFilter: (f: RecipeFilterType) => void;
  onOpenAssistant: () => void;
  onOpenCreate: () => void;
}> = ({
  targetPersons,
  isGenerating,
  activeFilter,
  onChangeServings,
  onChangeFilter,
  onOpenAssistant,
  onOpenCreate,
}) => {
  return (
    <View style={styles.header}>
      <View style={styles.headerTopRow}>
        <View style={styles.headerTitleBlock}>
          <Text style={styles.headerMainTitle}>Cocinar</Text>
          <Text style={styles.headerSubtitle}>
            Recetas inteligentes con lo que tienes en casa
          </Text>
        </View>

        {/* Selector Dinámico Global de Raciones (de 1 a cualquier número de personas) */}
        <View style={styles.servingsSelector}>
          <TouchableOpacity
            style={styles.servingsButton}
            onPress={() => {
              HapticFeedback.selectionAsync();
              onChangeServings(Math.max(1, targetPersons - 1));
            }}
            activeOpacity={0.7}
            testID="btn-decrement-servings"
          >
            <Text style={styles.servingsButtonText}>-</Text>
          </TouchableOpacity>

          <View style={styles.servingsBadge}>
            <VectorIcon name="people" size={12} color={Colors.primaryGreen} />
            <Text style={styles.servingsBadgeText}>
              {targetPersons} {targetPersons === 1 ? 'persona' : 'pers'}
            </Text>
          </View>

          <TouchableOpacity
            style={styles.servingsButton}
            onPress={() => {
              HapticFeedback.selectionAsync();
              onChangeServings(targetPersons + 1);
            }}
            activeOpacity={0.7}
            testID="btn-increment-servings"
          >
            <Text style={styles.servingsButtonText}>+</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Botones de Acción Destacados: Generar IA y Crear Receta */}
      <View style={styles.actionButtonsRow}>
        <TouchableOpacity
          style={styles.generateAiButton}
          onPress={onOpenAssistant}
          activeOpacity={0.8}
          disabled={isGenerating}
        >
          {isGenerating ? (
            <ActivityIndicator size="small" color="#000000" />
          ) : (
            <>
              <VectorIcon name="sparkles" size={16} color="#000000" />
              <Text style={styles.generateAiButtonText}>
                Generar con IA (Despensa)
              </Text>
            </>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.createRecipeButton}
          onPress={onOpenCreate}
          activeOpacity={0.8}
        >
          <VectorIcon name="add" size={18} color="#FFFFFF" />
          <Text style={styles.createRecipeButtonText}>Crear</Text>
        </TouchableOpacity>
      </View>

      {/* 2. Píldoras de Filtros Culinarios */}
      <View style={styles.filterPillsWrap} testID="recipe-filter-pills">
        {FILTER_PILLS.map(pill => {
          const isSelected = activeFilter === pill.id;
          return (
            <TouchableOpacity
              key={pill.id}
              style={[
                styles.filterPill,
                isSelected && styles.filterPillSelected,
              ]}
              onPress={() => {
                HapticFeedback.selectionAsync();
                onChangeFilter(pill.id);
              }}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.filterPillText,
                  isSelected && styles.filterPillTextSelected,
                ]}
              >
                {pill.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    paddingTop: 48,
    paddingHorizontal: 20,
    paddingBottom: 12,
    backgroundColor: '#0A0A0C',
  },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  // El bloque del título cede espacio (el subtítulo pasa a dos líneas) para que el selector de raciones no se salga
  // de la pantalla en móviles estrechos.
  headerTitleBlock: {
    flex: 1,
    flexShrink: 1,
  },
  headerMainTitle: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '800',
    fontFamily: Typography.family,
  },
  headerSubtitle: {
    color: '#9CA3AF',
    fontSize: 13,
    fontWeight: '400',
    fontFamily: Typography.family,
    marginTop: 2,
  },
  servingsSelector: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1C1C1E',
    borderRadius: 20,
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#2C2C2E',
    gap: 4,
  },
  servingsButton: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#2C2C2E',
    justifyContent: 'center',
    alignItems: 'center',
  },
  servingsButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 18,
  },
  servingsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
  },
  servingsBadgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
    fontFamily: Typography.family,
  },
  actionButtonsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  generateAiButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#00E676',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 14,
    gap: 8,
    shadowColor: '#00E676',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 3,
  },
  generateAiButtonText: {
    // Puede ocupar dos líneas en móviles estrechos; sin shrink el texto desborda y empuja el icono fuera del botón
    flexShrink: 1,
    textAlign: 'center',
    color: '#000000',
    fontSize: 14,
    fontWeight: '700',
    fontFamily: Typography.family,
  },
  createRecipeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1C1C1E',
    borderWidth: 1,
    borderColor: '#374151',
    paddingHorizontal: 16,
    borderRadius: 14,
    gap: 6,
  },
  createRecipeButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    fontFamily: Typography.family,
  },
  // Los filtros se reparten en varias líneas en vez de deslizarse: una lista horizontal dentro del paginador de
  // pestañas (también horizontal) pierde el gesto en Android y las últimas opciones quedaban inalcanzables.
  filterPillsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingBottom: 6,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#1C1C1E',
    borderWidth: 1,
    borderColor: '#2C2C2E',
  },
  filterPillSelected: {
    backgroundColor: '#162921',
    borderColor: '#00E676',
  },
  filterPillText: {
    color: '#9CA3AF',
    fontSize: 13,
    fontWeight: '600',
    fontFamily: Typography.family,
  },
  filterPillTextSelected: {
    color: '#00E676',
  },
});
