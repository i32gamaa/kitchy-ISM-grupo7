import { logout } from '../store/authSlice';
import { ApiService } from './api';
import { SupermarketRadarService } from './supermarketRadarService';
import { SocialCollaborationService } from './socialCollaborationService';
import { VoiceRecognitionService } from './voiceRecognitionService';
import { SpeechSynthesisService } from './speechSynthesisService';
import { NfcService } from './nfcService';

/**
 * Cierre de sesión completo. Cada paso es independiente (un fallo no debe impedir el cierre) y el
 * dispatch final de `logout` vuelve a dejar TODOS los slices de Redux en su estado inicial.
 *
 * Por qué: antes solo se borraba el token; el radar, la conexión SignalR, el micrófono y todos los datos
 * del hogar seguían vivos y visibles para la siguiente persona que iniciara sesión en el dispositivo.
 */
export async function performLogout(dispatch: (action: any) => any): Promise<void> {
  const steps: Array<() => Promise<unknown> | unknown> = [
    () => SupermarketRadarService.handleLogoutCleanup(),
    () => SocialCollaborationService.disconnect(),
    () => VoiceRecognitionService.destroy(),
    () => SpeechSynthesisService.stop(),
    () => NfcService.clearPendingRedirect(),
    () => ApiService.logout(),
  ];

  for (const step of steps) {
    try {
      await step();
    } catch {
      // Cada limpieza es best-effort; el cierre de sesión siempre debe completarse
    }
  }

  dispatch(logout());
}
