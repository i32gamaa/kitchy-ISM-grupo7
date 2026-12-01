import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal } from 'react-native';
import { Typography } from '../../theme';
import { VectorIcon } from '../../components/VectorIcon';

/** Menú de opciones (3 puntos): seleccionar alimentos / escanear ticket. */
export const OptionsMenuModal: React.FC<{
  visible: boolean;
  onClose: () => void;
  onStartSelection: () => void;
  onScan: () => void;
}> = ({ visible, onClose, onStartSelection, onScan }) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => onClose()}
    >
      <View style={styles.modalRoot}>
        <TouchableOpacity
          style={styles.menuBackdrop}
          activeOpacity={1}
          onPress={() => onClose()}
          accessibilityLabel="Cerrar opciones"
        />

        <View style={styles.menuPopover}>
          <View style={styles.menuHeader}>
            <Text style={styles.menuHeaderText}>Opciones</Text>
          </View>

          <TouchableOpacity
            style={styles.menuItem}
            onPress={onStartSelection}
            activeOpacity={0.7}
            accessibilityLabel="Opción seleccionar alimentos"
          >
            <VectorIcon name="check" size={16} color="#00E676" />
            <Text style={styles.menuItemText}>Seleccionar alimentos</Text>
          </TouchableOpacity>

          <View style={styles.menuDivider} />

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => {
              onScan();
            }}
            activeOpacity={0.7}
            accessibilityLabel="Opción escanear ticket"
          >
            <VectorIcon name="camera" size={16} color="#00E676" />
            <Text style={styles.menuItemText}>Escanear ticket / cámara</Text>
          </TouchableOpacity>

          <View style={styles.menuDivider} />

          <TouchableOpacity
            style={[styles.menuItem, styles.menuCancelItem]}
            onPress={() => onClose()}
            activeOpacity={0.7}
            accessibilityLabel="Opción cancelar"
          >
            <Text style={styles.menuCancelText}>Cancelar</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-start',
    alignItems: 'flex-end',
    paddingTop: 56,
    paddingRight: 20,
  },
  menuBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
  },
  menuPopover: {
    width: 240,
    backgroundColor: '#1E1E24',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 12,
  },
  menuHeader: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.06)',
    backgroundColor: '#17171C',
  },
  menuHeaderText: {
    color: '#9CA3AF',
    fontFamily: Typography.body,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  menuItemText: {
    color: '#FFFFFF',
    fontFamily: Typography.body,
    fontSize: 14,
    fontWeight: '600',
  },
  menuDivider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  menuCancelItem: {
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
  },
  menuCancelText: {
    color: '#9CA3AF',
    fontFamily: Typography.body,
    fontSize: 13,
    fontWeight: '600',
  },
});
