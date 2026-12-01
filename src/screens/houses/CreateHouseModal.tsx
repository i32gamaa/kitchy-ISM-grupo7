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
import { shared } from './sharedStyles';

/** Modal para crear un hogar. */
export const CreateHouseModal: React.FC<{
  visible: boolean;
  onClose: () => void;
  name: string;
  onChangeName: (t: string) => void;
  address: string;
  onChangeAddress: (t: string) => void;
  isSubmitting: boolean;
  onConfirm: () => void;
}> = ({
  visible,
  onClose,
  name,
  onChangeName,
  address,
  onChangeAddress,
  isSubmitting,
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
            <Text style={shared.modalTitleText}>Crear Nuevo Hogar</Text>
            <TouchableOpacity
              onPress={() => onClose()}
              style={shared.modalCloseCircle}
            >
              <Text style={shared.modalCloseSymbol}>✕</Text>
            </TouchableOpacity>
          </View>

          <Text style={shared.modalCardSubtitle}>
            Crea una nueva despensa compartida para tu piso de estudiantes, casa
            de campo o familia.
          </Text>

          <View style={shared.modalInputGroup}>
            <Text style={shared.modalInputLabel}>NOMBRE DEL HOGAR</Text>
            <TextInput
              style={shared.modalTextInput}
              value={name}
              onChangeText={onChangeName}
              placeholder="ej. Piso Gran Capitán"
              placeholderTextColor="#6B7280"
            />
          </View>

          <View style={shared.modalInputGroup}>
            <Text style={shared.modalInputLabel}>DIRECCIÓN O CIUDAD</Text>
            <TextInput
              style={shared.modalTextInput}
              value={address}
              onChangeText={onChangeAddress}
              placeholder="ej. Calle Gran Capitán, Córdoba"
              placeholderTextColor="#6B7280"
            />
          </View>

          <TouchableOpacity
            style={styles.createConfirmBtn}
            onPress={onConfirm}
            disabled={isSubmitting}
            activeOpacity={0.85}
          >
            {isSubmitting ? (
              <ActivityIndicator color="#000000" />
            ) : (
              <Text style={styles.createConfirmBtnText}>
                Crear y Obtener QR
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardSafeView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  createConfirmBtn: {
    backgroundColor: Colors.primaryGreen,
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 6,
  },
  createConfirmBtnText: {
    color: '#000000',
    fontSize: 14,
    fontFamily: Typography.bodySemiBold,
    fontWeight: '800',
  },
});
