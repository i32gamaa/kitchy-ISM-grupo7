import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Colors, Typography } from '../../theme';
import { VectorIcon } from '../../components/VectorIcon';

/** Banner para escanear un ticket o usar NFC. */
export const ScanBanner: React.FC<{ onPress: () => void }> = ({ onPress }) => {
  return (
    <TouchableOpacity
      style={styles.bannerContainer}
      onPress={onPress}
      activeOpacity={0.88}
    >
      <View style={styles.bannerIconBox}>
        <VectorIcon name="camera" size={24} color={Colors.primaryGreen} />
      </View>
      <View style={styles.bannerTextBox}>
        <Text style={styles.bannerTitle}>
          ¡Escanea tu primer ticket o usa NFC!
        </Text>
        <Text style={styles.bannerSubtitle}>
          Añade lo que compres y toda tu casa lo verá al instante.
        </Text>
        <View style={styles.bannerActionRow}>
          <Text style={styles.bannerActionLink}>
            Toca para cámara o NFC &gt;
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  bannerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#13231B',
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: 'rgba(0, 230, 118, 0.35)',
    padding: 18,
    marginTop: 22,
    shadowColor: '#00E676',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 4,
  },
  bannerIconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: 'rgba(0, 230, 118, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  bannerTextBox: {
    flex: 1,
  },
  bannerTitle: {
    fontSize: 14,
    fontWeight: '700',
    fontFamily: Typography.heading,
    color: '#FFFFFF',
  },
  bannerSubtitle: {
    fontSize: 11.5,
    color: '#A7F3D0',
    marginTop: 3,
    lineHeight: 16,
  },
  bannerActionRow: {
    marginTop: 6,
  },
  bannerActionLink: {
    color: Colors.primaryGreen,
    fontSize: 12,
    fontWeight: '600',
    fontFamily: Typography.headingSemiBold,
  },
});
