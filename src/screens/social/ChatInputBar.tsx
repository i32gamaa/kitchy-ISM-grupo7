import React from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Platform,
} from 'react-native';
import { Colors } from '../../theme';
import { VectorIcon } from '../../components/VectorIcon';

/** Barra de escritura con adjuntos y botón de envío. */
export const ChatInputBar: React.FC<{
  value: string;
  onChange: (t: string) => void;
  onSend: () => void;
  onToggleMenu: () => void;
  inputRef?: React.Ref<any>;
}> = ({ value, onChange, onSend, onToggleMenu, inputRef }) => {
  return (
    <View style={styles.inputBar}>
      <TouchableOpacity
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        style={styles.attachButton}
        onPress={() => onToggleMenu()}
        activeOpacity={0.7}
        testID="btn-social-attach"
      >
        <VectorIcon name="camera" size={20} color={Colors.primaryGreen} />
      </TouchableOpacity>

      <TextInput
        ref={inputRef}
        style={styles.textInput}
        value={value}
        onChangeText={onChange}
        placeholder="Escribe un mensaje al hogar..."
        placeholderTextColor="#8E8E93"
        multiline
        testID="input-chat-message"
      />

      <TouchableOpacity
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        style={[styles.sendButton, !value.trim() && styles.sendButtonDisabled]}
        onPress={onSend}
        disabled={!value.trim()}
        activeOpacity={0.8}
        testID="btn-chat-send"
      >
        <VectorIcon name="arrow-up" size={18} color="#000000" />
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#1C1C1E',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
    gap: 8,
    marginBottom: Platform.OS === 'ios' ? 12 : 8,
    zIndex: 10,
    elevation: 8,
  },
  attachButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0, 230, 118, 0.12)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  textInput: {
    flex: 1,
    backgroundColor: '#121212',
    color: '#FFFFFF',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    maxHeight: 90,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primaryGreen,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonDisabled: {
    opacity: 0.4,
  },
});
