import AsyncStorage from '@react-native-async-storage/async-storage';
import { lookupBarcode, extractBarcodeFromText } from '../src/services/barcodeLookupService';
import { buildInventoryItems, saveDetectedProducts } from '../src/screens/scanner/saveDetectedProducts';
import { ApiService } from '../src/services/api';
import { DetectedProduct } from '../src/types';

const json = (body: any, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => body });

describe('lookupBarcode: nunca inventa productos', () => {
  const originalFetch = (globalThis as any).fetch;
  afterEach(() => {
    (globalThis as any).fetch = originalFetch;
  });

  test('sin red devuelve error (antes se fabricaba un "Tomate frito" con precio falso)', async () => {
    (globalThis as any).fetch = jest.fn().mockRejectedValue(new Error('Network request failed'));
    expect(await lookupBarcode('8410095007013')).toEqual({ status: 'error' });
  });

  test('código desconocido devuelve not-found', async () => {
    (globalThis as any).fetch = jest.fn().mockResolvedValue(json({ status: 0 }));
    expect(await lookupBarcode('0000000000000')).toEqual({ status: 'not-found' });
  });

  test('error 500 del servicio devuelve error y 404 not-found', async () => {
    (globalThis as any).fetch = jest.fn().mockResolvedValue(json({}, 500));
    expect(await lookupBarcode('1')).toEqual({ status: 'error' });
    (globalThis as any).fetch = jest.fn().mockResolvedValue(json({}, 404));
    expect(await lookupBarcode('1')).toEqual({ status: 'not-found' });
  });

  test('producto encontrado se categoriza y conserva el código', async () => {
    (globalThis as any).fetch = jest.fn().mockResolvedValue(
      json({ status: 1, product: { product_name_es: 'Leche entera Hacendado', image_front_url: 'https://x/y.jpg' } })
    );
    const res = await lookupBarcode('8480000412890');
    expect(res.status).toBe('found');
    if (res.status === 'found') {
      expect(res.product.barcode).toBe('8480000412890');
      expect(res.product.imageUrl).toBe('https://x/y.jpg');
      expect(res.product.name.toLowerCase()).toContain('leche');
    }
  });
});

describe('extractBarcodeFromText', () => {
  test.each([
    ['8 410095 007013', '8410095007013'],
    ['EAN: 8 437012 799189 \nHELIOS', '8437012799189'],
    ['sin dígitos', null],
  ])('%s', (raw, expected) => {
    expect(extractBarcodeFromText(raw)).toBe(expected);
  });
});

describe('guardado de productos detectados', () => {
  const detected: DetectedProduct[] = [
    { name: 'Pechuga de pollo', quantity: 1, unit: 'kg', unitPrice: 5, totalPrice: 5, category: 'Carne' },
    { name: 'Arroz', quantity: 2, unit: 'kg', unitPrice: 1.2, totalPrice: 2.4, category: 'Despensa y Conservas' },
  ];

  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.spyOn(ApiService, 'addInventoryItem').mockResolvedValue({} as any);
    jest.spyOn(ApiService, 'reconcileShoppingList').mockResolvedValue({} as any);
  });
  afterEach(() => jest.restoreAllMocks());

  test('los artículos llevan el hogar y el usuario REAL (no "Alejandro")', () => {
    const items = buildInventoryItems(detected, 'house-1', 'user-9');
    expect(items.every((i) => i.houseId === 'house-1' && i.addedByUserId === 'user-9')).toBe(true);
    expect(items[0].location).toBe('En la nevera');
    expect(items[0].urgencyLevel).toBe('Red');
    expect(items[1].location).toBe('Despensa');
  });

  test('saveDetectedProducts despacha a Redux, cachea y sincroniza con el backend', async () => {
    const dispatch = jest.fn();
    const items = await saveDetectedProducts(dispatch, detected, 'house-1', 'user-9');

    expect(items).toHaveLength(2);
    expect(dispatch).toHaveBeenCalledTimes(2); // inventario + conciliación de la lista
    expect(ApiService.addInventoryItem).toHaveBeenCalledTimes(2);
    expect(ApiService.reconcileShoppingList).toHaveBeenCalledWith('house-1', detected);
    expect(JSON.parse((await AsyncStorage.getItem('@kitchy_inventory_cache')) as string)).toHaveLength(2);
  });
});
