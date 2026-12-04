import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal } from 'react-native';
import { Colors, Typography } from '../../theme';
import { VectorIcon } from '../../components/VectorIcon';
import { shared } from './sharedStyles';
import { House } from '../../types';

/** Selector de hogar activo (multihogar). */
export const HousePickerModal: React.FC<{
  visible: boolean;
  onClose: () => void;
  houses: House[];
  activeHouseId: string;
  onSelect: (houseId: string) => void;
  onManage: () => void;
}> = ({ visible, onClose, houses, activeHouseId, onSelect, onManage }) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => onClose()}
    >
      <TouchableOpacity
        style={shared.modalOverlay}
        activeOpacity={1}
        onPress={() => onClose()}
      >
        <View style={styles.modalContent}>
          <View style={styles.modalHeaderRow}>
            <View>
              <Text style={styles.modalTitle}>Tus Hogares</Text>
              <Text style={styles.modalSubtitle}>
                Selecciona el hogar activo para sincronizar su despensa
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => onClose()}
              style={styles.modalCloseBtn}
            >
              <Text style={styles.modalCloseText}>✕</Text>
            </TouchableOpacity>
          </View>

          {houses.map(h => {
            const isActive = h.id === activeHouseId;
            return (
              <TouchableOpacity
                key={h.id}
                style={[
                  styles.houseOption,
                  isActive && styles.houseOptionActive,
                ]}
                onPress={() => onSelect(h.id)}
                activeOpacity={0.75}
              >
                <View style={styles.houseOptionLeft}>
                  <View
                    style={[
                      styles.houseIconCircle,
                      isActive && styles.houseIconCircleActive,
                    ]}
                  >
                    <VectorIcon
                      name="house"
                      size={18}
                      color={isActive ? Colors.primaryGreen : '#9CA3AF'}
                    />
                  </View>
                  <View style={styles.houseOptionTextWrap}>
                    <Text
                      style={[
                        styles.houseOptionName,
                        isActive && styles.houseOptionNameActive,
                      ]}
                    >
                      {h.name}
                    </Text>
                    <Text style={styles.houseOptionDetails}>
                      {h.address || 'Córdoba, España'} • {h.memberCount}{' '}
                      miembros
                    </Text>
                  </View>
                </View>

                {isActive ? (
                  <View style={styles.activeHouseBadge}>
                    <Text style={styles.activeHouseBadgeText}>Activo</Text>
                  </View>
                ) : (
                  <Text style={styles.switchHouseActionText}>Cambiar</Text>
                )}
              </TouchableOpacity>
            );
          })}

          {/* Acceso directo para gestionar o unirse a un nuevo hogar */}
          <TouchableOpacity
            style={styles.manageHousesLinkBtn}
            onPress={() => {
              onManage();
            }}
            activeOpacity={0.8}
          >
            <Text style={styles.manageHousesLinkText}>
              + Administrar Hogares (Crear / Unirse con QR)
            </Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalContent: {
    width: '100%',
    backgroundColor: '#1C1C1E',
    borderRadius: 24,
    padding: 22,
    borderWidth: 1.2,
    borderColor: 'rgba(255,255,255,0.1)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.6,
    shadowRadius: 24,
    elevation: 16,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '800',
    fontFamily: Typography.heading,
    color: '#FFFFFF',
  },
  modalSubtitle: {
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 3,
  },
  modalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCloseText: {
    color: '#9CA3AF',
    fontSize: 13,
    fontWeight: '700',
    fontFamily: Typography.heading,
  },
  houseOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 16,
    marginBottom: 10,
    backgroundColor: '#26262E',
    borderWidth: 1.2,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  houseOptionActive: {
    borderColor: Colors.primaryGreen,
    backgroundColor: 'rgba(0, 230, 118, 0.08)',
  },
  houseOptionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  houseIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#32323A',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  houseIconCircleActive: {
    backgroundColor: 'rgba(0, 230, 118, 0.18)',
  },
  houseOptionTextWrap: {
    flex: 1,
  },
  houseOptionName: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    fontFamily: Typography.heading,
  },
  houseOptionNameActive: {
    color: Colors.primaryGreen,
  },
  houseOptionDetails: {
    color: '#9CA3AF',
    fontSize: 11.5,
    marginTop: 2,
  },
  activeHouseBadge: {
    backgroundColor: Colors.primaryGreen,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  activeHouseBadgeText: {
    color: '#000000',
    fontSize: 11,
    fontWeight: '800',
    fontFamily: Typography.heading,
  },
  switchHouseActionText: {
    color: '#9CA3AF',
    fontSize: 12,
    fontWeight: '600',
    fontFamily: Typography.headingSemiBold,
  },
  manageHousesLinkBtn: {
    marginTop: 8,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  manageHousesLinkText: {
    color: Colors.primaryGreen,
    fontSize: 13,
    fontWeight: '700',
    fontFamily: Typography.heading,
  },
});
