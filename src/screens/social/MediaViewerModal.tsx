import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Modal,
} from 'react-native';
import { Colors } from '../../theme';
import { VectorIcon } from '../../components/VectorIcon';
import { ZoomableImage } from './ZoomableImage';

export interface ViewerMedia {
  url: string;
  isVideo?: boolean;
  caption?: string;
}

/** Visor multimedia a pantalla completa. */
export const MediaViewerModal: React.FC<{
  media: ViewerMedia;
  onClose: () => void;
}> = ({ media, onClose }) => {
  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={() => onClose()}
    >
      <View style={styles.viewerModalBackdrop}>
        <TouchableOpacity
          style={styles.viewerCloseBtn}
          onPress={() => onClose()}
        >
          <VectorIcon name="close" size={22} color="#FFFFFF" />
        </TouchableOpacity>

        <View style={styles.viewerContent}>
          {media.isVideo ? (
            <Image
              source={{ uri: media.url }}
              style={styles.fullScreenImage}
              resizeMode="contain"
            />
          ) : (
            <ZoomableImage uri={media.url} />
          )}
          {media.isVideo && (
            <View style={styles.videoPlayerNotice}>
              <View style={styles.playButtonCircleBig}>
                <VectorIcon name="play" size={26} color="#000000" />
              </View>
              <Text style={styles.videoPlayerNoticeText}>
                Reproduciendo vídeo HD
              </Text>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  viewerModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.95)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  viewerCloseBtn: {
    position: 'absolute',
    top: 50,
    right: 20,
    zIndex: 10,
    padding: 8,
  },
  viewerContent: {
    width: '90%',
    height: '85%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fullScreenImage: {
    width: '100%',
    height: '100%',
  },
  videoPlayerNotice: {
    position: 'absolute',
    alignItems: 'center',
  },
  playButtonCircleBig: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: Colors.primaryGreen,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  videoPlayerNoticeText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontFamily: 'Inter-Medium',
  },
});
