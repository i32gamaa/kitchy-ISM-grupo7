import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Colors, Typography } from '../../theme';
import { VectorIcon } from '../../components/VectorIcon';

const formatTimerDisplay = (seconds: number) => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, '0')}:${secs
    .toString()
    .padStart(2, '0')}`;
};

/** Tarjeta del temporizador con Play/Pausa. */
export const TimerCard: React.FC<{
  secondsRemaining: number;
  isRunning: boolean;
  onToggle: () => void;
}> = ({ secondsRemaining, isRunning, onToggle }) => {
  return (
    <View style={styles.timerCard}>
      <View style={styles.timerLeftContent}>
        <View style={styles.timerIconAndNumbers}>
          <VectorIcon name="timer" size={24} color={Colors.primaryGreen} />
          <Text style={styles.timerNumbersText}>
            {formatTimerDisplay(secondsRemaining)}
          </Text>
        </View>
        <Text style={styles.timerPromptText}>
          {isRunning ? 'Temporizador en marcha' : 'Di «iniciar temporizador»'}
        </Text>
      </View>

      <TouchableOpacity
        style={styles.timerPlayButton}
        onPress={onToggle}
        activeOpacity={0.8}
        accessibilityLabel={
          isRunning ? 'Pausar temporizador' : 'Iniciar temporizador'
        }
      >
        <VectorIcon
          name={isRunning ? 'pause' : 'play'}
          size={20}
          color="#000000"
        />
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  timerCard: {
    marginHorizontal: 20,
    backgroundColor: '#162921',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(0, 230, 118, 0.25)',
    paddingHorizontal: 20,
    paddingVertical: 18,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  timerLeftContent: {
    flex: 1,
  },
  timerIconAndNumbers: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 4,
  },
  timerNumbersText: {
    color: '#FFFFFF',
    fontSize: 32,
    fontWeight: '800',
    fontFamily: Typography.family,
    letterSpacing: 1,
  },
  timerPromptText: {
    color: '#9CA3AF',
    fontSize: 13,
    fontWeight: '500',
    fontFamily: Typography.family,
  },
  timerPlayButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#00E676',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#00E676',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 4,
  },
});
