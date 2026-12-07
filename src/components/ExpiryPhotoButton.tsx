import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import TextRecognition from '@react-native-ml-kit/text-recognition';
import { VectorIcon } from './VectorIcon';
import { Colors } from '../theme';
import { HapticFeedback } from '../services/haptics';
import { capturePhysicalPhoto } from '../screens/scanner/capturePhysicalPhoto';
import { parseExpiryFromText } from '../utils/expiryDateParser';

interface Props {
  /** Se llama con la fecha leída de la foto. El usuario siempre puede corregirla después. */
  onDate: (date: Date) => void;
  testID?: string;
}

type Status =
  | { kind: 'idle' }
  | { kind: 'busy' }
  | { kind: 'ok'; text: string }
  | { kind: 'fail'; text: string };

const fmt = (d: Date) =>
  d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });

/**
 * Hace una foto a la fecha impresa en el envase, la lee con ML Kit (en el dispositivo,
 * sin enviar nada a ningún servidor) y devuelve la fecha. Si no se puede leer, no toca
 * nada: el calendario manual sigue disponible, así que la función nunca bloquea al usuario.
 */
export const ExpiryPhotoButton: React.FC<Props> = ({ onDate, testID = 'btn-expiry-photo' }) => {
  const [status, setStatus] = useState<Status>({ kind: 'idle' });

  const handlePress = async () => {
    if (status.kind === 'busy') return;
    HapticFeedback.selectionAsync();
    setStatus({ kind: 'busy' });
    try {
      const uri = await capturePhysicalPhoto(null, false);
      if (!uri) {
        setStatus({ kind: 'idle' }); // el usuario canceló la cámara
        return;
      }
      const result = await TextRecognition.recognize(uri);
      const date = parseExpiryFromText(result?.text ?? '');
      if (!date) {
        setStatus({
          kind: 'fail',
          text: 'No he encontrado la fecha. Acércate más, con buena luz, o elígela a mano.',
        });
        return;
      }
      HapticFeedback.impactAsync();
      onDate(date);
      setStatus({ kind: 'ok', text: `Fecha leída: ${fmt(date)}. Si no es correcta, cámbiala.` });
    } catch {
      setStatus({ kind: 'fail', text: 'No he podido usar la cámara. Elige la fecha a mano.' });
    }
  };

  return (
    <View>
      <TouchableOpacity
        style={styles.btn}
        onPress={handlePress}
        activeOpacity={0.8}
        accessibilityLabel="Leer la fecha de caducidad con una foto"
        testID={testID}
      >
        {status.kind === 'busy' ? (
          <ActivityIndicator size="small" color={Colors.primaryGreen} />
        ) : (
          <VectorIcon name="camera" size={16} color={Colors.primaryGreen} />
        )}
        <Text style={styles.btnText} numberOfLines={1}>
          {status.kind === 'busy' ? 'Leyendo fecha…' : 'Leer fecha con la cámara'}
        </Text>
      </TouchableOpacity>
      {(status.kind === 'ok' || status.kind === 'fail') && (
        <Text
          style={[styles.msg, status.kind === 'fail' && styles.msgFail]}
          testID={`${testID}-msg`}
        >
          {status.text}
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 44,
    marginTop: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(16,185,129,0.45)',
    backgroundColor: 'rgba(16,185,129,0.08)',
  },
  btnText: { color: Colors.primaryGreen, fontSize: 14, fontWeight: '600', flexShrink: 1 },
  msg: { color: Colors.primaryGreen, fontSize: 12, marginTop: 6, paddingHorizontal: 4 },
  msgFail: { color: '#FFB020' },
});
