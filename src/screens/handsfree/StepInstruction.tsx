import React from 'react';
import { Text, StyleSheet, Animated } from 'react-native';
import { Typography } from '../../theme';
import { RecipeStep } from '../../types';

/** Instrucción principal del paso con transición animada. */
export const StepInstruction: React.FC<{
  currentStep: RecipeStep;
  stepFadeAnim: Animated.Value;
  stepSlideAnim: Animated.Value;
}> = ({ currentStep, stepFadeAnim, stepSlideAnim }) => {
  return (
    <Animated.View
      style={[
        styles.instructionBlock,
        {
          opacity: stepFadeAnim,
          transform: [{ translateY: stepSlideAnim }],
        },
      ]}
    >
      <Text style={styles.instructionMainTitle}>{currentStep.title}</Text>
      <Text style={styles.instructionDescription}>{currentStep.text}</Text>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  instructionBlock: {
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 20,
  },
  instructionMainTitle: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '800',
    lineHeight: 36,
    fontFamily: Typography.family,
    marginBottom: 12,
  },
  instructionDescription: {
    color: '#D1D5DB',
    fontSize: 16,
    lineHeight: 24,
    fontFamily: Typography.family,
    fontWeight: '400',
  },
});
