import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Modal,
  ScrollView,
} from 'react-native';
import {
  KeyboardSafeView,
  keyboardScrollProps,
} from '../../components/KeyboardSafeView';
import { CalendarPickerModal } from '../../components/CalendarPickerModal';
import { VectorIcon } from '../../components/VectorIcon';
import { ExpiryPhotoButton } from '../../components/ExpiryPhotoButton';
import { Colors } from '../../theme';
import { DetectedProduct } from '../../types';
import { KitchyAlert } from '../../services/kitchyAlert';
import { HapticFeedback } from '../../services/haptics';
import { sanitizeNumber, categorizeProduct } from '../../utils/sanitizer';
import { getProductImageUrl } from '../../utils/receiptOcrParser';
import { useKeyboard } from '../../hooks/useKeyboard';
import { AVAILABLE_CATEGORIES } from '../../utils/categories';

/** Unidades más habituales: el usuario elige con un toque en vez de escribirlas. */
export const MANUAL_UNITS: Array<{ value: string; label: string }> = [
  { value: 'ud', label: 'Unidades' },
  { value: 'kg', label: 'Kilogramos' },
  { value: 'g', label: 'Gramos' },
  { value: 'l', label: 'Litros' },
  { value: 'ml', label: 'Mililitros' },
];

/** Periodos de caducidad rápidos (como en la ficha de producto de la despensa). */
export const EXPIRATION_PRESETS: Array<{ days: number; label: string }> = [
  { days: 3, label: '3 días' },
  { days: 7, label: '1 semana' },
  { days: 14, label: '2 semanas' },
  { days: 30, label: '1 mes' },
];

const DAY_MS = 24 * 3600 * 1000;
const defaultExpiration = () => new Date(Date.now() + 7 * DAY_MS);

/** Fecha con el mismo formato que la ficha de producto: «12 de diciembre de 2026». */
export const formatExpirationDate = (date: Date) =>
  date.toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

/** Días que faltan para la fecha (0 = hoy). */
export const daysUntil = (date: Date, now = Date.now()) =>
  Math.max(0, Math.round((date.getTime() - now) / DAY_MS));

/** Tope razonable por unidad: 500 g o 750 ml son normales, 500 unidades no. (Antes todo se recortaba a 100.) */
export const maxQuantityForUnit = (unit: string) =>
  unit === 'g' || unit === 'ml' ? 10000 : 1000;

/** «1,5» o «1.5» → 1.5. Devuelve null si no es un número. */
export function parseManualQuantity(raw: string): number | null {
  const n = Number(String(raw).trim().replace(',', '.'));
  return Number.isFinite(n) && String(raw).trim() !== '' ? n : null;
}

export interface ManualFormErrors {
  name?: string;
  category?: string;
  quantity?: string;
}

/**
 * Valida el formulario. Pura y exportada para poder probarla. Devuelve un objeto vacío si todo está bien.
 * Por qué la categoría es obligatoria: si el nombre no se reconoce se quedaba como «Otros Alimentos» sin que el
 * usuario lo notara; ahora debe elegirla (o aceptar la sugerida) de forma consciente.
 */
export function validateManualForm(input: {
  name: string;
  quantity: string;
  unit: string;
  category: string | null;
}): ManualFormErrors {
  const errors: ManualFormErrors = {};
  if (!input.name.trim()) errors.name = 'Escribe el nombre del alimento.';
  if (!input.category) errors.category = 'Elige una categoría.';
  const q = parseManualQuantity(input.quantity);
  const max = maxQuantityForUnit(input.unit);
  if (q === null || q <= 0) {
    errors.quantity = 'Indica una cantidad mayor que 0.';
  } else if (q > max) {
    errors.quantity = `La cantidad máxima es ${max}.`;
  }
  return errors;
}

/**
 * Construye el producto detectado a partir del formulario. Pura y exportada para poder probarla.
 * No lleva precio: el alta manual no lo pide (el valor queda a 0 y no cuenta en el total del ticket).
 */
export function buildManualProduct(input: {
  name: string;
  quantity: string;
  unit: string;
  expiration: Date;
  /** Categoría elegida por el usuario; si no se indica se deduce del nombre. */
  category?: string;
}): DetectedProduct {
  const categorized = categorizeProduct(input.name);
  const name = categorized.name;
  const category = input.category || categorized.category;
  return {
    name,
    quantity: sanitizeNumber(
      parseManualQuantity(input.quantity) ?? input.quantity,
      1,
      0.1,
      maxQuantityForUnit(input.unit),
    ),
    unit: input.unit,
    unitPrice: 0,
    totalPrice: 0,
    category,
    estimatedExpiration: input.expiration.toISOString(),
    imageUrl: getProductImageUrl(name, category),
  };
}

/** Modal de entrada manual de productos (sin sensor físico): permite añadir varios seguidos. */
export const ManualEntryModal: React.FC<{
  visible: boolean;
  onClose: () => void;
  onAdd: (p: DetectedProduct) => void;
}> = ({ visible, onClose, onAdd }) => {
  const keyboard = useKeyboard();
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState('ud');
  const [unitTouched, setUnitTouched] = useState(false);
  const [category, setCategory] = useState<string | null>(null);
  const [categoryTouched, setCategoryTouched] = useState(false);
  const [errors, setErrors] = useState<ManualFormErrors>({});
  const [expiration, setExpiration] = useState<Date>(defaultExpiration());
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [addedCount, setAddedCount] = useState(0);
  const [lastAdded, setLastAdded] = useState('');

  const reset = () => {
    setName('');
    setQuantity('1');
    setUnit('ud');
    setUnitTouched(false);
    setCategory(null);
    setCategoryTouched(false);
    setErrors({});
    setExpiration(defaultExpiration());
  };

  /**
   * Al escribir el nombre se preseleccionan la unidad y la categoría habituales del alimento (leche -> litros,
   * Lácteos...) mientras el usuario no elija otras. Si el nombre no se reconoce la categoría queda sin elegir
   * y hay que escogerla.
   */
  const handleNameChange = (text: string) => {
    setName(text);
    if (errors.name) setErrors(e => ({ ...e, name: undefined }));
    const guess = categorizeProduct(text);
    if (!unitTouched && MANUAL_UNITS.some(u => u.value === guess.unit)) {
      setUnit(guess.unit);
    }
    if (!categoryTouched) {
      const known = text.trim() !== '' && guess.category !== 'Otros Alimentos';
      setCategory(known ? guess.category : null);
      if (known && errors.category) setErrors(e => ({ ...e, category: undefined }));
    }
  };

  const close = () => {
    reset();
    setAddedCount(0);
    setLastAdded('');
    onClose();
  };

  /** Añade el producto. Con `keepOpen` el formulario se limpia para introducir otro sin salir. */
  const addProduct = (keepOpen: boolean) => {
    const found = validateManualForm({ name, quantity, unit, category });
    if (Object.keys(found).length > 0) {
      setErrors(found);
      HapticFeedback.impactAsync();
      const missing = [
        found.name && 'el nombre',
        found.category && 'la categoría',
        found.quantity && 'una cantidad válida',
      ].filter(Boolean);
      KitchyAlert.show(
        'Faltan datos',
        `Para añadir el alimento falta ${
          missing.length > 1
            ? `${missing.slice(0, -1).join(', ')} y ${missing[missing.length - 1]}`
            : missing[0]
        }.`,
      );
      return;
    }

    const product = buildManualProduct({
      name,
      quantity,
      unit,
      expiration,
      category: category ?? undefined,
    });

    HapticFeedback.impactAsync();
    onAdd(product);

    if (keepOpen) {
      setAddedCount(n => n + 1);
      setLastAdded(product.name);
      reset();
    } else {
      close();
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={close}
    >
      <KeyboardSafeView style={styles.modalOverlay}>
        <View style={styles.manualModalCard}>
          <ScrollView
            style={styles.manualScroll}
            {...keyboardScrollProps}
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.manualModalTitle}>
              Introducir Alimento a Mano
            </Text>
            {keyboard.height === 0 && (
              <Text style={styles.manualModalSub}>
                Añade uno o varios productos sin necesidad del sensor físico.
              </Text>
            )}

            {addedCount > 0 && (
              <View style={styles.addedBanner} testID="manual-added-banner">
                <VectorIcon
                  name="check"
                  size={14}
                  color={Colors.primaryGreen}
                />
                <Text style={styles.addedBannerText} numberOfLines={1}>
                  «{lastAdded}» añadido · {addedCount} en esta tanda
                </Text>
              </View>
            )}

            <TextInput
              style={styles.manualInput}
              placeholder="Nombre del alimento (ej. Manzanas Golden)"
              placeholderTextColor="#6B7280"
              value={name}
              onChangeText={handleNameChange}
              returnKeyType="next"
              testID="manual-name"
            />
            {errors.name && (
              <Text style={styles.errorText} testID="manual-error-name">
                {errors.name}
              </Text>
            )}

            <Text style={styles.fieldLabel}>CATEGORÍA</Text>
            <View style={styles.chipsWrap}>
              {AVAILABLE_CATEGORIES.map(cat => {
                const selected = category === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    style={[styles.chip, selected && styles.chipSelected]}
                    onPress={() => {
                      HapticFeedback.selectionAsync();
                      setCategory(cat);
                      setCategoryTouched(true);
                      if (errors.category) setErrors(e => ({ ...e, category: undefined }));
                    }}
                    hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                    accessibilityLabel={`Categoría ${cat}`}
                    testID={`manual-category-${cat}`}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        selected && styles.chipTextSelected,
                      ]}
                    >
                      {cat}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            {errors.category && (
              <Text style={styles.errorText} testID="manual-error-category">
                {errors.category}
              </Text>
            )}

            <Text style={styles.fieldLabel}>CANTIDAD Y UNIDAD</Text>
            <TextInput
              style={styles.manualInput}
              placeholder="Cantidad"
              placeholderTextColor="#6B7280"
              keyboardType="numeric"
              value={quantity}
              onChangeText={text => {
                setQuantity(text);
                if (errors.quantity) setErrors(e => ({ ...e, quantity: undefined }));
              }}
              testID="manual-quantity"
            />
            {errors.quantity && (
              <Text style={styles.errorText} testID="manual-error-quantity">
                {errors.quantity}
              </Text>
            )}
            <View style={styles.chipsWrap}>
              {MANUAL_UNITS.map(u => {
                const selected = unit === u.value;
                return (
                  <TouchableOpacity
                    key={u.value}
                    style={[styles.chip, selected && styles.chipSelected]}
                    onPress={() => {
                      HapticFeedback.selectionAsync();
                      setUnit(u.value);
                      setUnitTouched(true);
                    }}
                    hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                    accessibilityLabel={`Unidad: ${u.label}`}
                    testID={`manual-unit-${u.value}`}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        selected && styles.chipTextSelected,
                      ]}
                    >
                      {u.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.fieldLabel}>FECHA DE CADUCIDAD</Text>
            <TouchableOpacity
              style={styles.dateButton}
              onPress={() => setIsCalendarOpen(true)}
              activeOpacity={0.8}
              accessibilityLabel="Elegir fecha de caducidad en el calendario"
              testID="manual-expiration"
            >
              <VectorIcon
                name="calendar"
                size={16}
                color={Colors.primaryGreen}
              />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.dateButtonText} numberOfLines={1}>
                  {formatExpirationDate(expiration)}
                </Text>
                <Text style={styles.dateButtonSub}>
                  {daysUntil(expiration) === 0
                    ? 'Caduca hoy'
                    : `En ${daysUntil(expiration)} días`}
                </Text>
              </View>
              <Text style={styles.dateButtonAction}>Cambiar</Text>
            </TouchableOpacity>
            <ExpiryPhotoButton onDate={setExpiration} testID="manual-expiry-photo" />
            <View style={styles.chipsWrap}>
              {EXPIRATION_PRESETS.map(p => (
                <TouchableOpacity
                  key={p.days}
                  style={styles.chip}
                  onPress={() => {
                    HapticFeedback.selectionAsync();
                    setExpiration(new Date(Date.now() + p.days * DAY_MS));
                  }}
                  hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                  testID={`manual-preset-${p.days}`}
                >
                  <Text style={styles.chipText}>{p.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>

          {/* Botones fijos fuera del scroll: nunca quedan tapados por el teclado */}
          <View style={styles.manualModalActions}>
            <TouchableOpacity
              style={styles.manualCancelBtn}
              onPress={close}
              testID="manual-close"
            >
              <Text style={styles.manualCancelText}>
                {addedCount > 0 ? 'Terminar' : 'Cancelar'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.manualAnotherBtn}
              onPress={() => addProduct(true)}
              testID="manual-add-another"
            >
              <Text style={styles.manualAnotherText}>Añadir otro</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.manualConfirmBtn}
              onPress={() => addProduct(false)}
              testID="manual-add"
            >
              <Text style={styles.manualConfirmText}>Añadir</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardSafeView>

      {/* Mismo calendario que la ficha de producto de la despensa */}
      <CalendarPickerModal
        visible={isCalendarOpen}
        initialDate={expiration.toISOString()}
        onClose={() => setIsCalendarOpen(false)}
        onSelectDate={date => {
          HapticFeedback.impactAsync();
          setExpiration(date);
          setIsCalendarOpen(false);
        }}
      />
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  manualModalCard: {
    width: '100%',
    maxWidth: 560,
    maxHeight: '88%',
    backgroundColor: '#1C1C1E',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  manualModalTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 4,
  },
  manualModalSub: {
    color: '#9CA3AF',
    fontSize: 12,
    marginBottom: 14,
  },
  addedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(0, 230, 118, 0.12)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 12,
  },
  addedBannerText: {
    flexShrink: 1,
    color: Colors.primaryGreen,
    fontSize: 12.5,
    fontWeight: '600',
  },
  errorText: {
    color: '#FFB020',
    fontSize: 12,
    marginTop: 4,
    marginBottom: 6,
    paddingHorizontal: 4,
  },
  fieldLabel: {
    color: '#9CA3AF',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    marginTop: 4,
    marginBottom: 6,
  },
  manualInput: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 44,
    color: '#FFFFFF',
    fontSize: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  chip: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  chipSelected: {
    backgroundColor: 'rgba(0, 230, 118, 0.16)',
    borderColor: Colors.primaryGreen,
  },
  chipText: {
    color: '#D1D5DB',
    fontSize: 13,
    fontWeight: '600',
  },
  chipTextSelected: {
    color: Colors.primaryGreen,
  },
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 52,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginBottom: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  dateButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  dateButtonSub: {
    color: '#9CA3AF',
    fontSize: 11.5,
    marginTop: 1,
  },
  dateButtonAction: {
    color: Colors.primaryGreen,
    fontSize: 12.5,
    fontWeight: '700',
  },
  manualScroll: { flexShrink: 1 },
  manualModalActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
  },
  manualCancelBtn: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  manualCancelText: {
    color: '#9CA3AF',
    fontSize: 13,
    fontWeight: '600',
  },
  manualAnotherBtn: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1.2,
    borderColor: Colors.primaryGreen,
  },
  manualAnotherText: {
    color: Colors.primaryGreen,
    fontSize: 13,
    fontWeight: '700',
  },
  manualConfirmBtn: {
    minHeight: 44,
    justifyContent: 'center',
    backgroundColor: Colors.primaryGreen,
    paddingHorizontal: 20,
    borderRadius: 12,
  },
  manualConfirmText: {
    color: '#000000',
    fontSize: 13,
    fontWeight: '700',
  },
});
