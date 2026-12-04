import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Colors } from '../../theme';
import { VectorIcon } from '../../components/VectorIcon';

/** Menú flotante de adjuntos (cámara / galería). */
export const MediaMenu: React.FC<{
  onCamera: () => void;
  onGallery: () => void;
  /** Alto del teclado abierto: el menú sube con la barra de escritura en vez de quedar tapado por el teclado. */
  keyboardHeight?: number;
}> = ({ onCamera, onGallery, keyboardHeight = 0 }) => {
  return (
    <View
      style={[styles.mediaMenuOverlay, { bottom: 68 + keyboardHeight }]}
      testID="chat-media-menu"
    >
      <TouchableOpacity
        style={styles.mediaMenuItem}
        onPress={onCamera}
        activeOpacity={0.8}
      >
        <VectorIcon name="camera" size={18} color={Colors.primaryGreen} />
        <Text style={styles.mediaMenuText}>Hacer Foto / Vídeo</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.mediaMenuItem}
        onPress={onGallery}
        activeOpacity={0.8}
      >
        <VectorIcon name="image" size={18} color={Colors.primaryGreen} />
        <Text style={styles.mediaMenuText}>Elegir de Galería</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  mediaMenuOverlay: {
    position: 'absolute',
    bottom: 68,
    left: 12,
    backgroundColor: '#2C2C2E',
    borderRadius: 14,
    padding: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 12,
    zIndex: 20,
  },
  mediaMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 10,
  },
  mediaMenuText: {
    fontSize: 13,
    color: '#FFFFFF',
    fontFamily: 'Inter-Medium',
  },
});
