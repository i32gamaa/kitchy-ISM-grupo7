import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  TextInput,
  Modal,
} from 'react-native';
import {
  KeyboardSafeView,
  keyboardScrollProps,
} from '../../components/KeyboardSafeView';
import { Colors, Typography } from '../../theme';
import { VectorIcon } from '../../components/VectorIcon';
import { shared } from './sharedStyles';

/** Modal para unirse a un hogar por código o escaneando un QR. */
export const JoinHouseModal: React.FC<{
  visible: boolean;
  onClose: () => void;
  code: string;
  onChangeCode: (t: string) => void;
  isSubmitting: boolean;
  onScanQr: () => void;
  onConfirm: () => void;
}> = ({
  visible,
  onClose,
  code,
  onChangeCode,
  isSubmitting,
  onScanQr,
  onConfirm,
}) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={() => onClose()}
    >
      <KeyboardSafeView style={shared.modalBackdrop}>
        <View style={shared.actionModalCard}>
          <View style={shared.modalTopBar}>
            <Text style={shared.modalTitleText}>Unirse a un Hogar</Text>
            <TouchableOpacity
              onPress={() => onClose()}
              style={shared.modalCloseCircle}
            >
              <Text style={shared.modalCloseSymbol}>✕</Text>
            </TouchableOpacity>
          </View>

          <Text style={shared.modalCardSubtitle}>
            Escanea el código QR del móvil de tu compañero o ingresa su código
            de 6 dígitos.
          </Text>

          {/* Botón Destacado: Escáner QR de Hardware */}
          <TouchableOpacity
            style={styles.scanQrHardwareBtn}
            onPress={onScanQr}
            activeOpacity={0.85}
          >
            <VectorIcon name="camera" size={20} color="#000000" />
            <Text style={styles.scanQrHardwareBtnText}>
              Escanear Código QR con la Cámara
            </Text>
          </TouchableOpacity>

          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>O INGRESA EL CÓDIGO</Text>
            <View style={styles.dividerLine} />
          </View>

          <View style={shared.modalInputGroup}>
            <Text style={shared.modalInputLabel}>CÓDIGO DE 6 DÍGITOS</Text>
            <TextInput
              style={[shared.modalTextInput, styles.codeMonoInput]}
              value={code}
              onChangeText={text => onChangeCode(text.toUpperCase())}
              placeholder="ej. UCO2026"
              placeholderTextColor="#6B7280"
              autoCapitalize="characters"
              maxLength={10}
            />
          </View>

          <TouchableOpacity
            style={styles.joinCodeConfirmBtn}
            onPress={onConfirm}
            disabled={isSubmitting}
            activeOpacity={0.85}
          >
            {isSubmitting ? (
              <ActivityIndicator color="#000000" />
            ) : (
              <Text style={styles.joinCodeConfirmBtnText}>
                Unirse con Código
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardSafeView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  codeMonoInput: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 3,
    color: Colors.primaryGreen,
    textAlign: 'center',
  },
  scanQrHardwareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.primaryGreen,
    borderRadius: 16,
    paddingVertical: 14,
    marginBottom: 18,
  },
  scanQrHardwareBtnText: {
    color: '#000000',
    fontSize: 14,
    fontFamily: Typography.bodySemiBold,
    fontWeight: '800',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 18,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  dividerText: {
    color: '#6B7280',
    fontSize: 10,
    fontWeight: '700',
    marginHorizontal: 10,
    letterSpacing: 1,
  },
  joinCodeConfirmBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  joinCodeConfirmBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: Typography.bodySemiBold,
    fontWeight: '700',
  },
});
