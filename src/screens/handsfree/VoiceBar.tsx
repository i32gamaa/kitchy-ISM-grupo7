import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Animated,
} from 'react-native';
import { Colors, Typography } from '../../theme';
import { VectorIcon } from '../../components/VectorIcon';
import { VoiceFeedback } from './useHandsFreeVoice';

/** Barra inferior de voz: feedback, botón de micrófono con ecualizador y chips de comandos rápidos. */
export const VoiceBar: React.FC<{
  isMicListening: boolean;
  voiceFeedback: VoiceFeedback | null;
  heardText: string;
  assistantVoiceEnabled: boolean;
  onToggleAssistantVoice: () => void;
  waves: Animated.Value[];
  isTimerRunning: boolean;
  totalSteps: number;
  currentStepIndex: number;
  onToggleMic: () => void;
  onCommand: (text: string) => void;
}> = ({
  isMicListening,
  voiceFeedback,
  heardText,
  assistantVoiceEnabled,
  onToggleAssistantVoice,
  waves,
  isTimerRunning,
  totalSteps,
  currentStepIndex,
  onToggleMic,
  onCommand,
}) => {
  return (
    <View style={styles.floatingAudioBar}>
      {/* Banner de feedback táctil y confirmación de comandos por voz */}
      {voiceFeedback && (
        <View
          style={[
            styles.voiceFeedbackBubble,
            voiceFeedback.type === 'success' &&
              styles.voiceFeedbackBubbleSuccess,
            voiceFeedback.type === 'error' && styles.voiceFeedbackBubbleError,
          ]}
          testID="voice-feedback-banner"
        >
          <View
            style={[
              styles.voiceFeedbackDot,
              voiceFeedback.type === 'success' &&
                styles.voiceFeedbackDotSuccess,
              voiceFeedback.type === 'error' && styles.voiceFeedbackDotError,
            ]}
          />
          <Text style={styles.voiceFeedbackText}>{voiceFeedback.message}</Text>
        </View>
      )}

      {/* Lo que el micrófono va entendiendo, en directo */}
      {isMicListening && (
        <Text
          style={styles.heardText}
          numberOfLines={1}
          testID="voice-heard-text"
        >
          {heardText ? `Te he oído: «${heardText}»` : 'Habla ahora…'}
        </Text>
      )}

      <View style={styles.controlsRow}>
        {/* Micrófono: pulsar para activar/pausar */}
        <TouchableOpacity
          style={[
            styles.micActionButton,
            isMicListening && styles.micActionButtonActive,
          ]}
          onPress={onToggleMic}
          activeOpacity={0.85}
          testID="btn-toggle-mic-cooking"
        >
          <View
            style={[
              styles.micIconCircle,
              isMicListening && styles.micIconCircleActive,
            ]}
          >
            <VectorIcon
              name="mic"
              size={22}
              color={isMicListening ? '#000000' : Colors.primaryGreen}
            />
          </View>

          <View style={styles.micButtonTextCol}>
            <Text
              style={[
                styles.micButtonMainText,
                isMicListening && styles.micButtonMainTextActive,
              ]}
            >
              {isMicListening
                ? 'Escuchando tu voz...'
                : 'Pulsar para activar micrófono'}
            </Text>
            <Text style={styles.micButtonSubText}>
              {isMicListening
                ? 'Di «siguiente paso», «paso anterior» o «repite el paso»'
                : 'Y di «siguiente paso», «paso anterior»…'}
            </Text>
          </View>

          {/* Mini ecualizador o badge cuando está activo */}
          {isMicListening ? (
            <View style={styles.equalizerRowSmall}>
              {waves.slice(0, 5).map((waveAnim, wIdx) => (
                <Animated.View
                  key={`wave-${wIdx}`}
                  style={[
                    styles.equalizerBarSmall,
                    {
                      transform: [{ scaleY: waveAnim }],
                    },
                  ]}
                />
              ))}
            </View>
          ) : (
            <View style={styles.micIdleBadge}>
              <Text style={styles.micIdleBadgeText}>APAGADO</Text>
            </View>
          )}
        </TouchableOpacity>

        {/* Interruptor claro: ¿el asistente lee los pasos en voz alta? */}
        <TouchableOpacity
          style={[
            styles.assistantToggle,
            assistantVoiceEnabled && styles.assistantToggleActive,
          ]}
          onPress={onToggleAssistantVoice}
          activeOpacity={0.85}
          accessibilityLabel={
            assistantVoiceEnabled
              ? 'Silenciar la voz del asistente'
              : 'Activar la voz del asistente'
          }
          testID="btn-toggle-assistant-voice"
        >
          <VectorIcon
            name={assistantVoiceEnabled ? 'volume-high' : 'volume-off'}
            size={22}
            color={assistantVoiceEnabled ? '#00E676' : '#9CA3AF'}
          />
          <Text
            style={[
              styles.assistantToggleLabel,
              assistantVoiceEnabled && styles.assistantToggleLabelActive,
            ]}
          >
            {assistantVoiceEnabled
              ? 'El asistente\nlee los pasos'
              : 'Asistente\nsilenciado'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Chips de comandos rápidos por voz (ideal para tablets, entornos con ruido o dictado rápido) */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.voiceQuickChipsContainer}
        style={styles.voiceQuickChipsScroll}
        testID="voice-quick-chips-scroll"
      >
        <TouchableOpacity
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={styles.voiceChip}
          onPress={() => onCommand('pasa al siguiente paso')}
          activeOpacity={0.7}
          accessibilityLabel="Comando rápido: siguiente paso"
          testID="voice-chip-next"
        >
          <VectorIcon
            name="chevron-right"
            size={12}
            color={Colors.primaryGreen}
          />
          <Text style={styles.voiceChipText}>«pasa al siguiente paso»</Text>
        </TouchableOpacity>

        <TouchableOpacity
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={styles.voiceChip}
          onPress={() => onCommand('paso anterior')}
          activeOpacity={0.7}
          accessibilityLabel="Comando rápido: paso anterior"
          testID="voice-chip-prev"
        >
          <VectorIcon name="chevron-left" size={12} color="#9CA3AF" />
          <Text style={styles.voiceChipText}>«paso anterior»</Text>
        </TouchableOpacity>

        <TouchableOpacity
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={styles.voiceChip}
          onPress={() =>
            onCommand(
              `pasa al paso ${Math.min(totalSteps, currentStepIndex + 2)}`,
            )
          }
          activeOpacity={0.7}
          accessibilityLabel="Comando rápido: saltar paso"
          testID="voice-chip-jump"
        >
          <VectorIcon name="format-list-numbered" size={12} color="#00E676" />
          <Text style={styles.voiceChipText}>{`«ve al paso ${Math.min(
            totalSteps,
            currentStepIndex + 2,
          )}»`}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={styles.voiceChip}
          onPress={() => onCommand('repite el paso')}
          activeOpacity={0.7}
          accessibilityLabel="Comando rápido: repetir paso"
          testID="voice-chip-repeat"
        >
          <VectorIcon name="volume-high" size={12} color="#00E676" />
          <Text style={styles.voiceChipText}>«repite el paso»</Text>
        </TouchableOpacity>

        <TouchableOpacity
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={styles.voiceChip}
          onPress={() =>
            onCommand(
              isTimerRunning ? 'pausar temporizador' : 'iniciar temporizador',
            )
          }
          activeOpacity={0.7}
          accessibilityLabel="Comando rápido: temporizador"
          testID="voice-chip-timer"
        >
          <VectorIcon name="timer" size={12} color="#FFA000" />
          <Text style={styles.voiceChipText}>
            {isTimerRunning ? '«pausar tiempo»' : '«iniciar temporizador»'}
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Indicador de gestos alternativos y manos libres */}
      <Text style={styles.proximityHint}>
        Pasa la mano para avanzar, sin tocar la pantalla, o pulsa el micrófono
        para hablar
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  floatingAudioBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(10, 10, 12, 0.95)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
    paddingTop: 14,
    paddingBottom: 28,
    alignItems: 'center',
  },
  voiceFeedbackBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1C1C1E',
    borderWidth: 1,
    borderColor: '#3A3A3C',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginBottom: 10,
    maxWidth: '90%',
    gap: 8,
  },
  voiceFeedbackBubbleSuccess: {
    backgroundColor: 'rgba(0, 230, 118, 0.12)',
    borderColor: 'rgba(0, 230, 118, 0.4)',
  },
  voiceFeedbackBubbleError: {
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderColor: 'rgba(239, 68, 68, 0.4)',
  },
  voiceFeedbackDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#60A5FA',
  },
  voiceFeedbackDotSuccess: {
    backgroundColor: '#00E676',
  },
  voiceFeedbackDotError: {
    backgroundColor: '#EF4444',
  },
  voiceFeedbackText: {
    color: '#E5E7EB',
    fontSize: 13,
    fontWeight: '600',
    fontFamily: Typography.family,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    width: '94%',
    maxWidth: 560,
    gap: 10,
    marginBottom: 8,
  },
  heardText: {
    color: '#00E676',
    fontSize: 13,
    fontWeight: '600',
    fontFamily: Typography.family,
    marginBottom: 6,
    maxWidth: '92%',
  },
  assistantToggle: {
    width: 104,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: '#1C1C1E',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: 24,
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  assistantToggleActive: {
    backgroundColor: '#12241A',
    borderColor: 'rgba(0, 230, 118, 0.5)',
  },
  assistantToggleLabel: {
    color: '#9CA3AF',
    fontSize: 10.5,
    fontWeight: '700',
    textAlign: 'center',
    fontFamily: Typography.family,
  },
  assistantToggleLabelActive: {
    color: '#00E676',
  },
  micActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1C1C1E',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flex: 1,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  micActionButtonActive: {
    backgroundColor: '#12241A',
    borderColor: '#00E676',
    shadowColor: '#00E676',
    shadowOpacity: 0.25,
    shadowRadius: 10,
  },
  micIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0, 230, 118, 0.12)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0, 230, 118, 0.3)',
    marginRight: 12,
  },
  micIconCircleActive: {
    backgroundColor: '#00E676',
    borderColor: '#00E676',
  },
  micButtonTextCol: {
    flex: 1,
  },
  micButtonMainText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
    fontFamily: Typography.family,
    marginBottom: 2,
  },
  micButtonMainTextActive: {
    color: '#00E676',
  },
  micButtonSubText: {
    color: '#9CA3AF',
    fontSize: 11.5,
    fontFamily: Typography.family,
  },
  equalizerRowSmall: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    height: 24,
    paddingLeft: 8,
  },
  equalizerBarSmall: {
    width: 3,
    height: 18,
    borderRadius: 1.5,
    backgroundColor: '#00E676',
  },
  micIdleBadge: {
    backgroundColor: '#2C2C2E',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#3A3A3C',
  },
  micIdleBadgeText: {
    color: '#8E8E93',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  voiceQuickChipsScroll: {
    maxHeight: 34,
    marginTop: 8,
    marginBottom: 6,
  },
  voiceQuickChipsContainer: {
    paddingHorizontal: 2,
    gap: 8,
    alignItems: 'center',
  },
  voiceChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  voiceChipText: {
    color: '#D1D5DB',
    fontSize: 11,
    fontWeight: '600',
    fontFamily: Typography.family,
  },
  proximityHint: {
    color: '#9CA3AF',
    fontSize: 11,
    fontWeight: '400',
    fontFamily: Typography.family,
  },
});
