import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Modal,
} from 'react-native';
import {
  KeyboardSafeView,
  keyboardScrollProps,
} from '../../components/KeyboardSafeView';
import { Colors } from '../../theme';
import { useState } from 'react';
import { DetectedProduct } from '../../types';
import { KitchyAlert } from '../../services/kitchyAlert';
import { sanitizeNumber, categorizeProduct } from '../../utils/sanitizer';
import { getProductImageUrl } from '../../utils/receiptOcrParser';

/** Modal de entrada manual de un producto (sin sensor físico). */
export const ManualEntryModal: React.FC<{
  visible: boolean;
  onClose: () => void;
  onAdd: (p: DetectedProduct) => void;
}> = ({ visible, onClose, onAdd }) => {
  const [manualName, setManualName] = useState('');
  const [manualQuantity, setManualQuantity] = useState('1');
  const [manualUnit, setManualUnit] = useState('ud');
  const [manualPrice, setManualPrice] = useState('1.50');
  const [manualDays, setManualDays] = useState('7');

  const handleAddManualProduct = () => {
    if (!manualName.trim()) {
      KitchyAlert.show('Campo Requerido', 'Introduce el nombre del alimento.');
      return;
    }

    const days = parseInt(manualDays, 10) || 7;
    const { name, category, unit } = categorizeProduct(manualName);

    onAdd({
      name,
      quantity: sanitizeNumber(manualQuantity, 1, 0.1, 100),
      unit: manualUnit || unit,
      unitPrice: sanitizeNumber(manualPrice, 1.5, 0.01, 1000),
      totalPrice:
        sanitizeNumber(manualQuantity, 1) * sanitizeNumber(manualPrice, 1.5),
      category,
      estimatedExpiration: new Date(
        Date.now() + days * 24 * 3600 * 1000,
      ).toISOString(),
      imageUrl: getProductImageUrl(name, category),
    });
    onClose();
    setManualName('');
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => onClose()}
    >
      <KeyboardSafeView style={styles.modalOverlay}>
        <View style={styles.manualModalCard}>
          <Text style={styles.manualModalTitle}>
            Introducir Alimento a Mano
          </Text>
          <Text style={styles.manualModalSub}>
            Añade un producto sin necesidad del sensor físico.
          </Text>

          <TextInput
            style={styles.manualInput}
            placeholder="Nombre del alimento (ej. Manzanas Golden)"
            placeholderTextColor="#6B7280"
            value={manualName}
            onChangeText={setManualName}
          />

          <View style={styles.manualRow}>
            <TextInput
              style={[styles.manualInput, { flex: 1, marginRight: 8 }]}
              placeholder="Cantidad"
              placeholderTextColor="#6B7280"
              keyboardType="numeric"
              value={manualQuantity}
              onChangeText={setManualQuantity}
            />
            <TextInput
              style={[styles.manualInput, { flex: 1 }]}
              placeholder="Unidad (ud, g, l)"
              placeholderTextColor="#6B7280"
              value={manualUnit}
              onChangeText={setManualUnit}
            />
          </View>

          <View style={styles.manualRow}>
            <TextInput
              style={[styles.manualInput, { flex: 1, marginRight: 8 }]}
              placeholder="Precio (€)"
              placeholderTextColor="#6B7280"
              keyboardType="numeric"
              value={manualPrice}
              onChangeText={setManualPrice}
            />
            <TextInput
              style={[styles.manualInput, { flex: 1 }]}
              placeholder="Días caducidad"
              placeholderTextColor="#6B7280"
              keyboardType="numeric"
              value={manualDays}
              onChangeText={setManualDays}
            />
          </View>

          <View style={styles.manualModalActions}>
            <TouchableOpacity
              style={styles.manualCancelBtn}
              onPress={() => onClose()}
            >
              <Text style={styles.manualCancelText}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.manualConfirmBtn}
              onPress={handleAddManualProduct}
            >
              <Text style={styles.manualConfirmText}>Añadir</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardSafeView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  manualModalCard: {
    width: '100%',
    maxWidth: 560,
    maxHeight: '88%',
    backgroundColor: '#1C1C1E',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  manualModalTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 4,
  },
  manualModalSub: {
    color: '#9CA3AF',
    fontSize: 12,
    marginBottom: 16,
  },
  manualInput: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: '#FFFFFF',
    fontSize: 13,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  manualRow: {
    flexDirection: 'row',
  },
  manualModalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
    marginTop: 10,
  },
  manualCancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  manualCancelText: {
    color: '#9CA3AF',
    fontSize: 13,
    fontWeight: '600',
  },
  manualConfirmBtn: {
    backgroundColor: Colors.primaryGreen,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
  },
  manualConfirmText: {
    color: '#000000',
    fontSize: 13,
    fontWeight: '700',
  },
});
