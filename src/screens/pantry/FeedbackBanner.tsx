import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors, Typography } from '../../theme';

/** Banner efímero de confirmación. */
export const FeedbackBanner: React.FC<{ message: string }> = ({ message }) => {
  return (
    <View style={styles.feedbackBanner}>
      <View style={styles.feedbackDot} />
      <Text style={styles.feedbackText}>{message}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  feedbackBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginBottom: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(0, 230, 118, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(0, 230, 118, 0.25)',
  },
  feedbackDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.primaryGreen,
    marginRight: 8,
  },
  feedbackText: {
    fontFamily: Typography.body,
    fontSize: 12,
    fontWeight: '600',
    color: Colors.primaryGreen,
  },
});
