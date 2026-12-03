import { API_BASE_URL } from '../services/api';

/** Foto de mujer que antes se asignaba por defecto a los usuarios de demostración; ya no se considera una foto real. */
const LEGACY_DEFAULT_AVATAR = 'photo-1534528741775-53994a69daeb';

/**
 * Devuelve la URL mostrable de una foto de perfil o `undefined` si el usuario no tiene ninguna (en cuyo caso la
 * interfaz pinta la inicial del nombre). Las rutas relativas del servidor (/api/user/avatar/...) se resuelven contra
 * el host que usa la app, y la antigua foto por defecto se trata como «sin foto».
 */
export function resolveAvatarUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  if (url.includes(LEGACY_DEFAULT_AVATAR)) return undefined;
  return url.startsWith('/') ? `${API_BASE_URL}${url}` : url;
}

/** Inicial en mayúscula del nombre (o «U» si no hay nombre). */
export function avatarInitial(name?: string | null): string {
  const trimmed = (name ?? '').trim();
  return trimmed ? trimmed.charAt(0).toUpperCase() : 'U';
}
