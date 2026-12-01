import React from 'react';
import { Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Typography } from '../../theme';
import { VectorIcon } from '../../components/VectorIcon';

/** Botón para completar la receta y descontar ingredientes. */
export const CompleteRecipeButton: React.FC<{ onPress: () => void }> = ({
  onPress,
}) => {
  return (
    <TouchableOpacity
      style={styles.completeRecipeButton}
      onPress={onPress}
      activeOpacity={0.85}
    >
      <VectorIcon name="check" size={20} color="#000000" />
      <Text style={styles.completeRecipeButtonText}>
        Completar y descontar ingredientes de la despensa
      </Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  completeRecipeButton: {
    marginHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#00E676',
    paddingVertical: 16,
    borderRadius: 16,
    shadowColor: '#00E676',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 4,
  },
  completeRecipeButtonText: {
    color: '#000000',
    fontSize: 15,
    fontWeight: '800',
    fontFamily: Typography.family,
  },
});
