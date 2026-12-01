import BarcodeScanning from '@react-native-ml-kit/barcode-scanning';
import { capturePhysicalPhoto } from '../scanner/capturePhysicalPhoto';

/**
 * Extrae el código de hogar de lo que contiene un QR: `kitchy://join/CODIGO`, un enlace
 * `https://kitchy.uco.es/join/CODIGO` o el propio código. Devuelve null si no parece un código de Kitchy.
 */
export function parseJoinCode(value: string | null | undefined): string | null {
  const text = (value || '').trim();
  if (!text) return null;

  const fromLink = text.match(
    /(?:kitchy:\/\/join\/|kitchy\.uco\.es\/join\/)([A-Za-z0-9]{4,12})\b/i,
  );
  if (fromLink) return fromLink[1].toUpperCase();

  if (/^[A-Za-z0-9]{4,12}$/.test(text)) return text.toUpperCase();
  return null;
}

export type ScanJoinCodeResult =
  | { status: 'found'; code: string }
  | { status: 'not-found' }
  | { status: 'cancelled' };

/**
 * Abre la cámara, hace una foto y busca un código QR de Kitchy con ML Kit.
 * (Lectura real; antes el "escáner" era un botón que se unía siempre al mismo hogar de demostración.)
 */
export async function scanJoinCodeFromCamera(): Promise<ScanJoinCodeResult> {
  const imageUri = await capturePhysicalPhoto(null, false);
  if (!imageUri) return { status: 'cancelled' };

  try {
    const barcodes = await BarcodeScanning.scan(imageUri);
    for (const barcode of barcodes || []) {
      const code = parseJoinCode(barcode.value);
      if (code) return { status: 'found', code };
    }
  } catch {
    // ML Kit no disponible o imagen ilegible
  }
  return { status: 'not-found' };
}
