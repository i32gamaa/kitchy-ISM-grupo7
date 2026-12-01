import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Typography } from '../../theme';
import { VectorIcon } from '../../components/VectorIcon';

/** Botonera manual de respaldo (anterior / siguiente / finalizar). */
export const ManualControls: React.FC<{
  currentStepIndex: number;
  totalSteps: number;
  onPrev: () => void;
  onNext: () => void;
}> = ({ currentStepIndex, totalSteps, onPrev, onNext }) => {
  return (
    <View style={styles.manualControlsRow}>
      <TouchableOpacity
        style={[
          styles.manualNavButton,
          currentStepIndex === 0 && styles.manualNavButtonDisabled,
        ]}
        onPress={onPrev}
        disabled={currentStepIndex === 0}
        activeOpacity={0.75}
        accessibilityLabel="Paso anterior"
      >
        <VectorIcon
          name="chevron-left"
          size={18}
          color={currentStepIndex === 0 ? '#6B7280' : '#FFFFFF'}
        />
        <Text
          style={[
            styles.manualNavButtonText,
            currentStepIndex === 0 && styles.manualNavButtonTextDisabled,
          ]}
        >
          Anterior
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.manualNavButton, styles.manualNavButtonNext]}
        onPress={onNext}
        activeOpacity={0.8}
        accessibilityLabel={
          currentStepIndex === totalSteps - 1
            ? 'Finalizar receta'
            : 'Siguiente paso'
        }
      >
        <Text style={styles.manualNavButtonNextText}>
          {currentStepIndex === totalSteps - 1 ? 'Finalizar' : 'Siguiente Paso'}
        </Text>
        <VectorIcon
          name={currentStepIndex === totalSteps - 1 ? 'check' : 'chevron-right'}
          size={18}
          color="#000000"
        />
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  manualControlsRow: {
    marginHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 16,
  },
  manualNavButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1C1C1E',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 16,
    paddingVertical: 14,
    gap: 8,
  },
  manualNavButtonDisabled: {
    opacity: 0.4,
    backgroundColor: '#18181A',
    borderColor: 'rgba(255, 255, 255, 0.04)',
  },
  manualNavButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    fontFamily: Typography.family,
  },
  manualNavButtonTextDisabled: {
    color: '#6B7280',
  },
  manualNavButtonNext: {
    backgroundColor: '#00E676',
    borderColor: '#00E676',
    shadowColor: '#00E676',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 4,
  },
  manualNavButtonNextText: {
    color: '#000000',
    fontSize: 14,
    fontWeight: '700',
    fontFamily: Typography.family,
  },
});
