import React from 'react';
import { Animated, StyleSheet } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { ScannerViewfinder } from '../src/screens/scanner/ScannerViewfinder';

/** El haz del escáner debía moverse DENTRO del recuadro verde: sin «top» partía del centro y se escondía por abajo. */
describe('Escáner: haz láser dentro del recuadro de enfoque', () => {
  const render = (scanMode: 'camera' | 'barcode', value: number) => {
    const laserAnim = new Animated.Value(value);
    let r: any;
    ReactTestRenderer.act(() => {
      r = ReactTestRenderer.create(
        <ScannerViewfinder
          device={null}
          cameraRef={{ current: null }}
          photoOutput={null}
          codeScanner={null}
          isCameraActive={false}
          flashOn={false}
          scanMode={scanMode}
          laserAnim={laserAnim}
          isBusy={false}
          onGallery={() => {}}
          onShutter={() => {}}
        />,
      );
    });
    return r.root;
  };

  const laserStyle = (root: any) => {
    const views = root.findAll((n: any) => {
      const st = StyleSheet.flatten(n.props?.style);
      return !!st && st.position === 'absolute' && st.height === 2;
    });
    return StyleSheet.flatten(views[0].props.style);
  };

  it('el haz está anclado al borde superior del recuadro (top: 0)', () => {
    expect(laserStyle(render('camera', 0)).top).toBe(0);
    expect(laserStyle(render('barcode', 0)).top).toBe(0);
  });

  it('en el ticket recorre de arriba (8) a abajo (352) dentro de los 360 de alto del recuadro', () => {
    const y = (v: number) => laserStyle(render('camera', v)).transform[0].translateY.__getValue();
    expect(y(0)).toBe(8);
    expect(y(1)).toBe(352);
    // El del código de barras (160 de alto) también queda dentro de su recuadro
    const yb = (v: number) => laserStyle(render('barcode', v)).transform[0].translateY.__getValue();
    expect(yb(0)).toBe(8);
    expect(yb(1)).toBe(152);
  });
});
