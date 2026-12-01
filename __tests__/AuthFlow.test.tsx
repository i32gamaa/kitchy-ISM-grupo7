import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Provider } from 'react-redux';
import { store } from '../src/store';
import { LoginScreen } from '../src/screens/LoginScreen';
import { RegisterScreen } from '../src/screens/RegisterScreen';
import { ProfileScreen } from '../src/screens/ProfileScreen';
import { setCredentials, logout } from '../src/store/authSlice';
import { ApiService } from '../src/services/api';

describe('Auth & Profile Module (Epic Authentication & Identity)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('LoginScreen renders email input, password input and login button', () => {
    const onNavigateToRegister = jest.fn();
    const onLoginSuccess = jest.fn();

    let renderer: any;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <Provider store={store}>
          <LoginScreen
            onNavigateToRegister={onNavigateToRegister}
            onLoginSuccess={onLoginSuccess}
          />
        </Provider>
      );
    });

    const root = renderer.root;
    const textInputs = root.findAllByType('TextInput');
    expect(textInputs.length).toBeGreaterThanOrEqual(2);

    const texts = root.findAllByType('Text').map((t: any) => t.props.children).flat();
    expect(texts).toContain('Iniciar Sesión');
    expect(texts).toContain('Entrar a Kitchy');
  });

  test('RegisterScreen renders full name, email, password and confirmation fields', () => {
    const onNavigateToLogin = jest.fn();
    const onRegisterSuccess = jest.fn();

    let renderer: any;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <Provider store={store}>
          <RegisterScreen
            onNavigateToLogin={onNavigateToLogin}
            onRegisterSuccess={onRegisterSuccess}
          />
        </Provider>
      );
    });

    const root = renderer.root;
    const textInputs = root.findAllByType('TextInput');
    expect(textInputs.length).toBeGreaterThanOrEqual(4);

    const texts = root.findAllByType('Text').map((t: any) => t.props.children).flat();
    expect(texts).toContain('Crear Cuenta');
    expect(texts).toContain('Crear Mi Cuenta');
  });

  test('ProfileScreen renders user details, action buttons and logout button', () => {
    // Establecer usuario autenticado en Redux
    store.dispatch(
      setCredentials({
        token: 'mock-valid-token',
        userId: 'aleja',
        email: 'aleja@uco.es',
        fullName: 'Alejandro Gallardo',
        defaultHouseId: 'a0000000-0000-0000-0000-000000000001',
      })
    );

    let renderer: any;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <Provider store={store}>
          <ProfileScreen />
        </Provider>
      );
    });

    const root = renderer.root;
    const texts = root.findAllByType('Text').map((t: any) => t.props.children).flat();

    expect(texts).toContain('Mi Perfil');
    expect(texts).toContain('Alejandro Gallardo');
    expect(texts).toContain('aleja@uco.es');
    expect(texts).toContain('Mis Datos');
    expect(texts).toContain('Cambiar Contraseña');
    expect(texts).toContain('Cerrar Sesión');
  });

  describe('ApiService login/register: nunca fabrica sesiones locales', () => {
    const AsyncStorage = require('@react-native-async-storage/async-storage');
    const { AuthApiError } = require('../src/services/api');
    const originalFetch = (globalThis as any).fetch;

    beforeEach(async () => {
      await AsyncStorage.clear();
    });
    afterEach(() => {
      (globalThis as any).fetch = originalFetch;
    });

    const okResponse = (body: any) => ({ ok: true, status: 200, json: async () => body });
    const errResponse = (status: number, body: any = {}) => ({ ok: false, status, json: async () => body });

    test('login correcto guarda el token real devuelto por el backend', async () => {
      const payload = { token: 'a.b.real', userId: 'aleja', email: 'aleja@uco.es', fullName: 'Alejandro Gallardo' };
      (globalThis as any).fetch = jest.fn().mockResolvedValue(okResponse(payload));

      const result = await ApiService.login('aleja@uco.es', 'Kitchy2026!');

      expect(result.token).toBe('a.b.real');
      expect(await AsyncStorage.getItem('@kitchy_jwt_token')).toBe('a.b.real');
    });

    test('login con 401 lanza invalid-credentials y NO guarda ninguna sesión', async () => {
      (globalThis as any).fetch = jest.fn().mockResolvedValue(errResponse(401, { message: 'x' }));

      await expect(ApiService.login('aleja@uco.es', 'cualquiera')).rejects.toMatchObject({
        kind: 'invalid-credentials',
        status: 401,
      });
      expect(await AsyncStorage.getItem('@kitchy_jwt_token')).toBeNull();
      expect(await AsyncStorage.getItem('@kitchy_user_info')).toBeNull();
    });

    test('login sin servidor (error de red) lanza network y NO guarda ninguna sesión', async () => {
      (globalThis as any).fetch = jest.fn().mockRejectedValue(new Error('Network request failed'));

      const promise = ApiService.login('aleja@uco.es', 'Kitchy2026!');
      await expect(promise).rejects.toBeInstanceOf(AuthApiError);
      await expect(promise).rejects.toMatchObject({ kind: 'network' });
      expect(await AsyncStorage.getItem('@kitchy_jwt_token')).toBeNull();
    });

    test('login con error 500 lanza server y NO guarda ninguna sesión', async () => {
      (globalThis as any).fetch = jest.fn().mockResolvedValue(errResponse(500));

      await expect(ApiService.login('a@uco.es', 'x')).rejects.toMatchObject({ kind: 'server' });
      expect(await AsyncStorage.getItem('@kitchy_jwt_token')).toBeNull();
    });

    test('register con 409 lanza conflict con el mensaje del servidor', async () => {
      (globalThis as any).fetch = jest
        .fn()
        .mockResolvedValue(errResponse(409, { message: 'El correo ya se encuentra registrado.' }));

      await expect(ApiService.register('dup@uco.es', 'Password123!', 'Dup')).rejects.toMatchObject({
        kind: 'conflict',
        message: 'El correo ya se encuentra registrado.',
      });
    });

    test('register correcto guarda el token real', async () => {
      const payload = { token: 'r.e.al', userId: 'nuevo', email: 'nuevo@uco.es', fullName: 'Estudiante UCO' };
      (globalThis as any).fetch = jest.fn().mockResolvedValue(okResponse(payload));

      const result = await ApiService.register('nuevo@uco.es', 'Password123!', 'Estudiante UCO');

      expect(result.fullName).toBe('Estudiante UCO');
      expect(await AsyncStorage.getItem('@kitchy_jwt_token')).toBe('r.e.al');
    });

    test('getStoredSession descarta sesiones falsas heredadas de versiones anteriores', async () => {
      const forged = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ4In0.kitchy_valid_sig';
      await AsyncStorage.setItem('@kitchy_jwt_token', forged);
      await AsyncStorage.setItem('@kitchy_user_info', JSON.stringify({ token: forged, userId: 'aleja' }));

      expect(await ApiService.getStoredSession()).toBeNull();
      expect(await AsyncStorage.getItem('@kitchy_jwt_token')).toBeNull();
    });
  });
});
