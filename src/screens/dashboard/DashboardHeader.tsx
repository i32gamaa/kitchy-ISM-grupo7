import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { Colors, Typography } from '../../theme';
import { VectorIcon } from '../../components/VectorIcon';
import { House } from '../../types';
import { avatarInitial, resolveAvatarUrl } from '../../utils/avatar';

/** Cabecera: saludo, selector de hogar, campana de notificaciones y avatar. */
export const DashboardHeader: React.FC<{
  fullName: string;
  houseName: string;
  houses: House[];
  activeHouseId: string;
  avatarUrl?: string;
  totalNotificationsCount: number;
  onOpenHousePicker: () => void;
  onOpenNotifications: () => void;
  onOpenProfile: () => void;
}> = ({
  fullName,
  houseName,
  houses,
  activeHouseId,
  avatarUrl,
  totalNotificationsCount,
  onOpenHousePicker,
  onOpenNotifications,
  onOpenProfile,
}) => {
  // Si la foto no carga (sin red, borrada) se vuelve a la inicial en vez de dejar un círculo vacío
  const [avatarFailed, setAvatarFailed] = useState(false);
  const resolvedAvatar = resolveAvatarUrl(avatarUrl);
  useEffect(() => setAvatarFailed(false), [resolvedAvatar]);
  const shownAvatar = avatarFailed ? undefined : resolvedAvatar;

  return (
    <View style={styles.header}>
      <View>
        <Text style={styles.appTitle}>kitchy</Text>
        <Text style={styles.welcomeText}>Tu cocina, {fullName}.</Text>

        {/* Selector Multihogar con Vector Icon y Hogar Secundario (Figma Screen 1) */}
        <TouchableOpacity
          style={styles.houseSelector}
          onPress={() => onOpenHousePicker()}
          activeOpacity={0.7}
        >
          <VectorIcon name="house" size={17} color={Colors.primaryGreen} />
          <Text style={styles.houseName}>{houseName}</Text>
          <VectorIcon name="chevron-down" size={12} color="#9CA3AF" />
          {houses.length > 1 && (
            <Text style={styles.secondaryHouseHint}>
              {houses.length === 2
                ? `+ ${houses.find(h => h.id !== activeHouseId)?.name}`
                : `+ ${houses.length - 1} más`}
            </Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Acciones Superiores Derechas: Campanita de Notificaciones y Avatar */}
      <View style={styles.headerRightActions}>
        <TouchableOpacity
          style={styles.notificationBellBtn}
          onPress={() => {
            onOpenNotifications();
          }}
          activeOpacity={0.8}
          testID="btn-dashboard-notifications"
        >
          <VectorIcon name="bell" size={20} color="#FFFFFF" />
          {totalNotificationsCount > 0 && (
            <View style={styles.bellBadge}>
              <Text style={styles.bellBadgeText}>
                {totalNotificationsCount > 99 ? '99+' : totalNotificationsCount}
              </Text>
            </View>
          )}
        </TouchableOpacity>

        {/* Avatar del usuario logueado -> Acceso directo a Mi Perfil */}
        <TouchableOpacity
          style={styles.userAvatarBtn}
          onPress={() => onOpenProfile()}
          activeOpacity={0.8}
          testID="btn-dashboard-profile"
        >
          {shownAvatar ? (
            <Image
              source={{ uri: shownAvatar }}
              onError={() => setAvatarFailed(true)}
              style={styles.userAvatarImg}
              resizeMode="cover"
            />
          ) : (
            <Text style={styles.userAvatarInitial}>
              {avatarInitial(fullName)}
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
  },
  appTitle: {
    fontSize: 28,
    fontWeight: '800',
    fontFamily: Typography.heading,
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  welcomeText: {
    fontSize: 13,
    color: '#9CA3AF',
    marginTop: 2,
  },
  houseSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E1E24',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    marginTop: 8,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  houseName: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    fontFamily: Typography.heading,
    marginLeft: 6,
    marginRight: 4,
  },
  secondaryHouseHint: {
    color: '#6B7280',
    fontSize: 11,
    marginLeft: 8,
    fontWeight: '500',
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
  },
  notificationBellBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#1E1E24',
    borderWidth: 1.2,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  bellBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: Colors.primaryGreen,
    borderRadius: 9,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#121214',
  },
  bellBadgeText: {
    color: '#000000',
    fontSize: 10,
    fontWeight: '800',
    fontFamily: Typography.bodySemiBold,
  },
  userAvatarBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#3A3A3C',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 4,
    overflow: 'hidden',
  },
  userAvatarImg: {
    width: '100%',
    height: '100%',
  },
  userAvatarInitial: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: Typography.headingSemiBold,
  },
});
