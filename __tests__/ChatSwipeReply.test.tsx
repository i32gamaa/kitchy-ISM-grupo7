import React from 'react';
import { Text } from 'react-native';
import { Provider } from 'react-redux';
import ReactTestRenderer from 'react-test-renderer';
import {
  SwipeToReply,
  isReplySwipe,
  swipeOffset,
  REPLY_SWIPE_THRESHOLD,
  REPLY_SWIPE_MAX,
  shouldTriggerReply,
} from '../src/screens/social/SwipeToReply';
import { ChatMessageItem } from '../src/screens/social/ChatMessageItem';
import {
  normalizeServerMessage,
  SocialCollaborationService,
} from '../src/services/socialCollaborationService';
import { store } from '../src/store';
import { clearSocialState } from '../src/store/houseSocialSlice';
import { HouseMessage } from '../src/types';

describe('gesto de deslizar para responder', () => {
  test('solo cuenta como respuesta un deslizamiento horizontal hacia la derecha (no un scroll vertical)', () => {
    expect(isReplySwipe(40, 5)).toBe(true);
    expect(isReplySwipe(40, 40)).toBe(false); // diagonal / scroll
    expect(isReplySwipe(5, 2)).toBe(false); // movimiento mínimo
    expect(isReplySwipe(-60, 3)).toBe(false); // hacia la izquierda
  });

  test('el mensaje sigue al dedo, nunca va hacia la izquierda y se frena pasado el umbral', () => {
    expect(swipeOffset(-30)).toBe(0);
    expect(swipeOffset(30)).toBe(30);
    expect(swipeOffset(REPLY_SWIPE_THRESHOLD)).toBe(REPLY_SWIPE_THRESHOLD);
    expect(swipeOffset(REPLY_SWIPE_THRESHOLD + 100)).toBeLessThanOrEqual(
      REPLY_SWIPE_MAX,
    );
    expect(swipeOffset(REPLY_SWIPE_THRESHOLD + 20)).toBeLessThan(
      REPLY_SWIPE_THRESHOLD + 20,
    );
  });

  test('soltar antes del umbral NO responde y pasado el umbral sí', () => {
    expect(shouldTriggerReply(REPLY_SWIPE_THRESHOLD - 1)).toBe(false);
    expect(shouldTriggerReply(REPLY_SWIPE_THRESHOLD)).toBe(true);
    expect(shouldTriggerReply(REPLY_SWIPE_THRESHOLD + 40)).toBe(true);
    expect(shouldTriggerReply(-80)).toBe(false);
  });

  test('el envoltorio expone los gestos táctiles y muestra el mensaje', () => {
    let r: any;
    ReactTestRenderer.act(() => {
      r = ReactTestRenderer.create(
        <SwipeToReply onReply={jest.fn()}>
          <Text>mensaje</Text>
        </SwipeToReply>,
      );
    });
    const props = r.root.findByProps({ testID: 'swipe-to-reply' }).props;
    expect(typeof props.onResponderMove).toBe('function');
    expect(typeof props.onResponderRelease).toBe('function');
    expect(
      r.root
        .findAllByType(Text)
        .some((t: any) => t.props.children === 'mensaje'),
    ).toBe(true);
  });
});

const msg = (over: Partial<HouseMessage> = {}): HouseMessage => ({
  id: 'm1',
  houseId: 'h1',
  senderId: 'u2',
  senderName: 'Beto',
  messageType: 'TEXT',
  content: 'Hola',
  createdAt: new Date().toISOString(),
  status: 'sent',
  ...over,
});

describe('cada mensaje del chat se puede deslizar para responder', () => {
  test('los mensajes normales van envueltos en SwipeToReply y las acciones del sistema no', () => {
    const props = {
      userId: 'u1',
      members: [],
      onReply: jest.fn(),
      onOpenMedia: jest.fn(),
      onSelectMember: jest.fn(),
      onOpenRecipe: jest.fn(),
    };
    let r1: any;
    ReactTestRenderer.act(() => {
      r1 = ReactTestRenderer.create(
        <Provider store={store}>
          <ChatMessageItem item={msg()} {...props} />
        </Provider>,
      );
    });
    expect(
      r1.root.findAllByProps({ testID: 'swipe-to-reply' }).length,
    ).toBeGreaterThan(0);

    let r2: any;
    ReactTestRenderer.act(() => {
      r2 = ReactTestRenderer.create(
        <Provider store={store}>
          <ChatMessageItem
            item={msg({
              messageType: 'SYSTEM_ACTION',
              content: 'Ana ha cocinado',
            })}
            {...props}
          />
        </Provider>,
      );
    });
    expect(r2.root.findAllByProps({ testID: 'swipe-to-reply' })).toHaveLength(
      0,
    );
  });

  test('un mensaje con respuesta muestra la cita encima', () => {
    const props = {
      userId: 'u1',
      members: [],
      onReply: jest.fn(),
      onOpenMedia: jest.fn(),
      onSelectMember: jest.fn(),
      onOpenRecipe: jest.fn(),
    };
    let r: any;
    ReactTestRenderer.act(() => {
      r = ReactTestRenderer.create(
        <ChatMessageItem
          item={msg({
            replyToMessage: {
              id: 'x',
              senderName: 'Ana López',
              content: '¿Quién compra el pan?',
            },
          })}
          {...props}
        />,
      );
    });
    const texts = r.root
      .findAllByType(Text)
      .map((t: any) => [].concat(t.props.children).join(''));
    expect(texts).toContain('Ana López');
    expect(texts).toContain('¿Quién compra el pan?');
  });
});

describe('la cita viaja al servidor y vuelve', () => {
  const GUID = '0f8fad5b-d9cb-469f-a165-70867728950e';
  const originalFetch = (globalThis as any).fetch;
  beforeEach(() => store.dispatch(clearSocialState()));
  afterEach(() => {
    (globalThis as any).fetch = originalFetch;
  });

  test('normalizeServerMessage convierte replyTo en replyToMessage', () => {
    const n = normalizeServerMessage({
      id: 'a',
      content: 'x',
      replyTo: { id: 'q', senderName: 'Ana', content: 'hola' },
    });
    expect(n.replyToMessage).toEqual({
      id: 'q',
      senderName: 'Ana',
      content: 'hola',
    });
    expect((n as any).replyTo).toBeUndefined();
  });

  test('al responder se envía replyToMessageId y el mensaje confirmado conserva la cita', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        id: 'srv-1',
        houseId: 'h1',
        senderId: 'u1',
        senderName: 'Yo',
        messageType: 'TEXT',
        content: 'Yo mismo',
        createdAt: new Date().toISOString(),
        replyTo: {
          id: GUID,
          senderName: 'Beto',
          content: '¿Quién compra el pan?',
        },
      }),
    });
    (globalThis as any).fetch = fetchMock;

    const sent = await SocialCollaborationService.sendTextMessage(
      'h1',
      'Yo mismo',
      'u1',
      'Yo',
      undefined,
      {
        id: GUID,
        senderName: 'Beto',
        content: '¿Quién compra el pan?',
      },
    );

    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.replyToMessageId).toBe(GUID);
    expect(sent.replyToMessage?.senderName).toBe('Beto');
    const stored = store
      .getState()
      .houseSocial.messages.find(m => m.id === 'srv-1');
    expect(stored?.replyToMessage?.content).toBe('¿Quién compra el pan?');
  });

  test('si el original aún es local (sin GUID) no se envía el id pero la cita se conserva en pantalla', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        id: 'srv-2',
        houseId: 'h1',
        senderId: 'u1',
        senderName: 'Yo',
        messageType: 'TEXT',
        content: 'ok',
        createdAt: new Date().toISOString(),
      }),
    });
    (globalThis as any).fetch = fetchMock;

    const sent = await SocialCollaborationService.sendTextMessage(
      'h1',
      'ok',
      'u1',
      'Yo',
      undefined,
      {
        id: 'temp-123',
        senderName: 'Beto',
        content: 'pendiente',
      },
    );

    expect(
      JSON.parse(fetchMock.mock.calls[0][1].body).replyToMessageId,
    ).toBeUndefined();
    expect(sent.replyToMessage?.content).toBe('pendiente');
  });
});
