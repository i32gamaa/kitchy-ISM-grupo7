import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Image } from 'react-native';
import { avatarInitial, resolveAvatarUrl } from '../src/utils/avatar';
import { API_BASE_URL } from '../src/services/api';
import { store } from '../src/store';
import { setAvatarUrl } from '../src/store/authSlice';
import { DashboardHeader } from '../src/screens/dashboard/DashboardHeader';

const header = (avatarUrl?: string) => (
  <DashboardHeader
    fullName="Luis Pérez"
    houseName="Casa"
    houses={[]}
    activeHouseId="h"
    avatarUrl={avatarUrl}
    totalNotificationsCount={0}
    onOpenHousePicker={jest.fn()}
    onOpenNotifications={jest.fn()}
    onOpenProfile={jest.fn()}
  />
);

describe('Foto de perfil: inicial por defecto y foto real', () => {
  it('el estado inicial no trae ninguna foto por defecto', () => {
    expect(store.getState().auth.avatarUrl).toBeUndefined();
  });

  it('la foto de mujer antigua cuenta como «sin foto»', () => {
    expect(
      resolveAvatarUrl(
        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200',
      ),
    ).toBeUndefined();
  });

  it('resuelve rutas relativas del servidor y deja las absolutas', () => {
    expect(resolveAvatarUrl('/api/user/avatar/a.jpg')).toBe(
      `${API_BASE_URL}/api/user/avatar/a.jpg`,
    );
    expect(resolveAvatarUrl('https://x/a.jpg')).toBe('https://x/a.jpg');
    expect(resolveAvatarUrl(null)).toBeUndefined();
  });

  it('la inicial va en mayúscula', () => {
    expect(avatarInitial('luis')).toBe('L');
    expect(avatarInitial('  ')).toBe('U');
  });

  it('la cabecera muestra la inicial si no hay foto', () => {
    let r!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      r = ReactTestRenderer.create(header(undefined));
    });
    expect(r.root.findAllByType(Image)).toHaveLength(0);
    const texts = r.root
      .findAllByType('Text' as any)
      .map((n: any) => [].concat(n.props.children).join(''));
    expect(texts).toContain('L');
  });

  it('la cabecera muestra la foto real cuando existe', () => {
    let r!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      r = ReactTestRenderer.create(header('/api/user/avatar/a.jpg'));
    });
    const img = r.root.findAllByType(Image)[0];
    expect(img.props.source.uri).toBe(`${API_BASE_URL}/api/user/avatar/a.jpg`);
  });

  it('setAvatarUrl actualiza y borra la foto', () => {
    store.dispatch(setAvatarUrl('http://x/a.jpg'));
    expect(store.getState().auth.avatarUrl).toBe('http://x/a.jpg');
    store.dispatch(setAvatarUrl(undefined));
    expect(store.getState().auth.avatarUrl).toBeUndefined();
  });
});
