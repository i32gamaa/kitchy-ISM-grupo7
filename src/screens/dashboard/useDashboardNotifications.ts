import { useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import { SupermarketRadarService } from '../../services/supermarketRadarService';
import { useAppSelector } from '../../store';

export interface ChatNotification {
  houseId: string;
  houseName: string;
  unreadCount: number;
  lastSenderName: string;
  lastMessageText: string;
}

/** Texto corto del último mensaje; las fotos, vídeos y recetas no llevan texto propio. */
function describeMessage(m: {
  content?: string;
  messageType?: string;
  mediaUrl?: string;
}): string {
  const text = (m.content || '').trim();
  if (text) return text;
  if (m.messageType === 'IMAGE') return '📷 Foto';
  if (m.messageType === 'VIDEO') return '🎬 Vídeo';
  if (m.messageType === 'RECIPE_CARD') return '🍳 Receta compartida';
  return m.mediaUrl ? '📎 Archivo adjunto' : 'Nuevo mensaje en el chat';
}

/** Avisos de caducidad y chats con mensajes sin leer, agrupados por hogar. */
export function useDashboardNotifications() {
  const auth = useAppSelector(state => state.auth);
  const inventoryItems = useAppSelector(state => state.inventory.items);
  const houseSocial = useAppSelector(state => state.houseSocial);
  const currentUserId = auth.userId;
  const isRadarEnabled = useAppSelector(state => state.hardware.isRadarEnabled);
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
          lastMessageText: describeMessage(latestMsg),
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

  // Aviso del sistema: radar activado pero sin permiso de ubicación (se vuelve a comprobar al volver a la app)
  const [locationNeedsAttention, setLocationNeedsAttention] = useState(false);
  useEffect(() => {
    let cancelled = false;
    const check = () =>
      SupermarketRadarService.needsLocationAttention()
        .then(v => !cancelled && setLocationNeedsAttention(v))
        .catch(() => {});
    check();
    const sub = AppState.addEventListener('change', s => {
      if (s === 'active') check();
    });
    return () => {
      cancelled = true;
      sub.remove();
    };
  }, [isRadarEnabled]);

  const totalNotificationsCount =
    expiringNotificationItems.length +
    compactChatNotifications.length +
    (locationNeedsAttention ? 1 : 0);

  return {
    expiringNotificationItems,
    compactChatNotifications,
    locationNeedsAttention,
    totalNotificationsCount,
  };
}
