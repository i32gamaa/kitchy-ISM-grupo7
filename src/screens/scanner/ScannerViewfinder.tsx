import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  ActivityIndicator,
} from 'react-native';
import { Camera } from 'react-native-vision-camera';
import { Colors } from '../../theme';
import { VectorIcon } from '../../components/VectorIcon';

const LASER_MARGIN = 8;
const BARCODE_FRAME_HEIGHT = 160;
const TICKET_FRAME_HEIGHT = 360;

/** Visor de cámara en vivo con recuadro de enfoque, haz láser y botones de galería / disparo / entrada manual. */
export const ScannerViewfinder: React.FC<{
  device: any;
  cameraRef: React.RefObject<any>;
  photoOutput: any;
  codeScanner: any;
  isCameraActive: boolean;
  flashOn: boolean;
  scanMode: 'camera' | 'barcode';
  laserAnim: Animated.Value;
  isBusy: boolean;
  onGallery: () => void;
  onShutter: () => void;
}> = ({
  device,
  cameraRef,
  photoOutput,
  codeScanner,
  isCameraActive,
  flashOn,
  scanMode,
  laserAnim,
  isBusy,
  onGallery,
  onShutter,
}) => {
  // El haz recorre el recuadro de arriba (top: 0) a abajo; el recorrido deja margen para el brillo del haz
  const translateYBarcode = laserAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [LASER_MARGIN, BARCODE_FRAME_HEIGHT - LASER_MARGIN],
  });
  const translateYTicket = laserAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [LASER_MARGIN, TICKET_FRAME_HEIGHT - LASER_MARGIN],
  });
  return (
    <View style={styles.cameraViewportContainer}>
      {/* Stream de Vídeo de la Cámara Real si hay dispositivo */}
      {device != null ? (
        <Camera
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          device={device}
          isActive={isCameraActive}
          mode="camera"
          torch={flashOn ? 'on' : 'off'}
          outputs={[photoOutput]}
          {...({ codeScanner } as any)}
        />
      ) : (
        <View style={styles.cameraDarkBackdrop}>
          <View style={styles.simulatedCameraBackground} />
        </View>
      )}

      {/* Overlay Oscuro con Recuadro de Enfoque */}
      <View style={styles.cameraOverlayDarkScrim} />

      {/* Recuadro de Enfoque Centrado: Código de Barras o Ticket Completo */}
      {scanMode === 'barcode' ? (
        <View style={styles.viewfinderBarcodeFrame}>
          <View style={[styles.cornerBracket, styles.topLeftBracket]} />
          <View style={[styles.cornerBracket, styles.topRightBracket]} />
          <View style={[styles.cornerBracket, styles.bottomLeftBracket]} />
          <View style={[styles.cornerBracket, styles.bottomRightBracket]} />

          <View style={styles.barcodeViewContent}>
            <View style={styles.barcodeVisualTarget}>
              <VectorIcon name="barcode" size={68} color="#00E676" />
            </View>
            <Text style={styles.barcodeTargetHint}>
              Centra el código de barras en el recuadro
            </Text>
          </View>

          {/* Haz láser verde animado centrado en código de barras */}
          <Animated.View
            style={[
              styles.laserLine,
              { transform: [{ translateY: translateYBarcode }] },
            ]}
          >
            <View style={styles.laserGlow} />
          </Animated.View>
        </View>
      ) : (
        <View style={styles.viewfinderTicketFrame}>
          <View style={[styles.cornerBracket, styles.topLeftBracket]} />
          <View style={[styles.cornerBracket, styles.topRightBracket]} />
          <View style={[styles.cornerBracket, styles.bottomLeftBracket]} />
          <View style={[styles.cornerBracket, styles.bottomRightBracket]} />

          <View style={styles.ticketHintContainer}>
            <VectorIcon
              name="camera"
              size={32}
              color="rgba(0, 230, 118, 0.45)"
            />
            <Text style={styles.ticketTargetHint}>
              Enfoca el ticket de compra completo
            </Text>
          </View>

          {/* Haz láser verde animado centrado para ticket */}
          <Animated.View
            style={[
              styles.laserLine,
              { transform: [{ translateY: translateYTicket }] },
            ]}
          >
            <View style={styles.laserGlow} />
          </Animated.View>
        </View>
      )}

      {/* Controles y Botón Físico de Disparo Real (Cero Simulaciones) */}
      <View style={styles.cameraActionRow}>
        {/* Botón Galería para procesar tickets de almacenamiento */}
        <TouchableOpacity
          style={styles.galleryButton}
          onPress={onGallery}
          activeOpacity={0.7}
          testID="btn-ocr-gallery"
        >
          <VectorIcon name="image" size={22} color="#FFFFFF" />
        </TouchableOpacity>

        {/* BOTÓN FÍSICO DE DISPARO REAL (Obturador Central Hardware) */}
        <TouchableOpacity
          style={styles.shutterButtonOuter}
          onPress={onShutter}
          disabled={isBusy}
          activeOpacity={0.8}
          testID="btn-physical-shutter"
        >
          {isBusy ? (
            <ActivityIndicator color={Colors.primaryGreen} size="large" />
          ) : (
            <View style={styles.shutterButtonInner}>
              <VectorIcon name="camera" size={26} color="#000000" />
            </View>
          )}
        </TouchableOpacity>

        {/* Hueco simétrico a la galería para que el obturador quede centrado */}
        <View style={styles.manualEntryIconBtn} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  cameraViewportContainer: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cameraDarkBackdrop: {
    ...(StyleSheet.absoluteFill as any),
    backgroundColor: '#0A0A0C',
  },
  simulatedCameraBackground: {
    ...(StyleSheet.absoluteFill as any),
    backgroundColor: '#121214',
    opacity: 0.8,
  },
  cameraOverlayDarkScrim: {
    ...(StyleSheet.absoluteFill as any),
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
  },
  viewfinderBarcodeFrame: {
    width: 290,
    height: BARCODE_FRAME_HEIGHT,
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 16,
  },
  viewfinderTicketFrame: {
    width: 290,
    height: TICKET_FRAME_HEIGHT,
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 16,
  },
  ticketHintContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  ticketTargetHint: {
    color: '#9CA3AF',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 10,
    maxWidth: 240,
  },
  cornerBracket: {
    position: 'absolute',
    width: 26,
    height: 26,
    borderColor: Colors.primaryGreen,
  },
  topLeftBracket: {
    top: 0,
    left: 0,
    borderTopWidth: 3,
    borderLeftWidth: 3,
    borderTopLeftRadius: 10,
  },
  topRightBracket: {
    top: 0,
    right: 0,
    borderTopWidth: 3,
    borderRightWidth: 3,
    borderTopRightRadius: 10,
  },
  bottomLeftBracket: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 3,
    borderLeftWidth: 3,
    borderBottomLeftRadius: 10,
  },
  bottomRightBracket: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 3,
    borderRightWidth: 3,
    borderBottomRightRadius: 10,
  },
  laserLine: {
    position: 'absolute',
    // Sin «top» el haz parte del centro del recuadro (la posición estática del flex) y se salía por abajo
    top: 0,
    left: 10,
    right: 10,
    height: 2,
    backgroundColor: Colors.primaryGreen,
  },
  laserGlow: {
    height: 6,
    backgroundColor: Colors.primaryGreen,
    opacity: 0.5,
    borderRadius: 3,
    transform: [{ translateY: -2 }],
  },
  barcodeViewContent: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  barcodeVisualTarget: {
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(0, 230, 118, 0.3)',
  },
  barcodeTargetHint: {
    color: '#9CA3AF',
    fontSize: 11,
    textAlign: 'center',
    marginTop: 12,
    maxWidth: 220,
  },
  cameraActionRow: {
    position: 'absolute',
    bottom: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    width: '100%',
    paddingHorizontal: 30,
  },
  galleryButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(28, 28, 30, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  shutterButtonOuter: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: Colors.primaryGreen,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 8,
  },
  shutterButtonInner: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: Colors.primaryGreen,
    justifyContent: 'center',
    alignItems: 'center',
  },
  manualEntryIconBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
});
