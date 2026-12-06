import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Provider } from 'react-redux';
import { store } from '../src/store';
import { LoginScreen } from '../src/screens/LoginScreen';

/**
 * El inicio de sesión no debe traer cuentas precargadas ni atajos de acceso: cada persona escribe su correo y su
 * contraseña (o se registra). Se comprueba en modo desarrollo (__DEV__ = true en Jest), que es donde antes se rellenaba.
 */
describe('LoginScreen sin accesos de demostración', () => {
  const render = () => {
    let renderer: any;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <Provider store={store}>
          <LoginScreen onNavigateToRegister={jest.fn()} onLoginSuccess={jest.fn()} />
        </Provider>,
      );
    });
    return renderer.root;
  };

  it('los campos de correo y contraseña empiezan vacíos', () => {
    const inputs = render().findAllByType('TextInput');
    expect(inputs.length).toBeGreaterThanOrEqual(2);
    inputs.forEach((i: any) => expect(i.props.value).toBe(''));
  });

  it('no muestra el acceso rápido de cuentas de demostración', () => {
    const texts = render()
      .findAllByType('Text')
      .map((t: any) => String(t.props.children));
    expect(texts.join(' ')).not.toMatch(/Acceso R[aá]pido/);
    expect(texts).not.toContain('Alejandro');
    expect(texts).not.toContain('JP');
    expect(texts).not.toContain('David');
  });
});
