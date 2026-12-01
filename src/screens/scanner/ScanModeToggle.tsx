import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Colors } from '../../theme';

export type ScanMode = 'camera' | 'barcode';

/** Selector tipo píldora: Cámara | Código de barras. */
export const ScanModeToggle: React.FC<{
  scanMode: ScanMode;
  onChange: (m: ScanMode) => void;
}> = ({ scanMode, onChange }) => {
  return (
    <View style={styles.toggleRow}>
      <View style={styles.toggleCapsule}>
        <TouchableOpacity
          style={[
            styles.togglePill,
            scanMode === 'camera' && styles.togglePillActive,
          ]}
          onPress={() => onChange('camera')}
          activeOpacity={0.8}
        >
          <Text
            style={[
              styles.toggleText,
              scanMode === 'camera' && styles.toggleTextActive,
            ]}
          >
            Cámara
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.togglePill,
            scanMode === 'barcode' && styles.togglePillActive,
          ]}
          onPress={() => onChange('barcode')}
          activeOpacity={0.8}
        >
          <Text
            style={[
              styles.toggleText,
              scanMode === 'barcode' && styles.toggleTextActive,
            ]}
          >
            Código de Barras
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  toggleRow: {
    alignItems: 'center',
    marginVertical: 10,
    zIndex: 20,
  },
  toggleCapsule: {
    flexDirection: 'row',
    backgroundColor: 'rgba(28, 28, 30, 0.85)',
    borderRadius: 24,
    padding: 3,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  togglePill: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 20,
  },
  togglePillActive: {
    backgroundColor: Colors.primaryGreen,
  },
  toggleText: {
    color: '#9CA3AF',
    fontSize: 13,
    fontWeight: '600',
  },
  toggleTextActive: {
    color: '#000000',
    fontWeight: '700',
  },
});
