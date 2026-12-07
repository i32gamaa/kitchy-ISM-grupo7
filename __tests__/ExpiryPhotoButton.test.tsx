import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import TextRecognition from '@react-native-ml-kit/text-recognition';
import { ExpiryPhotoButton } from '../src/components/ExpiryPhotoButton';
import { capturePhysicalPhoto } from '../src/screens/scanner/capturePhysicalPhoto';

jest.mock('../src/screens/scanner/capturePhysicalPhoto', () => ({
  capturePhysicalPhoto: jest.fn(),
}));

const future = new Date().getFullYear() + 1;

const mount = (onDate: jest.Mock) => {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(<ExpiryPhotoButton onDate={onDate} />);
  });
  const byId = (id: string) =>
    r.root.findAll(n => n.props.testID === id && typeof n.type === 'string');
  const press = async () => {
    await act(async () => {
      r.root.findByProps({ testID: 'btn-expiry-photo' }).props.onPress();
    });
  };
  return { byId, press };
};

describe('ExpiryPhotoButton', () => {
  beforeEach(() => jest.clearAllMocks());

  it('lee la fecha de la foto y la entrega', async () => {
    (capturePhysicalPhoto as jest.Mock).mockResolvedValue('file:///x.jpg');
    (TextRecognition.recognize as jest.Mock).mockResolvedValueOnce({ text: `CAD 15/12/${future}` });
    const onDate = jest.fn();
    const { press } = mount(onDate);
    await press();
    expect(onDate).toHaveBeenCalledTimes(1);
    const d: Date = onDate.mock.calls[0][0];
    expect([d.getFullYear(), d.getMonth() + 1, d.getDate()]).toEqual([future, 12, 15]);
  });

  it('si no hay fecha avisa y no cambia nada', async () => {
    (capturePhysicalPhoto as jest.Mock).mockResolvedValue('file:///x.jpg');
    (TextRecognition.recognize as jest.Mock).mockResolvedValueOnce({ text: 'LECHE ENTERA' });
    const onDate = jest.fn();
    const { press, byId } = mount(onDate);
    await press();
    expect(onDate).not.toHaveBeenCalled();
    expect(byId('btn-expiry-photo-msg').length).toBe(1);
  });

  it('si se cancela la cámara no hace nada', async () => {
    (capturePhysicalPhoto as jest.Mock).mockResolvedValue(null);
    const onDate = jest.fn();
    const { press, byId } = mount(onDate);
    await press();
    expect(onDate).not.toHaveBeenCalled();
    expect(byId('btn-expiry-photo-msg').length).toBe(0);
  });

  it('un fallo de la cámara no rompe la app', async () => {
    (capturePhysicalPhoto as jest.Mock).mockRejectedValue(new Error('boom'));
    const { press, byId } = mount(jest.fn());
    await press();
    expect(byId('btn-expiry-photo-msg').length).toBe(1);
  });
});
