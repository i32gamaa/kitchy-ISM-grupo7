import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Image,
  ActivityIndicator,
} from 'react-native';
import { Colors, Typography } from '../theme';
import {
  KeyboardAwareScrollView,
  KeyboardAwareScrollViewHandle,
} from '../components/KeyboardAwareScrollView';
import { useBreakpoint } from '../hooks/useBreakpoint';
import { useKeyboard } from '../hooks/useKeyboard';
import { useAppDispatch } from '../store';
import { setCredentials } from '../store/authSlice';
import { bootstrapSessionData } from '../services/sessionBootstrap';
import { ApiService, AuthApiError } from '../services/api';
import { KitchyAlert } from '../services/kitchyAlert';

interface RegisterScreenProps {
  onNavigateToLogin: () => void;
  onRegisterSuccess: () => void;
}

const DARK_KITCHEN_BG =
  'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1200';

const LOGO_REG_WIDTH = 224;
const LOGO_REG_HEIGHT = LOGO_REG_WIDTH * (341 / 988);

export const RegisterScreen: React.FC<RegisterScreenProps> = ({
  onNavigateToLogin,
  onRegisterSuccess,
}) => {
  const dispatch = useAppDispatch();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const scrollRef = useRef<KeyboardAwareScrollViewHandle>(null);
  const emailRef = useRef<any>(null);
  const passwordRef = useRef<any>(null);
  const confirmRef = useRef<any>(null);
  const { isLandscape, isShort, width, height } = useBreakpoint();
  const { height: keyboardHeight } = useKeyboard();
  // Con el teclado abierto y poco alto libre (tablet en horizontal: el teclado ocupa más de la mitad) se oculta el
  // logo y el subtítulo para que los campos y el botón queden siempre a la vista
  const compactForm = keyboardHeight > 0 && height - keyboardHeight < 600;
  const twoColumns = isLandscape && width >= 600;

  const handleRegister = async () => {
    if (!fullName.trim() || !email.trim() || !password.trim()) {
      KitchyAlert.show(
        'Campos incompletos',
        'Por favor completa todos los campos del formulario.',
      );
      return;
    }

    if (password.length < 6) {
      KitchyAlert.show(
        'Contraseña débil',
        'La contraseña debe contener al menos 6 caracteres por seguridad.',
      );
      return;
    }

    if (password !== confirmPassword) {
      KitchyAlert.show(
        'Las contraseñas no coinciden',
        'Asegúrate de que ambas contraseñas escritas sean exactamente iguales.',
      );
      return;
    }

    setIsLoading(true);
    try {
      const response = await ApiService.register(
        email.trim(),
        password,
        fullName.trim(),
      );
      dispatch(
        setCredentials({
          token: response.token,
          userId: response.userId,
          email: response.email,
          fullName: response.fullName,
          defaultHouseId: response.defaultHouseId,
        }),
      );
      // Cuenta nueva = sin hogar: se limpian los datos de demostración y se invita a crear o unirse a uno
      await bootstrapSessionData(dispatch, response.defaultHouseId);
      KitchyAlert.show(
        '¡Registro completado!',
        `Bienvenido a Kitchy, ${response.fullName}. Crea tu hogar o únete a uno con un código de invitación.`,
      );
      onRegisterSuccess();
    } catch (error) {
      KitchyAlert.show(
        'Error en el registro',
        error instanceof AuthApiError
          ? error.message
          : 'No fue posible completar el registro. Inténtalo de nuevo.',
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Image
        source={{ uri: DARK_KITCHEN_BG }}
        style={StyleSheet.absoluteFill}
        resizeMode="cover"
      />
      <View style={styles.darkBackdropOverlay}>
        <View style={styles.avoidingContainer}>
          <KeyboardAwareScrollView
            ref={scrollRef}
            contentContainerStyle={[
              styles.scrollContent,
              twoColumns && styles.scrollContentRow,
              isShort && styles.scrollContentShort,
            ]}
            showsVerticalScrollIndicator={false}
          >
            {/* Cabecera con Logotipo Kitchy Oficial Transparente */}
            {!compactForm && (
              <View
                style={[styles.headerArea, twoColumns && styles.headerAreaSide]}
              >
                <Image
                  source={require('../assets/images/logo_splash.png')}
                  style={styles.logoImage}
                  resizeMode="contain"
                />
                <Text style={styles.appTagline}>
                  • T U C O C I N A I N T E L I G E N T E •
                </Text>
              </View>
            )}

            {/* Tarjeta Glassmorphism de Registro */}
            <View
              style={[
                styles.glassCard,
                twoColumns ? styles.cardSide : styles.cardCentered,
              ]}
            >
              <Text style={styles.cardTitle}>Crear Cuenta</Text>
              {!compactForm && (
                <Text style={styles.cardSubtitle}>
                  Regístrate para colaborar en tiempo real con tus compañeros
                </Text>
              )}

              {/* Input: Nombre Completo */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>NOMBRE COMPLETO</Text>
                <View style={styles.inputWrapper}>
                  <TextInput
                    style={styles.inputField}
                    value={fullName}
                    onChangeText={setFullName}
                    placeholder="ej. Alejandro Gallardo"
                    placeholderTextColor="#6B7280"
                    returnKeyType="next"
                    onSubmitEditing={() => emailRef.current?.focus()}
                    blurOnSubmit={false}
                    onFocus={() => scrollRef.current?.scrollToFocusedInput()}
                    autoCapitalize="words"
                  />
                </View>
              </View>

              {/* Input: Correo Electrónico */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>CORREO ELECTRÓNICO</Text>
                <View style={styles.inputWrapper}>
                  <TextInput
                    style={styles.inputField}
                    value={email}
                    onChangeText={setEmail}
                    placeholder="ej. usuario@uco.es"
                    placeholderTextColor="#6B7280"
                    ref={emailRef}
                    returnKeyType="next"
                    onSubmitEditing={() => passwordRef.current?.focus()}
                    blurOnSubmit={false}
                    onFocus={() => scrollRef.current?.scrollToFocusedInput()}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </View>
              </View>

              {/* Input: Contraseña */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>
                  CONTRASEÑA (MÍN. 6 CARACTERES)
                </Text>
                <View style={styles.inputWrapper}>
                  <TextInput
                    style={styles.inputField}
                    value={password}
                    onChangeText={setPassword}
                    placeholder="Crea una contraseña segura"
                    placeholderTextColor="#6B7280"
                    ref={passwordRef}
                    returnKeyType="next"
                    onSubmitEditing={() => confirmRef.current?.focus()}
                    blurOnSubmit={false}
                    onFocus={() => scrollRef.current?.scrollToFocusedInput()}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                  />
                  <TouchableOpacity
                    style={styles.showPasswordBtn}
                    onPress={() => setShowPassword(!showPassword)}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.showPasswordText}>
                      {showPassword ? 'Ocultar' : 'Ver'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Input: Confirmar Contraseña */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>CONFIRMAR CONTRASEÑA</Text>
                <View style={styles.inputWrapper}>
                  <TextInput
                    style={styles.inputField}
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    placeholder="Repite tu contraseña"
                    placeholderTextColor="#6B7280"
                    ref={confirmRef}
                    returnKeyType="done"
                    onSubmitEditing={handleRegister}
                    onFocus={() => scrollRef.current?.scrollToFocusedInput()}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                  />
                </View>
              </View>

              {/* Botón Principal: Registrarme */}
              <TouchableOpacity
                style={styles.registerButton}
                onPress={handleRegister}
                disabled={isLoading}
                activeOpacity={0.88}
              >
                {isLoading ? (
                  <ActivityIndicator color="#000000" />
                ) : (
                  <Text style={styles.registerButtonText}>Crear Mi Cuenta</Text>
                )}
              </TouchableOpacity>

              {/* Enlace para volver a Iniciar Sesión */}
              <TouchableOpacity
                style={styles.switchAuthRow}
                onPress={onNavigateToLogin}
                activeOpacity={0.7}
              >
                <Text style={styles.switchAuthPrompt}>
                  ¿Ya tienes una cuenta?{' '}
                </Text>
                <Text style={styles.switchAuthAction}>Inicia sesión</Text>
              </TouchableOpacity>
            </View>
          </KeyboardAwareScrollView>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0B0E',
  },
  darkBackdropOverlay: {
    flex: 1,
    backgroundColor: 'rgba(10, 11, 14, 0.88)',
  },
  avoidingContainer: {
    flex: 1,
  },
  scrollContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    columnGap: 40,
    paddingHorizontal: 40,
  },
  scrollContentShort: {
    paddingVertical: 12,
  },
  headerAreaSide: {
    flex: 1,
    marginBottom: 0,
  },
  cardSide: {
    flex: 1,
    maxWidth: 520,
  },
  cardCentered: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 22,
    paddingVertical: 36,
  },
  headerArea: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  logoImage: {
    width: LOGO_REG_WIDTH,
    height: LOGO_REG_HEIGHT,
    marginBottom: 8,
    shadowColor: Colors.primaryGreen,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 18,
  },
  appTagline: {
    fontSize: 10.5,
    fontFamily: Typography.bodySemiBold,
    fontWeight: '700',
    color: '#9CA3AF',
    letterSpacing: 3.5,
    textAlign: 'center',
  },
  glassCard: {
    backgroundColor: 'rgba(28, 28, 30, 0.94)',
    borderRadius: 24,
    padding: 24,
    borderWidth: 1.2,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    borderTopColor: 'rgba(255, 255, 255, 0.18)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.6,
    shadowRadius: 24,
    elevation: 16,
  },
  cardTitle: {
    fontSize: 22,
    fontFamily: Typography.headingSemiBold,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  cardSubtitle: {
    fontSize: 12.5,
    fontFamily: Typography.body,
    color: '#9CA3AF',
    marginBottom: 18,
  },
  inputGroup: {
    marginBottom: 14,
  },
  inputLabel: {
    fontSize: 10,
    fontFamily: Typography.bodySemiBold,
    fontWeight: '700',
    color: '#9CA3AF',
    letterSpacing: 1,
    marginBottom: 6,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#26262E',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 14,
  },
  inputField: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 13.5,
    fontFamily: Typography.body,
    paddingVertical: 11,
  },
  showPasswordBtn: {
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  showPasswordText: {
    color: Colors.primaryGreen,
    fontSize: 12,
    fontWeight: '700',
  },
  registerButton: {
    backgroundColor: Colors.primaryGreen,
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.primaryGreen,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 8,
    marginTop: 8,
    marginBottom: 16,
  },
  registerButtonText: {
    color: '#000000',
    fontSize: 15,
    fontFamily: Typography.bodySemiBold,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  switchAuthRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 4,
  },
  switchAuthPrompt: {
    color: '#9CA3AF',
    fontSize: 13,
  },
  switchAuthAction: {
    color: Colors.primaryGreen,
    fontSize: 13,
    fontWeight: '700',
  },
});
