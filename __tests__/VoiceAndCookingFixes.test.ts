import Voice from '@react-native-voice/voice';
import { VoiceRecognitionService } from '../src/services/voiceRecognitionService';
import { PermissionsManager } from '../src/services/permissions';
import { RecipeService } from '../src/services/recipeService';
import { ApiService } from '../src/services/api';

describe('VoiceRecognitionService: un comando por frase', () => {
  beforeEach(async () => {
    jest.spyOn(PermissionsManager, 'requestAudioPermission').mockResolvedValue(true);
    await VoiceRecognitionService.destroy();
  });
  afterEach(async () => {
    await VoiceRecognitionService.destroy();
    jest.restoreAllMocks();
  });

  test('los resultados parciales NO ejecutan el comando; solo informan', async () => {
    const onResult = jest.fn();
    const onPartial = jest.fn();
    await VoiceRecognitionService.startListening(onResult, undefined, undefined, onPartial);

    (Voice as any).onSpeechPartialResults({ value: ['pasa'] });
    (Voice as any).onSpeechPartialResults({ value: ['pasa al siguiente'] });

    expect(onResult).not.toHaveBeenCalled();
    expect(onPartial).toHaveBeenCalledTimes(2);
  });

  test('el resultado final se entrega una vez y un duplicado inmediato se descarta', async () => {
    const onResult = jest.fn();
    await VoiceRecognitionService.startListening(onResult);

    (Voice as any).onSpeechResults({ value: ['Pasa al siguiente paso'] });
    (Voice as any).onSpeechResults({ value: ['pasa al siguiente paso'] });

    expect(onResult).toHaveBeenCalledTimes(1);
    expect(onResult).toHaveBeenCalledWith('Pasa al siguiente paso');
  });

  test('una frase distinta sí se entrega', async () => {
    const onResult = jest.fn();
    await VoiceRecognitionService.startListening(onResult);

    (Voice as any).onSpeechResults({ value: ['siguiente paso'] });
    (Voice as any).onSpeechResults({ value: ['repite el paso'] });

    expect(onResult).toHaveBeenCalledTimes(2);
  });

  test('el mismo comando pasada la ventana de duplicados vuelve a entregarse', async () => {
    const onResult = jest.fn();
    await VoiceRecognitionService.startListening(onResult);
    const now = jest.spyOn(Date, 'now');

    now.mockReturnValue(1_000);
    (Voice as any).onSpeechResults({ value: ['siguiente'] });
    now.mockReturnValue(1_000 + VoiceRecognitionService.DUPLICATE_WINDOW_MS + 1);
    (Voice as any).onSpeechResults({ value: ['siguiente'] });

    expect(onResult).toHaveBeenCalledTimes(2);
  });
});

describe('RecipeService.completeCooking: nunca inventa un resultado', () => {
  afterEach(() => jest.restoreAllMocks());

  test('sin servidor devuelve null (la pantalla avisa y no descuenta nada)', async () => {
    jest.spyOn(ApiService, 'post').mockRejectedValue(new Error('Network request failed'));
    expect(await RecipeService.completeCooking('r1', 'h1', 1)).toBeNull();
  });

  test('con servidor devuelve el resultado real', async () => {
    const real = {
      recipeId: 'r1',
      recipeTitle: 'Tortilla',
      itemsDeductedCount: 1,
      deductedItemsSummary: ['-2 ud de Huevos'],
      chatNotificationMessage: 'x',
    };
    jest.spyOn(ApiService, 'post').mockResolvedValue(real as any);
    expect(await RecipeService.completeCooking('r1', 'h1', 1)).toEqual(real);
  });
});
