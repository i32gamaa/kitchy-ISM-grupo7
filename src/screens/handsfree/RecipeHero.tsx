import React from 'react';
import { View, Text, StyleSheet, Image, Dimensions } from 'react-native';
import { Typography } from '../../theme';
import { Recipe } from '../../types';

/** Foto del plato con título y subtítulo. */
export const RecipeHero: React.FC<{ recipe: Recipe; persons: number }> = ({
  recipe,
  persons,
}) => {
  return (
    <View style={styles.heroDishCard}>
      <Image
        source={{
          uri:
            recipe.imageUrl ||
            'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=800',
        }}
        style={styles.heroDishImage}
        resizeMode="cover"
      />
      <View style={styles.heroGradientOverlay} />

      <View style={styles.heroTextOverlay}>
        <Text style={styles.modeCategoryLabel}>MODO COCINA · MANOS LIBRES</Text>
        <Text style={styles.recipeTitleHeading} numberOfLines={2}>
          {recipe.title}
        </Text>
        <Text style={styles.recipeSubtitleLabel}>
          {recipe.subtitle || `${persons} personas · Con lo que tienes en casa`}
        </Text>
      </View>
    </View>
  );
};

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const styles = StyleSheet.create({
  heroDishCard: {
    width: SCREEN_WIDTH,
    height: 280,
    position: 'relative',
    backgroundColor: '#1C1C1E',
  },
  heroDishImage: {
    width: '100%',
    height: '100%',
  },
  heroGradientOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(10, 10, 12, 0.55)',
  },
  heroTextOverlay: {
    position: 'absolute',
    bottom: 20,
    left: 20,
    right: 20,
  },
  modeCategoryLabel: {
    color: '#00E676',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.5,
    marginBottom: 6,
    fontFamily: Typography.family,
  },
  recipeTitleHeading: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '800',
    lineHeight: 32,
    fontFamily: Typography.family,
    marginBottom: 4,
  },
  recipeSubtitleLabel: {
    color: '#D1D5DB',
    fontSize: 14,
    fontWeight: '500',
    fontFamily: Typography.family,
  },
});
