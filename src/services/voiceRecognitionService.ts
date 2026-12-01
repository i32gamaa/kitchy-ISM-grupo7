import Voice, {
  SpeechResultsEvent,
  SpeechErrorEvent,
} from '@react-native-voice/voice';
import { Platform } from 'react-native';
import { PermissionsManager } from './permissions';

export type VoiceResultCallback = (text: string) => void;
export type VoiceErrorCallback = (error: string) => void;
export type VoiceEndCallback = () => void;

/**
 * VoiceRecognitionService - Integración Hardware de Reconocimiento de Voz Nativo Real (Speech-to-Text).
 *
 * Cumplimiento Arquitectónico y Resiliencia en Dispositivos Reales (Tablets & Móviles Android/iOS):
 * 1. Hardware Sensor: Utiliza el motor nativo de SpeechRecognizer de Android / iOS.
 * 2. Auto-Rearm / Keep-Alive: En Android, SpeechRecognizer finaliza por inactividad (error 6/7)
 *    o tras cada frase dictada. El servicio mantiene activo el micrófono de forma continua
 *    reiniciando la escucha de forma transparente sin que la UI se apague.
 * 3. Filtrado de Errores Transitorios: Ignora timeouts por silencio ambiental y sólo
 *    aborta ante errores fatales de permisos o falta de motor de síntesis.
 * 4. Cero Memory Leaks: Limpia temporizadores y cancela la escucha al salir.
 */
export class VoiceRecognitionService {
  private static isListening: boolean = false;
  private static shouldKeepListening: boolean = false;
  private static isRecognizing: boolean = false;
  private static restartTimer: any = null;
  private static onResultHandler: VoiceResultCallback | null = null;
  private static onPartialHandler: VoiceResultCallback | null = null;
  private static lastFinal: { text: string; at: number } | null = null;
  /** Ventana en la que un mismo resultado final se considera duplicado (Android lo emite a veces dos veces). */
  static readonly DUPLICATE_WINDOW_MS = 1500;
  /**
   * Silencio tras el último resultado parcial a partir del cual el parcial se da por final. Algunos reconocedores
   * (SODA de Xiaomi/MIUI) entregan el texto solo en los parciales y un resultado final VACÍO.
   */
  static readonly PARTIAL_SETTLE_MS = 1200;
  /** Espera tras el fin de la frase antes de reiniciar la escucha (el resultado puede tardar en llegar). */
  static readonly RESTART_AFTER_SPEECH_END_MS = 1500;
  private static lastPartial: string | null = null;
  private static partialTimer: any = null;
  private static onErrorHandler: VoiceErrorCallback | null = null;
  private static onEndHandler: VoiceEndCallback | null = null;
  private static isInitialized: boolean = false;

  private static getVoiceOptions() {
    if (Platform.OS === 'android') {
      return {
        EXTRA_LANGUAGE_MODEL: 'LANGUAGE_MODEL_FREE_FORM',
        EXTRA_MAX_RESULTS: 5,
        EXTRA_PARTIAL_RESULTS: true,
        REQUEST_PERMISSIONS_AUTO: false,
        EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS: 3000,
        EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS: 2500,
        EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS: 2500,
      };
    }
    return {};
  }

  private static init() {
    if (this.isInitialized) return;

    Voice.onSpeechStart = () => {
      this.isRecognizing = true;
      this.isListening = true;
      // Una sesión nueva no debe perder un parcial pendiente de la anterior
      this.flushPartial();
    };

    Voice.onSpeechEnd = () => {
      this.isRecognizing = false;
      // Si el usuario no ha pulsado pausar, auto-rearmar la escucha continua en cocina
      if (this.shouldKeepListening) {
        // No se reinicia al instante: algunos reconocedores (Xiaomi) entregan el resultado entre 0,3 y 1 s DESPUÉS
        // del fin de la frase y reiniciar antes lo cancelaba (la orden se perdía). Cuando llega el resultado o un
        // error se rearma antes (ver onSpeechResults / onSpeechError).
        this.scheduleRestart(this.RESTART_AFTER_SPEECH_END_MS);
      } else {
        this.isListening = false;
        if (this.onEndHandler) {
          this.onEndHandler();
        }
      }
    };

    Voice.onSpeechError = (e: SpeechErrorEvent) => {
      this.isRecognizing = false;
      const code = String(e.error?.code || '');
      const errMsg = e.error?.message || 'Error en reconocimiento de voz';

      // Códigos transitorios de Android:
      // 6: SPEECH_TIMEOUT (No speech input / silencio)
      // 7: NO_MATCH (No entendió ruido de fondo o silencio)
      // 8: RECOGNIZER_BUSY (Motor temporalmente ocupado)
      // 5: CLIENT_SIDE (Estado temporal)
      const isTransient =
        code === '6' ||
        code === '7' ||
        code === '8' ||
        code === '5' ||
        errMsg.toLowerCase().includes('no speech') ||
        errMsg.toLowerCase().includes('no match') ||
        errMsg.toLowerCase().includes('busy');

      if (isTransient) {
        // Silencio o "no he entendido": nunca es un fallo que mostrar al usuario. También se emite al PARAR el
        // micrófono, y antes aparecía un aviso rojo "7/No match". En cocina el ruido no debe apagar el micrófono.
        if (this.shouldKeepListening) this.scheduleRestart(300);
        return;
      }

      // Error crítico de permisos
      if (code === '9' || errMsg.toLowerCase().includes('permission')) {
        this.shouldKeepListening = false;
        this.isListening = false;
        if (this.onErrorHandler) {
          this.onErrorHandler('Permiso de micrófono denegado en ajustes');
        }
        return;
      }

      // Si queremos seguir escuchando ante otro error, rearmar con backoff
      if (this.shouldKeepListening) {
        this.scheduleRestart(600);
      } else {
        this.isListening = false;
        if (this.onErrorHandler) {
          this.onErrorHandler(errMsg);
        }
      }
    };

    // Solo un resultado FINAL ejecuta comandos. Los parciales ("pasa", "pasa al", "pasa al siguiente"...) antes
    // disparaban el comando varias veces por frase y saltaban varios pasos. Si el reconocedor no entrega texto en el
    // final (resultado vacío), se usa el último parcial: ver flushPartial().
    Voice.onSpeechResults = (e: SpeechResultsEvent) => {
      const transcript = e.value?.[0];
      if (transcript) {
        this.deliverFinal(transcript);
      } else {
        this.flushPartial();
      }
      // El resultado ya está entregado: ahora sí se puede rearmar la escucha
      if (this.shouldKeepListening) this.scheduleRestart(300);
    };

    Voice.onSpeechPartialResults = (e: SpeechResultsEvent) => {
      const transcript = e.value?.[0];
      if (!transcript) return;
      this.lastPartial = transcript;
      if (this.onPartialHandler) this.onPartialHandler(transcript);

      // Si tras este parcial hay silencio y no llega un final con texto, se da por final
      if (this.partialTimer) clearTimeout(this.partialTimer);
      this.partialTimer = setTimeout(
        () => this.flushPartial(),
        this.PARTIAL_SETTLE_MS,
      );
    };

    this.isInitialized = true;
  }

  private static clearPartial() {
    this.lastPartial = null;
    if (this.partialTimer) {
      clearTimeout(this.partialTimer);
      this.partialTimer = null;
    }
  }

  /** Entrega un resultado final al manejador, descartando el mismo texto repetido en la ventana de duplicados. */
  private static deliverFinal(transcript: string) {
    this.clearPartial();
    if (!transcript || !this.onResultHandler) return;

    const now = Date.now();
    const norm = transcript.trim().toLowerCase();
    if (
      this.lastFinal &&
      this.lastFinal.text === norm &&
      now - this.lastFinal.at < this.DUPLICATE_WINDOW_MS
    ) {
      return;
    }
    this.lastFinal = { text: norm, at: now };
    this.onResultHandler(transcript);
  }

  /** Convierte el último parcial pendiente en resultado final. */
  private static flushPartial() {
    const pending = this.lastPartial;
    this.clearPartial();
    if (pending) this.deliverFinal(pending);
  }

  private static scheduleRestart(delayMs = 250) {
    if (!this.shouldKeepListening) return;

    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }

    this.restartTimer = setTimeout(async () => {
      if (!this.shouldKeepListening) return;
      try {
        if (this.isRecognizing) {
          await Voice.stop().catch(() => {});
        }
        await Voice.start('es-ES', this.getVoiceOptions());
        this.isListening = true;
      } catch (err: any) {
        console.warn(
          '[VoiceRecognitionService] Rearm attempt warning:',
          err?.message || err,
        );
        if (this.shouldKeepListening) {
          this.scheduleRestart(700);
        }
      }
    }, delayMs);
  }

  static async startListening(
    onResult: VoiceResultCallback,
    onError?: VoiceErrorCallback,
    onEnd?: VoiceEndCallback,
    onPartial?: VoiceResultCallback,
  ): Promise<boolean> {
    this.init();
    this.onResultHandler = onResult;
    this.onPartialHandler = onPartial || null;
    this.lastFinal = null;
    this.clearPartial();
    this.onErrorHandler = onError || null;
    this.onEndHandler = onEnd || null;

    // 1. Solicitar permisos de audio reales
    const hasPerm = await PermissionsManager.requestAudioPermission();
    if (!hasPerm) {
      if (onError) onError('Permiso de micrófono denegado en ajustes');
      return false;
    }

    try {
      const isVoiceAvailable = Voice && typeof Voice.start === 'function';
      if (!isVoiceAvailable) {
        if (onError) onError('Motor de reconocimiento de voz no disponible');
        return false;
      }

      this.shouldKeepListening = true;
      if (this.restartTimer) {
        clearTimeout(this.restartTimer);
        this.restartTimer = null;
      }

      try {
        await Voice.stop().catch(() => {});
      } catch {
        // Ignorar
      }

      await Voice.start('es-ES', this.getVoiceOptions());
      this.isListening = true;
      return true;
    } catch (err: any) {
      this.isListening = false;
      this.shouldKeepListening = false;
      const msg =
        err?.message || 'Servicio de voz no disponible en este dispositivo';
      if (onError) onError(msg);
      return false;
    }
  }

  static async stopListening(): Promise<void> {
    this.shouldKeepListening = false;
    this.clearPartial();
    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    try {
      await Voice.stop().catch(() => {});
    } catch {
      // Ignorar fallo al detener
    } finally {
      this.isListening = false;
      this.isRecognizing = false;
      if (this.onEndHandler) {
        this.onEndHandler();
      }
    }
  }

  static async destroy(): Promise<void> {
    this.shouldKeepListening = false;
    this.clearPartial();
    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    try {
      await Voice.destroy().catch(() => {});
      Voice.removeAllListeners();
    } catch {
      // Ignorar fallo al destruir
    } finally {
      this.isListening = false;
      this.isRecognizing = false;
      this.isInitialized = false;
      this.onResultHandler = null;
      this.onPartialHandler = null;
      this.lastFinal = null;
      this.onErrorHandler = null;
      this.onEndHandler = null;
    }
  }

  static getListeningState(): boolean {
    return this.isListening || this.shouldKeepListening;
  }
}
