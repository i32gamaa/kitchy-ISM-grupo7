import {
  InventoryItem,
  ShoppingItem,
  Recipe,
  RecipeDeltaCalculation,
  OcrTicketResult,
  DetectedProduct,
} from '../types';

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

  static async calculateDelta(houseId: string, recipeId: string): Promise<RecipeDeltaCalculation> {
    try {
      const res = await fetch(`${API_BASE_URL}/delta/calculate?houseId=${houseId}&recipeId=${recipeId}`, {
        headers: await this.getHeaders(),
      });
      if (res.ok) return await res.json();
    } catch {
      // offline fallback handled by local calculator
    }
    return {
      recipeId,
      recipeTitle: 'Pollo con tomate y huevo',
      canCookNow: false,
      totalIngredientsCount: 4,
      missingIngredientsCount: 1,
      ingredients: [
        {
          name: 'Pechuga de pollo',
          requiredQuantity: 500,
          availableQuantity: 500,
          deficitQuantity: 0,
          unit: 'g',
          isMissing: false,
        },
        {
          name: 'Tomate frito Hacendado',
          requiredQuantity: 390,
          availableQuantity: 350,
          deficitQuantity: 40,
          unit: 'g',
          isMissing: true,
        },
        {
          name: 'Huevos L',
          requiredQuantity: 2,
          availableQuantity: 6,
          deficitQuantity: 0,
          unit: 'ud.',
          isMissing: false,
        },
        {
          name: 'Aceite de oliva virgen extra',
          requiredQuantity: 15,
          availableQuantity: 15,
          deficitQuantity: 0,
          unit: 'ml',
          isMissing: false,
        },
      ],
    };
  }

  static async sendDeltaToShoppingList(
    houseId: string,
    recipeId: string,
    ingredientNames?: string[]
  ): Promise<{ itemsAddedCount: number; addedItems: ShoppingItem[] }> {
    try {
      const res = await fetch(`${API_BASE_URL}/delta/send-to-shopping-list?houseId=${houseId}`, {
        method: 'POST',
        headers: await this.getHeaders(),
        body: JSON.stringify({ recipeId, ingredientNames }),
      });
      if (res.ok) return await res.json();
    } catch {
      // offline fallback
    }
    return {
      itemsAddedCount: 1,
      addedItems: [
        {
          id: `s-${Date.now()}`,
          houseId,
          name: 'Tomate frito Hacendado',
          quantity: 40,
          unit: 'g',
          isChecked: false,
          source: 'RecipeDelta',
          addedByUserId: 'Alejandro',
          createdAt: new Date().toISOString(),
        },
      ],
    };
  }

  static async parseTicketOcr(rawText: string): Promise<OcrTicketResult> {
    try {
      const res = await fetch(`${API_BASE_URL}/ocr/parse-ticket`, {
        method: 'POST',
        headers: await this.getHeaders(),
        body: JSON.stringify({ rawOcrText: rawText }),
      });
      if (res.ok) return await res.json();
    } catch {
      // offline fallback
    }
    return {
      storeName: 'Mercadona',
      ticketDate: new Date().toISOString(),
      totalAmount: 8.00,
      detectedProducts: [
        {
          name: 'Tomate frito Hacendado',
          quantity: 2,
          unit: 'ud',
          unitPrice: 0.85,
          totalPrice: 1.70,
          category: 'Conservas',
          estimatedExpiration: new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString(),
        },
        {
          name: 'Huevos L',
          quantity: 1,
          unit: 'ud',
          unitPrice: 1.65,
          totalPrice: 1.65,
          category: 'Lácteos y Huevos',
          estimatedExpiration: new Date(Date.now() + 2 * 24 * 3600 * 1000).toISOString(),
        },
        {
          name: 'Pechuga de pollo',
          quantity: 1,
          unit: 'ud',
          unitPrice: 3.60,
          totalPrice: 3.60,
          category: 'Carne',
          estimatedExpiration: new Date(Date.now() + 1 * 24 * 3600 * 1000).toISOString(),
        },
        {
          name: 'Leche entera',
          quantity: 1,
          unit: 'l',
          unitPrice: 1.05,
          totalPrice: 1.05,
          category: 'Lácteos',
          estimatedExpiration: new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString(),
        },
      ],
    };
  }
}

