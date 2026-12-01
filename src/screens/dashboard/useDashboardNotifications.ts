import { useMemo } from 'react';
import { useAppSelector } from '../../store';

export interface ChatNotification {
  houseId: string;
  houseName: string;
  unreadCount: number;
  lastSenderName: string;
  lastMessageText: string;
}

/** Avisos de caducidad y chats con mensajes sin leer, agrupados por hogar. */
export function useDashboardNotifications() {
  const auth = useAppSelector(state => state.auth);
  const inventoryItems = useAppSelector(state => state.inventory.items);
  const houseSocial = useAppSelector(state => state.houseSocial);
  const currentUserId = auth.userId;
  const confirmedExpirationItemIds = useAppSelector(
    state => state.inventory.confirmedExpirationItemIds || [],
  );

  // Notificaciones de caducidad de alimentos (para productos urgentes o que requieren fecha de caducidad)
  const expiringNotificationItems = useMemo(() => {
    return inventoryItems.filter(item => {
      // Si el usuario ya actualizó o confirmó la fecha de caducidad, se excluye de las notificaciones
      if (
        item.hasUserSetExpiration ||
        item.expirationConfirmed ||
        confirmedExpirationItemIds.includes(item.id)
      ) {
        return false;
      }
      return (
        item.urgencyLevel === 'Red' ||
        item.urgencyLevel === 'Amber' ||
        (typeof item.remainingDays === 'number' && item.remainingDays <= 2)
      );
    });
  }, [inventoryItems, confirmedExpirationItemIds]);

  // Notificaciones compactas de mensajes de chat agrupadas por cada hogar
  const compactChatNotifications = useMemo(() => {
    const list: ChatNotification[] = [];

    auth.availableHouses.forEach(house => {
      const houseMsgs = houseSocial.messages.filter(
        m => m.houseId === house.id,
      );
      const lastRead = houseSocial.lastReadTimestamps[house.id];

      const unread = houseMsgs.filter(m => {
        if (m.senderId === currentUserId) return false;
        if (!lastRead) return true;
        return new Date(m.createdAt) > new Date(lastRead);
      });

      if (unread.length > 0) {
        const latestMsg = unread[unread.length - 1];
        list.push({
          houseId: house.id,
          houseName: house.name,
          unreadCount: unread.length,
          lastSenderName: latestMsg.senderName || 'Compañero',
          lastMessageText: latestMsg.content || 'Nuevo mensaje en el chat',
        });
      }
    });

    return list;
  }, [
    auth.availableHouses,
    houseSocial.messages,
    houseSocial.lastReadTimestamps,
    currentUserId,
  ]);

  const totalNotificationsCount =
    expiringNotificationItems.length + compactChatNotifications.length;

  return {
    expiringNotificationItems,
    compactChatNotifications,
    totalNotificationsCount,
  };
}
