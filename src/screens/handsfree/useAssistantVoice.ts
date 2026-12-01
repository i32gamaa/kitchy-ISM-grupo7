import { useCallback, useEffect, useState } from 'react';
import { SpeechSynthesisService } from '../../services/speechSynthesisService';
import { HapticFeedback } from '../../services/haptics';

/** Preferencia "el asistente lee los pasos en voz alta" (persistida) y su interruptor. */
export function useAssistantVoice() {
  const [enabled, setEnabled] = useState<boolean>(
    SpeechSynthesisService.isEnabled(),
  );

  useEffect(() => {
    const unsubscribe = SpeechSynthesisService.subscribe(setEnabled);
    SpeechSynthesisService.loadPreference().then(setEnabled);
    return unsubscribe;
  }, []);

  const toggle = useCallback(() => {
    HapticFeedback.selectionAsync();
    SpeechSynthesisService.setEnabled(!SpeechSynthesisService.isEnabled());
  }, []);

  return { assistantVoiceEnabled: enabled, toggleAssistantVoice: toggle };
}
