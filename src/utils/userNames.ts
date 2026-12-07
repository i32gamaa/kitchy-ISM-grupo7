import { useCallback, useContext, useSyncExternalStore } from 'react';
import { ReactReduxContext } from 'react-redux';

export interface NameDirectoryMember {
  userId: string;
  fullName: string;
}

/** Texto que se muestra cuando no se sabe quién es el usuario (p. ej. alguien que ya salió del hogar). */
export const UNKNOWN_MEMBER_LABEL = 'otro miembro';

const looksLikeTechnicalId = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(value) || /^[0-9a-f]{24,}$/i.test(value) || value.length > 30;

const firstName = (fullName: string) => fullName.trim().split(/\s+/)[0] || fullName;

/**
 * Convierte el id del usuario que añadió algo en un nombre legible. El backend guarda el id (un GUID), que no debe
 * verse en pantalla: se resuelve con el usuario actual y los miembros del hogar; si no se conoce, un texto neutro.
 */
export function resolveUserName(
  userId: string | undefined,
  currentUserId: string,
  currentFullName: string,
  members: NameDirectoryMember[],
): string {
  if (!userId) return UNKNOWN_MEMBER_LABEL;
  if (userId === currentUserId && currentFullName) return firstName(currentFullName);
  const member = members.find(m => m.userId === userId);
  if (member?.fullName) return firstName(member.fullName);
  // Datos antiguos o de demostración guardan un nombre o alias («Alejandro», «jp»): se muestra tal cual.
  // Solo un identificador técnico (GUID u otro id largo) se sustituye por el texto neutro.
  return looksLikeTechnicalId(userId) ? UNKNOWN_MEMBER_LABEL : userId;
}

const noopSubscribe = () => () => {};

/**
 * Hook: devuelve una función id → nombre con el usuario actual y los miembros del hogar activo.
 * Lee el store de forma tolerante (sin Provider devuelve el texto neutro) para poder usarse en filas y hojas que se
 * renderizan también aisladas, y se actualiza cuando llegan los miembros del hogar.
 */
export function useUserNameResolver(): (userId: string | undefined) => string {
  const ctx = useContext(ReactReduxContext);
  const store = ctx?.store;
  const state = useSyncExternalStore(
    store ? store.subscribe : noopSubscribe,
    () => (store ? store.getState() : undefined) as any,
  );
  const currentUserId: string = state?.auth?.userId ?? '';
  const currentFullName: string = state?.auth?.fullName ?? '';
  const members: NameDirectoryMember[] = state?.houseSocial?.members ?? EMPTY_MEMBERS;
  return useCallback(
    (userId: string | undefined) => resolveUserName(userId, currentUserId, currentFullName, members),
    [currentUserId, currentFullName, members],
  );
}

const EMPTY_MEMBERS: NameDirectoryMember[] = [];
