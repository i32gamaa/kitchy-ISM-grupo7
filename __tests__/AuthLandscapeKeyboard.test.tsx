import React from 'react';
import { Keyboard, StyleSheet, TextInput } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { Provider } from 'react-redux';
import { store } from '../src/store';
import { LoginScreen } from '../src/screens/LoginScreen';
import { RegisterScreen } from '../src/screens/RegisterScreen';
import {
  KeyboardAwareScrollView,
  computeScrollDelta,
} from '../src/components/KeyboardAwareScrollView';

let mockSize = { width: 400, height: 900 };
jest.mock('../src/hooks/useBreakpoint', () => {
  const actual = jest.requireActual('../src/hooks/useBreakpoint');
  return {
    ...actual,
    useBreakpoint: () => actual.getBreakpoint(mockSize.width, mockSize.height),
  };
});

const flat = (s: any) => StyleSheet.flatten(s) || {};

describe('computeScrollDelta: el campo activo queda por encima del teclado', () => {
  test('campo tapado por el teclado -> hay que desplazar lo que falte + margen', () => {
    // borde inferior del campo a 700, teclado empieza en 600, margen 32 -> 132
    expect(computeScrollDelta(700, 600, 32)).toBe(132);
  });
  test('campo ya visible -> no se desplaza', () => {
    expect(computeScrollDelta(300, 600, 32)).toBe(0);
  });
  test('sin teclado no se desplaza', () => {
    expect(computeScrollDelta(700, null)).toBe(0);
  });
});

describe('KeyboardAwareScrollView reserva el espacio del teclado', () => {
  test('el margen inferior crece con el teclado y vuelve a 0 al cerrarlo, también con el contenido en fila', () => {
    const handlers: Record<string, (e?: any) => void> = {};
    jest.spyOn(Keyboard, 'addListener').mockImplementation(((
      name: string,
      h: (e?: any) => void,
    ) => {
      handlers[name] = h;
      return { remove: () => {} };
    }) as any);

    let r: any;
    ReactTestRenderer.act(() => {
      r = ReactTestRenderer.create(
        <KeyboardAwareScrollView>
          <></>
        </KeyboardAwareScrollView>,
      );
    });
    // El espacio del teclado es el margen inferior del contenido (no un hijo, que en una fila quedaría al lado)
    const spacerHeight = () =>
      flat(
        r.root.findByProps({ testID: 'keyboard-aware-scroll' })
          .props.contentContainerStyle,
      ).paddingBottom;
    expect(spacerHeight()).toBe(0);

    ReactTestRenderer.act(() => {
      (handlers.keyboardDidShow || handlers.keyboardWillShow)({
        endCoordinates: { height: 320, screenY: 480 },
      });
    });
    expect(spacerHeight()).toBe(320);

    ReactTestRenderer.act(() => {
      (handlers.keyboardDidHide || handlers.keyboardWillHide)();
    });
    expect(spacerHeight()).toBe(0);
    jest.restoreAllMocks();
  });
});

const render = (el: React.ReactElement) => {
  let r: any;
  ReactTestRenderer.act(() => {
    r = ReactTestRenderer.create(<Provider store={store}>{el}</Provider>);
  });
  return r;
};

const rowStyleOf = (r: any) =>
  r.root
    .findAll(
      (n: any) => n.type === 'RCTScrollView' || n.props?.contentContainerStyle,
    )
    .map((n: any) => flat(n.props.contentContainerStyle))
    .find(
      (s: any) => s.flexDirection !== undefined || s.flexGrow !== undefined,
    ) || {};

describe('Inicio de sesión adaptable (tablet en horizontal)', () => {
  afterEach(() => {
    mockSize = { width: 400, height: 900 };
  });

  test('móvil vertical: una columna', () => {
    mockSize = { width: 400, height: 900 };
    const r = render(
      <LoginScreen onNavigateToRegister={() => {}} onLoginSuccess={() => {}} />,
    );
    expect(rowStyleOf(r).flexDirection).not.toBe('row');
  });

  test('tablet en horizontal: logo a un lado y formulario al otro (dos columnas)', () => {
    mockSize = { width: 1280, height: 800 };
    const r = render(
      <LoginScreen onNavigateToRegister={() => {}} onLoginSuccess={() => {}} />,
    );
    expect(rowStyleOf(r).flexDirection).toBe('row');
  });

  test('móvil en horizontal (pantalla baja): dos columnas y márgenes verticales reducidos', () => {
    mockSize = { width: 800, height: 400 };
    const r = render(
      <LoginScreen onNavigateToRegister={() => {}} onLoginSuccess={() => {}} />,
    );
    const s = rowStyleOf(r);
    expect(s.flexDirection).toBe('row');
    expect(s.paddingVertical).toBe(12);
  });

  test('el registro también se adapta', () => {
    mockSize = { width: 1280, height: 800 };
    const r = render(
      <RegisterScreen
        onNavigateToLogin={() => {}}
        onRegisterSuccess={() => {}}
      />,
    );
    expect(rowStyleOf(r).flexDirection).toBe('row');
  });

  test('los campos encadenan el foco: siguiente en el correo, enviar en la contraseña', () => {
    const r = render(
      <LoginScreen onNavigateToRegister={() => {}} onLoginSuccess={() => {}} />,
    );
    const inputs = r.root.findAllByType(TextInput);
    expect(inputs[0].props.returnKeyType).toBe('next');
    expect(inputs[inputs.length - 1].props.returnKeyType).toBe('done');
    expect(typeof inputs[inputs.length - 1].props.onSubmitEditing).toBe(
      'function',
    );
  });
});
