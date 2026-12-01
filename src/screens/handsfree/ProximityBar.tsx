import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Colors, Typography } from '../../theme';
import { VectorIcon } from '../../components/VectorIcon';

/** Barra del sensor de proximidad / barrido (pulsable como respaldo). */
export const ProximityBar: React.FC<{
  onBack: () => void;
  onAdvance: () => void;
}> = ({ onBack, onAdvance }) => {
  return (
    <View style={styles.proximityDetectorBar}>
      <TouchableOpacity
        style={styles.proximityHalfBtn}
        onPress={onBack}
        activeOpacity={0.8}
        accessibilityLabel="Paso anterior por gesto"
      >
        <VectorIcon name="chevron-left" size={15} color="#9CA3AF" />
        <Text style={styles.proximityDetectorSubText}>Barrido Izq (Atrás)</Text>
      </TouchableOpacity>

      <View style={styles.proximityDivider} />

      <TouchableOpacity
        style={styles.proximityHalfBtn}
        onPress={onAdvance}
        activeOpacity={0.8}
        accessibilityLabel="Siguiente paso por sensor frontal o barrido"
      >
        <VectorIcon name="hand-wave" size={15} color={Colors.primaryGreen} />
        <Text style={styles.proximityDetectorText}>Sensor / Barrido Dcha</Text>
        <VectorIcon
          name="chevron-right"
          size={15}
          color={Colors.primaryGreen}
        />
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  proximityDetectorBar: {
    marginHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1C1C1E',
    borderWidth: 1,
    borderColor: 'rgba(0, 230, 118, 0.2)',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 14,
    marginBottom: 16,
  },
  proximityHalfBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    flex: 1,
    paddingVertical: 4,
  },
  proximityDivider: {
    width: 1,
    height: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    marginHorizontal: 8,
  },
  proximityDetectorText: {
    color: '#00E676',
    fontSize: 12,
    fontWeight: '600',
    fontFamily: Typography.family,
  },
  proximityDetectorSubText: {
    color: '#9CA3AF',
    fontSize: 12,
    fontWeight: '500',
    fontFamily: Typography.family,
  },
});
