import { DetectedProduct } from '../types';
import { sanitizeText, categorizeProduct } from '../utils/sanitizer';
import { getProductImageUrl } from '../utils/receiptOcrParser';

export type BarcodeLookupResult =
  | { status: 'found'; product: DetectedProduct }
  | { status: 'not-found' }
  | { status: 'error' };

/** Extrae un EAN-13 / EAN-8 de un texto OCR (dígitos sueltos o con espacios). */
export function extractBarcodeFromText(text: string): string | null {
  const digitsOnly = (text || '').replace(/[^\d]/g, '');
  const match = digitsOnly.match(/(84\d{11}|\d{13}|\d{8})/);
  return match ? match[1] : null;
}

/** Días estimados de caducidad según categoría (para productos sin fecha). */
function estimateExpirationDays(category: string): number {
  if (category === 'Carne') return 1;
  if (category === 'Lácteos y Huevos') return 3;
  if (category === 'Pescado') return 2;
  return 14;
}

/**
 * Consulta Open Food Facts por código de barras.
 *
 * Nunca fabrica un producto: si el servicio no responde devuelve `error` y si no conoce el código `not-found`,
 * para que la pantalla avise al usuario (antes inventaba "Tomate frito" con un precio falso al fallar la red).
 */
export async function lookupBarcode(
  barcode: string,
): Promise<BarcodeLookupResult> {
  const sanitizedBarcode = sanitizeText(barcode, 32);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);

  try {
    const res = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${sanitizedBarcode}.json`,
      {
        signal: controller.signal,
        headers: { 'User-Agent': 'Kitchy-UCO-App/1.0 (contact@uco.es)' },
      },
    );
    if (!res.ok) return { status: res.status === 404 ? 'not-found' : 'error' };

    const data = await res.json();
    if (data.status !== 1 || !data.product) return { status: 'not-found' };

    const prod = data.product;
    const rawName =
      prod.product_name_es ||
      prod.product_name ||
      `Artículo ${sanitizedBarcode}`;
    const { name, category, unit } = categorizeProduct(rawName);

    let imageUrl = prod.image_front_url || prod.image_url;
    if (
      !imageUrl ||
      imageUrl.includes('unsplash.com/photo-1546069901-ba9599a7e63c')
    ) {
      imageUrl = getProductImageUrl(name, category);
    }

    return {
      status: 'found',
      product: {
        name,
        quantity: 1,
        unit,
        // Open Food Facts no trae precio: se deja un valor orientativo editable al guardar
        unitPrice: 1.7,
        totalPrice: 1.7,
        category,
        estimatedExpiration: new Date(
          Date.now() + estimateExpirationDays(category) * 24 * 3600 * 1000,
        ).toISOString(),
        imageUrl,
        barcode: sanitizedBarcode,
      },
    };
  } catch {
    return { status: 'error' };
  } finally {
    clearTimeout(timeout);
  }
}
