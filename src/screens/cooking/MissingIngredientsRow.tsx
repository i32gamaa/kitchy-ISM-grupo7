import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Typography } from '../../theme';
import { Recipe, RecipeIngredient } from '../../types';

/**
 * Fila «Te falta»: cada ingrediente que no hay en la despensa con un botón «+» para añadirlo a la lista de la
 * compra, y «Añadir todo» cuando falta más de uno. Se oculta si la receta se puede hacer con lo que hay.
 */
export const MissingIngredientsRow: React.FC<{
  recipe: Recipe;
  onAdd: (recipe: Recipe, ingredients: RecipeIngredient[]) => void;
}> = ({ recipe, onAdd }) => {
  const missing = (recipe.ingredients || []).filter(i => i.status === 'Faltante');
  if (missing.length === 0) return null;

  return (
    <View style={styles.wrap} testID={`missing-row-${recipe.id}`}>
      <Text style={styles.label}>
        {missing.length === 1 ? 'Te falta 1 ingrediente' : `Te faltan ${missing.length} ingredientes`}
      </Text>
      <View style={styles.chips}>
        {missing.map((ing, idx) => (
          <TouchableOpacity
            key={`${ing.name}-${idx}`}
            style={styles.chip}
            activeOpacity={0.8}
            hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
            onPress={() => onAdd(recipe, [ing])}
            accessibilityLabel={`Añadir ${ing.name} a la lista de la compra`}
            testID={`btn-add-missing-${recipe.id}-${idx}`}
          >
            <Text style={styles.chipText} numberOfLines={1}>
              {ing.name}
            </Text>
            <View style={styles.plus}>
              <Text style={styles.plusText}>+</Text>
            </View>
          </TouchableOpacity>
        ))}
      </View>
      {missing.length > 1 && (
        <TouchableOpacity
          style={styles.addAll}
          activeOpacity={0.85}
          onPress={() => onAdd(recipe, missing)}
          accessibilityLabel="Añadir todos los ingredientes que faltan a la lista de la compra"
          testID={`btn-add-all-missing-${recipe.id}`}
        >
          <Text style={styles.addAllText}>+ Añadir todo a la lista</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    marginTop: 10,
    padding: 10,
    borderRadius: 14,
    backgroundColor: 'rgba(245, 158, 11, 0.10)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.28)',
  },
  label: {
    color: '#FBBF24',
    fontSize: 12,
    fontWeight: '700',
    fontFamily: Typography.family,
    marginBottom: 8,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: '100%',
    backgroundColor: '#27272A',
    borderRadius: 16,
    paddingLeft: 12,
    paddingRight: 4,
    paddingVertical: 4,
    minHeight: 40,
    gap: 8,
  },
  chipText: {
    color: '#F3F4F6',
    fontSize: 12.5,
    fontFamily: Typography.family,
    flexShrink: 1,
  },
  plus: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#00E676',
    alignItems: 'center',
    justifyContent: 'center',
  },
  plusText: {
    color: '#000000',
    fontSize: 18,
    fontWeight: '800',
    lineHeight: 20,
  },
  addAll: {
    marginTop: 10,
    alignSelf: 'flex-start',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: 'rgba(0, 230, 118, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(0, 230, 118, 0.4)',
  },
  addAllText: {
    color: '#00E676',
    fontSize: 12.5,
    fontWeight: '700',
    fontFamily: Typography.family,
  },
});
