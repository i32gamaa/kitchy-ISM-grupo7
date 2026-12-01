import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Colors } from '../../theme';
import { VectorIcon } from '../../components/VectorIcon';

/** Cabecera del chat: volver, nombre del hogar, conectados e invitar. */
export const ChatHeader: React.FC<{
  houseName?: string;
  onlineCount: number;
  onBack: () => void;
  onInvite: () => void;
}> = ({ houseName, onlineCount, onBack, onInvite }) => {
  return (
    <View style={styles.header}>
      <TouchableOpacity
        style={styles.backButton}
        onPress={() => onBack()}
        activeOpacity={0.7}
        testID="btn-social-back"
      >
        <VectorIcon name="chevron-left" size={20} color="#FFFFFF" />
      </TouchableOpacity>

      <View style={styles.headerInfo}>
        <Text style={styles.headerTitle}>
          {houseName || 'Comunidad del Hogar'}
        </Text>
        <Text style={styles.headerSubtitle}>
          {onlineCount} conectados ahora
        </Text>
      </View>

      <TouchableOpacity
        style={styles.inviteButton}
        onPress={() => onInvite()}
        activeOpacity={0.8}
        testID="btn-social-invite"
      >
        <VectorIcon name="plus" size={14} color="#000000" />
        <Text style={styles.inviteButtonText}>Invitar</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#1C1C1E',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  headerInfo: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: 'Poppins-Bold',
  },
  headerSubtitle: {
    fontSize: 12,
    color: Colors.primaryGreen,
    fontFamily: 'Inter-Medium',
  },
  inviteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primaryGreen,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 4,
  },
  inviteButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#000000',
    fontFamily: 'Poppins-SemiBold',
  },
});
