import React from 'react';
import { Animated } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { VoiceBar } from '../src/screens/handsfree/VoiceBar';

const texts = (r: any) =>
  r.root
    .findAllByType('Text')
    .map((t: any) => [].concat(t.props.children).join(''))
    .join(' | ');

const base = {
  isMicListening: false,
  voiceFeedback: null,
  heardText: '',
  assistantVoiceEnabled: true,
  onToggleAssistantVoice: jest.fn(),
  waves: [1, 2, 3, 4, 5, 6, 7].map(() => new Animated.Value(0.5)),
  isTimerRunning: false,
  totalSteps: 5,
  currentStepIndex: 0,
  onToggleMic: jest.fn(),
  onCommand: jest.fn(),
};

const render = (props: any) => {
  let r: any;
  ReactTestRenderer.act(() => {
    r = ReactTestRenderer.create(<VoiceBar {...base} {...props} />);
  });
  return r;
};

describe('VoiceBar: micrófono y voz del asistente', () => {
  test('con el asistente activo lo dice claramente y el botón lo silencia', () => {
    const onToggle = jest.fn();
    const r = render({ onToggleAssistantVoice: onToggle });

    expect(texts(r)).toContain('El asistente');
    expect(texts(r)).toContain('lee los pasos');

    ReactTestRenderer.act(() => {
      r.root.findByProps({ testID: 'btn-toggle-assistant-voice' }).props.onPress();
    });
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  test('silenciado muestra "Asistente silenciado"', () => {
    const r = render({ assistantVoiceEnabled: false });
    expect(texts(r)).toContain('silenciado');
    expect(texts(r)).not.toContain('lee los pasos');
  });

  test('apagado: el micrófono se anuncia como APAGADO (ya no "MUTE", que se confundía con el altavoz)', () => {
    const r = render({ isMicListening: false });
    expect(texts(r)).toContain('Pulsar para activar micrófono');
    expect(texts(r)).toContain('APAGADO');
    expect(texts(r)).not.toContain('MUTE');
    expect(r.root.findAllByProps({ testID: 'voice-heard-text' })).toHaveLength(0);
  });

  test('escuchando: muestra "Habla ahora…" y después lo que ha oído', () => {
    const r1 = render({ isMicListening: true });
    expect(texts(r1)).toContain('Escuchando');
    expect(texts(r1)).toContain('Habla ahora');

    const r2 = render({ isMicListening: true, heardText: 'pasa al siguiente paso' });
    expect(texts(r2)).toContain('Te he oído: «pasa al siguiente paso»');
  });
});
