import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Colors, Typography } from '../../theme';
import { VectorIcon } from '../../components/VectorIcon';
import { House } from '../../types';

/** Tarjeta de un hogar: nombre, estado activo, mensajes sin leer, código y acciones (chat / QR). */
export const HouseCard: React.FC<{
  house: House;
  isActive: boolean;
  unreadCount: number;
  onSelect: (h: House) => void;
  onOpenChat: (h: House) => void;
  onShowQr: (h: House) => void;
}> = ({
  house: h,
  isActive,
  unreadCount: unreadForHouse,
  onSelect,
  onOpenChat,
  onShowQr,
}) => {
  const displayCode = h.joinCode || h.inviteCode || '------';
  return (
    <View style={[styles.houseCard, isActive && styles.houseCardActive]}>
      <TouchableOpacity
        style={styles.cardHeaderTouchable}
        onPress={() => onSelect(h)}
        activeOpacity={0.7}
      >
        <View style={styles.houseTitleRow}>
          <View
            style={[
              styles.houseIconBadge,
              isActive && styles.houseIconBadgeActive,
            ]}
          >
            <VectorIcon
              name="house"
              size={22}
              color={isActive ? Colors.primaryGreen : '#9CA3AF'}
            />
          </View>
          <View style={styles.houseTextGroup}>
            <View style={styles.houseNameWithBadgeRow}>
              <Text style={styles.houseCardName}>{h.name}</Text>
              {unreadForHouse > 0 && (
                <View style={styles.houseUnreadHeaderBadge}>
                  <Text style={styles.houseUnreadHeaderBadgeText}>
                    {unreadForHouse > 99 ? '99+' : `${unreadForHouse} nuevos`}
                  </Text>
                </View>
              )}
            </View>
            <Text style={styles.houseCardAddress}>
              {h.address || 'Córdoba, España'}
            </Text>
          </View>
        </View>

        {isActive ? (
          <View style={styles.activePill}>
            <Text style={styles.activePillText}>Activa</Text>
          </View>
        ) : (
          <View style={styles.selectPill}>
            <Text style={styles.selectPillText}>Seleccionar</Text>
          </View>
        )}
      </TouchableOpacity>

      {/* Pie de Tarjeta con Datos y Botón de Invitación QR */}
      <View style={styles.houseCardFooter}>
        <View style={styles.memberInfoRow}>
          <Text style={styles.membersCountText}>
            {h.memberCount} miembros vinculados
          </Text>
          <Text style={styles.codeTextBadge}>
            Código: <Text style={styles.codeHighlight}>{displayCode}</Text>
          </Text>
        </View>

        <View style={styles.cardActionsRow}>
          <TouchableOpacity
            style={styles.chatSocialBtn}
            onPress={() => {
              onOpenChat(h);
            }}
            activeOpacity={0.8}
            testID={`btn-chat-house-${h.id}`}
          >
            <VectorIcon name="users" size={14} color={Colors.primaryGreen} />
            <Text style={styles.chatSocialBtnText}>Chat del Hogar</Text>
            {unreadForHouse > 0 && (
              <View style={styles.chatBadgeCircle}>
                <Text style={styles.chatBadgeText}>
                  {unreadForHouse > 99 ? '99+' : unreadForHouse}
                </Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.qrShareBtn}
            onPress={() => onShowQr(h)}
            activeOpacity={0.8}
          >
            <VectorIcon name="qr-code" size={14} color="#000000" />
            <Text style={styles.qrShareBtnText}>Ver QR</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  houseCard: {
    backgroundColor: '#1C1C1E',
    borderRadius: 22,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1.2,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
  houseCardActive: {
    borderColor: Colors.primaryGreen,
    borderWidth: 1.5,
    backgroundColor: '#152219',
  },
  cardHeaderTouchable: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  houseTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  houseIconBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#26262E',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  houseIconBadgeActive: {
    backgroundColor: 'rgba(0, 230, 118, 0.2)',
  },
  houseTextGroup: {
    flex: 1,
  },
  houseNameWithBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  houseUnreadHeaderBadge: {
    backgroundColor: 'rgba(0, 230, 118, 0.15)',
    borderColor: 'rgba(0, 230, 118, 0.35)',
    borderWidth: 1,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
  },
  houseUnreadHeaderBadgeText: {
    color: Colors.primaryGreen,
    fontFamily: Typography.bodySemiBold,
    fontSize: 10.5,
    fontWeight: '700',
  },
  houseCardName: {
    fontSize: 16.5,
    fontFamily: Typography.headingSemiBold,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  houseCardAddress: {
    fontSize: 12,
    fontFamily: Typography.body,
    color: '#9CA3AF',
    marginTop: 2,
  },
  activePill: {
    backgroundColor: Colors.primaryGreen,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 12,
  },
  activePillText: {
    color: '#000000',
    fontSize: 11.5,
    fontFamily: Typography.bodySemiBold,
    fontWeight: '800',
  },
  selectPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  selectPillText: {
    color: '#9CA3AF',
    fontSize: 11,
    fontFamily: Typography.bodySemiBold,
    fontWeight: '600',
  },
  houseCardFooter: {
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.06)',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    rowGap: 12,
    columnGap: 12,
  },
  // Con poco ancho (móvil) el bloque de miembros/código pasa a su propia línea en vez de quedar aplastado en una
  // columna de pocos píxeles junto a los botones.
  memberInfoRow: {
    flexGrow: 1,
    flexBasis: 140,
  },
  membersCountText: {
    fontSize: 11.5,
    fontFamily: Typography.body,
    color: '#9CA3AF',
  },
  codeTextBadge: {
    fontSize: 11.5,
    fontFamily: Typography.body,
    color: '#6B7280',
    marginTop: 2,
  },
  codeHighlight: {
    color: Colors.primaryGreen,
    fontWeight: '700',
  },
  cardActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  chatSocialBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0, 230, 118, 0.12)',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(0, 230, 118, 0.3)',
  },
  chatSocialBtnText: {
    color: Colors.primaryGreen,
    fontSize: 11.5,
    fontFamily: Typography.bodySemiBold,
    fontWeight: '700',
  },
  chatBadgeCircle: {
    backgroundColor: Colors.primaryGreen,
    borderRadius: 9,
    paddingHorizontal: 6,
    paddingVertical: 1,
    marginLeft: 2,
    minWidth: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatBadgeText: {
    color: '#000000',
    fontFamily: Typography.bodySemiBold,
    fontSize: 10,
    fontWeight: '800',
  },
  qrShareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.primaryGreen,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  qrShareBtnText: {
    color: '#000000',
    fontSize: 11.5,
    fontFamily: Typography.bodySemiBold,
    fontWeight: '800',
  },
});
