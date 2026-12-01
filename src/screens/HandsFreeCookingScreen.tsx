import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  PanResponder,
  Animated,
  DeviceEventEmitter,
} from 'react-native';
import { useAppDispatch, useAppSelector } from '../store';
import {
  nextStep,
  prevStep,
  goToStep,
  toggleTimer,
  decrementTimer,
  setHandsFreeActive,
} from '../store/recipesSlice';
import { toggleProximity } from '../store/hardwareSlice';
import { setInventory } from '../store/inventorySlice';
import { RecipeDeltaModal } from '../components/RecipeDeltaModal';
import { KitchyAlert } from '../services/kitchyAlert';
import { SpeechSynthesisService } from '../services/speechSynthesisService';
import { RecipeService, CookingError } from '../services/recipeService';
import { ApiService } from '../services/api';
import { HapticFeedback } from '../services/haptics';
import { cookingScaleFactor } from '../utils/recipeScale';
import { HandsFreeTopBar } from './handsfree/HandsFreeTopBar';
import { RecipeHero } from './handsfree/RecipeHero';
import { StepProgress } from './handsfree/StepProgress';
import { StepInstruction } from './handsfree/StepInstruction';
import { TimerCard } from './handsfree/TimerCard';
import { ManualControls } from './handsfree/ManualControls';
import { SafetyTip } from './handsfree/SafetyTip';
import { ProximityBar } from './handsfree/ProximityBar';
import { CompleteRecipeButton } from './handsfree/CompleteRecipeButton';
import { VoiceBar } from './handsfree/VoiceBar';
import { useEqualizerWaves } from './handsfree/useEqualizerWaves';
import { useStepTransition } from './handsfree/useStepTransition';
import { useHandsFreeVoice } from './handsfree/useHandsFreeVoice';
import { useAssistantVoice } from './handsfree/useAssistantVoice';

interface HandsFreeCookingScreenProps {
  onBack?: () => void;
}

/**
 * HandsFreeCookingScreen - Visor de Cocina Manos Libres.
 * Orquesta el temporizador, el sensor de proximidad y los gestos; la parte visual vive en ./handsfree/*
 * y el control por voz en useHandsFreeVoice.
 */
export const HandsFreeCookingScreen: React.FC<HandsFreeCookingScreenProps> = ({
  onBack,
}) => {
  const dispatch = useAppDispatch();
  const recipesState = useAppSelector(state => state.recipes);
  const hardwareState = useAppSelector(state => state.hardware);
  const auth = useAppSelector(state => state.auth);
  const houseId = auth.activeHouse?.id || '';

  const activeRecipe = recipesState.activeRecipe;
  const currentStepIndex = recipesState.currentStepIndex;
  const currentStep =
    activeRecipe.steps[currentStepIndex] || activeRecipe.steps[0];
  const totalSteps = activeRecipe.steps.length;

  const [, setIsSpeaking] = useState(false);
  const isFinishingRef = useRef(false);
  const lastProximityTrigger = useRef<number>(0);

  // Micro-punto parpadeante de detección física de hardware
  const hardwareDotAnim = useRef(new Animated.Value(0)).current;

  // Transiciones fluidas de paso a paso y ecualizador de voz
  const { stepFadeAnim, stepSlideAnim } = useStepTransition(currentStepIndex);
  const waves = useEqualizerWaves();

  // Parpadeo reactivo del micro-punto verde cuando el sensor físico detecta barrido
  const flashHardwareDot = useCallback(() => {
    Animated.sequence([
      Animated.timing(hardwareDotAnim, {
        toValue: 1,
        duration: 90,
        useNativeDriver: true,
      }),
      Animated.timing(hardwareDotAnim, {
        toValue: 0,
        duration: 380,
        useNativeDriver: true,
      }),
    ]).start();
  }, [hardwareDotAnim]);

  // Temporizador regresivo por segundo
  useEffect(() => {
    let timerInterval: any = null;
    if (recipesState.isTimerRunning && recipesState.timerSecondsRemaining > 0) {
      timerInterval = setInterval(() => {
        dispatch(decrementTimer());
      }, 1000);
    } else if (
      recipesState.timerSecondsRemaining === 0 &&
      recipesState.isTimerRunning
    ) {
      dispatch(toggleTimer());
      HapticFeedback.impactAsync();
      KitchyAlert.show(
        '¡Temporizador finalizado!',
        `El tiempo para "${currentStep.title}" ha concluido.`,
      );
    }
    return () => {
      if (timerInterval) clearInterval(timerInterval);
    };
  }, [
    recipesState.isTimerRunning,
    recipesState.timerSecondsRemaining,
    currentStep?.title,
    dispatch,
  ]);

  // Síntesis de voz automática al cambiar de paso
  useEffect(() => {
    if (currentStep) {
      const speechText = `${currentStep.title}. ${currentStep.text}`;
      setIsSpeaking(true);
      SpeechSynthesisService.speak(speechText, () => {
        setIsSpeaking(false);
      });
    }
    return () => {
      SpeechSynthesisService.stop();
    };
    // Solo al cambiar de paso: re-leer al cambiar currentStep (objeto nuevo en cada render del slice) repetiría la lectura
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStepIndex]);

  const handleCompleteCooking = useCallback(async () => {
    HapticFeedback.impactAsync();
    SpeechSynthesisService.stop();
    if (isFinishingRef.current) return; // evita doble descuento por doble toque / gesto repetido
    isFinishingRef.current = true;

    // El servidor es la fuente de verdad del descuento (casa productos por nombre y convierte unidades)
    let result;
    try {
      result = await RecipeService.completeCooking(
        activeRecipe,
        houseId,
        // servingsMultiplier del store son PERSONAS; el servidor espera el factor sobre las raciones de la receta
        cookingScaleFactor(
          recipesState.servingsMultiplier,
          activeRecipe.servings,
        ),
      );
    } catch (err) {
      isFinishingRef.current = false;
      const detail =
        err instanceof CookingError && err.kind === 'network'
          ? 'No hay conexión con el servidor, así que no se ha descontado nada de tu despensa. Inténtalo de nuevo cuando recuperes la conexión.'
          : `${
              err instanceof Error ? err.message : 'Error desconocido.'
            } No se ha descontado nada de tu despensa.`;
      KitchyAlert.show('No se pudo finalizar la receta', detail);
      return;
    }

    // Reflejar el descuento real recargando la despensa del hogar
    try {
      const items = await ApiService.getInventory(houseId);
      dispatch(setInventory(items));
    } catch {
      // La despensa se refrescará en la próxima carga
    }

    const skipped = result.deductedItemsSummary.filter(line =>
      line.includes('no descontado'),
    ).length;
    KitchyAlert.show(
      '¡Receta completada!',
      `Has cocinado "${activeRecipe.title}". Se han descontado ${result.itemsDeductedCount} ingrediente(s) de tu despensa y se ha avisado al chat del hogar.` +
        (skipped > 0
          ? ` ${skipped} no se descontaron por tener unidades distintas.`
          : ''),
      [
        {
          text: 'Buen provecho',
          onPress: () => {
            dispatch(setHandsFreeActive(false));
            if (onBack) onBack();
          },
        },
      ],
    );
  }, [
    activeRecipe,
    houseId,
    recipesState.servingsMultiplier,
    dispatch,
    onBack,
  ]);

  // Controles de Respaldo con Pausa Inteligente
  const handleManualNextStep = useCallback(() => {
    HapticFeedback.impactAsync();
    // Pausa Inteligente: detiene el temporizador inmediatamente
    if (recipesState.isTimerRunning) {
      dispatch(toggleTimer());
    }
    if (currentStepIndex < totalSteps - 1) {
      dispatch(nextStep());
    } else {
      handleCompleteCooking();
    }
  }, [
    recipesState.isTimerRunning,
    currentStepIndex,
    totalSteps,
    dispatch,
    handleCompleteCooking,
  ]);

  const handleManualPrevStep = useCallback(() => {
    HapticFeedback.selectionAsync();
    // Pausa Inteligente: detiene el temporizador
    if (recipesState.isTimerRunning) {
      dispatch(toggleTimer());
    }
    if (currentStepIndex > 0) {
      dispatch(prevStep());
    }
  }, [recipesState.isTimerRunning, currentStepIndex, dispatch]);

  // Sensor de proximidad con debounce de 800 ms y Pausa Inteligente (RF14, CU-03)
  const triggerProximityStepAdvance = useCallback(() => {
    if (!hardwareState.isProximityActive) return;

    const now = Date.now();
    if (now - lastProximityTrigger.current < 600) {
      return; // Debounce activo
    }
    lastProximityTrigger.current = now;

    // Indicador visual parpadeante del hardware y respuesta háptica
    flashHardwareDot();
    handleManualNextStep();
  }, [hardwareState.isProximityActive, flashHardwareDot, handleManualNextStep]);

  // Retroceder un paso mediante sensor o gesto
  const triggerProximityStepBack = useCallback(() => {
    if (!hardwareState.isProximityActive) return;

    const now = Date.now();
    if (now - lastProximityTrigger.current < 600) {
      return; // Debounce activo
    }
    lastProximityTrigger.current = now;

    flashHardwareDot();
    handleManualPrevStep();
  }, [hardwareState.isProximityActive, flashHardwareDot, handleManualPrevStep]);

  // Gesto táctil horizontal (Swipe/Scroll) para avanzar o retroceder paso
  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gestureState) => {
        // Detectar desplazamiento horizontal intencionado (>35px) y mayor que el vertical
        return (
          Math.abs(gestureState.dx) > 35 &&
          Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 1.3
        );
      },
      onPanResponderRelease: (_, gestureState) => {
        if (gestureState.dx < -45) {
          // Deslizamiento hacia la izquierda -> Siguiente paso
          handleManualNextStep();
        } else if (gestureState.dx > 45) {
          // Deslizamiento hacia la derecha -> Paso anterior
          handleManualPrevStep();
        }
      },
    }),
  ).current;

  // Listener nativo del sensor de proximidad del dispositivo
  useEffect(() => {
    if (!hardwareState.isProximityActive) return;

    const handleHardwareProximity = (data?: any) => {
      console.log('[Native Proximity Hardware Sweep Detected]:', data);
      if (
        data &&
        (data.direction === 'back' ||
          data.direction === 'prev' ||
          data.direction === 'backward' ||
          data.action === 'prev')
      ) {
        triggerProximityStepBack();
      } else {
        triggerProximityStepAdvance();
      }
    };

    const sub1 = DeviceEventEmitter.addListener(
      'proximityStateDidChange',
      handleHardwareProximity,
    );
    const sub2 = DeviceEventEmitter.addListener(
      'Proximity',
      handleHardwareProximity,
    );
    const sub3 = DeviceEventEmitter.addListener(
      'proximity',
      handleHardwareProximity,
    );

    return () => {
      sub1.remove();
      sub2.remove();
      sub3.remove();
    };
  }, [
    hardwareState.isProximityActive,
    triggerProximityStepAdvance,
    triggerProximityStepBack,
  ]);

  // Control por voz (reconocimiento, comandos y micrófono)
  const { assistantVoiceEnabled, toggleAssistantVoice } = useAssistantVoice();
  const {
    isMicListening,
    voiceFeedback,
    heardText,
    toggleVoiceListening,
    handleVoiceCommand,
  } = useHandsFreeVoice({
    activeRecipe,
    currentStep,
    currentStepIndex,
    totalSteps,
    isTimerRunning: recipesState.isTimerRunning,
  });

  const handleBack = () => {
    HapticFeedback.selectionAsync();
    SpeechSynthesisService.stop();
    dispatch(setHandsFreeActive(false));
    if (onBack) {
      onBack();
    }
  };

  const handleToggleTimer = () => {
    HapticFeedback.impactAsync();
    dispatch(toggleTimer());
  };

  // Cálculo de tiempo restante aproximado
  const remainingMinutes = Math.max(
    1,
    Math.round(
      activeRecipe.steps
        .slice(currentStepIndex)
        .reduce((acc, s) => acc + (s.timeSeconds || 180), 0) / 60,
    ),
  );

  return (
    <View style={styles.container} {...panResponder.panHandlers}>
      <HandsFreeTopBar
        isMicListening={isMicListening}
        isProximityActive={hardwareState.isProximityActive}
        hardwareDotAnim={hardwareDotAnim}
        onBack={handleBack}
        onToggleMic={toggleVoiceListening}
        onToggleProximity={() => {
          HapticFeedback.selectionAsync();
          dispatch(toggleProximity());
        }}
      />

      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <RecipeHero
          recipe={activeRecipe}
          persons={recipesState.servingsMultiplier}
        />
        <StepProgress
          steps={activeRecipe.steps}
          currentStepIndex={currentStepIndex}
          currentStep={currentStep}
          totalSteps={totalSteps}
          remainingMinutes={remainingMinutes}
          onGoToStep={index => dispatch(goToStep(index))}
        />
        <StepInstruction
          currentStep={currentStep}
          stepFadeAnim={stepFadeAnim}
          stepSlideAnim={stepSlideAnim}
        />
        <TimerCard
          secondsRemaining={recipesState.timerSecondsRemaining}
          isRunning={recipesState.isTimerRunning}
          onToggle={handleToggleTimer}
        />
        <ManualControls
          currentStepIndex={currentStepIndex}
          totalSteps={totalSteps}
          onPrev={handleManualPrevStep}
          onNext={handleManualNextStep}
        />
        <SafetyTip tip={currentStep.tip} />
        <ProximityBar
          onBack={triggerProximityStepBack}
          onAdvance={triggerProximityStepAdvance}
        />
        {currentStepIndex === totalSteps - 1 && (
          <CompleteRecipeButton onPress={handleCompleteCooking} />
        )}

        <View style={styles.bottomSpacer} />
      </ScrollView>

      <VoiceBar
        isMicListening={isMicListening}
        voiceFeedback={voiceFeedback}
        heardText={heardText}
        assistantVoiceEnabled={assistantVoiceEnabled}
        onToggleAssistantVoice={toggleAssistantVoice}
        waves={waves}
        isTimerRunning={recipesState.isTimerRunning}
        totalSteps={totalSteps}
        currentStepIndex={currentStepIndex}
        onToggleMic={toggleVoiceListening}
        onCommand={handleVoiceCommand}
      />

      {/* Modal de Conciliación Delta */}
      <RecipeDeltaModal />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0A0C',
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  bottomSpacer: {
    height: 140,
  },
});
