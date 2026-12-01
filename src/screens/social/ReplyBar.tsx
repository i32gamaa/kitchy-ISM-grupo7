import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Colors } from '../../theme';
import { HouseMessage } from '../../types';

/** Barra flotante "Respondiendo a…". */
export const ReplyBar: React.FC<{
  message: HouseMessage;
  onCancel: () => void;
}> = ({ message, onCancel }) => {
  return (
    <View style={styles.replyBarContainer}>
      <View style={styles.replyBarAccent} />
      <View style={styles.replyBarContent}>
        <Text style={styles.replyBarAuthor}>
          Respondiendo a {message.senderName}
        </Text>
        <Text style={styles.replyBarSnippet} numberOfLines={1}>
          {message.content ||
            (message.messageType === 'IMAGE' ? 'Foto' : 'Acción')}
        </Text>
      </View>
      <TouchableOpacity
        style={styles.replyBarCloseBtn}
        onPress={() => onCancel()}
        activeOpacity={0.7}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      >
        <Text style={styles.replyBarCloseText}>✕</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  replyBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#26262E',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    marginHorizontal: 12,
  },
  replyBarAccent: {
    width: 3.5,
    height: '100%',
    backgroundColor: Colors.primaryGreen,
    borderRadius: 2,
    marginRight: 8,
  },
  replyBarContent: {
    flex: 1,
  },
  replyBarAuthor: {
    fontSize: 11.5,
    fontWeight: '700',
    color: Colors.primaryGreen,
    fontFamily: 'Poppins-Bold',
  },
  replyBarSnippet: {
    fontSize: 12,
    color: '#9CA3AF',
    fontFamily: 'Inter-Regular',
    marginTop: 1,
  },
  replyBarCloseBtn: {
    padding: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  replyBarCloseText: {
    color: '#9CA3AF',
    fontSize: 14,
    fontWeight: 'bold',
  },
});
