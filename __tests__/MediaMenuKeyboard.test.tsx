import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { StyleSheet } from 'react-native';
import { MediaMenu } from '../src/screens/social/MediaMenu';

const bottomOf = (r: ReactTestRenderer.ReactTestRenderer) =>
  StyleSheet.flatten(
    r.root.findAll(n => n.props.testID === 'chat-media-menu')[0].props.style,
  ).bottom;

describe('Menú de adjuntos del chat con el teclado abierto', () => {
  it('sube tanto como el teclado para no quedar tapado', () => {
    let r!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      r = ReactTestRenderer.create(
        <MediaMenu onCamera={jest.fn()} onGallery={jest.fn()} />,
      );
    });
    expect(bottomOf(r)).toBe(68);
    act(() => {
      r.update(
        <MediaMenu onCamera={jest.fn()} onGallery={jest.fn()} keyboardHeight={640} />,
      );
    });
    expect(bottomOf(r)).toBe(708);
  });
});
