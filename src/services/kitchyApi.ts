import { InventoryItem } from '../types';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL as SERVER_URL, AUTH_TOKEN_KEY } from './api';

// Misma URL base que ApiService (antes apuntaba al puerto 5000, donde no escucha el backend).
const API_BASE_URL = `${SERVER_URL}/api`;

export class KitchyApiClient {
  /**
   * Cabeceras con el JWT vigente leído de AsyncStorage en cada petición. Antes el token solo existía si alguien
   * llamaba a setAuthToken (nadie lo hacía), así que todas las llamadas iban sin autenticar y el backend las rechazaba.
   */
  private static async getHeaders(): Promise<Record<string, string>> {
    const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  }

  static async fetchInventory(houseId: string): Promise<InventoryItem[]> {
    try {
      const res = await fetch(`${API_BASE_URL}/inventory?houseId=${houseId}`, {
        headers: await this.getHeaders(),
      });
      if (res.ok) return await res.json();
    } catch {
      // offline fallback
    }
    return [];
  }

  static async updateInventoryItem(
    houseId: string,
    itemId: string,
    changes: {
      quantity?: number;
      unit?: string;
      expirationDate?: string;
      location?: string;
      name?: string;
      category?: string;
      imageUrl?: string;
    }
  ): Promise<boolean> {
    try {
      const res = await fetch(`${API_BASE_URL}/inventory/update?houseId=${houseId}&id=${itemId}`, {
        method: 'POST',
        headers: await this.getHeaders(),
        body: JSON.stringify({ houseId, itemId, ...changes }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  static async deleteInventoryItem(houseId: string, itemId: string): Promise<boolean> {
    try {
      const res = await fetch(`${API_BASE_URL}/inventory/${itemId}?houseId=${houseId}`, {
        method: 'DELETE',
        headers: await this.getHeaders(),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  static async discardInventoryItem(houseId: string, barcode: string): Promise<boolean> {
    try {
      const res = await fetch(`${API_BASE_URL}/inventory/discard?houseId=${houseId}&barcode=${encodeURIComponent(barcode)}`, {
        method: 'POST',
        headers: await this.getHeaders(),
      });
      return res.ok;
    } catch {
      return false;
    }
  }
}
