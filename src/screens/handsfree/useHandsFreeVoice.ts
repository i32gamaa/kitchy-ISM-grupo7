import { useCallback, useEffect, useRef, useState } from 'react';
import { useAppDispatch } from '../../store';
import {
  goToStep,
  nextStep,
  prevStep,
  toggleTimer,
} from '../../store/recipesSlice';
import { Recipe, RecipeStep } from '../../types';
import { SpeechSynthesisService } from '../../services/speechSynthesisService';
import { VoiceRecognitionService } from '../../services/voiceRecognitionService';
import { HapticFeedback } from '../../services/haptics';
import { parseRecipeVoiceCommand } from '../../utils/recipeVoiceCommands';

export interface VoiceFeedback {
  message: string;
  type: 'success' | 'info' | 'error';
}

/**
 * Control por voz del Modo Cocina: interpreta los comandos reconocidos (siguiente, anterior, ir al paso N,
 * repetir, temporizador) y gestiona el encendido/apagado del micrófono. Solo el resultado final del
 * reconocimiento ejecuta comandos (ver VoiceRecognitionService).
 */
export function useHandsFreeVoice(params: {
  activeRecipe: Recipe;
  currentStep: RecipeStep;
  currentStepIndex: number;
  totalSteps: number;
  isTimerRunning: boolean;
}) {
  const {
    activeRecipe,
    currentStep,
    currentStepIndex,
    totalSteps,
    isTimerRunning,
  } = params;
  const dispatch = useAppDispatch();
  const [isMicListening, setIsMicListening] = useState<boolean>(false);
  const [voiceFeedback, setVoiceFeedback] = useState<VoiceFeedback | null>(
    null,
  );
  // Lo que el micrófono va entendiendo, en directo (se borra al terminar la frase)
  const [heardText, setHeardText] = useState<string>('');
  const feedbackTimeoutRef = useRef<any>(null);

  // Procesamiento y ejecución inteligente de comandos de voz
  const handleVoiceCommand = useCallback(
    (text: string) => {
      if (!text || !text.trim()) return;
      const cleanText = text.trim();
      setHeardText(cleanText);
      setTimeout(() => setHeardText(''), 2500);
      // El micrófono puede captar la propia voz de Kitchy leyendo el paso: no es un comando
      if (SpeechSynthesisService.isEcho(cleanText)) return;

      const command = parseRecipeVoiceCommand(cleanText, totalSteps);

      if (
        command.type === 'GO_TO_STEP' &&
        typeof command.stepNumber === 'number'
      ) {
        const targetIndex = command.stepNumber - 1;
        if (targetIndex >= 0 && targetIndex < totalSteps) {
          HapticFeedback.notificationSuccessAsync();
          dispatch(goToStep(targetIndex));
          const stepTitle = activeRecipe.steps[targetIndex]?.title || '';
          setVoiceFeedback({
            message: `✓ Paso ${command.stepNumber}: ${stepTitle}`,
            type: 'success',
          });
        }
      } else if (command.type === 'NEXT_STEP') {
        HapticFeedback.selectionAsync();
        if (currentStepIndex < totalSteps - 1) {
          dispatch(nextStep());
          setVoiceFeedback({
            message: `✓ Siguiente paso (${
              currentStepIndex + 2
            } de ${totalSteps})`,
            type: 'success',
          });
        } else {
          setVoiceFeedback({
            message: 'Ya estás en el último paso.',
            type: 'info',
          });
        }
      } else if (command.type === 'PREV_STEP') {
        HapticFeedback.selectionAsync();
        if (currentStepIndex > 0) {
          dispatch(prevStep());
          setVoiceFeedback({
            message: `✓ Paso anterior (${currentStepIndex} de ${totalSteps})`,
            type: 'success',
          });
        } else {
          setVoiceFeedback({
            message: 'Ya estás en el primer paso.',
            type: 'info',
          });
        }
      } else if (command.type === 'REPEAT_STEP') {
        HapticFeedback.selectionAsync();
        if (currentStep) {
          const speechText = `${currentStep.title}. ${currentStep.text}`;
          // «repite el paso» es una petición explícita: se lee aunque el asistente esté silenciado
          SpeechSynthesisService.speak(speechText, undefined, { force: true });
          setVoiceFeedback({
            message: `🔊 Repitiendo: ${currentStep.title}`,
            type: 'info',
          });
        }
      } else if (command.type === 'START_TIMER') {
        HapticFeedback.selectionAsync();
        if (!isTimerRunning) {
          dispatch(toggleTimer());
        }
        setVoiceFeedback({
          message: '⏱ Temporizador en marcha',
          type: 'success',
        });
      } else if (command.type === 'PAUSE_TIMER') {
        HapticFeedback.selectionAsync();
        if (isTimerRunning) {
          dispatch(toggleTimer());
        }
        setVoiceFeedback({
          message: '⏸ Temporizador pausado',
          type: 'info',
        });
      } else {
        setVoiceFeedback({
          message: `«${cleanText}». Di «pasa al siguiente paso» o «ve al paso 4».`,
          type: 'info',
        });
      }

      if (feedbackTimeoutRef.current) {
        clearTimeout(feedbackTimeoutRef.current);
      }
      feedbackTimeoutRef.current = setTimeout(() => {
        setVoiceFeedback(null);
      }, 4000);
    },
    [
      totalSteps,
      currentStepIndex,
      activeRecipe.steps,
      currentStep,
      isTimerRunning,
      dispatch,
    ],
  );

  const handleVoiceCommandRef = useRef(handleVoiceCommand);
  handleVoiceCommandRef.current = handleVoiceCommand;

  // Alternar encendido/apagado del micrófono bajo demanda
  const toggleVoiceListening = useCallback(async () => {
    HapticFeedback.impactAsync();
    if (isMicListening) {
      await VoiceRecognitionService.stopListening();
      setIsMicListening(false);
      setHeardText('');
      setVoiceFeedback({
        message: 'Micrófono pausado. Pulsa el botón para reactivar.',
        type: 'info',
      });
    } else {
      setIsMicListening(true);
      setVoiceFeedback({
        message:
          'Escuchando tu voz... Di «pasa al siguiente paso» o «ve al paso 4»',
        type: 'info',
      });
      const started = await VoiceRecognitionService.startListening(
        (text: string) => {
          handleVoiceCommandRef.current(text);
        },
        errMsg => {
          setIsMicListening(false);
          setHeardText('');
          setVoiceFeedback({
            message: errMsg || 'Error al iniciar reconocimiento de voz',
            type: 'error',
          });
        },
        undefined,
        (partial: string) => setHeardText(partial),
      );
      if (!started) {
        setIsMicListening(false);
      }
    }
  }, [isMicListening]);

  // Limpieza exclusiva al desmontar la pantalla de cocina
  useEffect(() => {
    return () => {
      VoiceRecognitionService.stopListening().catch(() => {});
    };
  }, []);

  return {
    isMicListening,
    voiceFeedback,
    heardText,
    toggleVoiceListening,
    handleVoiceCommand,
  };
}
