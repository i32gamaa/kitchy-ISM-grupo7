import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Typography } from '../../theme';
import { RecipeStep } from '../../types';
import { HapticFeedback } from '../../services/haptics';

/** Barra de progreso segmentada y metadatos del paso. */
export const StepProgress: React.FC<{
  steps: RecipeStep[];
  currentStepIndex: number;
  currentStep: RecipeStep;
  totalSteps: number;
  remainingMinutes: number;
  onGoToStep: (index: number) => void;
}> = ({
  steps,
  currentStepIndex,
  currentStep,
  totalSteps,
  remainingMinutes,
  onGoToStep,
}) => {
  return (
    <View style={styles.progressContainer}>
      <View style={styles.segmentedProgressBar}>
        {steps.map((stepItem, index) => {
          const isPassedOrCurrent = index <= currentStepIndex;
          return (
            <TouchableOpacity
              key={`step-seg-${stepItem.step}`}
              style={[
                styles.segmentBarItem,
                isPassedOrCurrent
                  ? styles.segmentBarActive
                  : styles.segmentBarInactive,
              ]}
              onPress={() => {
                HapticFeedback.selectionAsync();
                onGoToStep(index);
              }}
              activeOpacity={0.8}
            />
          );
        })}
      </View>

      <View style={styles.stepInfoRow}>
        <Text style={styles.stepNumberBadge}>
          PASO {currentStep.step} DE {totalSteps}
        </Text>
        <Text style={styles.timeRemainingText}>
          Quedan unos {remainingMinutes} min.
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  progressContainer: {
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  segmentedProgressBar: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 10,
  },
  segmentBarItem: {
    flex: 1,
    height: 4,
    borderRadius: 2,
  },
  segmentBarActive: {
    backgroundColor: '#00E676',
  },
  segmentBarInactive: {
    backgroundColor: '#27272A',
  },
  stepInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  stepNumberBadge: {
    color: '#00E676',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
    fontFamily: Typography.family,
  },
  timeRemainingText: {
    color: '#9CA3AF',
    fontSize: 13,
    fontWeight: '500',
    fontFamily: Typography.family,
  },
});
