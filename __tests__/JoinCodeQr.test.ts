import BarcodeScanning from '@react-native-ml-kit/barcode-scanning';
import { parseJoinCode, scanJoinCodeFromCamera } from '../src/screens/houses/scanJoinCode';
import * as capture from '../src/screens/scanner/capturePhysicalPhoto';

describe('parseJoinCode', () => {
  test.each([
    ['kitchy://join/abc123', 'ABC123'],
    ['https://kitchy.uco.es/join/XYZ789', 'XYZ789'],
    ['  UCO2026 ', 'UCO2026'],
    ['hola que tal', null],
    ['', null],
    [null, null],
    ['javascript:alert(1)', null],
  ])('%s', (raw, expected) => {
    expect(parseJoinCode(raw as any)).toBe(expected);
  });
});

describe('scanJoinCodeFromCamera: lectura REAL del QR (ya no es un botón que une siempre a UCO2026)', () => {
  afterEach(() => jest.restoreAllMocks());

  test('sin foto (cancelado) no hace nada', async () => {
    jest.spyOn(capture, 'capturePhysicalPhoto').mockResolvedValue(null);
    expect(await scanJoinCodeFromCamera()).toEqual({ status: 'cancelled' });
  });

  test('con un QR de Kitchy devuelve su código', async () => {
    jest.spyOn(capture, 'capturePhysicalPhoto').mockResolvedValue('file:///tmp/qr.jpg');
    (BarcodeScanning.scan as jest.Mock) = jest.fn().mockResolvedValue([{ value: 'kitchy://join/ab12cd' }]);
    expect(await scanJoinCodeFromCamera()).toEqual({ status: 'found', code: 'AB12CD' });
  });

  test('con otro QR (p. ej. una web) no se une a nada', async () => {
    jest.spyOn(capture, 'capturePhysicalPhoto').mockResolvedValue('file:///tmp/qr.jpg');
    (BarcodeScanning.scan as jest.Mock) = jest.fn().mockResolvedValue([{ value: 'https://example.com/promo?x=1' }]);
    expect(await scanJoinCodeFromCamera()).toEqual({ status: 'not-found' });
  });

  test('si ML Kit falla devuelve not-found sin lanzar', async () => {
    jest.spyOn(capture, 'capturePhysicalPhoto').mockResolvedValue('file:///tmp/qr.jpg');
    (BarcodeScanning.scan as jest.Mock) = jest.fn().mockRejectedValue(new Error('mlkit'));
    expect(await scanJoinCodeFromCamera()).toEqual({ status: 'not-found' });
  });
});
