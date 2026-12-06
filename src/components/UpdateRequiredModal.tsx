import React, { useEffect, useState } from 'react';
import { AppState, BackHandler, Linking, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Colors, Typography } from '../theme';
import { AppVersionInfo, fetchAppVersion, isUpdateRequired } from '../services/appUpdateService';

/**
 * Bloqueo por actualización obligatoria. No se puede cerrar: o se actualiza o se sale de la app.
 * Android no permite instalar un APK en silencio fuera de Google Play, así que se abre la descarga y el usuario
 * confirma la instalación. Se vuelve a comprobar al volver a primer plano para quitar el bloqueo tras instalar.
 */
export const UpdateRequiredModal: React.FC = () => {
  const [info, setInfo] = useState<AppVersionInfo | null>(null);

  useEffect(() => {
    if (__DEV__) return; // en desarrollo el servidor local no publica versiones
    let cancelled = false;
    const check = async () => {
      const result = await fetchAppVersion();
      if (!cancelled) setInfo(isUpdateRequired(result) ? result : null);
    };
    check();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => {
      cancelled = true;
      sub.remove();
    };
  }, []);

  if (!info) return null;

  const update = () => {
    if (info.downloadUrl) Linking.openURL(info.downloadUrl).catch(() => {});
  };

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={() => BackHandler.exitApp()}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>Actualización necesaria</Text>
          <Text style={styles.body}>
            Hay una nueva versión de Kitchy{info.versionName ? ` (${info.versionName})` : ''}. Para seguir usando la
            aplicación tienes que actualizarla.
          </Text>
          {!!info.notes && <Text style={styles.notes}>{info.notes}</Text>}
          <TouchableOpacity style={styles.primary} onPress={update} accessibilityRole="button">
            <Text style={styles.primaryText}>Actualizar ahora</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.secondary} onPress={() => BackHandler.exitApp()} accessibilityRole="button">
            <Text style={styles.secondaryText}>Salir de la aplicación</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 420, backgroundColor: '#1C1C1E', borderRadius: 24, padding: 24 },
  title: { color: '#FFFFFF', fontSize: 20, fontFamily: Typography.headingSemiBold, marginBottom: 12, flexShrink: 1 },
  body: { color: '#D1D1D6', fontSize: 15, lineHeight: 22, fontFamily: Typography.body, marginBottom: 12 },
  notes: { color: '#8E8E93', fontSize: 13, lineHeight: 19, fontFamily: Typography.body, marginBottom: 12 },
  primary: { backgroundColor: Colors.primaryGreen, borderRadius: 16, paddingVertical: 14, alignItems: 'center', marginTop: 8 },
  primaryText: { color: '#FFFFFF', fontSize: 16, fontFamily: Typography.bodySemiBold },
  secondary: { borderRadius: 16, paddingVertical: 14, alignItems: 'center', marginTop: 8 },
  secondaryText: { color: '#8E8E93', fontSize: 15, fontFamily: Typography.bodySemiBold },
});
