import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Image,
  Modal,
  Pressable,
} from 'react-native';
import { Colors, Typography } from '../../theme';
import { VectorIcon } from '../../components/VectorIcon';
import { shared } from './sharedStyles';
import { InventoryItem } from '../../types';
import { formatPantryQuantity } from '../../utils/quantityFormatter';
import { ChatNotification } from './useDashboardNotifications';

/** Modal de notificaciones: avisos de caducidad y chats con mensajes sin leer. */
export const NotificationsModal: React.FC<{
  visible: boolean;
  onClose: () => void;
  totalNotificationsCount: number;
  expiringNotificationItems: InventoryItem[];
  compactChatNotifications: ChatNotification[];
  onConfirm: (item: InventoryItem) => void;
  onSetDate: (item: InventoryItem) => void;
  onGoToChat: (houseId: string) => void;
  /** Descarta los avisos de un hogar sin abrir el chat. */
  onMarkChatRead?: (houseId: string) => void;
  locationNeedsAttention?: boolean;
  onOpenLocationSettings?: () => void;
}> = ({
  visible,
  onClose,
  totalNotificationsCount,
  expiringNotificationItems,
  compactChatNotifications,
  onConfirm,
  onSetDate,
  onGoToChat,
  onMarkChatRead,
  locationNeedsAttention = false,
  onOpenLocationSettings,
}) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => onClose()}
    >
      <View style={shared.modalOverlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => onClose()}
          testID="backdrop-notifications-modal"
        />
        <View style={styles.notificationsModalContent}>
          {/* Header del Modal */}
          <View style={styles.notifModalHeader}>
            <View style={styles.notifModalHeaderLeft}>
              <View style={styles.notifModalIconBadge}>
                <VectorIcon name="bell" size={18} color={Colors.primaryGreen} />
              </View>
              <View style={styles.notifModalTitleWrap}>
                <Text style={styles.notifModalTitle}>Notificaciones</Text>
                <Text style={styles.notifModalSubtitle}>
                  Caducidades, mensajes de hogar y avisos del radar
                </Text>
              </View>
            </View>
            <TouchableOpacity
              onPress={() => onClose()}
              style={styles.notifModalCloseBtn}
              activeOpacity={0.7}
              testID="btn-close-notifications-modal"
            >
              <Text style={styles.notifModalCloseText}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            testID="notifications-modal-scroll"
            style={styles.notifModalScroll}
            contentContainerStyle={styles.notifModalScrollInner}
            nestedScrollEnabled={true}
            keyboardShouldPersistTaps="handled"
            bounces={true}
            overScrollMode="always"
            scrollEventThrottle={16}
            showsVerticalScrollIndicator={true}
          >
            {totalNotificationsCount === 0 ? (
              <View style={styles.notifEmptyState}>
                <View style={styles.notifEmptyIconBadge}>
                  <VectorIcon
                    name="check"
                    size={28}
                    color={Colors.primaryGreen}
                  />
                </View>
                <Text style={styles.notifEmptyTitle}>Todo al día</Text>
                <Text style={styles.notifEmptySubtitle}>
                  No tienes alimentos por caducar ni mensajes pendientes en tus
                  hogares.
                </Text>
              </View>
            ) : (
              <>
                {/* SECCIÓN 0: AVISOS DEL SISTEMA (ubicación del radar) */}
                {locationNeedsAttention && (
                  <View style={styles.notifSection}>
                    <View style={styles.notifChatCard} testID="notif-location-card">
                      <View style={styles.notifChatHouseInfo}>
                        <VectorIcon name="location" size={15} color={Colors.urgencyAmber} />
                        <Text style={styles.notifChatHouseName}>
                          Ubicación desactivada
                        </Text>
                      </View>
                      <Text style={styles.notifChatSnippet}>
                        El Radar de Supermercados está activado pero Kitchy no
                        tiene permiso de ubicación, así que no podrá avisarte al
                        pasar cerca de un súper.
                      </Text>
                      <TouchableOpacity
                        style={styles.notifChatActionBtn}
                        onPress={() => onOpenLocationSettings?.()}
                        activeOpacity={0.8}
                        testID="btn-notif-location-settings"
                      >
                        <Text style={styles.notifChatActionBtnText}>
                          Abrir ajustes de ubicación
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}

                {/* SECCIÓN 1: AVISOS DE CADUCIDAD */}
                {expiringNotificationItems.length > 0 && (
                  <View style={styles.notifSection}>
                    <View style={styles.notifSectionHeaderRow}>
                      <VectorIcon
                        name="clock"
                        size={13}
                        color={Colors.urgencyAmber}
                      />
                      <Text style={styles.notifSectionTitle}>
                        AVISOS DE CADUCIDAD
                      </Text>
                      <View style={styles.notifCountBadge}>
                        <Text style={styles.notifCountBadgeText}>
                          {expiringNotificationItems.length}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.notifSectionHint}>
                      Indica la fecha exacta para organizar tu consumo y evitar
                      desperdicio.
                    </Text>

                    {expiringNotificationItems.map(item => {
                      const isRed =
                        item.urgencyLevel === 'Red' || item.remainingDays <= 1;
                      return (
                        <View
                          key={`exp-${item.id}`}
                          style={styles.notifItemCard}
                        >
                          <View style={styles.notifItemMainRow}>
                            {item.imageUrl ? (
                              <Image
                                source={{ uri: item.imageUrl }}
                                style={styles.notifItemImg}
                                resizeMode="cover"
                              />
                            ) : (
                              <View style={styles.notifItemImgPlaceholder}>
                                <VectorIcon
                                  name="image"
                                  size={16}
                                  color="#9CA3AF"
                                />
                              </View>
                            )}
                            <View style={styles.notifItemTextWrap}>
                              <Text
                                style={styles.notifItemName}
                                numberOfLines={1}
                              >
                                {item.name}
                              </Text>
                              <Text style={styles.notifItemLoc}>
                                {item.location || 'En la despensa'} •{' '}
                                {formatPantryQuantity(
                                  item.quantity,
                                  item.unit,
                                  item.name,
                                )}
                              </Text>
                              <View
                                style={[
                                  styles.notifUrgencyPill,
                                  isRed
                                    ? styles.notifUrgencyPillRed
                                    : styles.notifUrgencyPillAmber,
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.notifUrgencyText,
                                    isRed
                                      ? styles.notifUrgencyTextRed
                                      : styles.notifUrgencyTextAmber,
                                  ]}
                                >
                                  {isRed ? 'Caduca en 24 h' : 'Caduca en 48 h'}
                                </Text>
                              </View>
                            </View>
                          </View>

                          <View style={styles.notifItemActionsRow}>
                            <TouchableOpacity
                              style={styles.notifConfirmBtn}
                              onPress={() => onConfirm(item)}
                              activeOpacity={0.8}
                              testID={`btn-notif-confirm-${item.id}`}
                            >
                              <VectorIcon
                                name="check"
                                size={13}
                                color={Colors.primaryGreen}
                              />
                              <Text style={styles.notifConfirmBtnText}>
                                Confirmar
                              </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                              style={styles.notifSetDateBtn}
                              onPress={() => onSetDate(item)}
                              activeOpacity={0.8}
                              testID={`btn-notif-set-expiration-${item.id}`}
                            >
                              <VectorIcon
                                name="calendar"
                                size={13}
                                color="#000000"
                              />
                              <Text style={styles.notifSetDateBtnText}>
                                Poner fecha de caducidad
                              </Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                )}

                {/* SECCIÓN 2: MENSAJES DE HOGARES (COMPACTO) */}
                {compactChatNotifications.length > 0 && (
                  <View style={styles.notifSection}>
                    <View style={styles.notifSectionHeaderRow}>
                      <VectorIcon
                        name="users"
                        size={13}
                        color={Colors.primaryGreen}
                      />
                      <Text style={styles.notifSectionTitle}>
                        MENSAJES EN TUS HOGARES
                      </Text>
                      <View style={styles.notifCountBadge}>
                        <Text style={styles.notifCountBadgeText}>
                          {compactChatNotifications.length}
                        </Text>
                      </View>
                    </View>

                    {compactChatNotifications.map(chatNotif => (
                      <View
                        key={`chat-${chatNotif.houseId}`}
                        style={styles.notifChatCard}
                      >
                        <View style={styles.notifChatTopRow}>
                          <View style={styles.notifChatHouseInfo}>
                            <VectorIcon
                              name="house"
                              size={15}
                              color={Colors.primaryGreen}
                            />
                            <Text style={styles.notifChatHouseName}>
                              {chatNotif.houseName}
                            </Text>
                          </View>
                          <View style={styles.notifChatBadge}>
                            <Text style={styles.notifChatBadgeText}>
                              {chatNotif.unreadCount}{' '}
                              {chatNotif.unreadCount === 1 ? 'nuevo' : 'nuevos'}
                            </Text>
                          </View>
                        </View>

                        <Text style={styles.notifChatSnippet} numberOfLines={2}>
                          <Text style={styles.notifChatSender}>
                            {chatNotif.lastSenderName}:{' '}
                          </Text>
                          {chatNotif.lastMessageText}
                        </Text>

                        <TouchableOpacity
                          style={styles.notifChatActionBtn}
                          onPress={() => onGoToChat(chatNotif.houseId)}
                          activeOpacity={0.8}
                          testID={`btn-notif-chat-${chatNotif.houseId}`}
                        >
                          <VectorIcon
                            name="users"
                            size={13}
                            color={Colors.primaryGreen}
                          />
                          <Text style={styles.notifChatActionBtnText}>
                            Ver conversación
                          </Text>
                        </TouchableOpacity>
                        {onMarkChatRead && (
                          <TouchableOpacity
                            style={styles.notifChatDismissBtn}
                            onPress={() => onMarkChatRead(chatNotif.houseId)}
                            activeOpacity={0.8}
                            testID={`btn-notif-chat-read-${chatNotif.houseId}`}
                          >
                            <Text style={styles.notifChatDismissText}>
                              Marcar como leído
                            </Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    ))}
                  </View>
                )}
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  notifChatDismissBtn: {
    minHeight: 44,
    marginTop: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: '#2A2A30',
  },
  notifChatDismissText: {
    fontFamily: Typography.body,
    fontSize: 12.5,
    fontWeight: '600',
    color: '#D1D5DB',
  },
  notificationsModalContent: {
    width: '100%',
    maxHeight: '82%',
    backgroundColor: '#1C1C1E',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1.2,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.6,
    shadowRadius: 24,
    elevation: 16,
  },
  notifModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  notifModalHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  // El bloque de título cede ancho (el subtítulo pasa a varias líneas) para no quedar bajo el botón de cerrar
  notifModalTitleWrap: {
    flex: 1,
    flexShrink: 1,
  },
  notifModalIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(0, 230, 118, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  notifModalTitle: {
    fontSize: 18,
    fontFamily: Typography.headingSemiBold,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  notifModalSubtitle: {
    fontSize: 11.5,
    fontFamily: Typography.body,
    color: '#9CA3AF',
    marginTop: 2,
  },
  notifModalCloseBtn: {
    flexShrink: 0,
    marginLeft: 10,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  notifModalCloseText: {
    color: '#9CA3AF',
    fontSize: 13,
    fontWeight: '700',
    fontFamily: Typography.heading,
  },
  notifModalScroll: {
    marginTop: 12,
    flexGrow: 0,
    flexShrink: 1,
  },
  notifModalScrollInner: {
    paddingBottom: 16,
    flexGrow: 1,
  },
  notifEmptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
    paddingHorizontal: 20,
  },
  notifEmptyIconBadge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(0, 230, 118, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  notifEmptyTitle: {
    fontSize: 17,
    fontFamily: Typography.headingSemiBold,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 6,
  },
  notifEmptySubtitle: {
    fontSize: 13,
    fontFamily: Typography.body,
    color: '#9CA3AF',
    textAlign: 'center',
    lineHeight: 18,
  },
  notifSection: {
    marginBottom: 20,
  },
  notifSectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  notifSectionTitle: {
    flexShrink: 1,
    fontSize: 12,
    fontFamily: Typography.headingSemiBold,
    fontWeight: '800',
    color: '#E5E7EB',
    letterSpacing: 0.5,
  },
  notifCountBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 10,
    paddingHorizontal: 7,
    paddingVertical: 1,
  },
  notifCountBadgeText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '700',
    fontFamily: Typography.heading,
  },
  notifSectionHint: {
    fontSize: 11.5,
    fontFamily: Typography.body,
    color: '#9CA3AF',
    marginBottom: 12,
  },
  notifItemCard: {
    backgroundColor: '#26262E',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  notifItemMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  notifItemImg: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#1E1E24',
    marginRight: 12,
  },
  notifItemImgPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#1E1E24',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  notifItemTextWrap: {
    flex: 1,
  },
  notifItemName: {
    fontSize: 14.5,
    fontFamily: Typography.headingSemiBold,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  notifItemLoc: {
    fontSize: 11.5,
    fontFamily: Typography.body,
    color: '#9CA3AF',
    marginTop: 2,
    marginBottom: 4,
  },
  notifUrgencyPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  notifUrgencyPillRed: {
    backgroundColor: 'rgba(239, 68, 68, 0.18)',
  },
  notifUrgencyPillAmber: {
    backgroundColor: 'rgba(245, 158, 11, 0.18)',
  },
  notifUrgencyText: {
    fontSize: 10.5,
    fontFamily: Typography.bodySemiBold,
    fontWeight: '700',
  },
  notifUrgencyTextRed: {
    color: '#EF4444',
  },
  notifUrgencyTextAmber: {
    color: '#F59E0B',
  },
  notifItemActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  notifConfirmBtn: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(0, 230, 118, 0.12)',
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(0, 230, 118, 0.3)',
  },
  notifConfirmBtnText: {
    color: Colors.primaryGreen,
    fontSize: 12,
    fontFamily: Typography.bodySemiBold,
    fontWeight: '700',
  },
  notifSetDateBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.primaryGreen,
    paddingVertical: 9,
    borderRadius: 10,
  },
  notifSetDateBtnText: {
    flexShrink: 1,
    textAlign: 'center',
    color: '#000000',
    fontSize: 12,
    fontFamily: Typography.bodySemiBold,
    fontWeight: '800',
  },
  notifChatCard: {
    backgroundColor: '#26262E',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  notifChatTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  notifChatHouseInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  notifChatHouseName: {
    flexShrink: 1,
    fontSize: 14,
    fontFamily: Typography.headingSemiBold,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  notifChatBadge: {
    backgroundColor: 'rgba(0, 230, 118, 0.18)',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: 'rgba(0, 230, 118, 0.35)',
  },
  notifChatBadgeText: {
    color: Colors.primaryGreen,
    fontSize: 10.5,
    fontFamily: Typography.bodySemiBold,
    fontWeight: '800',
  },
  notifChatSnippet: {
    fontSize: 12,
    fontFamily: Typography.body,
    color: '#9CA3AF',
    lineHeight: 17,
    marginBottom: 12,
  },
  notifChatSender: {
    color: '#D1D5DB',
    fontWeight: '700',
    fontFamily: Typography.heading,
  },
  notifChatActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(0, 230, 118, 0.12)',
    minHeight: 44,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(0, 230, 118, 0.3)',
  },
  notifChatActionBtnText: {
    color: Colors.primaryGreen,
    fontSize: 12,
    fontFamily: Typography.bodySemiBold,
    fontWeight: '700',
  },
});
