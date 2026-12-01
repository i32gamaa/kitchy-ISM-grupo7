/**
 * SpeechSynthesisService - Síntesis de voz (Text-to-Speech) para el Modo Cocina.
 *
 * Usa `react-native-tts` (motor TTS de Android/iOS). El final de la lectura lo notifica el evento nativo
 * `tts-finish` / `tts-cancel` (antes se estimaba con un temporizador por longitud de texto, que cortaba o
 * alargaba el estado "hablando"). Si el módulo nativo no está disponible (tests, emulador sin motor) cae a un
 * temporizador corto para no bloquear la UI.
 */
type DoneCallback = () => void;

const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export class SpeechSynthesisService {
  private static isSpeaking = false;
  private static ttsModule: any = null;
  private static isInitialized = false;
  private static currentText = '';
  private static onDone: DoneCallback | null = null;
  private static fallbackTimer: any = null;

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

  private static init() {
    if (this.isInitialized) return;
    this.isInitialized = true;

    try {
      const mod = require('react-native-tts');
      const Tts = mod?.default ?? mod;
      if (Tts && typeof Tts.speak === 'function') {
        this.ttsModule = Tts;
        // Si el dispositivo no tiene motor TTS instalado, se desactiva y se usa el fallback
        Promise.resolve(Tts.getInitStatus?.())
          .then(() => {
            Tts.setDefaultLanguage?.('es-ES')?.catch?.(() => {});
            Tts.setDefaultRate?.(0.5);
          })
          .catch(() => {
            this.ttsModule = null;
          });
        Tts.addEventListener?.('tts-finish', () => this.finish());
        Tts.addEventListener?.('tts-cancel', () => this.finish());
      }
    } catch {
      this.ttsModule = null;
    }
  }

  /** Lee un texto en voz alta. `onDone` se invoca al terminar o cancelarse la lectura. */
  static speak(text: string, onDone?: DoneCallback) {
    this.init();
    if (!text || text.trim() === '') return;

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
