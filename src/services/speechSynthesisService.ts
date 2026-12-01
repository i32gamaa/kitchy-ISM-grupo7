/**
 * SpeechSynthesisService - Síntesis de voz (Text-to-Speech) para el Modo Cocina.
 *
 * Usa `react-native-tts` (motor TTS de Android/iOS). El final de la lectura lo notifica el evento nativo
 * `tts-finish` / `tts-cancel` (antes se estimaba con un temporizador por longitud de texto, que cortaba o
 * alargaba el estado "hablando"). Si el módulo nativo no está disponible (tests, emulador sin motor) cae a un
 * temporizador corto para no bloquear la UI.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

type DoneCallback = () => void;

/** Preferencia persistida: ¿el asistente lee los pasos en voz alta? (por defecto sí) */
export const ASSISTANT_VOICE_KEY = '@kitchy_assistant_voice_enabled';

const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export interface TtsVoice {
  id: string;
  name?: string;
  language?: string;
  quality?: number;
  latency?: number;
  networkConnectionRequired?: boolean;
  notInstalled?: boolean;
}

/**
 * Elige la voz en español más natural entre las instaladas: prioriza es-ES, después la calidad declarada por el
 * motor (las voces neuronales de Google tienen la más alta) y, a igualdad, las que no necesitan internet.
 */
export function pickBestSpanishVoice(
  voices: TtsVoice[] | null | undefined,
): TtsVoice | null {
  const candidates = (voices || []).filter(
    v =>
      !!v && !!v.id && !v.notInstalled && /^es([-_]|$)/i.test(v.language || ''),
  );
  if (candidates.length === 0) return null;
  const score = (v: TtsVoice) =>
    (/^es[-_]ES$/i.test(v.language || '') ? 1000 : 0) +
    (v.quality ?? 0) +
    (v.networkConnectionRequired ? 0 : 1);
  return [...candidates].sort((a, b) => score(b) - score(a))[0];
}

export class SpeechSynthesisService {
  private static isSpeaking = false;
  private static ttsModule: any = null;
  private static isInitialized = false;
  private static currentText = '';
  private static onDone: DoneCallback | null = null;
  private static fallbackTimer: any = null;
  private static enabled = true;
  private static prefLoaded = false;
  private static listeners = new Set<(enabled: boolean) => void>();
  private static ready: Promise<void> | null = null;
  private static isReady = false;

  private static finish() {
    this.isSpeaking = false;
    if (this.fallbackTimer) {
      clearTimeout(this.fallbackTimer);
      this.fallbackTimer = null;
    }
    const cb = this.onDone;
    this.onDone = null;
    if (cb) cb();
  }

  /**
   * Prepara el motor: usa el de Google si está instalado (sus voces son mucho más naturales que las de fabricante,
   * p. ej. Xiaomi), fija español de España y elige la mejor voz disponible. Todo es opcional: si algo falla se
   * mantiene la voz por defecto del dispositivo.
   */
  private static async configure(Tts: any): Promise<void> {
    await Tts.getInitStatus?.();

    try {
      const engines = await Tts.engines?.();
      if (
        Array.isArray(engines) &&
        engines.some((e: any) => e?.name === 'com.google.android.tts')
      ) {
        await Tts.setDefaultEngine?.('com.google.android.tts');
        await Tts.getInitStatus?.();
      }
    } catch {
      // motor por defecto
    }

    try {
      await Tts.setDefaultLanguage?.('es-ES');
    } catch {
      // idioma por defecto
    }

    try {
      const best = pickBestSpanishVoice(await Tts.voices?.());
      if (best) await Tts.setDefaultVoice?.(best.id);
    } catch {
      // voz por defecto
    }

    try {
      Tts.setDefaultRate?.(0.5);
      Tts.setDefaultPitch?.(1.0);
    } catch {
      // ajustes por defecto
    }
  }

  private static init() {
    if (this.isInitialized) return;
    this.isInitialized = true;

    try {
      const mod = require('react-native-tts');
      const Tts = mod?.default ?? mod;
      if (Tts && typeof Tts.speak === 'function') {
        this.ttsModule = Tts;
        // Si el dispositivo no tiene motor TTS instalado, se desactiva y se usa el fallback
        this.ready = this.configure(Tts)
          .catch(() => {
            this.ttsModule = null;
          })
          .then(() => {
            this.isReady = true;
          });
        Tts.addEventListener?.('tts-finish', () => this.finish());
        Tts.addEventListener?.('tts-cancel', () => this.finish());
      }
    } catch {
      this.ttsModule = null;
    }
  }

  /** ¿Está activada la lectura automática de los pasos? */
  static isEnabled(): boolean {
    return this.enabled;
  }

  /** Activa o silencia al asistente y guarda la preferencia. Al silenciar corta la lectura en curso. */
  static async setEnabled(enabled: boolean): Promise<void> {
    this.enabled = enabled;
    this.prefLoaded = true; // elección explícita: manda sobre lo guardado
    if (!enabled) this.stop();
    this.listeners.forEach(l => l(enabled));
    try {
      await AsyncStorage.setItem(
        ASSISTANT_VOICE_KEY,
        enabled ? 'true' : 'false',
      );
    } catch {
      // la preferencia solo vale para esta sesión
    }
  }

  /** Carga la preferencia guardada (llamar al abrir la pantalla). */
  static async loadPreference(): Promise<boolean> {
    try {
      const stored = await AsyncStorage.getItem(ASSISTANT_VOICE_KEY);
      if (stored !== null) {
        this.enabled = stored !== 'false';
        this.listeners.forEach(l => l(this.enabled));
      }
    } catch {
      // se mantiene el valor actual
    } finally {
      this.prefLoaded = true;
    }
    return this.enabled;
  }

  /** Avisa de los cambios de la preferencia (para la interfaz). Devuelve la función de baja. */
  static subscribe(listener: (enabled: boolean) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Lee un texto en voz alta. `onDone` se invoca al terminar o cancelarse la lectura.
   * Si el asistente está silenciado no se lee nada (y `onDone` se invoca al instante), salvo con `force`
   * (cuando el usuario lo pide explícitamente, p. ej. «repite el paso»).
   */
  static speak(
    text: string,
    onDone?: DoneCallback,
    options: { force?: boolean } = {},
  ) {
    this.init();
    if (!text || text.trim() === '') return;

    // La preferencia guardada puede no haberse leído aún (la primera lectura ocurre al abrir la pantalla): se
    // espera a conocerla en lugar de hablar con el valor por defecto y contradecir lo que el usuario eligió.
    if (!this.prefLoaded) {
      this.loadPreference().then(() => this.speak(text, onDone, options));
      return;
    }

    if (!this.enabled && !options.force) {
      if (onDone) onDone();
      return;
    }

    // Una lectura nueva sustituye a la anterior (y avisa a su callback)
    if (this.isSpeaking) {
      try {
        this.ttsModule?.stop?.();
      } catch {
        // ignorar
      }
      this.finish();
    }

    this.isSpeaking = true;
    this.currentText = text;
    this.onDone = onDone ?? null;

    if (this.ready && !this.isReady) {
      // Primera lectura: se espera a que el motor y la voz estén configurados
      const pending = text;
      this.ready.then(() => {
        if (this.isSpeaking && this.currentText === pending)
          this.startSpeaking(pending);
      });
      return;
    }

    this.startSpeaking(text);
  }

  private static startSpeaking(text: string) {
    if (this.ttsModule) {
      try {
        const result = this.ttsModule.speak(text);
        // En Android `speak` devuelve una promesa que falla si no hay motor: pasar a fallback
        Promise.resolve(result).catch(() => this.startFallbackTimer(500));
        return;
      } catch {
        this.ttsModule = null;
      }
    }

    this.startFallbackTimer(500);
  }

  private static startFallbackTimer(ms: number) {
    if (this.fallbackTimer) clearTimeout(this.fallbackTimer);
    this.fallbackTimer = setTimeout(() => this.finish(), ms);
  }

  /** Detiene la lectura actual. */
  static stop() {
    const wasSpeaking = this.isSpeaking;
    try {
      this.ttsModule?.stop?.();
    } catch {
      // ignorar
    }
    if (wasSpeaking) this.finish();
    this.isSpeaking = false;
  }

  static getStatus(): boolean {
    return this.isSpeaking;
  }

  /**
   * ¿El texto reconocido es la propia voz de Kitchy (eco del altavoz en el micrófono)?
   * Solo es eco si estamos hablando y la transcripción está contenida en lo que se está leyendo; así un
   * comando real del usuario ("siguiente paso") sigue pudiendo interrumpir la lectura.
   */
  static isEcho(transcript: string): boolean {
    if (!this.isSpeaking || !this.currentText) return false;
    const t = normalize(transcript);
    if (t.length < 4) return false;
    return normalize(this.currentText).includes(t);
  }
}
