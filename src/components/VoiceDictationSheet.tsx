import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { Colors, Typography } from '../theme';
import { VectorIcon } from './VectorIcon';
import { KeyboardSafeView, keyboardScrollProps } from './KeyboardSafeView';
import { CalendarPickerModal } from './CalendarPickerModal';
import { VoiceRecognitionService } from '../services/voiceRecognitionService';
import { HapticFeedback } from '../services/haptics';
import {
  ParsedVoiceProduct,
  parsePantryDictation,
  parseShoppingDictation,
  toDetectedProduct,
  isKnownFood,
  looksLikeNoise,
} from '../utils/voiceProductParser';
import { DetectedProduct } from '../types';

export type DictationMode = 'pantry' | 'shopping';

/** Segundos máximos de escucha: pasado ese tiempo se interpreta lo que se haya oído hasta ese momento. */
export const DICTATION_TIMEOUT_MS = 25000;

type Phase = 'listening' | 'review' | 'empty' | 'error';

interface Draft {
  key: string;
  name: string;
  quantity: number;
  /** Texto del campo de cantidad (permite escribir «0,5» o «300» sin que se reformatee a cada tecla). */
  quantityText: string;
  unit: string;
  expiration?: Date;
}

interface Props {
  visible: boolean;
  mode: DictationMode;
  onClose: () => void;
  /** Despensa: productos ya revisados por el usuario, listos para guardar. */
  onConfirmPantry?: (products: DetectedProduct[]) => void;
  /** Lista de la compra: nombres ya revisados por el usuario. */
  onConfirmShopping?: (names: string[]) => void;
}

const formatDate = (d: Date) =>
  d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });

const formatQuantity = (q: number) => (Number.isInteger(q) ? String(q) : String(Math.round(q * 100) / 100).replace('.', ','));

/** Unidades que se pueden elegir en cada tarjeta. */
const UNIT_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'ud', label: 'ud' },
  { value: 'kg', label: 'kg' },
  { value: 'g', label: 'g' },
  { value: 'l', label: 'l' },
  { value: 'ml', label: 'ml' },
];

/** Al cambiar de unidad se convierte la cantidad entre las equivalentes (0,5 kg → 500 g); si no, se conserva. */
const UNIT_FAMILY: Record<string, { family: 'peso' | 'volumen'; perBase: number }> = {
  kg: { family: 'peso', perBase: 1000 },
  g: { family: 'peso', perBase: 1 },
  l: { family: 'volumen', perBase: 1000 },
  ml: { family: 'volumen', perBase: 1 },
};
export const convertQuantity = (quantity: number, from: string, to: string): number => {
  const a = UNIT_FAMILY[from];
  const b = UNIT_FAMILY[to];
  if (!a || !b || a.family !== b.family) return quantity;
  return Math.round(((quantity * a.perBase) / b.perBase) * 1000) / 1000;
};

/** Paso del selector de cantidad: 1 para unidades, 0,5 para peso/volumen. */
const stepFor = (unit: string) => (unit === 'ud' ? 1 : unit === 'g' || unit === 'ml' ? 50 : 0.5);

/**
 * Hoja de dictado por voz. Escucha una sola frase, la interpreta y muestra el resultado para revisarlo: nada se guarda
 * hasta que el usuario pulsa «Añadir». Así un fallo del reconocedor nunca ensucia la despensa ni la lista.
 */
export const VoiceDictationSheet: React.FC<Props> = ({
  visible,
  mode,
  onClose,
  onConfirmPantry,
  onConfirmShopping,
}) => {
  // Tolerante: sin SafeAreaProvider (pruebas aisladas) no hay margen inferior extra
  const insets = useContext(SafeAreaInsetsContext);
  const { height: windowHeight } = useWindowDimensions();
  const [phase, setPhase] = useState<Phase>('listening');
  const [liveText, setLiveText] = useState('');
  const [heard, setHeard] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [calendarFor, setCalendarFor] = useState<string | null>(null);

  const liveRef = useRef('');
  const finishedRef = useRef(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pulse = useRef(new Animated.Value(0)).current;

  const clearTimer = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  };

  /** Interpreta el texto oído y pasa a la revisión (o a «no te he entendido»). */
  const finishWith = useCallback(
    (text: string) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      clearTimer();
      VoiceRecognitionService.stopListening().catch(() => {});

      const spoken = text.trim();
      setHeard(spoken);
      const parsed: ParsedVoiceProduct[] =
        mode === 'shopping'
          ? parseShoppingDictation(spoken).map(name => ({ name, quantity: 1, unit: 'ud' }))
          : parsePantryDictation(spoken);

      // Sin producto reconocible ni orden («José Juan» de fondo): se trata como «no te he entendido»
      if (looksLikeNoise(spoken, parsed)) {
        setPhase('empty');
        return;
      }
      setDrafts(
        parsed.map((p, i) => ({ key: `${Date.now()}-${i}`, ...p, quantityText: formatQuantity(p.quantity) })),
      );
      setPhase('review');
      HapticFeedback.impactAsync();
    },
    [mode],
  );

  const startListening = useCallback(async () => {
    finishedRef.current = false;
    liveRef.current = '';
    setLiveText('');
    setErrorMsg('');
    setPhase('listening');
    clearTimer();

    const started = await VoiceRecognitionService.startListening(
      text => finishWith(text),
      message => {
        if (finishedRef.current) return;
        finishedRef.current = true;
        clearTimer();
        VoiceRecognitionService.stopListening().catch(() => {});
        setErrorMsg(message);
        setPhase('error');
      },
      undefined,
      partial => {
        liveRef.current = partial;
        setLiveText(partial);
      },
    );
    if (started) {
      timeoutRef.current = setTimeout(() => finishWith(liveRef.current), DICTATION_TIMEOUT_MS);
    }
  }, [finishWith]);

  // Al abrir se empieza a escuchar; al cerrar (o desmontar) se libera el micrófono y el temporizador.
  useEffect(() => {
    if (!visible) return;
    startListening();
    return () => {
      finishedRef.current = true;
      clearTimer();
      VoiceRecognitionService.stopListening().catch(() => {});
    };
  }, [visible, startListening]);

  // Latido del icono mientras se escucha
  useEffect(() => {
    if (!visible || phase !== 'listening') return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [visible, phase, pulse]);

  const updateDraft = (key: string, patch: Partial<Draft>) =>
    setDrafts(list => list.map(d => (d.key === key ? { ...d, ...patch } : d)));
  const removeDraft = (key: string) => {
    const next = drafts.filter(d => d.key !== key);
    setDrafts(next);
    if (next.length === 0) setPhase('empty');
  };
  const changeQuantity = (d: Draft, direction: 1 | -1) => {
    const step = stepFor(d.unit);
    const next = Math.round((d.quantity + direction * step) * 100) / 100;
    if (next > 0) {
      const value = Math.min(next, 9999);
      updateDraft(d.key, { quantity: value, quantityText: formatQuantity(value) });
    }
  };
  /** Escribir la cantidad a mano: solo se acepta un número mayor que 0. */
  const typeQuantity = (d: Draft, text: string) => {
    const parsed = parseFloat(text.replace(',', '.'));
    updateDraft(d.key, {
      quantityText: text,
      ...(isFinite(parsed) && parsed > 0 ? { quantity: Math.min(parsed, 9999) } : {}),
    });
  };
  const changeUnit = (d: Draft, unit: string) => {
    if (unit === d.unit) return;
    HapticFeedback.selectionAsync();
    const quantity = convertQuantity(d.quantity, d.unit, unit);
    updateDraft(d.key, { unit, quantity, quantityText: formatQuantity(quantity) });
  };

  const validDrafts = drafts.filter(d => d.name.trim().length > 0);

  const confirm = () => {
    if (validDrafts.length === 0) return;
    if (mode === 'shopping') {
      onConfirmShopping?.(validDrafts.map(d => d.name.trim()));
    } else {
      onConfirmPantry?.(
        validDrafts.map(d =>
          toDetectedProduct({ name: d.name.trim(), quantity: d.quantity, unit: d.unit, expiration: d.expiration }),
        ),
      );
    }
    onClose();
  };

  const title = mode === 'shopping' ? 'Añadir a la lista por voz' : 'Añadir a la despensa por voz';
  const example =
    mode === 'shopping'
      ? '«Añade huevos, leche y pan»'
      : '«Añade dos litros de leche y medio kilo de pollo que caduca el viernes»';
  const sheetMaxHeight = Math.round(windowHeight * 0.88);

  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <KeyboardSafeView style={styles.overlay}>
        <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose} accessibilityLabel="Cerrar" />
        <View style={[styles.sheet, { maxHeight: sheetMaxHeight, paddingBottom: Math.max(insets?.bottom ?? 0, 12) + 12 }]}>
          <View style={styles.headerRow}>
            <Text style={styles.title} numberOfLines={2}>
              {title}
            </Text>
            <TouchableOpacity
              style={styles.closeBtn}
              onPress={onClose}
              accessibilityLabel="Cerrar dictado"
              testID="dictation-close"
            >
              <VectorIcon name="close" size={18} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          {phase === 'listening' && (
            <View style={styles.centerBlock}>
              <Animated.View
                style={[
                  styles.micCircle,
                  { transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) }] },
                ]}
              >
                <VectorIcon name="mic" size={34} color="#000000" />
              </Animated.View>
              <Text style={styles.statusText}>Te escucho…</Text>
              <Text style={styles.liveText} testID="dictation-live">
                {liveText || 'Habla ahora'}
              </Text>
              {!liveText && <Text style={styles.hintText}>Por ejemplo: {example}</Text>}
              <TouchableOpacity style={styles.primaryBtn} onPress={() => finishWith(liveRef.current)} testID="dictation-done">
                <Text style={styles.primaryBtnText}>Ya he terminado</Text>
              </TouchableOpacity>
            </View>
          )}

          {(phase === 'empty' || phase === 'error') && (
            <View style={styles.centerBlock}>
              <Text style={styles.statusText}>
                {phase === 'error' ? 'No he podido usar el micrófono' : 'No te he entendido'}
              </Text>
              {phase === 'error' ? (
                <Text style={styles.hintText}>
                  {errorMsg || 'Revisa el permiso del micrófono o inténtalo de nuevo.'}
                </Text>
              ) : (
                <Text style={styles.hintText}>
                  {heard ? `He oído: «${heard}».\n` : 'No he oído nada.\n'}
                  {heard ? 'No he reconocido ningún alimento.\n' : ''}
                  Prueba con: {example}
                </Text>
              )}
              <TouchableOpacity style={styles.primaryBtn} onPress={startListening} testID="dictation-retry">
                <Text style={styles.primaryBtnText}>Intentarlo de nuevo</Text>
              </TouchableOpacity>
            </View>
          )}

          {phase === 'review' && (
            <>
              <Text style={styles.reviewHint}>
                {heard ? `He oído: «${heard}»` : ''}
                {'\n'}Revisa lo que he entendido antes de añadirlo.
              </Text>
              <ScrollView
                {...keyboardScrollProps}
                style={styles.list}
                showsVerticalScrollIndicator={false}
                testID="dictation-list"
              >
                {drafts.map(d => (
                  <View key={d.key} style={styles.card}>
                    <View style={styles.cardTop}>
                      <TextInput
                        style={styles.nameInput}
                        value={d.name}
                        onChangeText={name => updateDraft(d.key, { name })}
                        placeholder="Nombre"
                        placeholderTextColor="#6B7280"
                        maxLength={60}
                        accessibilityLabel="Nombre del producto"
                      />
                      <TouchableOpacity
                        style={styles.removeBtn}
                        onPress={() => removeDraft(d.key)}
                        accessibilityLabel={`Quitar ${d.name}`}
                      >
                        <VectorIcon name="trash" size={16} color="#FF453A" />
                      </TouchableOpacity>
                    </View>

                    {d.name.trim().length > 0 && !isKnownFood(d.name) && (
                      <Text style={styles.unknownHint} testID={`dictation-unknown-${d.key}`}>
                        No lo reconozco como alimento: revisa el nombre.
                      </Text>
                    )}

                    {mode === 'pantry' && (
                      <View style={styles.cardBottom}>
                        <View style={styles.stepper}>
                          <TouchableOpacity
                            style={styles.stepBtn}
                            onPress={() => changeQuantity(d, -1)}
                            accessibilityLabel="Menos cantidad"
                          >
                            <VectorIcon name="minus" size={14} color="#FFFFFF" />
                          </TouchableOpacity>
                          <TextInput
                            style={styles.qtyInput}
                            value={d.quantityText}
                            onChangeText={text => typeQuantity(d, text)}
                            onEndEditing={() => updateDraft(d.key, { quantityText: formatQuantity(d.quantity) })}
                            keyboardType="decimal-pad"
                            selectTextOnFocus
                            maxLength={7}
                            accessibilityLabel={`Cantidad de ${d.name}`}
                            testID={`dictation-qty-${d.key}`}
                          />
                          <Text style={styles.qtyUnit}>{d.unit}</Text>
                          <TouchableOpacity
                            style={styles.stepBtn}
                            onPress={() => changeQuantity(d, 1)}
                            accessibilityLabel="Más cantidad"
                          >
                            <VectorIcon name="plus" size={14} color="#FFFFFF" />
                          </TouchableOpacity>
                        </View>
                        <TouchableOpacity
                          style={styles.dateBtn}
                          onPress={() => setCalendarFor(d.key)}
                          accessibilityLabel="Elegir fecha de caducidad"
                        >
                          <VectorIcon name="calendar" size={14} color={Colors.primaryGreen} />
                          <Text style={styles.dateText} numberOfLines={1}>
                            {d.expiration ? `Caduca ${formatDate(d.expiration)}` : 'Caducidad automática'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    )}

                    {mode === 'pantry' && (
                      <View style={styles.unitRow}>
                        {UNIT_OPTIONS.map(u => {
                          const selected = d.unit === u.value;
                          return (
                            <TouchableOpacity
                              key={u.value}
                              style={[styles.unitChip, selected && styles.unitChipSelected]}
                              onPress={() => changeUnit(d, u.value)}
                              accessibilityLabel={`Unidad: ${u.label}`}
                              testID={`dictation-unit-${d.key}-${u.value}`}
                            >
                              <Text style={[styles.unitChipText, selected && styles.unitChipTextSelected]}>
                                {u.label}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    )}
                  </View>
                ))}
              </ScrollView>

              <View style={styles.footerRow}>
                <TouchableOpacity style={styles.secondaryBtn} onPress={startListening} testID="dictation-again">
                  <Text style={styles.secondaryBtnText}>Dictar otra vez</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.primaryBtn, styles.footerPrimary, validDrafts.length === 0 && styles.btnDisabled]}
                  onPress={confirm}
                  disabled={validDrafts.length === 0}
                  testID="dictation-confirm"
                >
                  <Text style={styles.primaryBtnText}>
                    {validDrafts.length === 1 ? 'Añadir 1 producto' : `Añadir ${validDrafts.length} productos`}
                  </Text>
                </TouchableOpacity>
              </View>
            </>
          )}
        </View>
      </KeyboardSafeView>

      <CalendarPickerModal
        visible={calendarFor !== null}
        initialDate={drafts.find(d => d.key === calendarFor)?.expiration?.toISOString()}
        onClose={() => setCalendarFor(null)}
        onSelectDate={date => {
          if (calendarFor) updateDraft(calendarFor, { expiration: date });
          setCalendarFor(null);
        }}
      />
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    backgroundColor: '#1C1C1E',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  title: { flex: 1, flexShrink: 1, color: '#FFFFFF', fontSize: 18, fontFamily: Typography.headingSemiBold },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#2C2C2E',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10,
    flexShrink: 0,
  },
  centerBlock: { alignItems: 'center', paddingVertical: 8 },
  micCircle: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: Colors.primaryGreen,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 12,
  },
  statusText: { color: '#FFFFFF', fontSize: 17, fontFamily: Typography.headingSemiBold, textAlign: 'center' },
  liveText: {
    color: '#D1D1D6',
    fontSize: 16,
    fontFamily: Typography.body,
    textAlign: 'center',
    marginTop: 10,
    minHeight: 24,
  },
  hintText: {
    color: '#8E8E93',
    fontSize: 13,
    lineHeight: 19,
    fontFamily: Typography.body,
    textAlign: 'center',
    marginTop: 8,
    paddingHorizontal: 8,
  },
  primaryBtn: {
    backgroundColor: Colors.primaryGreen,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
    alignSelf: 'stretch',
  },
  primaryBtnText: { color: '#000000', fontSize: 15, fontFamily: Typography.bodySemiBold, textAlign: 'center', flexShrink: 1 },
  btnDisabled: { opacity: 0.4 },
  reviewHint: { color: '#8E8E93', fontSize: 13, lineHeight: 19, fontFamily: Typography.body, marginBottom: 10 },
  list: { flexGrow: 0 },
  card: { backgroundColor: '#2C2C2E', borderRadius: 16, padding: 12, marginBottom: 10 },
  cardTop: { flexDirection: 'row', alignItems: 'center' },
  nameInput: {
    flex: 1,
    minWidth: 0,
    color: '#FFFFFF',
    fontSize: 16,
    fontFamily: Typography.bodySemiBold,
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  removeBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', marginLeft: 6, flexShrink: 0 },
  unknownHint: { color: '#FFB020', fontSize: 12, fontFamily: Typography.body, marginTop: 2, paddingHorizontal: 4 },
  cardBottom: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', marginTop: 6, gap: 8 },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1C1C1E',
    borderRadius: 12,
    paddingHorizontal: 4,
  },
  stepBtn: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  qtyInput: {
    color: '#FFFFFF',
    fontSize: 15,
    fontFamily: Typography.bodySemiBold,
    minWidth: 48,
    paddingVertical: 4,
    paddingHorizontal: 2,
    textAlign: 'right',
  },
  qtyUnit: { color: '#8E8E93', fontSize: 14, fontFamily: Typography.bodySemiBold, minWidth: 26, paddingRight: 4 },
  unitRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  unitChip: {
    paddingHorizontal: 14,
    height: 34,
    borderRadius: 12,
    backgroundColor: '#1C1C1E',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 48,
  },
  unitChipSelected: { backgroundColor: 'rgba(0, 230, 118, 0.18)', borderWidth: 1, borderColor: Colors.primaryGreen },
  unitChipText: { color: '#D1D1D6', fontSize: 14, fontFamily: Typography.bodySemiBold },
  unitChipTextSelected: { color: Colors.primaryGreen },
  dateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
    backgroundColor: '#1C1C1E',
    borderRadius: 12,
    paddingHorizontal: 10,
    height: 34,
  },
  dateText: { color: '#D1D1D6', fontSize: 13, fontFamily: Typography.body, flexShrink: 1 },
  footerRow: { flexDirection: 'row', gap: 10, marginTop: 8 },
  secondaryBtn: {
    flex: 1,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    backgroundColor: '#2C2C2E',
  },
  secondaryBtnText: { color: '#FFFFFF', fontSize: 14, fontFamily: Typography.bodySemiBold, textAlign: 'center' },
  footerPrimary: { flex: 1.3, alignSelf: 'auto', marginTop: 10 },
});
