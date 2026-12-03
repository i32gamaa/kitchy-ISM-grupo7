import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import {
  ZoomableImage,
  clampZoom,
  touchDistance,
  MAX_ZOOM,
} from '../src/screens/social/ZoomableImage';
import {
  isAutoMediaCaption,
  quotePreview,
} from '../src/screens/social/ChatMessageItem';

const press = (r: ReactTestRenderer.ReactTestRenderer, id: string) =>
  act(() =>
    r.root
      .findAll(n => n.props.testID === id && n.props.onPress)[0]
      .props.onPress(),
  );
const label = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root
    .findAll(n => n.props.testID === 'zoom-reset')[0]
    .findAllByType('Text' as any)[0].props.children as string;

describe('Zoom de fotos del chat', () => {
  it('limita el zoom entre 1x y el máximo', () => {
    expect(clampZoom(0.2)).toBe(1);
    expect(clampZoom(99)).toBe(MAX_ZOOM);
    expect(clampZoom(2)).toBe(2);
  });

  it('calcula la distancia entre dos dedos', () => {
    expect(touchDistance({ pageX: 0, pageY: 0 }, { pageX: 3, pageY: 4 })).toBe(
      5,
    );
  });

  it('los botones acercan, alejan y restablecen', () => {
    let r!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      r = ReactTestRenderer.create(<ZoomableImage uri="http://x/a.jpg" />);
    });
    expect(label(r)).toBe('1x');
    press(r, 'zoom-in');
    expect(label(r)).toBe('1.5x');
    press(r, 'zoom-in');
    expect(label(r)).toBe('2.3x');
    press(r, 'zoom-out');
    expect(label(r)).toBe('1.5x');
    press(r, 'zoom-out');
    press(r, 'zoom-out');
    expect(label(r)).toBe('1x');
    press(r, 'zoom-in');
    press(r, 'zoom-reset');
    expect(label(r)).toBe('1x');
  });

  it('oculta el pie automático «Foto compartida» pero no uno escrito por el usuario', () => {
    expect(
      isAutoMediaCaption({
        messageType: 'IMAGE',
        content: 'Foto compartida',
      } as any),
    ).toBe(true);
    expect(
      isAutoMediaCaption({ messageType: 'IMAGE', content: 'Mi tarta' } as any),
    ).toBe(false);
    expect(
      isAutoMediaCaption({
        messageType: 'TEXT',
        content: 'Foto compartida',
      } as any),
    ).toBe(false);
  });

  it('al citar una foto sin texto propio se muestra «Foto», no «Foto compartida»', () => {
    expect(
      quotePreview({ messageType: 'IMAGE', content: 'Foto compartida' }),
    ).toBe('Foto');
    expect(quotePreview({ messageType: 'IMAGE', content: '' })).toBe('Foto');
    expect(quotePreview({ messageType: 'IMAGE', content: 'Mi tarta' })).toBe(
      'Mi tarta',
    );
    expect(quotePreview({ messageType: 'TEXT', content: 'hola' })).toBe('hola');
  });
});
