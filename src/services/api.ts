import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { House, InventoryItem, ShoppingItem } from '../types';

// Única fuente de la URL del backend (10.0.2.2 solo existe en el emulador de Android).
export const API_BASE_URL =
  Platform.OS === 'android' ? 'http://10.0.2.2:5066' : 'http://localhost:5066';

export const AUTH_TOKEN_KEY = '@kitchy_jwt_token';
export const USER_INFO_KEY = '@kitchy_user_info';
export const HOUSES_CACHE_KEY = '@kitchy_houses_cache';
export const ACTIVE_HOUSE_KEY = '@kitchy_active_house_id';
export const INVENTORY_CACHE_KEY = '@kitchy_inventory_cache';

// Margen realista para redes móviles; un timeout corto provocaba falsos fallos de login.
const AUTH_TIMEOUT_MS = 8000;

export type AuthErrorKind = 'network' | 'invalid-credentials' | 'conflict' | 'invalid-request' | 'server';

export class AuthApiError extends Error {
  kind: AuthErrorKind;
  status?: number;
  constructor(kind: AuthErrorKind, message: string, status?: number) {
    super(message);
    this.name = 'AuthApiError';
    this.kind = kind;
    this.status = status;
  }
}

export class HouseApiError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = 'HouseApiError';
    this.status = status;
  }
}

export interface AuthApiResponse {
  token: string;
  userId: string;
  email: string;
  fullName: string;
  defaultHouseId?: string;
}

const HOUSE_MORILES_INVENTORY: InventoryItem[] = [
  {
    id: 'c0000000-0000-0000-0000-000000000011',
    houseId: 'a0000000-0000-0000-0000-000000000002',
    name: 'Aceite de oliva virgen extra',
    quantity: 5,
    unit: 'l',
    expirationDate: new Date(Date.now() + 180 * 24 * 3600 * 1000).toISOString(),
    location: 'Despensa',
    price: 38.50,
    purchaseDate: new Date().toISOString(),
    addedByUserId: 'Pepe',
    urgencyLevel: 'Green',
    remainingDays: 180,
    imageUrl: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=200',
  },
  {
    id: 'c0000000-0000-0000-0000-000000000012',
    houseId: 'a0000000-0000-0000-0000-000000000002',
    name: 'Jamón Ibérico de Bellota',
    quantity: 250,
    unit: 'g',
    expirationDate: new Date(Date.now() + 36 * 3600 * 1000).toISOString(),
    location: 'En la nevera',
    price: 18.00,
    purchaseDate: new Date().toISOString(),
    addedByUserId: 'Pepe',
    urgencyLevel: 'Amber',
    remainingDays: 2,
    imageUrl: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=200',
  },
  {
    id: 'c0000000-0000-0000-0000-000000000013',
    houseId: 'a0000000-0000-0000-0000-000000000002',
    name: 'Queso curado de oveja',
    quantity: 350,
    unit: 'g',
    expirationDate: new Date(Date.now() + 20 * 3600 * 1000).toISOString(),
    location: 'En la nevera',
    price: 6.50,
    purchaseDate: new Date().toISOString(),
    addedByUserId: 'Pepe',
    urgencyLevel: 'Red',
    remainingDays: 1,
    imageUrl: 'https://images.unsplash.com/photo-1452195100486-9cc805987862?w=200',
  },
];

export class ApiService {
  static async getAuthHeader(): Promise<Record<string, string>> {
    const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
    return token
      ? { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
      : { 'Content-Type': 'application/json' };
  }

  static async get<T>(endpoint: string): Promise<T | null> {
    try {
      const headers = await this.getAuthHeader();
      const url = endpoint.startsWith('http')
        ? endpoint
        : `${API_BASE_URL}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;
      const response = await fetch(url, {
        method: 'GET',
        headers,
      });
      if (response.ok) {
        return (await response.json()) as T;
      }
    } catch {
      // Fallback tolerante
    }
    return null;
  }

  static async post<T>(endpoint: string, data?: any): Promise<T | null> {
    try {
      const headers = await this.getAuthHeader();
      const url = endpoint.startsWith('http')
        ? endpoint
        : `${API_BASE_URL}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;
      const response = await fetch(url, {
        method: 'POST',
        headers,
        body: data !== undefined ? JSON.stringify(data) : undefined,
      });
      if (response.ok) {
        return (await response.json()) as T;
      }
    } catch {
      // Fallback tolerante
    }
    return null;
  }

  static async put<T>(endpoint: string, data?: any): Promise<T | null> {
    try {
      const headers = await this.getAuthHeader();
      const url = endpoint.startsWith('http')
        ? endpoint
        : `${API_BASE_URL}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;
      const response = await fetch(url, {
        method: 'PUT',
        headers,
        body: data !== undefined ? JSON.stringify(data) : undefined,
      });
      if (response.ok) {
        return (await response.json()) as T;
      }
    } catch {
      // Fallback tolerante
    }
    return null;
  }

  /**
   * Autenticación contra el backend. Nunca se fabrica una sesión local: si el servidor rechaza las
   * credenciales o no está disponible se lanza un AuthApiError y el usuario permanece sin sesión.
   * (El modo offline solo aplica a sesiones ya válidas, ver getStoredSession.)
   */
  private static async authRequest(
    path: '/api/auth/login' | '/api/auth/register',
    body: Record<string, string>
  ): Promise<AuthApiResponse> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), AUTH_TIMEOUT_MS);

    let response: Response;
    try {
      response = await fetch(`${API_BASE_URL}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } catch {
      throw new AuthApiError(
        'network',
        'No se pudo conectar con el servidor. Comprueba tu conexión e inténtalo de nuevo.'
      );
    } finally {
      clearTimeout(timeoutId);
    }

    if (!response.ok) {
      let serverMessage = '';
      try {
        serverMessage = (await response.json())?.message ?? '';
      } catch {
        // Respuesta sin cuerpo JSON
      }
      if (response.status === 401) {
        throw new AuthApiError('invalid-credentials', 'Correo o contraseña incorrectos.', 401);
      }
      if (response.status === 409) {
        throw new AuthApiError('conflict', serverMessage || 'Ese correo ya está registrado.', 409);
      }
      if (response.status >= 400 && response.status < 500) {
        throw new AuthApiError('invalid-request', serverMessage || 'Datos no válidos.', response.status);
      }
      throw new AuthApiError('server', 'El servidor no pudo procesar la solicitud. Inténtalo más tarde.', response.status);
    }

    const data: AuthApiResponse = await response.json();
    await AsyncStorage.setItem(AUTH_TOKEN_KEY, data.token);
    await AsyncStorage.setItem(USER_INFO_KEY, JSON.stringify(data));
    return data;
  }

  static async login(email: string, password: string): Promise<AuthApiResponse> {
    return this.authRequest('/api/auth/login', { email, password });
  }

  static async register(
    email: string,
    password: string,
    fullName: string
  ): Promise<AuthApiResponse> {
    return this.authRequest('/api/auth/register', { email, password, fullName });
  }

  static async logout(): Promise<void> {
    await AsyncStorage.removeItem(AUTH_TOKEN_KEY);
    await AsyncStorage.removeItem(USER_INFO_KEY);
    // Las cachés son del usuario que cierra sesión: no deben verse desde otra cuenta en el mismo dispositivo.
    await AsyncStorage.removeItem(HOUSES_CACHE_KEY);
    await AsyncStorage.removeItem(ACTIVE_HOUSE_KEY);
    await AsyncStorage.removeItem(INVENTORY_CACHE_KEY);
  }

  static async getStoredSession(): Promise<AuthApiResponse | null> {
    try {
      const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
      if (!token) return null;

      const parts = token.split('.');
      // Sesiones falsas generadas por versiones anteriores (login offline fabricado): se descartan.
      if (parts.length === 3 && parts[2] === 'kitchy_valid_sig') {
        await this.logout();
        return null;
      }
      if (parts.length === 3) {
        try {
          const base64Url = parts[1];
          const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
          const jsonPayload = decodeURIComponent(
            decodeBase64(base64)
              .split('')
              .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
              .join('')
          );
          const payload = JSON.parse(jsonPayload);
          if (payload.exp && payload.exp * 1000 < Date.now()) {
            await this.logout();
            return null;
          }
        } catch {
          // Token no decodificable
        }
      }

      const infoStr = await AsyncStorage.getItem(USER_INFO_KEY);
      if (infoStr) {
        return JSON.parse(infoStr);
      }
      return null;
    } catch {
      return null;
    }
  }

  // ==========================================
  // GESTIÓN MULTIHOGAR (ÉPICO MULTIHOGAR)
  // ==========================================

  private static mapHouse(h: any, fallbackCode?: string, fallbackAddress?: string): House {
    return {
      id: h.id,
      name: h.name,
      address: h.address || fallbackAddress || 'Córdoba, España',
      latitude: h.latitude,
      longitude: h.longitude,
      inviteCode: h.inviteCode || h.joinCode || fallbackCode || '',
      joinCode: h.joinCode || h.inviteCode || fallbackCode || '',
      memberCount: h.memberCount || 1,
    };
  }

  /**
   * Hogares del usuario autenticado. Una lista vacía es una respuesta válida (usuario sin hogar):
   * jamás se sustituye por hogares de demostración. Solo si no hay red se usa la caché del propio usuario.
   */
  static async getHouses(): Promise<House[]> {
    try {
      const headers = await this.getAuthHeader();
      const response = await fetch(`${API_BASE_URL}/api/houses/list`, {
        method: 'GET',
        headers,
      });

      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data)) {
          const mapped: House[] = data.map((h: any) => this.mapHouse(h));
          await AsyncStorage.setItem(HOUSES_CACHE_KEY, JSON.stringify(mapped));
          return mapped;
        }
      }
    } catch {
      // Sin red: caché local del usuario
    }

    try {
      const cached = await AsyncStorage.getItem(HOUSES_CACHE_KEY);
      if (cached) {
        return JSON.parse(cached);
      }
    } catch {
      // Caché ilegible
    }
    return [];
  }

  private static async houseRequest(
    path: '/api/houses/create' | '/api/houses/join',
    body: Record<string, string | undefined>,
    errorByStatus: Record<number, string>
  ): Promise<any> {
    let response: Response;
    try {
      const headers = await this.getAuthHeader();
      response = await fetch(`${API_BASE_URL}${path}`, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
      });
    } catch {
      throw new HouseApiError('No se pudo conectar con el servidor. Inténtalo de nuevo.');
    }

    if (!response.ok) {
      throw new HouseApiError(
        errorByStatus[response.status] || 'El servidor no pudo completar la operación.',
        response.status
      );
    }
    return response.json();
  }

  static async createHouse(name: string, address?: string): Promise<House> {
    const h = await this.houseRequest(
      '/api/houses/create',
      { name, address },
      { 400: 'El nombre del hogar no es válido.', 401: 'Tu sesión ha caducado. Inicia sesión de nuevo.' }
    );
    const created = this.mapHouse(h, undefined, address);
    const current = await this.getHouses();
    if (!current.some((x) => x.id === created.id)) {
      await AsyncStorage.setItem(HOUSES_CACHE_KEY, JSON.stringify([...current, created]));
    }
    return created;
  }

  static async joinHouse(rawCode: string): Promise<House> {
    const cleanCode = rawCode.replace(/^.*\/join\//i, '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    const h = await this.houseRequest(
      '/api/houses/join',
      { joinCode: cleanCode },
      {
        400: 'Introduce un código de invitación válido.',
        401: 'Tu sesión ha caducado. Inicia sesión de nuevo.',
        404: 'No existe ningún hogar con ese código.',
      }
    );
    const joined = this.mapHouse(h, cleanCode);
    const current = await this.getHouses();
    if (!current.some((x) => x.id === joined.id)) {
      await AsyncStorage.setItem(HOUSES_CACHE_KEY, JSON.stringify([...current, joined]));
    }
    return joined;
  }

  static async getInventory(houseId: string): Promise<InventoryItem[]> {
    try {
      const headers = await this.getAuthHeader();
      const response = await fetch(`${API_BASE_URL}/api/inventory?houseId=${houseId}`, {
        method: 'GET',
        headers,
      });

      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data)) {
          return data;
        }
      }
    } catch {
      // Fallback offline
    }

    // Si es Casa Moriles, devolver su inventario específico (demostración de aislamiento)
    if (houseId === 'a0000000-0000-0000-0000-000000000002') {
      return HOUSE_MORILES_INVENTORY;
    }

    // Por defecto, inventario general o caché local
    const cached = await AsyncStorage.getItem(INVENTORY_CACHE_KEY);
    if (cached) {
      const parsed: InventoryItem[] = JSON.parse(cached);
      return parsed.filter((i) => i.houseId === houseId || !i.houseId);
    }
    return [];
  }

  static async addInventoryItem(houseId: string, item: Partial<InventoryItem>): Promise<InventoryItem> {
    const payload = {
      name: item.name || 'Alimento',
      quantity: item.quantity || 1,
      unit: item.unit || 'ud',
      expirationDate: item.expirationDate || new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString(),
      location: item.location || 'Nevera',
      price: item.price || 0,
      barcode: (item as any).barcode || null,
      imageUrl: item.imageUrl || null,
      houseId: houseId,
    };

    try {
      const headers = await this.getAuthHeader();
      const response = await fetch(`${API_BASE_URL}/api/inventory/add?houseId=${houseId}`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        const created = await response.json();
        return created;
      }
    } catch {
      // Fallback tolerante y offline-first
    }

    const fallbackItem: InventoryItem = {
      id: item.id || `inv-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      houseId,
      name: payload.name,
      quantity: payload.quantity,
      unit: payload.unit,
      expirationDate: payload.expirationDate,
      location: payload.location,
      price: payload.price,
      purchaseDate: new Date().toISOString(),
      addedByUserId: 'Alejandro',
      urgencyLevel: 'Green',
      remainingDays: 7,
      imageUrl: payload.imageUrl || undefined,
    };

    // Actualizar caché local
    try {
      const current = await this.getInventory(houseId);
      await AsyncStorage.setItem(INVENTORY_CACHE_KEY, JSON.stringify([fallbackItem, ...current]));
    } catch {
      // Ignore cache error
    }

    return fallbackItem;
  }

  static async getHouseMembers(houseId: string): Promise<any[]> {
    try {
      const headers = await this.getAuthHeader();
      const response = await fetch(`${API_BASE_URL}/api/houses/${houseId}/members`, {
        method: 'GET',
        headers,
      });
      if (response.ok) {
        return await response.json();
      }
    } catch {
      // Fallback
    }
    return [
      { userId: 'aleja', fullName: 'Alejandro Gallardo', role: 'Admin', isOnline: true },
      { userId: 'JP', fullName: 'José Pablo', role: 'Miembro', isOnline: true },
      { userId: 'David', fullName: 'David', role: 'Miembro', isOnline: true },
    ];
  }

  // ==========================================
  // LISTA DE LA COMPRA COLABORATIVA
  // ==========================================

  private static mapShoppingItem(d: any): ShoppingItem {
    return {
      id: d.id,
      houseId: d.houseId,
      masterProductId: d.masterProductId ?? undefined,
      name: d.name,
      quantity: Number(d.quantity),
      unit: d.unit,
      isChecked: !!d.isChecked,
      source: d.source || 'Manual',
      addedByUserId: d.addedByUserId,
      assignedToUserId: d.assignedToUserId ?? undefined,
      createdAt: d.createdAt,
      imageUrl: d.imageUrl ?? undefined,
    };
  }

  /** Lista del hogar, o null si no se pudo obtener (para distinguir "vacía" de "sin conexión"). */
  static async getShoppingList(houseId: string): Promise<ShoppingItem[] | null> {
    try {
      const headers = await this.getAuthHeader();
      const response = await fetch(`${API_BASE_URL}/api/shoppinglist?houseId=${encodeURIComponent(houseId)}`, {
        method: 'GET',
        headers,
      });
      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data)) return data.map((d) => this.mapShoppingItem(d));
      }
    } catch {
      // Sin red
    }
    return null;
  }

  static async addShoppingItem(houseId: string, item: ShoppingItem): Promise<ShoppingItem | null> {
    try {
      const headers = await this.getAuthHeader();
      const response = await fetch(`${API_BASE_URL}/api/shoppinglist?houseId=${encodeURIComponent(houseId)}`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          name: item.name,
          quantity: item.quantity,
          unit: item.unit,
          source: item.source || 'Manual',
          masterProductId: item.masterProductId ?? null,
        }),
      });
      if (response.ok) return this.mapShoppingItem(await response.json());
    } catch {
      // Sin red
    }
    return null;
  }

  static async updateShoppingItem(
    houseId: string,
    id: string,
    changes: { name?: string; quantity?: number; unit?: string; isChecked?: boolean }
  ): Promise<boolean> {
    try {
      const headers = await this.getAuthHeader();
      const response = await fetch(
        `${API_BASE_URL}/api/shoppinglist/${encodeURIComponent(id)}?houseId=${encodeURIComponent(houseId)}`,
        { method: 'PUT', headers, body: JSON.stringify(changes) }
      );
      return response.ok;
    } catch {
      return false;
    }
  }

  static async deleteShoppingItem(houseId: string, id: string): Promise<boolean> {
    try {
      const headers = await this.getAuthHeader();
      const response = await fetch(
        `${API_BASE_URL}/api/shoppinglist/${encodeURIComponent(id)}?houseId=${encodeURIComponent(houseId)}`,
        { method: 'DELETE', headers }
      );
      return response.ok;
    } catch {
      return false;
    }
  }

  static async clearCheckedShoppingItems(houseId: string): Promise<boolean> {
    try {
      const headers = await this.getAuthHeader();
      const response = await fetch(
        `${API_BASE_URL}/api/shoppinglist/clear-checked?houseId=${encodeURIComponent(houseId)}`,
        { method: 'POST', headers }
      );
      return response.ok;
    } catch {
      return false;
    }
  }

  static async getShoppingListUrgency(houseId: string): Promise<{ isUrgent: boolean; urgentModeSource: string; urgentUpdatedAt: string | null; pendingCount: number } | null> {
    try {
      const headers = await this.getAuthHeader();
      const response = await fetch(`${API_BASE_URL}/api/shoppinglist/urgency?houseId=${houseId}`, {
        method: 'GET',
        headers,
      });
      if (response.ok) {
        return await response.json();
      }
    } catch {
      // Fallback
    }
    return null;
  }

  static async updateShoppingListUrgency(houseId: string, isUrgent: boolean): Promise<boolean> {
    try {
      const headers = await this.getAuthHeader();
      const response = await fetch(`${API_BASE_URL}/api/shoppinglist/urgency?houseId=${houseId}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({ isUrgent }),
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  static async reconcileShoppingList(
    houseId: string,
    detectedProducts: any[]
  ): Promise<{ reconciledCount: number; reconciledItemNames: string[]; isUrgent: boolean; remainingCount: number } | null> {
    try {
      const headers = await this.getAuthHeader();
      const response = await fetch(`${API_BASE_URL}/api/shoppinglist/reconcile?houseId=${houseId}`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          detectedProducts: detectedProducts.map((p) => ({
            name: p.name,
            quantity: p.quantity || 1,
            unit: p.unit || 'ud',
            unitPrice: p.unitPrice || 0,
            totalPrice: p.totalPrice || 0,
            estimatedExpiration: p.estimatedExpiration || null,
            category: p.category || 'Varios',
          })),
        }),
      });
      if (response.ok) {
        return await response.json();
      }
    } catch {
      // Fallback
    }
    return null;
  }
}

function decodeBase64(input: string): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=';
  let str = input.replace(/=+$/, '');
  let output = '';
  for (
    let bc = 0, bs = 0, buffer, idx = 0;
    (buffer = str.charAt(idx++));
    ~buffer && ((bs = bc % 4 ? bs * 64 + buffer : buffer), bc++ % 4)
      ? (output += String.fromCharCode(255 & (bs >> ((-2 * bc) & 6))))
      : 0
  ) {
    buffer = chars.indexOf(buffer);
  }
  return output;
}
