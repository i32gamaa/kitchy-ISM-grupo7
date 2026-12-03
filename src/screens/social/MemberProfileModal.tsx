import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Image,
  Modal,
} from 'react-native';
import { Colors } from '../../theme';
import { HouseMember } from '../../types';
import { resolveAvatarUrl } from '../../utils/avatar';

/** Ficha de un miembro del hogar. */
export const MemberProfileModal: React.FC<{
  member: HouseMember | null;
  onClose: () => void;
}> = ({ member, onClose }) => {
  return (
    <Modal
      visible={!!member}
      transparent
      animationType="slide"
      onRequestClose={() => onClose()}
    >
      <View style={styles.memberModalBackdrop}>
        <TouchableOpacity
          style={styles.modalDismissTouchable}
          activeOpacity={1}
          onPress={() => onClose()}
        />
        <View style={styles.memberSheetCard}>
          <View style={styles.dragPillHandle} />

          <View style={styles.memberSheetTopBar}>
            <Text style={styles.sheetHeaderTitle}>Perfil del Miembro</Text>
            <TouchableOpacity
              onPress={() => onClose()}
              style={styles.closeSheetBtn}
            >
              <Text style={styles.closeSheetText}>✕</Text>
            </TouchableOpacity>
          </View>

          {member && (
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.memberScrollInner}
            >
              <View style={styles.memberProfileHero}>
                <View style={styles.memberHeroAvatarWrap}>
                  {resolveAvatarUrl(member.avatarUrl) ? (
                    <Image
                      source={{ uri: resolveAvatarUrl(member.avatarUrl) }}
                      style={styles.memberHeroAvatar}
                    />
                  ) : (
                    <View style={styles.memberHeroAvatarFallback}>
                      <Text style={styles.memberHeroAvatarInitials}>
                        {member.fullName
                          .split(' ')
                          .map(n => n[0])
                          .slice(0, 2)
                          .join('')
                          .toUpperCase()}
                      </Text>
                    </View>
                  )}
                  {member.isOnline && <View style={styles.heroOnlineBadge} />}
                </View>

                <Text style={styles.memberHeroName}>{member.fullName}</Text>
                <View style={styles.memberHeroRoleBadge}>
                  <Text style={styles.memberHeroRoleText}>{member.role}</Text>
                </View>
                <Text style={styles.memberHeroStatusOnline}>
                  {member.isOnline ? 'En línea ahora' : 'Desconectado'}
                </Text>
              </View>

              {/* Sección WhatsApp: Info / Estado */}
              <View style={styles.memberBioCard}>
                <Text style={styles.bioCardLabel}>INFO / ESTADO</Text>
                <Text style={styles.bioCardText}>
                  {member.bio ||
                    '¡Hola! Gestionando la despensa colaborativa en Kitchy.'}
                </Text>
              </View>

              {/* Datos del Usuario de la Base de Datos */}
              <View style={styles.memberDetailsCard}>
                <View style={styles.memberDetailRow}>
                  <Text style={styles.detailLabel}>Correo Electrónico</Text>
                  <Text style={styles.detailValue}>
                    {member.email || 'No disponible'}
                  </Text>
                </View>

                <View style={styles.detailDivider} />

                <View style={styles.memberDetailRow}>
                  <Text style={styles.detailLabel}>Fecha de Nacimiento</Text>
                  <Text style={styles.detailValue}>
                    {member.birthDate || 'No especificada'}
                  </Text>
                </View>

                <View style={styles.detailDivider} />

                <View style={styles.memberDetailRow}>
                  <Text style={styles.detailLabel}>
                    Miembro del Hogar Desde
                  </Text>
                  <Text style={styles.detailValue}>
                    {member.joinedAt
                      ? new Date(member.joinedAt).toLocaleDateString('es-ES', {
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                        })
                      : 'Reciente'}
                  </Text>
                </View>
              </View>
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  memberModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'flex-end',
  },
  modalDismissTouchable: {
    flex: 1,
  },
  memberSheetCard: {
    backgroundColor: '#1C1C1E',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    paddingHorizontal: 20,
    paddingBottom: 36,
    maxHeight: '85%',
  },
  dragPillHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#374151',
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 12,
  },
  memberSheetTopBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sheetHeaderTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: 'Poppins-SemiBold',
  },
  closeSheetBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeSheetText: {
    color: '#9CA3AF',
    fontSize: 13,
  },
  memberScrollInner: {
    paddingBottom: 20,
  },
  memberProfileHero: {
    alignItems: 'center',
    marginBottom: 20,
  },
  memberHeroAvatarWrap: {
    position: 'relative',
    width: 88,
    height: 88,
    borderRadius: 44,
    marginBottom: 12,
  },
  memberHeroAvatar: {
    width: 88,
    height: 88,
    borderRadius: 44,
  },
  memberHeroAvatarFallback: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: '#000000',
    borderWidth: 2,
    borderColor: '#333333',
    justifyContent: 'center',
    alignItems: 'center',
  },
  memberHeroAvatarInitials: {
    fontSize: 32,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: 'Poppins-Bold',
  },
  heroOnlineBadge: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: Colors.primaryGreen,
    borderWidth: 3,
    borderColor: '#1C1C1E',
  },
  memberHeroName: {
    fontSize: 19,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: 'Poppins-Bold',
  },
  memberHeroRoleBadge: {
    backgroundColor: 'rgba(0, 230, 118, 0.15)',
    paddingHorizontal: 12,
    paddingVertical: 3,
    borderRadius: 12,
    marginTop: 6,
    borderWidth: 1,
    borderColor: 'rgba(0, 230, 118, 0.3)',
  },
  memberHeroRoleText: {
    color: Colors.primaryGreen,
    fontSize: 12,
    fontWeight: '600',
    fontFamily: 'Inter-Medium',
  },
  memberHeroStatusOnline: {
    color: '#9CA3AF',
    fontSize: 12,
    marginTop: 4,
    fontFamily: 'Inter-Regular',
  },
  memberBioCard: {
    backgroundColor: '#262629',
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  bioCardLabel: {
    color: Colors.primaryGreen,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 4,
    fontFamily: 'Poppins-Bold',
  },
  bioCardText: {
    color: '#FFFFFF',
    fontSize: 14,
    lineHeight: 20,
    fontFamily: 'Inter-Regular',
  },
  memberDetailsCard: {
    backgroundColor: '#262629',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  memberDetailRow: {
    paddingVertical: 6,
  },
  detailLabel: {
    color: '#8E8E93',
    fontSize: 11,
    fontFamily: 'Inter-Medium',
    marginBottom: 2,
  },
  detailValue: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    fontWeight: '600',
  },
  detailDivider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    marginVertical: 6,
  },
});
