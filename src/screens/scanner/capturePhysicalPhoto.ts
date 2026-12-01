import { launchCamera } from 'react-native-image-picker';

/**
 * Captura física real desde la cámara con soporte híbrido:
 * 1. VisionCamera v5 `photoOutput.capturePhoto()`.
 * 2. Fallback resiliente a la cámara nativa de Android (`launchCamera`).
 * Devuelve la URI del fichero o null si se cancela / falla.
 */
export async function capturePhysicalPhoto(
  photoOutput: any,
  flashOn: boolean,
): Promise<string | null> {
  try {
    if (photoOutput && typeof photoOutput.capturePhoto === 'function') {
      const photo = await photoOutput.capturePhoto(
        { flashMode: flashOn ? 'on' : 'off' },
        {},
      );
      if (photo) {
        const tempPath = await photo.saveToTemporaryFileAsync();
        if (typeof photo.dispose === 'function') {
          photo.dispose();
        }
        if (tempPath) {
          return tempPath.startsWith('file://')
            ? tempPath
            : `file://${tempPath}`;
        }
      }
    }
  } catch (vcErr) {
    console.warn('capturePhoto no disponible en este ciclo:', vcErr);
  }

  try {
    return await new Promise<string | null>(resolve => {
      launchCamera(
        {
          mediaType: 'photo',
          cameraType: 'back',
          quality: 1,
          saveToPhotos: false,
        },
        (response: any) => {
          if (
            response.didCancel ||
            response.errorCode ||
            !response.assets?.length
          ) {
            resolve(null);
          } else {
            resolve(response.assets[0].uri || null);
          }
        },
      );
    });
  } catch (pickerErr) {
    console.warn('launchCamera fallback failed:', pickerErr);
    return null;
  }
}
