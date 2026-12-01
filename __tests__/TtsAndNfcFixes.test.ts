import NfcManager from 'react-native-nfc-manager';
import Tts from 'react-native-tts';
import { SpeechSynthesisService } from '../src/services/speechSynthesisService';
import { NfcService } from '../src/services/nfcService';

const ttsHandlers = () => {
  const calls = (Tts.addEventListener as jest.Mock).mock.calls;
  const find = (name: string) => calls.find((c) => c[0] === name)?.[1] as () => void;
  return { finish: find('tts-finish'), cancel: find('tts-cancel') };
};

describe('SpeechSynthesisService con react-native-tts', () => {
  test('habla con el motor nativo y avisa al terminar con el evento tts-finish', () => {
    const done = jest.fn();
    SpeechSynthesisService.speak('Pica la cebolla en dados', done);

    expect(Tts.speak).toHaveBeenCalledWith('Pica la cebolla en dados');
    expect(SpeechSynthesisService.getStatus()).toBe(true);
    expect(done).not.toHaveBeenCalled();

    ttsHandlers().finish();

    expect(done).toHaveBeenCalledTimes(1);
    expect(SpeechSynthesisService.getStatus()).toBe(false);
  });

  test('stop() cancela y avisa una sola vez', () => {
    const done = jest.fn();
    SpeechSynthesisService.speak('Remueve la salsa despacio', done);
    SpeechSynthesisService.stop();
    ttsHandlers().cancel();

    expect(Tts.stop).toHaveBeenCalled();
    expect(done).toHaveBeenCalledTimes(1);
  });

  test('isEcho: reconoce su propia voz pero no un comando del usuario', () => {
    SpeechSynthesisService.speak('Pica la cebolla en dados pequeños y sofríe cinco minutos');

    expect(SpeechSynthesisService.isEcho('cebolla en dados pequeños')).toBe(true);
    expect(SpeechSynthesisService.isEcho('siguiente paso')).toBe(false);

    SpeechSynthesisService.stop();
    expect(SpeechSynthesisService.isEcho('cebolla en dados pequeños')).toBe(false);
  });
});

describe('NfcService', () => {
  const HOUSE = 'c1111111-1111-1111-1111-111111111111';
  const parsed = (houseId?: string) =>
    ({ tagId: 't', action: 'shopping-list', targetTab: 'list', houseId, rawText: 'x', isVirgin: false } as any);

  test('handleRedirection NO activa un hogar al que el usuario no pertenece', () => {
    const dispatch = jest.fn();
    NfcService.handleRedirection(parsed('otro-hogar-ajeno'), dispatch, [{ id: HOUSE } as any]);

    const types = dispatch.mock.calls.map((c) => c[0].type);
    expect(types).not.toContain('auth/setActiveHouse');
    expect(types).toContain('hardware/setCurrentTab'); // sí navega a la lista
  });

  test('handleRedirection activa el hogar si pertenece al usuario', () => {
    const dispatch = jest.fn();
    NfcService.handleRedirection(parsed(HOUSE), dispatch, [{ id: HOUSE } as any]);

    expect(dispatch.mock.calls.map((c) => c[0].type)).toContain('auth/setActiveHouse');
  });

  test('setupForegroundListener registra DiscoverTag + registerTagEvent y entrega la etiqueta', async () => {
    const onTag = jest.fn();
    const cleanup = NfcService.setupForegroundListener(onTag);
    await new Promise<void>((r) => setTimeout(() => r(), 0));

    expect(NfcManager.registerTagEvent).toHaveBeenCalled();
    const call = (NfcManager.setEventListener as jest.Mock).mock.calls.find((c) => c[0] === 'DiscoverTag');
    expect(call).toBeTruthy();

    call![1]({ id: 'abc', ndefMessage: [] });
    call![1]({ id: 'abc', ndefMessage: [] }); // duplicado inmediato
    expect(onTag).toHaveBeenCalledTimes(1);

    cleanup();
    expect(NfcManager.unregisterTagEvent).toHaveBeenCalled();
  });
});
