import { resolveUserName, UNKNOWN_MEMBER_LABEL } from '../src/utils/userNames';

const members = [
  { userId: 'u-luis', fullName: 'Luis Pérez' },
  { userId: 'u-juan', fullName: 'Juan' },
];

describe('resolveUserName', () => {
  it('el usuario actual se muestra con su nombre de pila', () => {
    expect(resolveUserName('u-me', 'u-me', 'Alejandro Gallardo', members)).toBe('Alejandro');
  });
  it('un miembro del hogar se muestra con su nombre de pila', () => {
    expect(resolveUserName('u-luis', 'u-me', 'Alejandro Gallardo', members)).toBe('Luis');
    expect(resolveUserName('u-juan', 'u-me', 'Alejandro Gallardo', members)).toBe('Juan');
  });
  it('datos antiguos con un nombre o alias se muestran tal cual', () => {
    expect(resolveUserName('jp', 'u-me', 'Alejandro', members)).toBe('jp');
  });
  it('nunca muestra el id: un usuario desconocido sale con un texto neutro', () => {
    const guid = '3f2b8c1e-9d4a-4c7e-8a55-0a1b2c3d4e5f';
    expect(resolveUserName(guid, 'u-me', 'Alejandro', members)).toBe(UNKNOWN_MEMBER_LABEL);
    expect(resolveUserName(undefined, 'u-me', 'Alejandro', members)).toBe(UNKNOWN_MEMBER_LABEL);
  });
});
