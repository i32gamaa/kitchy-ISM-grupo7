import React from 'react';
import { Platform, StyleSheet, Text } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { Provider } from 'react-redux';
import * as RN from 'react-native';
import { store } from '../src/store';
import { getBreakpoint } from '../src/hooks/useBreakpoint';
import {
  KeyboardSafeView,
  keyboardScrollProps,
} from '../src/components/KeyboardSafeView';
import { CookingModeScreen } from '../src/screens/CookingModeScreen';
import { BottomNavigation } from '../src/components/BottomNavigation';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

let mockInsets = { top: 0, bottom: 0, left: 0, right: 0 };
let mockWidth = 390;
// Breakpoint controlado por el test (el ancho de ventana por defecto de Jest no es configurable aquí)
jest.mock('../src/hooks/useBreakpoint', () => {
  const actual = jest.requireActual('../src/hooks/useBreakpoint');
  return {
    ...actual,
    useBreakpoint: () => actual.getBreakpoint(mockWidth, 900),
  };
});
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaInsetsContext: require('react').createContext(null),
  useSafeAreaInsets: () => mockInsets,
  SafeAreaProvider: ({ children }: any) => children,
  SafeAreaView: ({ children }: any) => children,
}));

const flat = (style: any) => StyleSheet.flatten(style) || {};

describe('breakpoints (skill mobile-responsive-layout)', () => {
  test.each([
    [360, 800, 'compact', 1, 16],
    [599, 900, 'compact', 1, 16],
    [600, 900, 'medium', 2, 24],
    [839, 600, 'medium', 2, 24],
    [840, 600, 'expanded', 2, 32],
    [1280, 800, 'expanded', 3, 32],
  ])(
    'ancho %i x alto %i -> %s, %i columnas, margen %i',
    (w, h, name, cols, margin) => {
      const b = getBreakpoint(w, h);
      expect(b.name).toBe(name);
      expect(b.columns).toBe(cols);
      expect(b.horizontalMargin).toBe(margin);
    },
  );

  test('móvil en horizontal es pantalla baja y los formularios se acotan en tablet', () => {
    expect(getBreakpoint(800, 400).isShort).toBe(true);
    expect(getBreakpoint(800, 400).isLandscape).toBe(true);
    expect(getBreakpoint(1280, 800).contentMaxWidth).toBe(720);
    expect(getBreakpoint(700, 1000).contentMaxWidth).toBe(540);
  });
});

describe('teclado virtual', () => {
  test('KeyboardSafeView envuelve el contenido en un KeyboardAvoidingView', () => {
    let r: any;
    ReactTestRenderer.act(() => {
      r = ReactTestRenderer.create(
        <KeyboardSafeView>
          <Text>hola</Text>
        </KeyboardSafeView>,
      );
    });
    const kav = r.root.findByType(RN.KeyboardAvoidingView);
    expect(kav.props.behavior).toBe(
      Platform.OS === 'ios' ? 'padding' : 'height',
    );
    expect(flat(kav.props.style).flex).toBe(1);
  });

  test('los ScrollView con inputs ejecutan el primer toque aunque el teclado esté abierto', () => {
    expect(keyboardScrollProps.keyboardShouldPersistTaps).toBe('handled');
    expect(keyboardScrollProps.keyboardDismissMode).toBe('on-drag');
  });
});

describe('cuadrícula de recetas adaptativa', () => {
  const widthSpy = (width: number, _height = 900) => {
    mockWidth = width;
  };

  const cellBases = () => {
    let r: any;
    ReactTestRenderer.act(() => {
      r = ReactTestRenderer.create(
        <Provider store={store}>
          <CookingModeScreen />
        </Provider>,
      );
    });
    const bases = r.root
      .findAll(
        (n: any) =>
          n.type === 'View' && flat(n.props.style).flexBasis !== undefined,
      )
      .map((n: any) => flat(n.props.style).flexBasis);
    r.unmount();
    return bases;
  };

  test('móvil vertical: 1 columna', () => {
    widthSpy(390);
    expect(new Set(cellBases())).toEqual(new Set(['100%']));
  });

  test('tablet vertical: 2 columnas', () => {
    widthSpy(700);
    expect(new Set(cellBases())).toEqual(new Set(['48%']));
  });

  test('tablet horizontal ancha: 3 columnas', () => {
    widthSpy(1280, 800);
    expect(new Set(cellBases())).toEqual(new Set(['31.5%']));
  });
});

describe('isla de navegación y safe areas', () => {
  afterEach(() => {
    mockInsets = { top: 0, bottom: 0, left: 0, right: 0 };
  });

  const wrapperBottom = (withProvider = true) => {
    let r: any;
    const nav = (
      <Provider store={store}>
        <BottomNavigation />
      </Provider>
    );
    ReactTestRenderer.act(() => {
      r = ReactTestRenderer.create(
        withProvider ? (
          <SafeAreaInsetsContext.Provider value={mockInsets}>
            {nav}
          </SafeAreaInsetsContext.Provider>
        ) : (
          nav
        ),
      );
    });
    const wrapper = r.root.findAll(
      (n: any) => n.type === 'View' && n.props.pointerEvents === 'box-none',
    )[0];
    const bottom = flat(wrapper.props.style).bottom;
    r.unmount();
    return bottom;
  };

  test('sin barra de gestos: respeta el mínimo de 16dp (+4 de respiro)', () => {
    mockInsets = { top: 0, bottom: 0, left: 0, right: 0 };
    expect(wrapperBottom()).toBe(20);
  });

  test('fuera de un SafeAreaProvider no falla y usa el mínimo', () => {
    expect(wrapperBottom(false)).toBe(20);
  });

  test('con barra de gestos del sistema suma el inset inferior', () => {
    mockInsets = { top: 0, bottom: 34, left: 0, right: 0 };
    expect(wrapperBottom()).toBe(38);
  });
});

describe('guarda de la skill: nada de Dimensions.get estático', () => {
  const fs = require('fs');
  const path = require('path');
  const walk = (dir: string): string[] =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((e: any) => {
      const p = path.join(dir, e.name);
      return e.isDirectory()
        ? walk(p)
        : /\.(tsx?|jsx?)$/.test(e.name)
        ? [p]
        : [];
    });

  test('ningún fichero de src ni App.tsx calcula dimensiones fuera del render', () => {
    const root = (globalThis as any).process.cwd();
    const files = [...walk(path.join(root, 'src')), path.join(root, 'App.tsx')];
    const offenders = files.filter(f =>
      /Dimensions\.get\(/.test(fs.readFileSync(f, 'utf8')),
    );
    expect(offenders).toEqual([]);
  });
});
