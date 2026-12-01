import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Modal,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import {
  KeyboardSafeView,
  keyboardScrollProps,
} from '../../components/KeyboardSafeView';
import { Typography } from '../../theme';
import { VectorIcon } from '../../components/VectorIcon';

export interface PantryChip {
  name: string;
  totalQuantity: number;
  unit: string;
  formattedQuantity: string;
  isUrgent: boolean;
}

/** Bottom sheet "Asistente Kitchy": antojo + selección de ingredientes de la despensa para la IA. */
export const KitchyAssistantSheet: React.FC<{
  visible: boolean;
  onClose: () => void;
  cravingInput: string;
  onChangeCraving: (t: string) => void;
  selected: string[];
  pantry: PantryChip[];
  onToggle: (name: string) => void;
  isGenerating: boolean;
  onSubmit: () => void;
}> = ({
  visible,
  onClose,
  cravingInput,
  onChangeCraving,
  selected,
  pantry,
  onToggle,
  isGenerating,
  onSubmit,
}) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={() => onClose()}
    >
      <KeyboardSafeView style={styles.assistantModalBackdrop}>
        <TouchableOpacity
          style={styles.assistantBackdropDismiss}
          activeOpacity={1}
          onPress={() => onClose()}
        />
        <View style={styles.assistantBottomSheet}>
          {/* Tirador superior */}
          <View style={styles.assistantSheetHandle} />

          {/* Cabecera del Asistente */}
          <View style={styles.assistantHeaderRow}>
            <View style={styles.assistantTitleContainer}>
              <View style={styles.assistantIconCircle}>
                <VectorIcon name="sparkles" size={18} color="#00E676" />
              </View>
              <View>
                <Text style={styles.assistantHeaderTitle}>
                  Asistente Kitchy
                </Text>
                <Text style={styles.assistantHeaderSubtitle}>
                  Personaliza tu menú inteligente con IA
                </Text>
              </View>
            </View>

            <TouchableOpacity
              onPress={() => onClose()}
              style={styles.assistantCloseCircle}
              accessibilityLabel="Cerrar asistente"
            >
              <VectorIcon name="close" size={16} color="#9CA3AF" />
            </TouchableOpacity>
          </View>

          <ScrollView
            {...keyboardScrollProps}
            style={styles.assistantSheetScroll}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 24 }}
          >
            {/* Sección 1: Barra de Búsqueda / Input de Antojo */}
            <View style={styles.assistantSectionBlock}>
              <Text style={styles.assistantSectionLabel}>
                ¿Qué te apetece comer?
              </Text>
              <Text style={styles.assistantSectionHelp}>
                Escribe un antojo o estilo (ej. "Tengo antojo de pasta", "Cena
                ligera")
              </Text>
              <View style={styles.cravingInputWrapper}>
                <VectorIcon name="sparkles" size={16} color="#00E676" />
                <TextInput
                  style={styles.cravingTextInput}
                  placeholder="ej. Tengo antojo de pasta, algo ligero o cremoso..."
                  placeholderTextColor="#6B7280"
                  value={cravingInput}
                  onChangeText={onChangeCraving}
                  returnKeyType="done"
                />
                {cravingInput.length > 0 && (
                  <TouchableOpacity onPress={() => onChangeCraving('')}>
                    <VectorIcon name="close" size={14} color="#9CA3AF" />
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {/* Sección 2: Selecciona tus ingredientes de la Despensa */}
            <View style={styles.assistantSectionBlock}>
              <View style={styles.assistantSectionHeaderRow}>
                <Text style={styles.assistantSectionLabel}>
                  Selecciona tus ingredientes
                </Text>
                <Text style={styles.assistantSelectedCount}>
                  {selected.length} seleccionados
                </Text>
              </View>
              <Text style={styles.assistantSectionHelp}>
                Toca para seleccionar los alimentos de tu despensa que quieres
                usar:
              </Text>

              <View style={styles.pantryChipsGrid}>
                {pantry.map(ing => {
                  const isSelected = selected.includes(ing.name);

                  return (
                    <TouchableOpacity
                      key={`pantry-chip-${ing.name}`}
                      style={[
                        styles.pantryIngredientChip,
                        ing.isUrgent && styles.pantryIngredientChipUrgent,
                        isSelected && styles.pantryIngredientChipSelected,
                      ]}
                      onPress={() => onToggle(ing.name)}
                      activeOpacity={0.75}
                    >
                      {isSelected && (
                        <VectorIcon name="check" size={12} color="#00E676" />
                      )}
                      {ing.isUrgent && !isSelected && (
                        <View style={styles.urgentDotBadge} />
                      )}
                      <Text
                        style={[
                          styles.pantryIngredientChipText,
                          isSelected && styles.pantryIngredientChipTextSelected,
                          ing.isUrgent &&
                            !isSelected &&
                            styles.pantryIngredientChipTextUrgent,
                        ]}
                        numberOfLines={1}
                      >
                        {ing.name}
                      </Text>
                      <Text style={styles.pantryIngredientChipQty}>
                        ({ing.formattedQuantity})
                      </Text>
                    </TouchableOpacity>
                  );
                })}
                {pantry.length === 0 && (
                  <Text style={styles.emptyPantryNotice}>
                    No hay alimentos en la despensa. La IA usará ingredientes
                    básicos.
                  </Text>
                )}
              </View>
            </View>

            {/* Botón Final: Generar Opciones */}
            <TouchableOpacity
              style={styles.assistantSubmitButton}
              onPress={onSubmit}
              activeOpacity={0.85}
              disabled={isGenerating}
            >
              {isGenerating ? (
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 10,
                  }}
                >
                  <ActivityIndicator size="small" color="#000000" />
                  <Text style={styles.assistantSubmitButtonText}>
                    Creando recetas personalizadas...
                  </Text>
                </View>
              ) : (
                <View
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
                >
                  <VectorIcon name="sparkles" size={18} color="#000000" />
                  <Text style={styles.assistantSubmitButtonText}>
                    Generar Opciones
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </KeyboardSafeView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  assistantModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'flex-end',
  },
  assistantBackdropDismiss: {
    flex: 1,
  },
  assistantBottomSheet: {
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
    backgroundColor: '#1C1C1E',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    maxHeight: '88%',
    paddingTop: 12,
    paddingHorizontal: 20,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 20,
  },
  assistantSheetHandle: {
    width: 44,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#3F3F46',
    alignSelf: 'center',
    marginBottom: 16,
  },
  assistantHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  assistantTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  assistantIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#162921',
    borderWidth: 1,
    borderColor: 'rgba(0, 230, 118, 0.35)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  assistantHeaderTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    fontFamily: Typography.family,
  },
  assistantHeaderSubtitle: {
    color: '#9CA3AF',
    fontSize: 12,
    fontFamily: Typography.family,
    marginTop: 2,
  },
  assistantCloseCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#27272A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  assistantSheetScroll: {
    maxHeight: 520,
  },
  assistantSectionBlock: {
    marginBottom: 20,
  },
  assistantSectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  assistantSectionLabel: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    fontFamily: Typography.family,
    marginBottom: 4,
  },
  assistantSelectedCount: {
    color: '#00E676',
    fontSize: 12,
    fontWeight: '700',
    fontFamily: Typography.family,
  },
  assistantSectionHelp: {
    color: '#9CA3AF',
    fontSize: 12,
    lineHeight: 16,
    marginBottom: 10,
    fontFamily: Typography.family,
  },
  cravingInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#26262B',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    paddingHorizontal: 14,
    gap: 10,
  },
  cravingTextInput: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: Typography.family,
    paddingVertical: 12,
  },
  pantryChipsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pantryIngredientChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#26262B',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  pantryIngredientChipUrgent: {
    borderColor: 'rgba(255, 160, 0, 0.4)',
    backgroundColor: 'rgba(255, 160, 0, 0.08)',
  },
  pantryIngredientChipSelected: {
    backgroundColor: '#162921',
    borderColor: '#00E676',
  },
  urgentDotBadge: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FFA000',
  },
  pantryIngredientChipText: {
    color: '#E5E7EB',
    fontSize: 13,
    fontWeight: '500',
    fontFamily: Typography.family,
    maxWidth: 160,
  },
  pantryIngredientChipTextSelected: {
    color: '#00E676',
    fontWeight: '700',
  },
  pantryIngredientChipTextUrgent: {
    color: '#FFB74D',
  },
  pantryIngredientChipQty: {
    color: '#9CA3AF',
    fontSize: 11,
    fontFamily: Typography.family,
  },
  emptyPantryNotice: {
    color: '#6B7280',
    fontSize: 13,
    fontStyle: 'italic',
    paddingVertical: 8,
  },
  assistantSubmitButton: {
    backgroundColor: '#00E676',
    borderRadius: 16,
    paddingVertical: 15,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#00E676',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 4,
    marginTop: 8,
  },
  assistantSubmitButtonText: {
    color: '#000000',
    fontSize: 15,
    fontWeight: '800',
    fontFamily: Typography.family,
  },
});
