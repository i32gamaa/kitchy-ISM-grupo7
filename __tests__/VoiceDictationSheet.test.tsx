import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { VoiceDictationSheet } from '../src/components/VoiceDictationSheet';
import { VoiceRecognitionService } from '../src/services/voiceRecognitionService';

jest.mock('../src/services/voiceRecognitionService', () => ({
  VoiceRecognitionService: {
    startListening: jest.fn(),
    stopListening: jest.fn(() => Promise.resolve()),
  },
}));

type Handlers = {
  onResult: (t: string) => void;
  onError?: (m: string) => void;
  onPartial?: (t: string) => void;
};
let handlers: Handlers;

const start = VoiceRecognitionService.startListening as jest.Mock;

const byId = (r: ReactTestRenderer.ReactTestRenderer, id: string) =>
  r.root.findAll(n => n.props.testID === id && typeof n.props.onPress === 'function')[0];
const allText = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root
    .findAll(n => (n.type as any) === 'Text')
    .map(n => (Array.isArray(n.props.children) ? n.props.children.join('') : String(n.props.children ?? '')))
    .join(' | ');

const mount = (props: Partial<React.ComponentProps<typeof VoiceDictationSheet>> = {}) => {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <VoiceDictationSheet visible mode="pantry" onClose={jest.fn()} {...props} />,
    );
  });
  return r;
};

beforeEach(() => {
  start.mockReset();
  (VoiceRecognitionService.stopListening as jest.Mock).mockClear();
  start.mockImplementation(async (onResult, onError, _onEnd, onPartial) => {
    handlers = { onResult, onError, onPartial };
    return true;
  });
});

describe('VoiceDictationSheet', () => {
  it('empieza a escuchar al abrirse y muestra el texto parcial', async () => {
    const r = mount();
    await act(async () => {});
    expect(start).toHaveBeenCalledTimes(1);
    act(() => handlers.onPartial?.('dos litros de le'));
    expect(allText(r)).toContain('dos litros de le');
  });

  it('despensa: interpreta la frase, permite revisarla y entrega los productos al confirmar', async () => {
    const onConfirmPantry = jest.fn();
    const onClose = jest.fn();
    const r = mount({ onConfirmPantry, onClose });
    await act(async () => {});
    act(() => handlers.onResult('añade dos litros de leche y medio kilo de pollo que caduca mañana'));

    const text = allText(r);
    expect(text).toContain('Revisa lo que he entendido');
    const qtyValues = r.root
      .findAll(n => (n.props.testID ?? '').startsWith('dictation-qty-') && typeof n.props.onChangeText === 'function')
      .map(n => n.props.value);
    expect([...new Set(qtyValues)]).toEqual(['2', '0,5']);
    expect(text).toContain('Añadir 2 productos');
    expect(onConfirmPantry).not.toHaveBeenCalled(); // nada se guarda sin confirmar

    act(() => byId(r, 'dictation-confirm').props.onPress());
    expect(onConfirmPantry).toHaveBeenCalledTimes(1);
    const saved = onConfirmPantry.mock.calls[0][0];
    expect(saved.map((p: any) => `${p.quantity} ${p.unit} ${p.name}`)).toEqual(['2 l Leche', '0.5 kg Pollo']);
    expect(saved[1].estimatedExpiration).toBeTruthy();
    expect(saved[0].estimatedExpiration).toBeUndefined();
    expect(onClose).toHaveBeenCalled();
  });

  it('lista de la compra: solo nombres, sin cantidades', async () => {
    const onConfirmShopping = jest.fn();
    const r = mount({ mode: 'shopping', onConfirmShopping });
    await act(async () => {});
    act(() => handlers.onResult('Añade huevos, leche y pan'));
    expect(allText(r)).toContain('Añadir 3 productos');
    expect(allText(r)).not.toContain('Caducidad');
    act(() => byId(r, 'dictation-confirm').props.onPress());
    expect(onConfirmShopping).toHaveBeenCalledWith(['Huevos', 'Leche', 'Pan']);
  });

  it('«Ya he terminado» usa lo oído hasta el momento (motores que solo dan parciales)', async () => {
    const onConfirmShopping = jest.fn();
    const r = mount({ mode: 'shopping', onConfirmShopping });
    await act(async () => {});
    act(() => handlers.onPartial?.('añade pan'));
    act(() => byId(r, 'dictation-done').props.onPress());
    act(() => byId(r, 'dictation-confirm').props.onPress());
    expect(onConfirmShopping).toHaveBeenCalledWith(['Pan']);
  });

  it('si no se entiende nada ofrece reintentar y no guarda nada', async () => {
    const onConfirmPantry = jest.fn();
    const r = mount({ onConfirmPantry });
    await act(async () => {});
    act(() => byId(r, 'dictation-done').props.onPress()); // sin haber dicho nada
    expect(allText(r)).toContain('No te he entendido');
    expect(onConfirmPantry).not.toHaveBeenCalled();

    await act(async () => byId(r, 'dictation-retry').props.onPress());
    expect(start).toHaveBeenCalledTimes(2);
  });

  it('un error del micrófono (permiso denegado) muestra el motivo y permite reintentar', async () => {
    const r = mount();
    await act(async () => {});
    act(() => handlers.onError?.('Permiso de micrófono denegado en ajustes'));
    expect(allText(r)).toContain('No he podido usar el micrófono');
    expect(allText(r)).toContain('Permiso de micrófono denegado');
  });

  it('quitar todos los productos deja el botón sin acción y vuelve a «no te he entendido»', async () => {
    const r = mount({ mode: 'shopping', onConfirmShopping: jest.fn() });
    await act(async () => {});
    act(() => handlers.onResult('pan'));
    const remove = r.root.findAll(n => n.props.accessibilityLabel === 'Quitar Pan' && typeof n.props.onPress === 'function')[0];
    act(() => remove.props.onPress());
    expect(allText(r)).toContain('No te he entendido');
  });

  it('libera el micrófono al desmontarse', async () => {
    const r = mount();
    await act(async () => {});
    act(() => r.unmount());
    expect(VoiceRecognitionService.stopListening).toHaveBeenCalled();
  });
});

describe('VoiceDictationSheet: unidad y cantidad editables', () => {
  const { convertQuantity } = require('../src/components/VoiceDictationSheet');

  it('convierte entre unidades equivalentes y conserva la cantidad en las demás', () => {
    expect(convertQuantity(0.5, 'kg', 'g')).toBe(500);
    expect(convertQuantity(300, 'g', 'kg')).toBe(0.3);
    expect(convertQuantity(2, 'l', 'ml')).toBe(2000);
    expect(convertQuantity(3, 'ud', 'kg')).toBe(3);
    expect(convertQuantity(2, 'kg', 'l')).toBe(2);
  });

  it('se puede cambiar la unidad y escribir la cantidad antes de guardar', async () => {
    const onConfirmPantry = jest.fn();
    const r = mount({ onConfirmPantry });
    await act(async () => {});
    act(() => handlers.onResult('añade arroz'));

    const unit = (u: string) =>
      r.root.findAll(n => /^dictation-unit-.*-/.test(n.props.testID ?? '') && n.props.testID.endsWith(`-${u}`) && typeof n.props.onPress === 'function')[0];
    const qty = () => r.root.findAll(n => /^dictation-qty-/.test(n.props.testID ?? '') && typeof n.props.onChangeText === 'function')[0];

    act(() => unit('kg').props.onPress());
    act(() => qty().props.onChangeText('3'));
    act(() => byId(r, 'dictation-confirm').props.onPress());
    const [saved] = onConfirmPantry.mock.calls[0][0];
    expect(saved.unit).toBe('kg');
    expect(saved.quantity).toBe(3);
  });

  it('al pasar de kg a g convierte la cantidad dictada', async () => {
    const onConfirmPantry = jest.fn();
    const r = mount({ onConfirmPantry });
    await act(async () => {});
    act(() => handlers.onResult('medio kilo de pollo'));
    const gBtn = r.root.findAll(n => (n.props.testID ?? '').endsWith('-g') && /^dictation-unit-/.test(n.props.testID) && typeof n.props.onPress === 'function')[0];
    act(() => gBtn.props.onPress());
    act(() => byId(r, 'dictation-confirm').props.onPress());
    const [saved] = onConfirmPantry.mock.calls[0][0];
    expect(saved.unit).toBe('g');
    expect(saved.quantity).toBe(500);
  });

  it('una cantidad no válida se ignora y se conserva la anterior', async () => {
    const onConfirmPantry = jest.fn();
    const r = mount({ onConfirmPantry });
    await act(async () => {});
    act(() => handlers.onResult('dos litros de leche'));
    const qty = r.root.findAll(n => /^dictation-qty-/.test(n.props.testID ?? '') && typeof n.props.onChangeText === 'function')[0];
    act(() => qty.props.onChangeText('abc'));
    act(() => byId(r, 'dictation-confirm').props.onPress());
    expect(onConfirmPantry.mock.calls[0][0][0].quantity).toBe(2);
  });
});
