import Voice from '@react-native-voice/voice';
import { VoiceRecognitionService } from '../src/services/voiceRecognitionService';
import { PermissionsManager } from '../src/services/permissions';
import { RecipeService } from '../src/services/recipeService';
import { ApiService } from '../src/services/api';

describe('VoiceRecognitionService: un comando por frase', () => {
  beforeEach(async () => {
    jest
      .spyOn(PermissionsManager, 'requestAudioPermission')
      .mockResolvedValue(true);
    await VoiceRecognitionService.destroy();
  });
  afterEach(async () => {
    await VoiceRecognitionService.destroy();
    jest.restoreAllMocks();
  });

  test('los resultados parciales NO ejecutan el comando; solo informan', async () => {
    const onResult = jest.fn();
    const onPartial = jest.fn();
    await VoiceRecognitionService.startListening(
      onResult,
      undefined,
      undefined,
      onPartial,
    );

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
    now.mockReturnValue(
      1_000 + VoiceRecognitionService.DUPLICATE_WINDOW_MS + 1,
    );
    (Voice as any).onSpeechResults({ value: ['siguiente'] });

    expect(onResult).toHaveBeenCalledTimes(2);
  });
});

describe('VoiceRecognitionService: reconocedores que solo entregan texto en los parciales (Xiaomi)', () => {
  beforeEach(async () => {
    jest.useFakeTimers();
    jest
      .spyOn(PermissionsManager, 'requestAudioPermission')
      .mockResolvedValue(true);
    await VoiceRecognitionService.destroy();
  });
  afterEach(async () => {
    await VoiceRecognitionService.destroy();
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test('final VACÍO: se usa el último parcial como resultado (una sola vez)', async () => {
    const onResult = jest.fn();
    await VoiceRecognitionService.startListening(onResult);

    (Voice as any).onSpeechPartialResults({ value: ['pasa'] });
    (Voice as any).onSpeechPartialResults({
      value: ['pasa al siguiente paso'],
    });
    expect(onResult).not.toHaveBeenCalled(); // los parciales no ejecutan nada por sí solos

    (Voice as any).onSpeechResults({ value: [] }); // final sin texto, como el de MIUI
    expect(onResult).toHaveBeenCalledTimes(1);
    expect(onResult).toHaveBeenCalledWith('pasa al siguiente paso');

    jest.advanceTimersByTime(VoiceRecognitionService.PARTIAL_SETTLE_MS + 50);
    expect(onResult).toHaveBeenCalledTimes(1); // el temporizador no lo repite
  });

  test('si nunca llega un final, el parcial estable se da por final tras el silencio', async () => {
    const onResult = jest.fn();
    await VoiceRecognitionService.startListening(onResult);

    (Voice as any).onSpeechPartialResults({ value: ['siguiente paso'] });
    jest.advanceTimersByTime(VoiceRecognitionService.PARTIAL_SETTLE_MS - 100);
    expect(onResult).not.toHaveBeenCalled(); // aún podría seguir hablando

    jest.advanceTimersByTime(200);
    expect(onResult).toHaveBeenCalledTimes(1);
    expect(onResult).toHaveBeenCalledWith('siguiente paso');
  });

  test('un parcial que cambia reinicia la espera (no ejecuta frases a medias)', async () => {
    const onResult = jest.fn();
    await VoiceRecognitionService.startListening(onResult);

    (Voice as any).onSpeechPartialResults({ value: ['pasa'] });
    jest.advanceTimersByTime(800);
    (Voice as any).onSpeechPartialResults({ value: ['pasa al paso 3'] });
    jest.advanceTimersByTime(800);
    expect(onResult).not.toHaveBeenCalled();

    jest.advanceTimersByTime(500);
    expect(onResult).toHaveBeenCalledTimes(1);
    expect(onResult).toHaveBeenCalledWith('pasa al paso 3');
  });

  test('un final con texto tras el parcial no duplica el comando', async () => {
    const onResult = jest.fn();
    await VoiceRecognitionService.startListening(onResult);

    (Voice as any).onSpeechPartialResults({ value: ['repite el paso'] });
    jest.advanceTimersByTime(VoiceRecognitionService.PARTIAL_SETTLE_MS + 10);
    (Voice as any).onSpeechResults({ value: ['Repite el paso'] });

    expect(onResult).toHaveBeenCalledTimes(1);
  });
});

describe('VoiceRecognitionService: errores benignos y reinicio sin perder la orden', () => {
  beforeEach(async () => {
    jest.useFakeTimers();
    jest
      .spyOn(PermissionsManager, 'requestAudioPermission')
      .mockResolvedValue(true);
    await VoiceRecognitionService.destroy();
    (Voice.start as jest.Mock).mockClear();
  });
  afterEach(async () => {
    await VoiceRecognitionService.destroy();
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test('"7/No match" NUNCA se muestra como error, ni siquiera al parar el micrófono', async () => {
    const onError = jest.fn();
    await VoiceRecognitionService.startListening(jest.fn(), onError);

    (Voice as any).onSpeechError({
      error: { code: '7', message: '7/No match' },
    });
    expect(onError).not.toHaveBeenCalled();

    await VoiceRecognitionService.stopListening(); // el usuario apaga el micrófono
    (Voice as any).onSpeechError({
      error: { code: '7', message: '7/No match' },
    });
    expect(onError).not.toHaveBeenCalled();
  });

  test('un error real (permiso) sigue avisando', async () => {
    const onError = jest.fn();
    await VoiceRecognitionService.startListening(jest.fn(), onError);

    (Voice as any).onSpeechError({
      error: { code: '9', message: '9/Insufficient permissions' },
    });

    expect(onError).toHaveBeenCalledWith(
      'Permiso de micrófono denegado en ajustes',
    );
  });

  test('al terminar la frase NO se reinicia al instante: el resultado puede llegar después', async () => {
    const onResult = jest.fn();
    await VoiceRecognitionService.startListening(onResult);
    (Voice.start as jest.Mock).mockClear();

    (Voice as any).onSpeechEnd();
    jest.advanceTimersByTime(600); // antes se reiniciaba a los 250 ms y cancelaba el resultado
    expect(Voice.start).not.toHaveBeenCalled();

    // el resultado llega tarde (Xiaomi): se entrega igualmente
    (Voice as any).onSpeechResults({ value: ['repite el paso'] });
    expect(onResult).toHaveBeenCalledWith('repite el paso');
  });

  test('entregado el resultado, la escucha se rearma enseguida', async () => {
    await VoiceRecognitionService.startListening(jest.fn());
    (Voice.start as jest.Mock).mockClear();

    (Voice as any).onSpeechResults({ value: ['siguiente paso'] });
    await jest.advanceTimersByTimeAsync(400);

    expect(Voice.start).toHaveBeenCalledTimes(1);
  });

  test('si no llega nada, se rearma pasado el tiempo de espera', async () => {
    await VoiceRecognitionService.startListening(jest.fn());
    (Voice.start as jest.Mock).mockClear();

    (Voice as any).onSpeechEnd();
    await jest.advanceTimersByTimeAsync(
      VoiceRecognitionService.RESTART_AFTER_SPEECH_END_MS + 100,
    );

    expect(Voice.start).toHaveBeenCalledTimes(1);
  });
});

describe('RecipeService.completeCooking: nunca inventa un resultado', () => {
  const originalFetch = (globalThis as any).fetch;
  afterEach(() => {
    (globalThis as any).fetch = originalFetch;
    jest.restoreAllMocks();
  });

  // Receta creada en el móvil: su id local NO es un GUID, así que se envían sus ingredientes
  const localRecipe = {
    id: 'recipe-custom-1733000000000',
    title: 'Tortilla Prueba1',
    ingredients: [
      { name: 'Huevos', quantity: 2, unit: 'ud' },
      { name: 'Pechuga de pollo', quantity: 300, unit: 'g' },
    ],
  } as any;

  beforeEach(() => {
    jest
      .spyOn(ApiService, 'getAuthHeader')
      .mockResolvedValue({ 'Content-Type': 'application/json' } as any);
  });

  test('sin servidor lanza CookingError de red (no inventa nada)', async () => {
    (globalThis as any).fetch = jest
      .fn()
      .mockRejectedValue(new Error('Network request failed'));
    await expect(
      RecipeService.completeCooking(localRecipe, 'h1', 1),
    ).rejects.toMatchObject({ kind: 'network' });
  });

  test('si el servidor rechaza la receta se distingue de la falta de conexión', async () => {
    (globalThis as any).fetch = jest
      .fn()
      .mockResolvedValue({ ok: false, status: 400, json: async () => ({}) });
    await expect(
      RecipeService.completeCooking(localRecipe, 'h1', 1),
    ).rejects.toMatchObject({ kind: 'server', status: 400 });
  });

  test('sesión sin acceso al hogar -> forbidden', async () => {
    (globalThis as any).fetch = jest
      .fn()
      .mockResolvedValue({ ok: false, status: 403, json: async () => ({}) });
    await expect(
      RecipeService.completeCooking(localRecipe, 'h1', 1),
    ).rejects.toMatchObject({ kind: 'forbidden' });
  });

  test('envía los ingredientes de la receta (el servidor puede no tenerla) y devuelve el resultado real', async () => {
    const real = {
      recipeId: 'x',
      recipeTitle: 'Tortilla Prueba1',
      itemsDeductedCount: 1,
      deductedItemsSummary: ['-1 ud de Huevos'],
      chatNotificationMessage: 'x',
    };
    const fetchMock = jest
      .fn()
      .mockResolvedValue({ ok: true, status: 200, json: async () => real });
    (globalThis as any).fetch = fetchMock;

    expect(await RecipeService.completeCooking(localRecipe, 'h1', 0.5)).toEqual(
      real,
    );

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain('/api/recipes/cook?houseId=h1');
    const body = JSON.parse(init.body);
    expect(body.servingsMultiplier).toBe(0.5);
    expect(body.ingredients).toEqual([
      { name: 'Huevos', quantity: 2, unit: 'ud' },
      { name: 'Pechuga de pollo', quantity: 300, unit: 'g' },
    ]);
  });
});
