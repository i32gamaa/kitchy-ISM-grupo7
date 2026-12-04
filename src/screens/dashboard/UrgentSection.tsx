import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Image,
} from 'react-native';
import { Colors, Typography } from '../../theme';
import { VectorIcon } from '../../components/VectorIcon';
import { shared } from './sharedStyles';
import { InventoryItem } from '../../types';
import { formatPantryQuantity } from '../../utils/quantityFormatter';
import { getProductImageUrl } from '../../utils/receiptOcrParser';

/** Carrusel de alimentos urgentes (semáforo de caducidad). */
export const UrgentSection: React.FC<{
  urgentItems: InventoryItem[];
  onCook: (item: InventoryItem) => void;
  /** Toca la tarjeta: abre la ficha del producto para editarlo (cantidad, caducidad, categoría…). */
  onPressItem?: (item: InventoryItem) => void;
  onPagerScrollChange: (enabled: boolean) => void;
}> = ({ urgentItems, onCook, onPressItem, onPagerScrollChange }) => {
  return (
    <>
      <View style={shared.sectionHeaderRow}>
        <Text style={shared.sectionTitle}>Urgente</Text>
        <Text style={styles.sectionSubtitle}>
          {urgentItems.length} alimentos • 24-48 h
        </Text>
      </View>

      <ScrollView
        testID="urgent-scroll-view"
        horizontal
        nestedScrollEnabled={true}
        directionalLockEnabled={true}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={16}
        decelerationRate="fast"
        showsHorizontalScrollIndicator={false}
        style={styles.urgentScroll}
        contentContainerStyle={styles.urgentScrollContent}
        onStartShouldSetResponderCapture={() => {
          onPagerScrollChange(false);
          return false;
        }}
        onMoveShouldSetResponderCapture={() => {
          onPagerScrollChange(false);
          return false;
        }}
        onTouchStart={() => onPagerScrollChange(false)}
        onTouchEnd={() => onPagerScrollChange(true)}
        onTouchCancel={() => onPagerScrollChange(true)}
        onScrollBeginDrag={() => onPagerScrollChange(false)}
        onScrollEndDrag={() => onPagerScrollChange(true)}
        onMomentumScrollEnd={() => onPagerScrollChange(true)}
      >
        {urgentItems.map(item => {
          const isRed = item.urgencyLevel === 'Red';
          return (
            <TouchableOpacity
              key={item.id}
              testID={`urgent-item-${item.id}`}
              activeOpacity={0.85}
              onPress={() => onPressItem?.(item)}
              style={[
                styles.urgentCard,
                isRed ? styles.urgentCardRed : styles.urgentCardAmber,
              ]}
            >
              {/* Chip Superior con Vector Icon de Reloj */}
              <View style={styles.urgentCardTop}>
                <View
                  style={[
                    styles.urgencyBadge,
                    isRed ? styles.urgencyBadgeRed : styles.urgencyBadgeAmber,
                  ]}
                >
                  <VectorIcon
                    name="clock"
                    size={12}
                    color={isRed ? Colors.urgencyRed : Colors.urgencyAmber}
                  />
                  <Text
                    style={[
                      styles.urgencyBadgeText,
                      isRed ? styles.urgencyTextRed : styles.urgencyTextAmber,
                    ]}
                  >
                    {isRed ? 'Caduca en 24 h' : 'Caducan en 48 h'}
                  </Text>
                </View>

                {isRed && (
                  <TouchableOpacity
                    onPress={() => onCook(item)}
                    style={styles.aprovecharButton}
                  >
                    <Text style={styles.aprovecharText}>Aprovechar ↗</Text>
                  </TouchableOpacity>
                )}
              </View>

              {/* Info Alimento con Fotografía Real (Fotorrealismo de Alta Gama) */}
              <View style={styles.urgentCardBody}>
                <Image
                  source={{
                    uri:
                      item.imageUrl &&
                      !item.imageUrl.includes('photo-1546069901-ba9599a7e63c')
                        ? item.imageUrl
                        : getProductImageUrl(item.name, item.category),
                  }}
                  style={styles.foodRealImage}
                  resizeMode="cover"
                />
                <View style={styles.foodInfoTextContainer}>
                  <Text style={styles.urgentFoodTitle} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={styles.urgentFoodDetails}>
                    {formatPantryQuantity(item.quantity, item.unit, item.name)}{' '}
                    • {item.location}
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </>
  );
};

const styles = StyleSheet.create({
  sectionSubtitle: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  urgentScroll: {
    marginHorizontal: -20,
  },
  urgentScrollContent: {
    paddingHorizontal: 20,
    paddingVertical: 4,
  },
  urgentCard: {
    width: 250,
    borderRadius: 22,
    padding: 18,
    marginRight: 14,
    backgroundColor: '#1C1C1E',
    borderWidth: 1.5,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
  },
  urgentCardAmber: {
    borderColor: 'rgba(245, 158, 11, 0.45)',
  },
  urgentCardRed: {
    borderColor: 'rgba(239, 68, 68, 0.45)',
    backgroundColor: '#22181A',
  },
  urgentCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  urgencyBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  urgencyBadgeAmber: {
    backgroundColor: 'rgba(245, 158, 11, 0.2)',
  },
  urgencyBadgeRed: {
    backgroundColor: 'rgba(239, 68, 68, 0.2)',
  },
  urgencyBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    fontFamily: Typography.headingSemiBold,
  },
  urgencyTextAmber: {
    color: '#F59E0B',
  },
  urgencyTextRed: {
    color: '#EF4444',
  },
  aprovecharButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  aprovecharText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '500',
  },
  urgentCardBody: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  foodRealImage: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: '#262626',
    marginRight: 12,
  },
  foodInfoTextContainer: {
    flex: 1,
  },
  urgentFoodTitle: {
    fontSize: 15,
    fontWeight: '700',
    fontFamily: Typography.heading,
    color: '#FFFFFF',
  },
  urgentFoodDetails: {
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 2,
  },
});
