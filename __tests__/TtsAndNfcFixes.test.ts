import NfcManager from 'react-native-nfc-manager';
import Tts from 'react-native-tts';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  SpeechSynthesisService,
  pickBestSpanishVoice,
  ASSISTANT_VOICE_KEY,
} from '../src/services/speechSynthesisService';
import { NfcService } from '../src/services/nfcService';

const ttsHandlers = () => {
  const calls = (Tts.addEventListener as jest.Mock).mock.calls;
  const find = (name: string) =>
    calls.find(c => c[0] === name)?.[1] as () => void;
  return { finish: find('tts-finish'), cancel: find('tts-cancel') };
};

describe('SpeechSynthesisService con react-native-tts', () => {
  const flush = () => new Promise<void>(r => setTimeout(() => r(), 0));

  test('habla con el motor nativo y avisa al terminar con el evento tts-finish', async () => {
    const done = jest.fn();
    SpeechSynthesisService.speak('Pica la cebolla en dados', done);
    await flush(); // la primera lectura espera a configurar motor y voz

    expect(Tts.speak).toHaveBeenCalledWith('Pica la cebolla en dados');
    expect(SpeechSynthesisService.getStatus()).toBe(true);
    expect(done).not.toHaveBeenCalled();

    ttsHandlers().finish();

    expect(done).toHaveBeenCalledTimes(1);
    expect(SpeechSynthesisService.getStatus()).toBe(false);
  });

  test('stop() cancela y avisa una sola vez', async () => {
    const done = jest.fn();
    SpeechSynthesisService.speak('Remueve la salsa despacio', done);
    await flush();
    SpeechSynthesisService.stop();
    ttsHandlers().cancel();

    expect(Tts.stop).toHaveBeenCalled();
    expect(done).toHaveBeenCalledTimes(1);
  });

  test('isEcho: reconoce su propia voz pero no un comando del usuario', async () => {
    SpeechSynthesisService.speak(
      'Pica la cebolla en dados pequeños y sofríe cinco minutos',
    );
    await flush();

    expect(SpeechSynthesisService.isEcho('cebolla en dados pequeños')).toBe(
      true,
    );
    expect(SpeechSynthesisService.isEcho('siguiente paso')).toBe(false);

    SpeechSynthesisService.stop();
    expect(SpeechSynthesisService.isEcho('cebolla en dados pequeños')).toBe(
      false,
    );
  });
});

describe('Asistente silenciado: el usuario decide si Kitchy habla', () => {
  const flush = () => new Promise<void>(r => setTimeout(() => r(), 0));

  beforeEach(async () => {
    await AsyncStorage.clear();
    await SpeechSynthesisService.setEnabled(true);
    (Tts.speak as jest.Mock).mockClear();
  });
  afterAll(async () => {
    await SpeechSynthesisService.setEnabled(true);
  });

  test('silenciado no lee nada, pero avisa a onDone al instante (la interfaz no se queda "hablando")', async () => {
    await SpeechSynthesisService.setEnabled(false);
    const done = jest.fn();

    SpeechSynthesisService.speak('Pica la cebolla', done);
    await flush();

    expect(Tts.speak).not.toHaveBeenCalled();
    expect(done).toHaveBeenCalledTimes(1);
    expect(SpeechSynthesisService.getStatus()).toBe(false);
  });

  test('«repite el paso» (force) sí lee aunque esté silenciado', async () => {
    await SpeechSynthesisService.setEnabled(false);

    SpeechSynthesisService.speak('Pica la cebolla', undefined, { force: true });
    await flush();

    expect(Tts.speak).toHaveBeenCalledWith('Pica la cebolla');
  });

  test('silenciar corta la lectura en curso', async () => {
    SpeechSynthesisService.speak('Un texto largo de un paso de cocina');
    await flush();
    (Tts.stop as jest.Mock).mockClear();

    await SpeechSynthesisService.setEnabled(false);

    expect(Tts.stop).toHaveBeenCalled();
    expect(SpeechSynthesisService.getStatus()).toBe(false);
  });

  test('la preferencia se guarda y se recupera', async () => {
    await SpeechSynthesisService.setEnabled(false);
    expect(await AsyncStorage.getItem(ASSISTANT_VOICE_KEY)).toBe('false');

    // Simula un arranque nuevo: el valor en memoria vuelve a activado y se carga lo guardado
    (SpeechSynthesisService as any).enabled = true;
    expect(await SpeechSynthesisService.loadPreference()).toBe(false);
    expect(SpeechSynthesisService.isEnabled()).toBe(false);
  });

  test('la interfaz recibe los cambios y puede darse de baja', async () => {
    const listener = jest.fn();
    const off = SpeechSynthesisService.subscribe(listener);

    await SpeechSynthesisService.setEnabled(false);
    expect(listener).toHaveBeenCalledWith(false);

    off();
    listener.mockClear();
    await SpeechSynthesisService.setEnabled(true);
    expect(listener).not.toHaveBeenCalled();
  });
});

describe('Asistente silenciado y app reiniciada: no debe hablar', () => {
  test('con la preferencia guardada en "silenciado", la primera lectura tras abrir NO habla', async () => {
    const flushAll = async () => {
      await new Promise<void>(r => setTimeout(() => r(), 0));
      await new Promise<void>(r => setTimeout(() => r(), 0));
    };
    await AsyncStorage.setItem(ASSISTANT_VOICE_KEY, 'false');
    // Arranque en frío simulado: en memoria vuelve el valor por defecto (hablar) y aún no se ha leído lo guardado
    (SpeechSynthesisService as any).enabled = true;
    (SpeechSynthesisService as any).prefLoaded = false;
    (Tts.speak as jest.Mock).mockClear();
    const done = jest.fn();

    SpeechSynthesisService.speak('Corta el pollo', done);
    await flushAll();

    expect(Tts.speak).not.toHaveBeenCalled();
    expect(done).toHaveBeenCalled();
    expect(SpeechSynthesisService.isEnabled()).toBe(false);

    await SpeechSynthesisService.setEnabled(true);
  });
});

describe('pickBestSpanishVoice: voz más natural', () => {
  const v = (
    id: string,
    language: string,
    quality: number,
    net = false,
    notInstalled = false,
  ) => ({
    id,
    language,
    quality,
    networkConnectionRequired: net,
    notInstalled,
  });

  test('prefiere es-ES de mayor calidad (neuronal) sobre la básica', () => {
    const best = pickBestSpanishVoice([
      v('es-es-x-basic-local', 'es-ES', 300),
      v('es-es-x-neural-network', 'es-ES', 500, true),
      v('en-us-x-sfg-local', 'en-US', 500),
    ]);
    expect(best?.id).toBe('es-es-x-neural-network');
  });

  test('ignora las voces no instaladas y los idiomas que no son español', () => {
    const best = pickBestSpanishVoice([
      v('es-es-x-hd', 'es-ES', 500, false, true),
      v('fr-fr', 'fr-FR', 500),
      v('es-es-x-ok', 'es-ES', 300),
    ]);
    expect(best?.id).toBe('es-es-x-ok');
  });

  test('a igual calidad prefiere la que no necesita internet y acepta es-MX si no hay es-ES', () => {
    expect(
      pickBestSpanishVoice([
        v('a', 'es-ES', 400, true),
        v('b', 'es-ES', 400, false),
      ])?.id,
    ).toBe('b');
    expect(pickBestSpanishVoice([v('mx', 'es-MX', 400)])?.id).toBe('mx');
  });

  test('sin voces en español devuelve null', () => {
    expect(pickBestSpanishVoice([v('en', 'en-US', 400)])).toBeNull();
    expect(pickBestSpanishVoice(undefined)).toBeNull();
  });
});

describe('NfcService', () => {
  const HOUSE = 'c1111111-1111-1111-1111-111111111111';
  const parsed = (houseId?: string) =>
    ({
      tagId: 't',
      action: 'shopping-list',
      targetTab: 'list',
      houseId,
      rawText: 'x',
      isVirgin: false,
    } as any);

  test('handleRedirection NO activa un hogar al que el usuario no pertenece', () => {
    const dispatch = jest.fn();
    NfcService.handleRedirection(parsed('otro-hogar-ajeno'), dispatch, [
      { id: HOUSE } as any,
    ]);

    const types = dispatch.mock.calls.map(c => c[0].type);
    expect(types).not.toContain('auth/setActiveHouse');
    expect(types).toContain('hardware/setCurrentTab'); // sí navega a la lista
  });

  test('handleRedirection activa el hogar si pertenece al usuario', () => {
    const dispatch = jest.fn();
    NfcService.handleRedirection(parsed(HOUSE), dispatch, [
      { id: HOUSE } as any,
    ]);

    expect(dispatch.mock.calls.map(c => c[0].type)).toContain(
      'auth/setActiveHouse',
    );
  });

  test('setupForegroundListener registra DiscoverTag + registerTagEvent y entrega la etiqueta', async () => {
    const onTag = jest.fn();
    const cleanup = NfcService.setupForegroundListener(onTag);
    await new Promise<void>(r => setTimeout(() => r(), 0));

    expect(NfcManager.registerTagEvent).toHaveBeenCalled();
    const call = (NfcManager.setEventListener as jest.Mock).mock.calls.find(
      c => c[0] === 'DiscoverTag',
    );
    expect(call).toBeTruthy();

    call![1]({ id: 'abc', ndefMessage: [] });
    call![1]({ id: 'abc', ndefMessage: [] }); // duplicado inmediato
    expect(onTag).toHaveBeenCalledTimes(1);

    cleanup();
    expect(NfcManager.unregisterTagEvent).toHaveBeenCalled();
  });
});
