import { configureStore } from '@reduxjs/toolkit';
import houseSocialReducer, {
  addMessageOptimistic,
  confirmMessageSent,
  receiveIncomingMessage,
  clearSocialState,
} from '../src/store/houseSocialSlice';
import { HouseMessage } from '../src/types';

const makeStore = () => {
  const store = configureStore({
    reducer: { houseSocial: houseSocialReducer },
    middleware: g => g({ serializableCheck: false }),
  });
  store.dispatch(clearSocialState());
  return store;
};

const base: HouseMessage = {
  id: 'temp-1',
  houseId: 'h1',
  senderId: 'u1',
  senderName: 'Ana',
  messageType: 'TEXT',
  content: 'Hola',
  createdAt: new Date().toISOString(),
  status: 'sending',
};
const real: HouseMessage = { ...base, id: 'real-1', status: 'sent' };

const msgs = (store: any) =>
  store.getState().houseSocial.messages as HouseMessage[];

describe('el chat no duplica el mensaje propio', () => {
  test('SignalR llega ANTES que la respuesta HTTP (caso real del servidor): un solo mensaje', () => {
    const store = makeStore();
    store.dispatch(addMessageOptimistic(base));
    store.dispatch(receiveIncomingMessage(real)); // eco por SignalR
    store.dispatch(
      confirmMessageSent({ tempId: 'temp-1', confirmedMessage: real }),
    ); // respuesta del POST

    expect(msgs(store)).toHaveLength(1);
    expect(msgs(store)[0]).toMatchObject({ id: 'real-1', status: 'sent' });
  });

  test('la respuesta HTTP llega antes que SignalR: un solo mensaje', () => {
    const store = makeStore();
    store.dispatch(addMessageOptimistic(base));
    store.dispatch(
      confirmMessageSent({ tempId: 'temp-1', confirmedMessage: real }),
    );
    store.dispatch(receiveIncomingMessage(real));

    expect(msgs(store)).toHaveLength(1);
    expect(msgs(store)[0].id).toBe('real-1');
  });

  test('un mensaje de OTRA persona con el mismo texto no se funde con el mío pendiente', () => {
    const store = makeStore();
    store.dispatch(addMessageOptimistic(base));
    store.dispatch(
      receiveIncomingMessage({
        ...real,
        id: 'real-2',
        senderId: 'u2',
        senderName: 'Beto',
      }),
    );

    expect(msgs(store)).toHaveLength(2);
  });

  test('dos mensajes propios idénticos seguidos siguen siendo dos', () => {
    const store = makeStore();
    store.dispatch(addMessageOptimistic(base));
    store.dispatch(addMessageOptimistic({ ...base, id: 'temp-2' }));
    store.dispatch(receiveIncomingMessage(real)); // sustituye al primer pendiente
    store.dispatch(receiveIncomingMessage({ ...real, id: 'real-2' })); // y el segundo eco al segundo

    expect(
      msgs(store)
        .map(m => m.id)
        .sort(),
    ).toEqual(['real-1', 'real-2']);
    expect(msgs(store).every(m => m.status === 'sent')).toBe(true);
  });

  test('un mensaje ya presente (mismo id) no se vuelve a añadir', () => {
    const store = makeStore();
    store.dispatch(receiveIncomingMessage(real));
    store.dispatch(receiveIncomingMessage(real));

    expect(msgs(store)).toHaveLength(1);
  });
});
