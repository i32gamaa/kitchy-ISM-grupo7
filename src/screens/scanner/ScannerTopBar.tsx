import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Colors } from '../../theme';
import { VectorIcon } from '../../components/VectorIcon';

/** Barra superior: volver, título del hogar y flash. */
export const ScannerTopBar: React.FC<{
  houseName: string;
  scanMode: 'camera' | 'barcode';
  flashOn: boolean;
  onBack: () => void;
  onToggleFlash: () => void;
}> = ({ houseName, scanMode, flashOn, onBack, onToggleFlash }) => {
  return (
    <View style={styles.topBar}>
      <TouchableOpacity
        style={styles.backButton}
        onPress={() => onBack()}
        activeOpacity={0.7}
      >
        <Text style={styles.backButtonText}>← </Text>
      </TouchableOpacity>

      <View style={styles.titleCenter}>
        <Text style={styles.screenTitle}>Escanear ticket</Text>
        <Text style={styles.screenSubtitle}>{houseName}</Text>
      </View>

      {scanMode === 'camera' || scanMode === 'barcode' ? (
        <TouchableOpacity
          style={[styles.flashButton, flashOn && styles.flashButtonActive]}
          onPress={() => onToggleFlash()}
          activeOpacity={0.7}
        >
          <VectorIcon
            name="zap"
            size={16}
            color={flashOn ? '#000000' : '#FFFFFF'}
          />
        </TouchableOpacity>
      ) : (
        <View style={{ width: 40 }} />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    zIndex: 20,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backButtonText: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
  },
  titleCenter: {
    alignItems: 'center',
  },
  screenTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
  },
  screenSubtitle: {
    color: '#9CA3AF',
    fontSize: 12,
    marginTop: 2,
  },
  flashButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  flashButtonActive: {
    backgroundColor: Colors.primaryGreen,
  },
});
