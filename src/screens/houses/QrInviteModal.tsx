import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Modal,
} from 'react-native';
import { Colors, Typography } from '../../theme';
import { shared } from './sharedStyles';
import { House } from '../../types';
import { KitchyAlert } from '../../services/kitchyAlert';

/** Código QR e invitación de un hogar. */
export const QrInviteModal: React.FC<{
  house: House | null;
  onClose: () => void;
}> = ({ house, onClose }) => {
  return (
    <Modal
      visible={!!house}
      transparent
      animationType="fade"
      onRequestClose={() => onClose()}
    >
      <View style={shared.modalBackdrop}>
        <View style={styles.qrModalCard}>
          <View style={shared.modalTopBar}>
            <Text style={shared.modalTitleText}>Código QR del Hogar</Text>
            <TouchableOpacity
              onPress={() => onClose()}
              style={shared.modalCloseCircle}
            >
              <Text style={shared.modalCloseSymbol}>✕</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.qrModalHouseName}>{house?.name}</Text>
          <Text style={styles.qrModalInstructions}>
            Pide a tu compañero de piso o familia que escanee este código desde
            su app Kitchy para sincronizar la despensa en tiempo real.
          </Text>

          {/* Código QR Generado al Vuelo (Fondo Oscuro con Esmeralda Neón) */}
          <View style={styles.qrImageFrame}>
            {house && (
              <Image
                source={{
                  uri: `https://api.qrserver.com/v1/create-qr-code/?size=260x260&data=kitchy://join/${house.inviteCode}&color=00E676&bgcolor=1C1C1E&margin=6`,
                }}
                style={styles.qrImage}
                resizeMode="contain"
              />
            )}
          </View>

          {/* Código Alfanumérico de 6 Dígitos en Grande */}
          <View style={styles.alphanumericBox}>
            <Text style={styles.alphanumericLabel}>
              CÓDIGO DE ACCESO DIRECTO
            </Text>
            <Text style={styles.alphanumericValue}>
              {house?.inviteCode || '------'}
            </Text>
          </View>

          {/* Botones de Copiado y Cierre */}
          <TouchableOpacity
            style={styles.copyInviteBtn}
            onPress={() => {
              KitchyAlert.show(
                'Enlace e Invitación',
                `Código: ${house?.inviteCode}\nEnlace: https://kitchy.uco.es/join/${house?.inviteCode}`,
                [{ text: 'Aceptar' }],
              );
            }}
            activeOpacity={0.85}
          >
            <Text style={styles.copyInviteBtnText}>Compartir Enlace ↗</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  qrModalCard: {
    width: '100%',
    backgroundColor: '#1C1C1E',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1.2,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.6,
    shadowRadius: 24,
    elevation: 16,
  },
  qrModalHouseName: {
    fontSize: 16,
    fontFamily: Typography.headingSemiBold,
    fontWeight: '700',
    color: Colors.primaryGreen,
    marginBottom: 6,
  },
  qrModalInstructions: {
    fontSize: 12,
    fontFamily: Typography.body,
    color: '#9CA3AF',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 16,
  },
  qrImageFrame: {
    width: 220,
    height: 220,
    backgroundColor: '#16161A',
    borderRadius: 18,
    padding: 10,
    borderWidth: 1.5,
    borderColor: 'rgba(0, 230, 118, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  qrImage: {
    width: 200,
    height: 200,
  },
  alphanumericBox: {
    width: '100%',
    backgroundColor: '#26262E',
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    marginBottom: 16,
  },
  alphanumericLabel: {
    fontSize: 10,
    fontFamily: Typography.bodySemiBold,
    fontWeight: '700',
    color: '#9CA3AF',
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  alphanumericValue: {
    fontSize: 22,
    fontFamily: Typography.headingSemiBold,
    fontWeight: '900',
    color: Colors.primaryGreen,
    letterSpacing: 4,
  },
  copyInviteBtn: {
    width: '100%',
    backgroundColor: 'rgba(0, 230, 118, 0.15)',
    borderWidth: 1.2,
    borderColor: Colors.primaryGreen,
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
  },
  copyInviteBtnText: {
    color: Colors.primaryGreen,
    fontSize: 13,
    fontFamily: Typography.bodySemiBold,
    fontWeight: '800',
  },
});
