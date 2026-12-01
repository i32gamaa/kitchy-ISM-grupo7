import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Typography } from '../../theme';
import { VectorIcon } from '../../components/VectorIcon';

/** Alerta ámbar de seguridad alimentaria. */
export const SafetyTip: React.FC<{ tip?: string }> = ({ tip }) => {
  return (
    <View style={styles.safetyAlertContainer}>
      <VectorIcon name="thermometer" size={16} color="#FFA000" />
      <Text style={styles.safetyAlertText}>
        {tip ||
          'Asegúrate de cocinar el alimento a temperatura interna segura.'}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  safetyAlertContainer: {
    marginHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255, 160, 0, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 160, 0, 0.25)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    marginBottom: 16,
  },
  safetyAlertText: {
    color: '#FFA000',
    fontSize: 13,
    fontWeight: '500',
    fontFamily: Typography.family,
    flex: 1,
  },
});
