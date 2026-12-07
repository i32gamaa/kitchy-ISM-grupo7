import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Provider } from 'react-redux';
import { store } from '../src/store';
import { setShoppingList } from '../src/store/shoppingListSlice';
import { setCredentials } from '../src/store/authSlice';
import { FullPantryScreen } from '../src/screens/FullPantryScreen';
import { ShoppingListScreen } from '../src/screens/ShoppingListScreen';
import { VoiceDictationSheet } from '../src/components/VoiceDictationSheet';

jest.mock('../src/services/voiceRecognitionService', () => ({
  VoiceRecognitionService: {
    startListening: jest.fn(() => Promise.resolve(true)),
    stopListening: jest.fn(() => Promise.resolve()),
  },
}));

const text = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root
    .findAll(n => (n.type as any) === 'Text')
    .map(n => (Array.isArray(n.props.children) ? n.props.children.join('') : String(n.props.children ?? '')))
    .join(' | ');

const render = (ui: React.ReactElement) => {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(<Provider store={store}>{ui}</Provider>);
  });
  return r;
};

describe('Dictado por voz: puntos de entrada', () => {
  it('la cabecera de la despensa tiene el botón de dictado y abre la hoja', async () => {
    const r = render(<FullPantryScreen />);
    const btn = r.root.findAll(n => n.props.testID === 'btn-pantry-dictate' && typeof n.props.onPress === 'function')[0];
    expect(btn).toBeTruthy();
    expect(r.root.findByType(VoiceDictationSheet).props.visible).toBe(false);
    await act(async () => btn.props.onPress());
    expect(r.root.findByType(VoiceDictationSheet).props.visible).toBe(true);
    expect(r.root.findByType(VoiceDictationSheet).props.mode).toBe('pantry');
  });

  it('la lista de la compra tiene el botón de dictado en modo lista', async () => {
    const r = render(<ShoppingListScreen />);
    const btn = r.root.findAll(n => n.props.testID === 'btn-shopping-dictate' && typeof n.props.onPress === 'function')[0];
    expect(btn).toBeTruthy();
    await act(async () => btn.props.onPress());
    expect(r.root.findByType(VoiceDictationSheet).props.mode).toBe('shopping');
    expect(r.root.findByType(VoiceDictationSheet).props.visible).toBe(true);
  });

  it('la lista muestra «Añadido por <nombre>» y nunca el identificador del usuario', () => {
    const guid = '3f2b8c1e-9d4a-4c7e-8a55-0a1b2c3d4e5f';
    act(() => {
      store.dispatch(setCredentials({ token: 't', userId: 'u-me', email: 'a@b.c', fullName: 'Alejandro Gallardo' }));
      store.dispatch(
        setShoppingList([
          { id: '1', houseId: 'h', name: 'Leche', quantity: 1, unit: 'ud', isChecked: false, source: 'Voice', addedByUserId: 'u-me', createdAt: '' },
          { id: '2', houseId: 'h', name: 'Pan', quantity: 1, unit: 'ud', isChecked: false, source: 'Manual', addedByUserId: guid, createdAt: '' },
        ] as any),
      );
    });
    const r = render(<ShoppingListScreen />);
    const t = text(r);
    expect(t).toContain('Añadido por Alejandro');
    expect(t).toContain('Añadido por otro miembro');
    expect(t).not.toContain(guid);
    expect(t).not.toContain('Vía');
  });
});
