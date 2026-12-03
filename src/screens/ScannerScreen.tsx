import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  StyleSheet,
  Animated,
  Vibration,
  AppState,
  AppStateStatus,
} from 'react-native';
import {
  useCameraDevice,
  useCameraPermission,
  usePhotoOutput,
} from 'react-native-vision-camera';
import TextRecognition from '@react-native-ml-kit/text-recognition';
import BarcodeScanning from '@react-native-ml-kit/barcode-scanning';
import { launchImageLibrary } from 'react-native-image-picker';
import { useAppDispatch, useAppSelector } from '../store';
import { setCurrentTab } from '../store/hardwareSlice';
import { DetectedProduct } from '../types';
import { PermissionsManager } from '../services/permissions';
import { KitchyAlert } from '../services/kitchyAlert';
import { HapticFeedback } from '../services/haptics';
import {
  lookupBarcode,
  extractBarcodeFromText,
} from '../services/barcodeLookupService';
import { parseOcrBlocksToProducts } from '../utils/receiptOcrParser';
import { ScannerTopBar } from './scanner/ScannerTopBar';
import { ScanModeToggle, ScanMode } from './scanner/ScanModeToggle';
import { CameraPermissionDenied } from './scanner/CameraPermissionDenied';
import { ScannerViewfinder } from './scanner/ScannerViewfinder';
import { DetectedProductsSheet } from './scanner/DetectedProductsSheet';
import { ManualEntryModal } from './scanner/ManualEntryModal';
import { capturePhysicalPhoto } from './scanner/capturePhysicalPhoto';
import { saveDetectedProducts } from './scanner/saveDetectedProducts';

// Compatibilidad: otras pantallas y tests importan estas utilidades desde ScannerScreen
export {
  getProductImageUrl,
  getCategoryImageUrl,
  parseOcrBlocksToProducts,
} from '../utils/receiptOcrParser';

/**
 * Hook compatible para useCodeScanner
 */
export function useCodeScanner(config: {
  codeTypes: string[];
  onCodeScanned: (codes: { value?: string; type?: string }[]) => void;
}) {
  return config;
}

/**
 * ScannerScreen (Módulo de Fricción Cero - Entrada de Datos Híbrida: Cámara OCR + Barcode)
 * Orquesta el estado y los handlers de escaneo; la parte visual vive en ./scanner/*.
 */
export const ScannerScreen: React.FC = () => {
  const dispatch = useAppDispatch();
  const activeHouse = useAppSelector(state => state.auth.activeHouse);
  const userId = useAppSelector(state => state.auth.userId);

  // Modos de escaneo: 'camera' (Cámara en vivo OCR), 'barcode' (Código de Barras)
  const [scanMode, setScanMode] = useState<ScanMode>('camera');
  const [flashOn, setFlashOn] = useState(false);
  const [isProcessingBarcode, setIsProcessingBarcode] = useState(false);
  const [isOcrProcessing, setIsOcrProcessing] = useState(false);
  const [hasCameraPermission, setHasCameraPermission] = useState(true);

  // Estado del ciclo de vida y foco de la app
  const [isAppActive, setIsAppActive] = useState(true);

  // Modal para entrada manual (Empty State)
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);

  // Referencias de Cámara y control de debounce
  const cameraRef = useRef<any>(null);
  const lastBarcodeScanTimestamp = useRef<number>(0);

  // Sensores de cámara nativos
  const device = useCameraDevice('back');
  const { hasPermission: visionCamPerm, requestPermission: requestVisionPerm } =
    useCameraPermission();
  const photoOutput = usePhotoOutput({
    qualityPrioritization: 'balanced',
  });

  // Animaciones: haz láser verde esmeralda y bottom sheet
  const laserAnim = useRef(new Animated.Value(0)).current;
  const bottomSheetSlide = useRef(new Animated.Value(0)).current;

  // Productos detectados (comienza estrictamente vacío)
  const [detectedProducts, setDetectedProducts] = useState<DetectedProduct[]>(
    [],
  );
  const [, setRawOcrText] = useState<string>('');

  // 1. Control del ciclo de vida de la aplicación para apagar la cámara en segundo plano
  useEffect(() => {
    const handleAppStateChange = (nextAppState: AppStateStatus) => {
      setIsAppActive(nextAppState === 'active');
    };
    const subscription = AppState.addEventListener(
      'change',
      handleAppStateChange,
    );
    return () => subscription.remove();
  }, []);

  // 2. Comprobar y solicitar permisos de cámara al montar
  useEffect(() => {
    const verifyPerms = async () => {
      const pmGranted = await PermissionsManager.requestCameraPermission();
      if (!pmGranted) {
        setHasCameraPermission(false);
        return;
      }

      if (!visionCamPerm && requestVisionPerm) {
        const vGranted = await requestVisionPerm();
        setHasCameraPermission(vGranted);
      } else {
        setHasCameraPermission(true);
      }
    };

    verifyPerms();
    // Solo al montar: los permisos se verifican una vez (volver a ejecutarlo re-pediría el permiso)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 3. Animación continua del haz láser
  useEffect(() => {
    const laserLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(laserAnim, {
          toValue: 1,
          duration: 1800,
          useNativeDriver: true,
        }),
        Animated.timing(laserAnim, {
          toValue: 0,
          duration: 1800,
          useNativeDriver: true,
        }),
      ]),
    );
    laserLoop.start();
    return () => laserLoop.stop();
  }, [scanMode, laserAnim]);

  // 4. Animación del Bottom Sheet al detectar productos
  useEffect(() => {
    if (detectedProducts.length > 0) {
      Animated.spring(bottomSheetSlide, {
        toValue: 1,
        tension: 50,
        friction: 8,
        useNativeDriver: true,
      }).start();
    }
  }, [detectedProducts.length, bottomSheetSlide]);

  const addDetected = (product: DetectedProduct) => {
    setDetectedProducts(prev => [
      product,
      ...prev.filter(x => x.name !== product.name),
    ]);
  };

  /**
   * Consulta Open Food Facts con debounce de 1500 ms. Si no hay red o el código no existe se avisa al usuario
   * (nunca se inventa un producto).
   */
  const handleScanBarcodeOnline = async (barcode: string) => {
    const now = Date.now();
    if (now - lastBarcodeScanTimestamp.current < 1500) {
      return;
    }
    lastBarcodeScanTimestamp.current = now;
    setIsProcessingBarcode(true);

    try {
      const result = await lookupBarcode(barcode);
      if (result.status === 'found') {
        Vibration.vibrate(80);
        HapticFeedback.impactAsync();
        addDetected(result.product);
        KitchyAlert.show('Escaneado', `Producto "${result.product.name}"`);
      } else if (result.status === 'not-found') {
        KitchyAlert.show(
          'Producto no encontrado',
          'Ese código de barras no está en la base de datos. Puedes añadirlo a mano con el botón +.',
        );
      } else {
        KitchyAlert.show(
          'Sin conexión',
          'No se ha podido consultar el producto. Comprueba tu conexión o añádelo a mano con el botón +.',
        );
      }
    } finally {
      setIsProcessingBarcode(false);
    }
  };

  /**
   * Configuración de escáner de códigos de barras (useCodeScanner)
   */
  const codeScanner = useCodeScanner({
    codeTypes: ['ean-13', 'ean-8', 'upc-a', 'qr'],
    onCodeScanned: codes => {
      if (codes.length > 0 && codes[0].value) {
        handleScanBarcodeOnline(codes[0].value);
      }
    },
  });

  /** Reconoce un código de barras en una imagen: ML Kit y, si falla, OCR numérico (EAN-13 / EAN-8). */
  const scanBarcodeFromImage = async (imageUri: string): Promise<boolean> => {
    try {
      const barcodes = await BarcodeScanning.scan(imageUri);
      if (barcodes && barcodes.length > 0 && barcodes[0].value) {
        await handleScanBarcodeOnline(barcodes[0].value);
        return true;
      }
    } catch (bcErr) {
      console.warn('Fallo BarcodeScanning.scan:', bcErr);
    }

    try {
      const ocrRes = await TextRecognition.recognize(imageUri);
      const code = extractBarcodeFromText(ocrRes?.text || '');
      if (code) {
        await handleScanBarcodeOnline(code);
        return true;
      }
    } catch (ocrErr) {
      console.warn('Fallo OCR barcode fallback:', ocrErr);
    }
    return false;
  };

  /** OCR de un ticket desde una imagen. Devuelve true si se detectó algún producto. */
  const scanTicketFromImage = async (
    imageUri: string,
    retryHint: string,
  ): Promise<void> => {
    const result = await TextRecognition.recognize(imageUri);
    const { products, rawText } = parseOcrBlocksToProducts(result);
    setRawOcrText(rawText);

    if (products.length === 0) {
      KitchyAlert.show(
        'No se puede escanear el ticket',
        `No se ha podido reconocer el ticket de compra. ${retryHint}`,
        [{ text: 'Volver a intentar' }],
      );
      return;
    }

    Vibration.vibrate([0, 80, 50, 80]);
    HapticFeedback.impactAsync();
    setDetectedProducts(products);
    KitchyAlert.show('Escaneado', 'Ticket de compra');
  };

  const showBarcodeNotRead = (hint: string) =>
    KitchyAlert.show(
      'No se puede escanear el código de barras',
      `No se ha podido leer el código de barras. ${hint}`,
      [{ text: 'Volver a intentar' }],
    );

  /**
   * Captura y OCR de Tickets mediante el sensor físico real y Google ML Kit
   */
  const handleCaptureTicketOcr = async () => {
    if (isOcrProcessing) return;
    setIsOcrProcessing(true);
    setRawOcrText('');

    try {
      const imageUri = await capturePhysicalPhoto(photoOutput, flashOn);
      if (!imageUri) return;
      await scanTicketFromImage(
        imageUri,
        'Por favor, vuelve a intentarlo enfocando bien iluminado y recto.',
      );
    } catch {
      KitchyAlert.show(
        'No se puede escanear el ticket',
        'No se ha podido procesar el ticket de compra. Por favor, vuelve a intentarlo.',
        [{ text: 'Volver a intentar' }],
      );
    } finally {
      setIsOcrProcessing(false);
    }
  };

  /**
   * Disparo físico en Modo Código de Barras (ML Kit Barcode Scanning + fallback OCR numérico)
   */
  const handleCaptureBarcodeReal = async () => {
    if (isProcessingBarcode) return;
    setIsProcessingBarcode(true);

    try {
      const imageUri = await capturePhysicalPhoto(photoOutput, flashOn);
      if (!imageUri) return;
      if (await scanBarcodeFromImage(imageUri)) return;
      showBarcodeNotRead(
        'Por favor, centra bien el código en el recuadro y vuelve a intentarlo.',
      );
    } catch {
      showBarcodeNotRead('Por favor, vuelve a intentarlo.');
    } finally {
      setIsProcessingBarcode(false);
    }
  };

  /**
   * Selección de foto desde la galería para OCR de tickets o códigos de barras
   */
  const handlePickImageTicketOcr = async () => {
    try {
      const res = await launchImageLibrary({ mediaType: 'photo', quality: 1 });
      if (res.didCancel || !res.assets || res.assets.length === 0) return;
      const assetUri = res.assets[0].uri;
      if (!assetUri) return;

      if (scanMode === 'barcode') {
        setIsProcessingBarcode(true);
        try {
          if (!(await scanBarcodeFromImage(assetUri))) {
            showBarcodeNotRead(
              'Por favor, centra bien el código y vuelve a intentarlo.',
            );
          }
        } finally {
          setIsProcessingBarcode(false);
        }
        return;
      }

      setIsOcrProcessing(true);
      await scanTicketFromImage(
        assetUri,
        'Por favor, vuelve a intentarlo con una foto más nítida.',
      );
    } catch {
      KitchyAlert.show(
        'No se puede escanear el ticket',
        'Ha ocurrido un problema al leer la foto. Por favor, vuelve a intentarlo.',
        [{ text: 'Volver a intentar' }],
      );
    } finally {
      setIsOcrProcessing(false);
    }
  };

  /**
   * Guarda los productos detectados en el inventario del hogar activo (Redux + caché + backend).
   */
  const handleSaveProducts = async () => {
    if (detectedProducts.length === 0) return;

    if (!activeHouse?.id) {
      KitchyAlert.show(
        'Necesitas un hogar',
        'Crea un hogar o únete a uno con un código antes de guardar productos en la despensa.',
      );
      return;
    }

    const newItems = await saveDetectedProducts(
      dispatch,
      detectedProducts,
      activeHouse.id,
      userId,
    );
    const totalSum = detectedProducts.reduce((sum, p) => sum + p.totalPrice, 0);

    KitchyAlert.show(
      'Productos guardados',
      `Se han añadido ${newItems.length} artículos${
        totalSum > 0 ? ` por ${totalSum.toFixed(2)} €` : ''
      } al inventario de ${activeHouse.name || 'tu hogar'}.`,
      [
        {
          text: 'Ver Despensa',
          onPress: () => dispatch(setCurrentTab('home')),
        },
      ],
    );
  };

  const isCameraActive =
    isAppActive && hasCameraPermission && !isManualModalOpen;
  const isBusy = isOcrProcessing || isProcessingBarcode;

  return (
    <View style={styles.container}>
      <ScannerTopBar
        houseName={activeHouse?.name || 'Sin hogar'}
        scanMode={scanMode}
        flashOn={flashOn}
        onBack={() => dispatch(setCurrentTab('home'))}
        onToggleFlash={() => setFlashOn(on => !on)}
      />

      <ScanModeToggle scanMode={scanMode} onChange={setScanMode} />

      {!hasCameraPermission ? (
        <CameraPermissionDenied
          onGrantPermission={async () => {
            const pmGranted =
              await PermissionsManager.requestCameraPermission();
            setHasCameraPermission(pmGranted);
          }}
          onManualEntry={() => setIsManualModalOpen(true)}
        />
      ) : (
        <ScannerViewfinder
          device={device}
          cameraRef={cameraRef}
          photoOutput={photoOutput}
          codeScanner={codeScanner}
          isCameraActive={isCameraActive}
          flashOn={flashOn}
          scanMode={scanMode}
          laserAnim={laserAnim}
          isBusy={isBusy}
          onGallery={handlePickImageTicketOcr}
          onShutter={
            scanMode === 'barcode'
              ? handleCaptureBarcodeReal
              : handleCaptureTicketOcr
          }
          onManualEntry={() => setIsManualModalOpen(true)}
        />
      )}

      <DetectedProductsSheet
        products={detectedProducts}
        slide={bottomSheetSlide}
        onClear={() => {
          setDetectedProducts([]);
          setRawOcrText('');
        }}
        onRemove={index =>
          setDetectedProducts(prev => prev.filter((_, i) => i !== index))
        }
        onSave={handleSaveProducts}
        onAddManual={() => setIsManualModalOpen(true)}
      />

      <ManualEntryModal
        visible={isManualModalOpen}
        onClose={() => setIsManualModalOpen(false)}
        onAdd={product => setDetectedProducts(prev => [product, ...prev])}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
});
