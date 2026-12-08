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
import { Typography } from '../../theme';
import { VectorIcon } from '../../components/VectorIcon';
import { Recipe, RecipeIngredient } from '../../types';
import { shared } from './cookingStyles';

/** Modal de detalle completo de una receta (métricas, ingredientes escalados, pasos y acciones). */
export const RecipeDetailModal: React.FC<{
  recipe: Recipe | null;
  targetPersons: number;
  onClose: () => void;
  onCook: (r: Recipe) => void;
  onShare: (r: Recipe) => void;
  onEdit: (r: Recipe) => void;
  onAddMissing?: (r: Recipe, ingredients: RecipeIngredient[]) => void;
}> = ({
  recipe,
  targetPersons,
  onClose,
  onCook,
  onShare,
  onEdit,
  onAddMissing,
}) => {
  return (
    <Modal
      visible={!!recipe}
      transparent
      animationType="slide"
      onRequestClose={() => onClose()}
    >
      <View style={styles.detailModalOverlay}>
        <View style={styles.detailModalSheet}>
          {recipe && (
            <>
              {/* Hero Header con Imagen */}
              <View style={styles.detailHeroImageWrapper}>
                <Image
                  source={{
                    uri: resolveRecipeImage(recipe),
                  }}
                  style={styles.detailHeroImage}
                  resizeMode="cover"
                />
                <View style={styles.detailHeroOverlay} />

                <TouchableOpacity
                  style={styles.detailCloseButton}
                  onPress={() => onClose()}
                  activeOpacity={0.8}
                  testID="btn-close-recipe-detail"
                  accessibilityLabel="Cerrar detalle de receta"
                >
                  <VectorIcon name="close" size={18} color="#FFFFFF" />
                </TouchableOpacity>

                <View style={styles.detailHeroBadges}>
                  <View
                    style={[
                      shared.matchBadge,
                      (recipe.pantryMatchPercentage ?? 100) >= 80
                        ? shared.matchBadgeGreen
                        : shared.matchBadgeAmber,
                    ]}
                  >
                    <Text style={shared.matchBadgeText}>
                      {(recipe.pantryMatchPercentage ?? 100) >= 100
                        ? '100% disponible'
                        : `${recipe.pantryMatchPercentage}% disponible`}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Contenido Scrollable */}
              <ScrollView
                style={styles.detailScrollContent}
                showsVerticalScrollIndicator={false}
              >
                <Text style={styles.detailTitle}>{recipe.title}</Text>
                {recipe.subtitle ? (
                  <Text style={styles.detailSubtitle}>{recipe.subtitle}</Text>
                ) : null}

                {/* Fila de Métricas */}
                <View style={styles.detailStatsRow}>
                  <View style={styles.detailStatBox}>
                    <VectorIcon name="users" size={15} color="#00E676" />
                    <Text style={styles.detailStatVal}>
                      {targetPersons}{' '}
                      {targetPersons === 1 ? 'persona' : 'personas'}
                    </Text>
                  </View>
                  <View style={styles.detailStatBox}>
                    <VectorIcon name="clock" size={15} color="#FFA000" />
                    <Text style={styles.detailStatVal}>
                      {recipe.totalTimeMinutes || 20} min
                    </Text>
                  </View>
                  <View style={styles.detailStatBox}>
                    <VectorIcon name="flame" size={15} color="#FF5252" />
                    <Text style={styles.detailStatVal}>
                      {recipe.caloriesKcal || 450} kcal
                    </Text>
                  </View>
                  <View style={styles.detailStatBox}>
                    <Text style={styles.detailStatVal}>
                      {recipe.difficulty || 'Media'}
                    </Text>
                  </View>
                </View>

                {/* Sección Ingredientes */}
                <View style={styles.detailSection}>
                  <Text style={styles.detailSectionTitle}>
                    Ingredientes necesarios ({targetPersons}{' '}
                    {targetPersons === 1 ? 'persona' : 'personas'})
                  </Text>
                  <View style={styles.detailIngredientsList}>
                    {recipe.ingredients.map((ing, idx) => {
                      const baseServings = recipe.servings || 2;
                      const scale = targetPersons / baseServings;
                      const scaledQty =
                        Math.round(ing.quantity * scale * 10) / 10;
                      const isAvailable = ing.status !== 'Faltante';
                      return (
                        <View
                          key={`detail-ing-${idx}`}
                          style={styles.detailIngredientItem}
                        >
                          <View style={styles.detailIngDot} />
                          <Text style={styles.detailIngName}>{ing.name}</Text>
                          <Text style={styles.detailIngQty}>
                            {scaledQty} {ing.unit}
                          </Text>
                          <View
                            style={[
                              styles.detailIngBadge,
                              isAvailable
                                ? styles.detailIngBadgeAvailable
                                : styles.detailIngBadgeMissing,
                            ]}
                          >
                            <Text
                              style={[
                                styles.detailIngBadgeText,
                                isAvailable
                                  ? styles.detailIngBadgeTextAvail
                                  : styles.detailIngBadgeTextMiss,
                              ]}
                            >
                              {isAvailable ? 'Disponible' : 'Faltante'}
                            </Text>
                          </View>
                          {!isAvailable && onAddMissing ? (
                            <TouchableOpacity
                              style={styles.detailIngAddButton}
                              onPress={() => onAddMissing(recipe, [ing])}
                              activeOpacity={0.8}
                              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                              accessibilityLabel={`Añadir ${ing.name} a la lista de la compra`}
                              testID={`btn-detail-add-missing-${idx}`}
                            >
                              <Text style={styles.detailIngAddButtonText}>+</Text>
                            </TouchableOpacity>
                          ) : null}
                        </View>
                      );
                    })}
                  </View>
                </View>

                {onAddMissing &&
                recipe.ingredients.some(i => i.status === 'Faltante') ? (
                  <TouchableOpacity
                    style={styles.detailAddAllButton}
                    onPress={() =>
                      onAddMissing(
                        recipe,
                        recipe.ingredients.filter(i => i.status === 'Faltante'),
                      )
                    }
                    activeOpacity={0.85}
                    testID="btn-detail-add-all-missing"
                  >
                    <Text style={styles.detailAddAllButtonText}>
                      + Añadir lo que falta a la lista de la compra
                    </Text>
                  </TouchableOpacity>
                ) : null}

                {/* Sección Pasos de Elaboración */}
                <View style={styles.detailSection}>
                  <Text style={styles.detailSectionTitle}>
                    Pasos de preparación ({recipe.steps.length} pasos)
                  </Text>
                  {recipe.steps.map((st, sIdx) => (
                    <View
                      key={`detail-step-${sIdx}`}
                      style={styles.detailStepItem}
                    >
                      <View style={styles.detailStepNumberBox}>
                        <Text style={styles.detailStepNumberText}>
                          {st.step}
                        </Text>
                      </View>
                      <View style={styles.detailStepTextBox}>
                        <Text style={styles.detailStepTitle}>{st.title}</Text>
                        <Text style={styles.detailStepText}>{st.text}</Text>
                        {st.timeSeconds && st.timeSeconds > 0 ? (
                          <View style={styles.detailStepTimerBadge}>
                            <VectorIcon
                              name="timer"
                              size={12}
                              color="#FFA000"
                            />
                            <Text style={styles.detailStepTimerText}>
                              {Math.floor(st.timeSeconds / 60)}:
                              {(st.timeSeconds % 60)
                                .toString()
                                .padStart(2, '0')}{' '}
                              min
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    </View>
                  ))}
                </View>

                {/* Botonera de Acciones dentro del Detalle */}
                <View style={styles.detailActionsContainer}>
                  <TouchableOpacity
                    style={styles.detailPrimaryCookBtn}
                    onPress={() => {
                      onCook(recipe);
                    }}
                    activeOpacity={0.85}
                    testID="btn-cook-from-detail"
                  >
                    <VectorIcon name="restaurant" size={18} color="#000000" />
                    <Text style={styles.detailPrimaryCookBtnText}>
                      Cocinar Manos Libres
                    </Text>
                  </TouchableOpacity>

                  <View style={styles.detailSecondaryRow}>
                    <TouchableOpacity
                      style={styles.detailSecondaryBtn}
                      onPress={() => {
                        onShare(recipe);
                      }}
                      activeOpacity={0.8}
                    >
                      <VectorIcon
                        name="share-social"
                        size={16}
                        color="#FFFFFF"
                      />
                      <Text style={styles.detailSecondaryBtnText}>
                        Compartir en Chat
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.detailSecondaryBtn}
                      onPress={() => {
                        onEdit(recipe);
                      }}
                      activeOpacity={0.8}
                    >
                      <VectorIcon name="pencil" size={16} color="#FFFFFF" />
                      <Text style={styles.detailSecondaryBtnText}>Editar</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={{ height: 40 }} />
              </ScrollView>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  detailIngAddButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#00E676',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  detailIngAddButtonText: {
    color: '#000000',
    fontSize: 18,
    fontWeight: '800',
    lineHeight: 20,
  },
  detailAddAllButton: {
    marginTop: 4,
    marginBottom: 6,
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
    backgroundColor: 'rgba(0, 230, 118, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(0, 230, 118, 0.4)',
  },
  detailAddAllButtonText: {
    color: '#00E676',
    fontSize: 13.5,
    fontWeight: '700',
  },
  detailModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    justifyContent: 'flex-end',
  },
  detailModalSheet: {
    backgroundColor: '#161618',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '92%',
    borderWidth: 1,
    borderColor: '#2A2A2E',
    overflow: 'hidden',
  },
  detailHeroImageWrapper: {
    width: '100%',
    height: 220,
    position: 'relative',
    backgroundColor: '#27272A',
  },
  detailHeroImage: {
    width: '100%',
    height: '100%',
  },
  detailHeroOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
  },
  detailCloseButton: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  detailHeroBadges: {
    position: 'absolute',
    bottom: 12,
    left: 16,
  },
  detailScrollContent: {
    padding: 18,
  },
  detailTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
    fontFamily: Typography.family,
    lineHeight: 28,
  },
  detailSubtitle: {
    fontSize: 13,
    color: '#9CA3AF',
    fontFamily: Typography.family,
    marginTop: 4,
  },
  detailStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1E1E22',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginTop: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#2C2C30',
  },
  detailStatBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  detailStatVal: {
    fontSize: 12,
    fontWeight: '600',
    color: '#E5E7EB',
    fontFamily: Typography.family,
  },
  detailSection: {
    marginBottom: 20,
  },
  detailSectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: Typography.family,
    marginBottom: 10,
  },
  detailIngredientsList: {
    backgroundColor: '#1C1C1E',
    borderRadius: 14,
    padding: 12,
    gap: 10,
    borderWidth: 1,
    borderColor: '#2A2A2E',
  },
  detailIngredientItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  detailIngDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#00E676',
    marginRight: 8,
  },
  detailIngName: {
    flex: 1,
    fontSize: 13,
    color: '#F3F4F6',
    fontFamily: Typography.family,
    fontWeight: '500',
  },
  detailIngQty: {
    fontSize: 12,
    color: '#9CA3AF',
    fontFamily: Typography.family,
    marginRight: 10,
  },
  detailIngBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  detailIngBadgeAvailable: {
    backgroundColor: 'rgba(0, 230, 118, 0.15)',
  },
  detailIngBadgeMissing: {
    backgroundColor: 'rgba(255, 160, 0, 0.15)',
  },
  detailIngBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    fontFamily: Typography.family,
  },
  detailIngBadgeTextAvail: {
    color: '#00E676',
  },
  detailIngBadgeTextMiss: {
    color: '#FFA000',
  },
  detailStepItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 12,
    backgroundColor: '#1C1C1E',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#2A2A2E',
  },
  detailStepNumberBox: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#00E676',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 2,
  },
  detailStepNumberText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#000000',
  },
  detailStepTextBox: {
    flex: 1,
    gap: 4,
  },
  detailStepTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: Typography.family,
  },
  detailStepText: {
    fontSize: 12,
    color: '#9CA3AF',
    lineHeight: 18,
    fontFamily: Typography.family,
  },
  detailStepTimerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 160, 0, 0.15)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    alignSelf: 'flex-start',
    marginTop: 4,
  },
  detailStepTimerText: {
    fontSize: 11,
    color: '#FFA000',
    fontWeight: '600',
    fontFamily: Typography.family,
  },
  detailActionsContainer: {
    gap: 10,
    marginTop: 6,
  },
  detailPrimaryCookBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#00E676',
    paddingVertical: 14,
    borderRadius: 14,
    shadowColor: '#00E676',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 3,
  },
  detailPrimaryCookBtnText: {
    color: '#000000',
    fontSize: 14,
    fontWeight: '700',
    fontFamily: Typography.family,
  },
  detailSecondaryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  detailSecondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#27272A',
    paddingVertical: 12,
    borderRadius: 12,
  },
  detailSecondaryBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
    fontFamily: Typography.family,
  },
});
