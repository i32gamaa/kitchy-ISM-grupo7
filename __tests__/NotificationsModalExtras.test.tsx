import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { NotificationsModal } from '../src/screens/dashboard/NotificationsModal';

const chat = {
  houseId: 'h1',
  houseName: 'Casa',
  unreadCount: 2,
  lastSenderName: 'Ana',
  lastMessageText: 'Hola',
};

const find = (r: any, id: string) =>
  r.root.findAll((n: any) => n.props.testID === id && typeof n.props.onPress === 'function')[0];

describe('Campanita: avisos extra', () => {
  it('muestra el aviso de ubicación y permite marcar un chat como leído o abrir ajustes', () => {
    const onMarkChatRead = jest.fn();
    const onOpenLocationSettings = jest.fn();
    let r!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      r = ReactTestRenderer.create(
        <NotificationsModal
          visible
          onClose={jest.fn()}
          totalNotificationsCount={2}
          expiringNotificationItems={[]}
          compactChatNotifications={[chat]}
          onConfirm={jest.fn()}
          onSetDate={jest.fn()}
          onGoToChat={jest.fn()}
          onMarkChatRead={onMarkChatRead}
          locationNeedsAttention
          onOpenLocationSettings={onOpenLocationSettings}
        />,
      );
    });
    act(() => find(r, 'btn-notif-location-settings').props.onPress());
    expect(onOpenLocationSettings).toHaveBeenCalled();
    act(() => find(r, 'btn-notif-chat-read-h1').props.onPress());
    expect(onMarkChatRead).toHaveBeenCalledWith('h1');
  });
});
