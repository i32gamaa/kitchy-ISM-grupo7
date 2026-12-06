import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Provider } from 'react-redux';
import { View } from 'react-native';
import { store } from '../src/store';
import { usePagerLockProps } from '../src/hooks/usePagerLockProps';
import { NotificationsModal } from '../src/screens/dashboard/NotificationsModal';

const flat = (style: any): any => Object.assign({}, ...[].concat(style).flat(Infinity).filter(Boolean));

describe('Pantallas estrechas (móvil)', () => {
  it('usePagerLockProps desactiva el paginador mientras se toca la lista y lo reactiva al soltar', () => {
    const Probe: React.FC = () => {
      const props = usePagerLockProps();
      return <View testID="probe" {...props} />;
    };
    let renderer: any;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <Provider store={store}>
          <Probe />
        </Provider>,
      );
    });
    const probe = renderer.root.findByProps({ testID: 'probe' });
    expect(store.getState().hardware.isPagerScrollEnabled).toBe(true);
    ReactTestRenderer.act(() => probe.props.onTouchStart());
    expect(store.getState().hardware.isPagerScrollEnabled).toBe(false);
    ReactTestRenderer.act(() => probe.props.onTouchEnd());
    expect(store.getState().hardware.isPagerScrollEnabled).toBe(true);
    ReactTestRenderer.act(() => probe.props.onTouchStart());
    ReactTestRenderer.act(() => probe.props.onTouchCancel());
    expect(store.getState().hardware.isPagerScrollEnabled).toBe(true);
  });

  it('el encabezado de la campanita deja que el título encoja y no tapa el botón de cerrar', () => {
    let renderer: any;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <NotificationsModal
          visible
          onClose={jest.fn()}
          totalNotificationsCount={0}
          expiringNotificationItems={[]}
          compactChatNotifications={[]}
          onConfirm={jest.fn()}
          onSetDate={jest.fn()}
          onGoToChat={jest.fn()}
        />,
      );
    });
    const subtitle = renderer.root
      .findAllByType('Text')
      .find((t: any) => String(t.props.children).startsWith('Caducidades'));
    // Se sube desde el subtítulo hasta el primer contenedor (sin tipografía propia): es el bloque de título
    let node = subtitle.parent;
    while (node && (!node.props.style || flat(node.props.style).fontSize !== undefined)) node = node.parent;
    expect(flat(node.props.style).flexShrink).toBe(1);
    const close = renderer.root.findByProps({ testID: 'btn-close-notifications-modal' });
    expect(flat(close.props.style).flexShrink).toBe(0);
  });
});
