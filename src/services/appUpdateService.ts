import { API_BASE_URL } from './api';

// Debe coincidir con versionCode de android/app/build.gradle (lo vigila un test). Se sube en cada versión nueva.
export const APP_VERSION_CODE = 12;

export interface AppVersionInfo {
  latestVersionCode: number;
  minSupportedVersionCode: number;
  versionName?: string | null;
  downloadUrl: string;
  notes?: string | null;
}

const CHECK_TIMEOUT_MS = 15000; // el plan gratuito del servidor puede tardar en despertar

/**
 * Pide al servidor la versión vigente. Devuelve null si no hay conexión o el servidor falla: un fallo de red NUNCA
 * debe bloquear la app (solo se bloquea cuando el servidor confirma que esta versión ya no está admitida).
 */
export async function fetchAppVersion(): Promise<AppVersionInfo | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS);
  try {
    const response = await fetch(`${API_BASE_URL}/api/app/version`, { signal: controller.signal });
    if (!response.ok) return null;
    const data = await response.json();
    if (typeof data?.minSupportedVersionCode !== 'number') return null;
    return {
      latestVersionCode: Number(data.latestVersionCode) || data.minSupportedVersionCode,
      minSupportedVersionCode: data.minSupportedVersionCode,
      versionName: data.versionName ?? null,
      downloadUrl: typeof data.downloadUrl === 'string' ? data.downloadUrl : '',
      notes: data.notes ?? null,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Una versión es obligatoria de actualizar cuando la instalada es menor que la mínima admitida. */
export function isUpdateRequired(info: AppVersionInfo | null, currentVersionCode: number = APP_VERSION_CODE): boolean {
  return !!info && currentVersionCode < info.minSupportedVersionCode;
}
