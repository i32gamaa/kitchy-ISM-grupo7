import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Animated,
  Image,
} from 'react-native';
import { Colors } from '../../theme';
import { DetectedProduct } from '../../types';
import { formatPantryQuantity } from '../../utils/quantityFormatter';

/** Bottom sheet con los productos detectados (limpiar, quitar, guardar en la despensa). */
export const DetectedProductsSheet: React.FC<{
  products: DetectedProduct[];
  slide: Animated.Value;
  onClear: () => void;
  onRemove: (index: number) => void;
  onSave: () => void;
  /** Abre el formulario manual para añadir más productos (el panel tapa la fila de botones de la cámara) */
  onAddManual: () => void;
}> = ({ products, slide, onClear, onRemove, onSave, onAddManual }) => {
  if (products.length === 0) return null;

  return (
    <Animated.View
      style={[
        styles.bottomSheetContainer,
        {
          transform: [
            {
              translateY: slide.interpolate({
                inputRange: [0, 1],
                outputRange: [300, 0],
              }),
            },
          ],
        },
      ]}
    >
      <View style={styles.bottomSheetHeader}>
        <View style={{ flex: 1, marginRight: 8 }}>
          <Text style={styles.bottomSheetTitle}>
            {products.length}{' '}
            {products.length === 1
              ? 'producto detectado'
              : 'productos detectados'}
          </Text>
          <Text style={styles.bottomSheetSubtitle}>
            Listos para guardar en la despensa
          </Text>
        </View>

        <TouchableOpacity
          onPress={onAddManual}
          style={styles.addMoreBtn}
          hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
          accessibilityLabel="Añadir otro producto a mano"
          testID="btn-sheet-add-manual"
        >
          <Text style={styles.addMoreText}>+ Añadir</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={onClear}
          style={styles.clearProductsBtn}
          hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
        >
          <Text style={styles.clearProductsText}>Limpiar</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.detectedListScroll}
        showsVerticalScrollIndicator={false}
      >
        {products.map((prod, index) => {
          const displayUnit = formatPantryQuantity(
            prod.quantity,
            prod.unit,
            prod.name,
          );

          return (
            <View
              key={`${prod.name}-${index}`}
              style={styles.detectedProductRow}
            >
              <Image
                source={{ uri: prod.imageUrl }}
                style={styles.detectedProductThumb}
                resizeMode="cover"
              />
              <View style={styles.detectedProductInfo}>
                <Text style={styles.detectedProductName} numberOfLines={1}>
                  {prod.name}
                </Text>
                <Text style={styles.detectedProductMeta}>
                  {displayUnit} • {prod.category}
                </Text>
              </View>

              <TouchableOpacity
                style={styles.removeDetectedBtn}
                onPress={() => onRemove(index)}
              >
                <Text style={styles.removeDetectedText}>✕</Text>
              </TouchableOpacity>
            </View>
          );
        })}
      </ScrollView>

      {/* Botón Verde Esmeralda: Guardar Productos */}
      <TouchableOpacity
        style={styles.saveProductsButton}
        onPress={onSave}
        activeOpacity={0.88}
      >
        <Text style={styles.saveProductsButtonText}>
          Guardar {products.length}{' '}
          {products.length === 1 ? 'producto' : 'productos'} en la despensa
        </Text>
      </TouchableOpacity>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  bottomSheetContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#1C1C1E',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 24,
    maxHeight: '45%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  bottomSheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  bottomSheetTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  bottomSheetSubtitle: {
    color: '#9CA3AF',
    fontSize: 12,
    marginTop: 2,
  },
  addMoreBtn: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: 14,
    marginRight: 8,
    borderRadius: 12,
    borderWidth: 1.2,
    borderColor: Colors.primaryGreen,
  },
  addMoreText: {
    color: Colors.primaryGreen,
    fontSize: 13,
    fontWeight: '700',
  },
  clearProductsBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  clearProductsText: {
    color: '#EF4444',
    fontSize: 12,
    fontWeight: '600',
  },
  detectedListScroll: {
    maxHeight: 180,
    marginBottom: 14,
  },
  detectedProductRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.06)',
  },
  detectedProductThumb: {
    width: 36,
    height: 36,
    borderRadius: 8,
    marginRight: 10,
  },
  detectedProductInfo: {
    flex: 1,
  },
  detectedProductName: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  detectedProductMeta: {
    color: '#9CA3AF',
    fontSize: 11,
    marginTop: 2,
  },
  removeDetectedBtn: {
    padding: 6,
  },
  removeDetectedText: {
    color: '#6B7280',
    fontSize: 14,
  },
  saveProductsButton: {
    backgroundColor: Colors.primaryGreen,
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveProductsButtonText: {
    color: '#000000',
    fontSize: 15,
    fontWeight: '700',
  },
});
