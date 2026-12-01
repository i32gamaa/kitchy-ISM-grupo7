import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Modal,
} from 'react-native';
import { Colors } from '../../theme';

/** Invitación al hogar con código y QR. */
export const InviteModal: React.FC<{
  visible: boolean;
  code: string;
  onClose: () => void;
}> = ({ visible, code, onClose }) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => onClose()}
    >
      <View style={styles.inviteModalBackdrop}>
        <View style={styles.inviteModalCard}>
          <View style={styles.inviteTopBar}>
            <Text style={styles.inviteTitle}>Invitar al Hogar</Text>
            <TouchableOpacity
              onPress={() => onClose()}
              style={styles.inviteCloseCircle}
            >
              <Text style={styles.inviteCloseSymbol}>✕</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.inviteSubtitle}>
            Comparte este código o muestra el QR para vincular a tus compañeros
            en tiempo real.
          </Text>

          <View style={styles.qrFrame}>
            <Image
              source={{
                uri: `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=kitchy://join/${code}&color=00E676&bgcolor=1C1C1E&margin=4`,
              }}
              style={styles.qrImage}
              resizeMode="contain"
            />
          </View>

          <View style={styles.inviteCodeBadge}>
            <Text style={styles.inviteCodeText}>{code}</Text>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  inviteModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  inviteModalCard: {
    width: '100%',
    backgroundColor: '#1C1C1E',
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  inviteTopBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    marginBottom: 12,
  },
  inviteTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: 'Poppins-Bold',
  },
  inviteCloseCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#2C2C2E',
    justifyContent: 'center',
    alignItems: 'center',
  },
  inviteCloseSymbol: {
    color: '#9CA3AF',
    fontSize: 13,
  },
  inviteSubtitle: {
    fontSize: 13,
    color: '#9CA3AF',
    fontFamily: 'Inter-Regular',
    textAlign: 'center',
    marginBottom: 16,
    lineHeight: 18,
  },
  qrFrame: {
    width: 200,
    height: 200,
    borderRadius: 16,
    backgroundColor: '#121212',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(0, 230, 118, 0.3)',
  },
  qrImage: {
    width: 180,
    height: 180,
  },
  inviteCodeBadge: {
    backgroundColor: 'rgba(0, 230, 118, 0.12)',
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.primaryGreen,
  },
  inviteCodeText: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.primaryGreen,
    fontFamily: 'Poppins-Bold',
    letterSpacing: 2,
  },
});
