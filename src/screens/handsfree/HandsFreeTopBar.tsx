import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
} from 'react-native';
import { Colors, Typography } from '../../theme';
import { VectorIcon } from '../../components/VectorIcon';

/** Cabecera: volver, chip de voz y chip de gestos (con micro-punto reactivo del sensor). */
export const HandsFreeTopBar: React.FC<{
  isMicListening: boolean;
  isProximityActive: boolean;
  hardwareDotAnim: Animated.Value;
  onBack: () => void;
  onToggleMic: () => void;
  onToggleProximity: () => void;
}> = ({
  isMicListening,
  isProximityActive,
  hardwareDotAnim,
  onBack,
  onToggleMic,
  onToggleProximity,
}) => {
  return (
    <View style={styles.topNavigation}>
      <TouchableOpacity
        style={styles.backCircleButton}
        onPress={onBack}
        activeOpacity={0.7}
        accessibilityLabel="Volver al menú de recetas"
      >
        <VectorIcon name="chevron-left" size={20} color="#FFFFFF" />
      </TouchableOpacity>

      <View style={styles.topRightControls}>
        {/* Chip "Control por Voz" Interactivo */}
        <TouchableOpacity
          style={[
            styles.voiceTopPill,
            isMicListening
              ? styles.voiceTopPillActive
              : styles.voiceTopPillInactive,
          ]}
          onPress={onToggleMic}
          activeOpacity={0.8}
          testID="pill-toggle-mic"
        >
          <VectorIcon
            name="mic"
            size={13}
            color={isMicListening ? '#00E676' : '#9CA3AF'}
          />
          <Text
            style={[
              styles.voiceTopPillText,
              isMicListening
                ? styles.voiceTopPillTextActive
                : styles.voiceTopPillTextInactive,
            ]}
          >
            {isMicListening ? 'Voz activa' : 'Voz pausada'}
          </Text>
          <View
            style={[
              styles.voiceIndicatorDot,
              isMicListening && styles.voiceIndicatorDotActive,
            ]}
          />
        </TouchableOpacity>

        {/* Chip "Gestos activos" en Esmeralda Oscuro */}
        <TouchableOpacity
          style={[
            styles.gesturesPill,
            !isProximityActive && styles.gesturesPillInactive,
          ]}
          onPress={() => {
            onToggleProximity();
          }}
          activeOpacity={0.8}
        >
          <VectorIcon
            name="hand-wave"
            size={14}
            color={isProximityActive ? Colors.primaryGreen : '#9CA3AF'}
          />
          <Text
            style={[
              styles.gesturesPillText,
              !isProximityActive && styles.gesturesPillTextInactive,
            ]}
          >
            {isProximityActive ? 'Gestos activos' : 'Gestos pausados'}
          </Text>
          {/* Micro-punto de hardware reactivo: Parpadea en verde neón al detectar movimiento físico */}
          <Animated.View
            style={[
              styles.gestureIndicatorDot,
              isProximityActive && styles.gestureIndicatorDotActive,
              {
                opacity: hardwareDotAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [isProximityActive ? 0.7 : 0.2, 1.0],
                }),
                transform: [
                  {
                    scale: hardwareDotAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [1.0, 1.9],
                    }),
                  },
                ],
              },
            ]}
          />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  topNavigation: {
    position: 'absolute',
    top: 48,
    left: 20,
    right: 20,
    zIndex: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  topRightControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  voiceTopPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#162921',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(0, 230, 118, 0.35)',
    gap: 6,
  },
  voiceTopPillActive: {
    backgroundColor: '#162921',
    borderColor: 'rgba(0, 230, 118, 0.5)',
  },
  voiceTopPillInactive: {
    backgroundColor: '#242426',
    borderColor: '#3A3A3C',
  },
  voiceTopPillText: {
    color: '#00E676',
    fontSize: 12,
    fontWeight: '600',
    fontFamily: Typography.family,
  },
  voiceTopPillTextActive: {
    color: '#00E676',
  },
  voiceTopPillTextInactive: {
    color: '#9CA3AF',
  },
  voiceIndicatorDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#6B7280',
  },
  voiceIndicatorDotActive: {
    backgroundColor: '#00E676',
  },
  backCircleButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(28, 28, 30, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  gesturesPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#162921',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(0, 230, 118, 0.35)',
    gap: 8,
  },
  gesturesPillInactive: {
    backgroundColor: '#242426',
    borderColor: '#3A3A3C',
  },
  gesturesPillText: {
    color: '#00E676',
    fontSize: 13,
    fontWeight: '600',
    fontFamily: Typography.family,
  },
  gesturesPillTextInactive: {
    color: '#9CA3AF',
  },
  gestureIndicatorDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#6B7280',
  },
  gestureIndicatorDotActive: {
    backgroundColor: '#00E676',
  },
});
