import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { Colors } from '../../theme';
import { HouseMember } from '../../types';
import { resolveAvatarUrl } from '../../utils/avatar';

/** Miembro del hogar en la tira superior (avatar, estado en línea y rol). */
export const MemberPill: React.FC<{
  member: HouseMember;
  onPress: (m: HouseMember) => void;
}> = ({ member, onPress }) => {
  const initials = member.fullName
    .split(' ')
    .map(n => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <TouchableOpacity
      style={styles.memberPill}
      testID={`member-pill-${member.userId}`}
      onPress={() => onPress(member)}
      activeOpacity={0.7}
    >
      <View style={styles.memberAvatarContainer}>
        {resolveAvatarUrl(member.avatarUrl) ? (
          <Image
            source={{ uri: resolveAvatarUrl(member.avatarUrl) }}
            style={styles.memberAvatarImg}
          />
        ) : (
          <View style={styles.memberAvatarFallback}>
            <Text style={styles.memberAvatarInitials}>{initials}</Text>
          </View>
        )}

        {/* Indicador Luminoso Verde Esmeralda en Tiempo Real (#00E676) */}
        {member.isOnline && (
          <View
            style={styles.onlineDot}
            testID={`online-indicator-${member.userId}`}
          />
        )}
      </View>

      <Text style={styles.memberName} numberOfLines={1}>
        {member.fullName.split(' ')[0]}
      </Text>
      <Text style={styles.memberRoleBadge}>{member.role}</Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  memberPill: {
    alignItems: 'center',
    width: 64,
  },
  memberAvatarContainer: {
    position: 'relative',
    marginBottom: 4,
  },
  memberAvatarImg: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#2C2C2E',
  },
  memberAvatarFallback: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#2C2C2E',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  memberAvatarInitials: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: 'Poppins-Bold',
  },
  onlineDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: Colors.primaryGreen,
    borderWidth: 2,
    borderColor: '#161618',
  },
  memberName: {
    fontSize: 11,
    fontWeight: '500',
    color: '#FFFFFF',
    fontFamily: 'Inter-Medium',
    textAlign: 'center',
  },
  memberRoleBadge: {
    fontSize: 9,
    color: '#9CA3AF',
    fontFamily: 'Inter-Regular',
    marginTop: 1,
  },
});
