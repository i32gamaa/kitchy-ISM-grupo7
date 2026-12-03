import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Colors } from '../../theme';
import { VectorIcon } from '../../components/VectorIcon';

/** Estado vacío cuando no hay permiso de cámara. */
export const CameraPermissionDenied: React.FC<{
  onGrantPermission: () => void;
  onManualEntry: () => void;
}> = ({ onGrantPermission, onManualEntry }) => {
  return (
    <View style={styles.permissionDeniedBox}>
      <View style={styles.deniedIconCircle}>
        <VectorIcon name="camera" size={32} color="#9CA3AF" />
      </View>
      <Text style={styles.deniedTitle}>Acceso a la cámara restringido</Text>
      <Text style={styles.deniedDescription}>
        Kitchy necesita acceso al sensor de la cámara para reconocer tickets y
        códigos de barras al instante.
      </Text>

      <TouchableOpacity
        style={styles.grantPermissionBtn}
        onPress={onGrantPermission}
        activeOpacity={0.85}
      >
        <Text style={styles.grantPermissionBtnText}>Conceder Permiso</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.manualEntryBtn}
        onPress={() => onManualEntry()}
        activeOpacity={0.85}
      >
        <Text style={styles.manualEntryBtnText}>
          Añadir a mano en la Despensa
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  permissionDeniedBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  deniedIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  deniedTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 8,
  },
  deniedDescription: {
    color: '#9CA3AF',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  grantPermissionBtn: {
    backgroundColor: Colors.primaryGreen,
    paddingHorizontal: 28,
    paddingVertical: 12,
    borderRadius: 14,
    marginBottom: 12,
  },
  grantPermissionBtnText: {
    color: '#000000',
    fontSize: 14,
    fontWeight: '700',
  },
  manualEntryBtn: {
    paddingVertical: 8,
  },
  manualEntryBtnText: {
    color: '#9CA3AF',
    fontSize: 13,
  },
});
