import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { resolveRecipeImage } from '../../utils/recipeImage';
import { Typography } from '../../theme';
import { VectorIcon } from '../../components/VectorIcon';
import { HapticFeedback } from '../../services/haptics';
import { Recipe, RecipeIngredient } from '../../types';
import { MissingIngredientsRow } from './MissingIngredientsRow';
import { shared } from './cookingStyles';

/** Tarjeta de receta del listado (imagen, badges, ingredientes escalados y acciones). */
export const RecipeCard: React.FC<{
  recipe: Recipe;
  targetPersons: number;
  onOpenDetail: (r: Recipe) => void;
  onToggleFavorite: (r: Recipe) => void;
  onEdit: (r: Recipe) => void;
  onShare: (r: Recipe) => void;
  onCheckStock: (r: Recipe) => void;
  onStartHandsFree: (r: Recipe) => void;
  onAddMissing?: (r: Recipe, ingredients: RecipeIngredient[]) => void;
}> = ({
  recipe,
  targetPersons,
  onOpenDetail,
  onToggleFavorite,
  onEdit,
  onShare,
  onCheckStock,
  onStartHandsFree,
  onAddMissing,
}) => {
  const hasUrgent = recipe.ingredients.some(
    i => i.isExpiringSoon || i.status === 'Prioritario',
  );
  const matchPercent = recipe.pantryMatchPercentage ?? 100;
  return (
    <View style={styles.recipeCard}>
      <TouchableOpacity
        activeOpacity={0.88}
        onPress={() => {
          HapticFeedback.selectionAsync();
          onOpenDetail(recipe);
        }}
        testID={`recipe-card-clickable-${recipe.id}`}
        accessibilityLabel={`Ver información de ${recipe.title}`}
      >
        {/* Imagen del Plato con Badges */}
        <View style={styles.cardImageWrapper}>
          <Image
            source={{
              uri: resolveRecipeImage(recipe),
            }}
            style={styles.cardImage}
            resizeMode="cover"
          />
          <View style={styles.cardGradientOverlay} />

          {/* Badges superiores */}
          <View style={styles.cardTopBadges}>
            <View
              style={[
                shared.matchBadge,
                matchPercent >= 80
                  ? shared.matchBadgeGreen
                  : shared.matchBadgeAmber,
              ]}
            >
              <Text style={shared.matchBadgeText}>
                {matchPercent >= 100
                  ? '100% disponible'
                  : `${matchPercent}% disponible`}
              </Text>
            </View>

            {hasUrgent && (
              <View style={styles.urgentBadge}>
                <VectorIcon name="flame" size={12} color="#FFA000" />
                <Text style={styles.urgentBadgeText}>Aprovecha caducidad</Text>
              </View>
            )}
          </View>

          {/* Metadatos inferiores en la imagen */}
          <View style={styles.cardBottomMeta}>
            <Text style={styles.cardMetaText}>
              ⏱ {recipe.totalTimeMinutes || recipe.prepTimeMinutes || 20} min •{' '}
              {recipe.difficulty || 'Media'} • {recipe.caloriesKcal || 450} kcal
            </Text>
          </View>
        </View>

        {/* Contenido de la Tarjeta */}
        <View style={styles.cardBody}>
          <Text style={styles.cardTitle}>{recipe.title}</Text>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              marginBottom: 6,
            }}
          >
            <View style={shared.cardServingsBadge}>
              <VectorIcon name="users" size={11} color="#00E676" />
              <Text style={shared.cardServingsBadgeText}>
                Para {targetPersons}{' '}
                {targetPersons === 1 ? 'persona' : 'personas'}
              </Text>
            </View>
            <Text
              style={styles.cardSubtitleInline}
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              {recipe.subtitle?.includes('·')
                ? `· ${recipe.subtitle.split('·')[1].trim()}`
                : '· Con lo que tienes'}
            </Text>
          </View>

          {/* Ingredientes Escalados Matemáticamente */}
          <View style={styles.ingredientsPreviewRow}>
            {recipe.ingredients.slice(0, 3).map((ing, iIdx) => {
              const baseServings = recipe.servings || 2;
              const scale = targetPersons / baseServings;
              const scaledQty = Math.round(ing.quantity * scale * 10) / 10;
              return (
                <View key={`${ing.name}-${iIdx}`} style={styles.ingredientChip}>
                  <Text style={styles.ingredientChipText}>
                    {ing.name} ({scaledQty} {ing.unit})
                  </Text>
                </View>
              );
            })}
            {recipe.ingredients.length > 3 && (
              <View style={styles.ingredientChipMore}>
                <Text style={styles.ingredientChipMoreText}>
                  +{recipe.ingredients.length - 3} más
                </Text>
              </View>
            )}
          </View>
        </View>
      </TouchableOpacity>

      {onAddMissing ? (
        <View style={{ paddingHorizontal: 14 }}>
          <MissingIngredientsRow recipe={recipe} onAdd={onAddMissing} />
        </View>
      ) : null}

      {/* Barra de Acciones: Favorito, Editar, Compartir, Manos Libres */}
      <View style={styles.cardActionsRow}>
        <View style={styles.leftActions}>
          <TouchableOpacity
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={styles.iconActionButton}
            onPress={() => {
              HapticFeedback.selectionAsync();
              onToggleFavorite(recipe);
            }}
            activeOpacity={0.7}
            accessibilityLabel="Marcar favorita"
          >
            <VectorIcon
              name={recipe.isFavorite ? 'heart' : 'heart-outline'}
              size={18}
              color={recipe.isFavorite ? '#FF5252' : '#9CA3AF'}
              bgColor="#27272A"
            />
          </TouchableOpacity>

          <TouchableOpacity
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={styles.iconActionButton}
            onPress={() => onEdit(recipe)}
            activeOpacity={0.7}
            accessibilityLabel="Editar receta"
          >
            <VectorIcon name="pencil" size={17} color="#9CA3AF" />
          </TouchableOpacity>

          <TouchableOpacity
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={styles.iconActionButton}
            onPress={() => onShare(recipe)}
            activeOpacity={0.7}
            accessibilityLabel="Compartir receta en chat del hogar"
          >
            <VectorIcon name="share-social" size={17} color="#9CA3AF" />
          </TouchableOpacity>

          <TouchableOpacity
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={styles.iconActionButton}
            onPress={() => {
              HapticFeedback.selectionAsync();
              onCheckStock(recipe);
            }}
            activeOpacity={0.7}
            accessibilityLabel="Comprobar stock y faltantes de despensa"
            testID={`btn-delta-stock-${recipe.id}`}
          >
            <VectorIcon
              name="shopping-cart"
              size={16}
              color={matchPercent < 100 ? '#FFA000' : '#9CA3AF'}
            />
            {matchPercent < 100 && <View style={styles.missingBadgeDot} />}
          </TouchableOpacity>
        </View>

        {/* Botón Principal: Modo Cocina Manos Libres */}
        <TouchableOpacity
          style={styles.handsFreeCtaButton}
          onPress={() => onStartHandsFree(recipe)}
          activeOpacity={0.85}
        >
          <VectorIcon name="play" size={14} color="#000000" />
          <Text
            style={styles.handsFreeCtaButtonText}
            numberOfLines={1}
            ellipsizeMode="tail"
          >
            Manos Libres
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  recipeCard: {
    backgroundColor: '#1C1C1E',
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#2C2C2E',
  },
  cardImageWrapper: {
    width: '100%',
    height: 180,
    position: 'relative',
    backgroundColor: '#27272A',
  },
  cardImage: {
    width: '100%',
    height: '100%',
  },
  cardGradientOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  cardTopBadges: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  urgentBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 160, 0, 0.5)',
  },
  urgentBadgeText: {
    color: '#FFA000',
    fontSize: 11,
    fontWeight: '700',
    fontFamily: Typography.family,
  },
  cardBottomMeta: {
    position: 'absolute',
    bottom: 10,
    left: 12,
  },
  cardMetaText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
    fontFamily: Typography.family,
  },
  cardBody: {
    padding: 16,
  },
  cardTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
    fontFamily: Typography.family,
    marginBottom: 4,
  },
  ingredientsPreviewRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 16,
  },
  ingredientChip: {
    backgroundColor: '#27272A',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  ingredientChipText: {
    color: '#D1D5DB',
    fontSize: 12,
    fontWeight: '500',
    fontFamily: Typography.family,
  },
  ingredientChipMore: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  ingredientChipMoreText: {
    color: '#60A5FA',
    fontSize: 11,
    fontWeight: '600',
    fontFamily: Typography.family,
  },
  cardActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap', // en tarjetas estrechas (cuadrícula de tablet) el botón principal baja a otra línea en vez de cortarse
    justifyContent: 'space-between',
    alignItems: 'center',
    rowGap: 8,
    columnGap: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
  },
  leftActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconActionButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#27272A',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  missingBadgeDot: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FFA000',
  },
  handsFreeCtaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexGrow: 1,
    flexShrink: 1,
    minHeight: 40,
    gap: 6,
    backgroundColor: '#00E676',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
  },
  handsFreeCtaButtonText: {
    flexShrink: 1,
    color: '#000000',
    fontSize: 13,
    fontWeight: '700',
    fontFamily: Typography.family,
  },
  cardSubtitleInline: {
    flexShrink: 1,
    color: '#9CA3AF',
    fontSize: 13,
    fontWeight: '500',
    fontFamily: Typography.family,
  },
});
