import { KitchyAlert } from '../../services/kitchyAlert';
import { PermissionsManager } from '../../services/permissions';
import { SocialCollaborationService } from '../../services/socialCollaborationService';

/**
 * Envío de fotos/vídeos al chat desde la galería o la cámara. Si el selector nativo no está disponible se avisa
 * al usuario; nunca se envía una imagen inventada al chat del hogar.
 */
export function useChatMedia(params: {
  houseId: string;
  userId: string;
  fullName: string;
  caption: string;
  clearInput: () => void;
  closeMenu: () => void;
}) {
  const { houseId, userId, fullName, caption, clearInput, closeMenu } = params;

  const send = async (
    asset: any,
    defaultName: string,
    withVideoFlag: boolean,
  ) => {
    await SocialCollaborationService.sendMediaMessage(
      houseId,
      {
        uri: asset.uri,
        type: asset.type || 'image/jpeg',
        fileName: asset.fileName || defaultName,
        ...(withVideoFlag ? { isVideo: asset.type?.startsWith('video/') } : {}),
      },
      caption.trim(),
      userId,
      fullName,
    );
  };

  const pickFromGallery = () => {
    closeMenu();
    clearInput();
    try {
      const { launchImageLibrary } = require('react-native-image-picker');
      launchImageLibrary(
        { mediaType: 'mixed', quality: 0.8 },
        async (response: any) => {
          if (
            response.didCancel ||
            !response.assets ||
            response.assets.length === 0
          )
            return;
          await send(response.assets[0], 'adjunto.jpg', true);
        },
      );
    } catch {
      KitchyAlert.show(
        'Galería no disponible',
        'No se ha podido abrir la galería en este dispositivo.',
      );
    }
  };

  const captureWithCamera = async () => {
    closeMenu();
    const hasPerm = await PermissionsManager.requestCameraPermission();
    if (!hasPerm) return;
    clearInput();
    try {
      const { launchCamera } = require('react-native-image-picker');
      launchCamera(
        { mediaType: 'photo', quality: 0.8 },
        async (response: any) => {
          if (
            response.didCancel ||
            !response.assets ||
            response.assets.length === 0
          )
            return;
          await send(response.assets[0], 'camara_foto.jpg', false);
        },
      );
    } catch {
      KitchyAlert.show(
        'Cámara no disponible',
        'No se ha podido abrir la cámara en este dispositivo.',
      );
    }
  };

  return { pickFromGallery, captureWithCamera };
}
