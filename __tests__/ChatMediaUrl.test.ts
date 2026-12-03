import {
  normalizeServerMessage,
  resolveMediaUrl,
} from '../src/services/socialCollaborationService';
import { API_BASE_URL } from '../src/services/api';

describe('URLs de fotos del chat', () => {
  it('resuelve rutas relativas del servidor contra el host de la app', () => {
    expect(resolveMediaUrl('/api/houses/h/media/a.jpg')).toBe(
      `${API_BASE_URL}/api/houses/h/media/a.jpg`,
    );
  });

  it('deja intactas las URLs absolutas y los uri locales', () => {
    expect(resolveMediaUrl('https://x.com/a.jpg')).toBe('https://x.com/a.jpg');
    expect(resolveMediaUrl('file:///data/a.jpg')).toBe('file:///data/a.jpg');
    expect(resolveMediaUrl(undefined)).toBeUndefined();
  });

  it('normalizeServerMessage resuelve mediaUrl y miniatura', () => {
    const m = normalizeServerMessage({
      id: '1',
      messageType: 'IMAGE',
      mediaUrl: '/api/houses/h/media/a.jpg',
      mediaThumbnailUrl: '/api/houses/h/media/a.jpg',
    });
    expect(m.mediaUrl).toBe(`${API_BASE_URL}/api/houses/h/media/a.jpg`);
    expect(m.mediaThumbnailUrl).toBe(`${API_BASE_URL}/api/houses/h/media/a.jpg`);
  });
});
