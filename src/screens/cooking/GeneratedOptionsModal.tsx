import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Image,
  Modal,
} from 'react-native';
import { resolveRecipeImage } from '../../utils/recipeImage';
import { Colors, Typography } from '../../theme';
import { VectorIcon } from '../../components/VectorIcon';
import { Recipe, RecipeIngredient } from '../../types';
import { MissingIngredientsRow } from './MissingIngredientsRow';
import { shared } from './cookingStyles';

/** Modal con las recetas generadas por IA (cocinar ahora / guardar). */
export const GeneratedOptionsModal: React.FC<{
  visible: boolean;
  onClose: () => void;
  options: Recipe[];
  onCookNow: (r: Recipe) => void;
  onSave: (r: Recipe) => void;
  onAddMissing?: (r: Recipe, ingredients: RecipeIngredient[]) => void;
  /** Indica si la receta ya está en el recetario: el botón pasa a «Guardado» para que el usuario lo sepa. */
  isSaved?: (r: Recipe) => boolean;
}> = ({
  visible,
  onClose,
  options,
  onCookNow,
  onSave,
  onAddMissing,
  isSaved,
}) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={() => onClose()}
    >
      <View style={shared.modalBackdrop}>
        <View style={[shared.modalCard, { maxHeight: '85%' }]}>
          <View style={shared.modalHeader}>
            <View
              style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
            >
              <VectorIcon
                name="sparkles"
                size={18}
                color={Colors.primaryGreen}
              />
              <Text style={shared.modalHeaderTitle}>
                Recetas Generadas con IA
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => onClose()}
              style={shared.modalCloseButton}
            >
              <Text style={shared.modalCloseButtonText}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            style={shared.modalBody}
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.aiModalIntroText}>
              Recetas pensadas con lo que has elegido y con tu despensa. Si falta
              algo, púlsalo con «+» para añadirlo a la lista de la compra:
            </Text>

            {options.map((opt, oIdx) => (
              <View key={`ai-opt-${oIdx}`} style={styles.aiOptionCard}>
                <Image
                  source={{ uri: resolveRecipeImage(opt) }}
                  style={styles.aiOptionImage}
                  resizeMode="cover"
                />
                <View style={styles.aiOptionInfo}>
                  <Text style={styles.aiOptionTitle}>{opt.title}</Text>
                  <Text style={styles.aiOptionDesc} numberOfLines={2}>
                    {opt.description}
                  </Text>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 6,
                      marginVertical: 4,
                    }}
                  >
                    <View style={shared.cardServingsBadge}>
                      <VectorIcon name="users" size={10} color="#00E676" />
                      <Text style={shared.cardServingsBadgeText}>
                        Para {opt.servings} personas
                      </Text>
                    </View>
                    <Text style={styles.aiOptionMeta}>
                      ⏱ {opt.totalTimeMinutes} min • {opt.ingredients.length}{' '}
                      ing.
                    </Text>
                  </View>

                  {onAddMissing ? (
                    <MissingIngredientsRow recipe={opt} onAdd={onAddMissing} />
                  ) : null}

                  <View style={styles.aiOptionActions}>
                    <TouchableOpacity
                      style={styles.aiOptionCookButton}
                      onPress={() => {
                        onCookNow(opt);
                      }}
                    >
                      <VectorIcon name="play" size={12} color="#000000" />
                      <Text style={styles.aiOptionCookButtonText}>
                        Cocinar ahora
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.aiOptionSaveButton,
                        isSaved?.(opt) && styles.aiOptionSavedButton,
                      ]}
                      onPress={() => {
                        onSave(opt);
                      }}
                      accessibilityLabel={
                        isSaved?.(opt)
                          ? `${opt.title} ya está guardada en tu recetario`
                          : `Guardar ${opt.title} en tu recetario`
                      }
                      testID={`btn-save-generated-${oIdx}`}
                    >
                      <Text
                        style={[
                          styles.aiOptionSaveButtonText,
                          isSaved?.(opt) && styles.aiOptionSavedButtonText,
                        ]}
                      >
                        {isSaved?.(opt) ? '✓ Guardado' : 'Guardar'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            ))}

            <View style={{ height: 30 }} />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  aiModalIntroText: {
    color: '#9CA3AF',
    fontSize: 13,
    marginBottom: 14,
    lineHeight: 18,
  },
  aiOptionCard: {
    flexDirection: 'row',
    backgroundColor: '#27272A',
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 14,
  },
  aiOptionImage: {
    width: 90,
    height: '100%',
  },
  aiOptionInfo: {
    flex: 1,
    padding: 12,
  },
  aiOptionTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    fontFamily: Typography.family,
    marginBottom: 4,
  },
  aiOptionDesc: {
    color: '#9CA3AF',
    fontSize: 12,
    lineHeight: 16,
    marginBottom: 6,
  },
  aiOptionMeta: {
    color: '#D1D5DB',
    fontSize: 11,
    fontWeight: '500',
    marginBottom: 10,
  },
  aiOptionActions: {
    flexDirection: 'row',
    gap: 8,
  },
  aiOptionCookButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#00E676',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  aiOptionCookButtonText: {
    color: '#000000',
    fontSize: 11,
    fontWeight: '700',
  },
  aiOptionSaveButton: {
    backgroundColor: '#374151',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  aiOptionSavedButton: {
    backgroundColor: 'rgba(0, 230, 118, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(0, 230, 118, 0.45)',
  },
  aiOptionSavedButtonText: {
    color: '#00E676',
  },
  aiOptionSaveButtonText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
  },
});
