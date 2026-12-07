import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { Colors, Typography } from '../../theme';
import { shared } from './sharedStyles';
import { InventoryItem } from '../../types';
import { formatPantryQuantity } from '../../utils/quantityFormatter';
import { getProductImageUrl } from '../../utils/receiptOcrParser';

import { useUserNameResolver } from '../../utils/userNames';

/** Sección "Tu Despensa": últimos productos añadidos. */
export const PantrySection: React.FC<{
  items: InventoryItem[];
  onSeeAll: () => void;
  onPressItem: (item: InventoryItem) => void;
}> = ({ items, onSeeAll, onPressItem }) => {
  const userNameOf = useUserNameResolver();
  return (
    <>
      <View style={[shared.sectionHeaderRow, { marginTop: 24 }]}>
        <Text style={shared.sectionTitle}>Tu Despensa</Text>
        <TouchableOpacity onPress={() => onSeeAll()} activeOpacity={0.7}>
          <Text style={styles.verTodoText}>Ver todo &gt;</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.pantryListCard}>
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          return (
            <TouchableOpacity
              key={`${item.id}-${index}`}
              style={[styles.pantryRow, !isLast && styles.pantryRowBorder]}
              onPress={() => onPressItem(item)}
              activeOpacity={0.7}
              testID={`pantry-item-${item.id}`}
            >
              <View style={styles.pantryRowLeft}>
                {/* Semáforo indicador de color */}
                <View
                  style={[
                    styles.trafficDot,
                    item.urgencyLevel === 'Red'
                      ? styles.dotRed
                      : item.urgencyLevel === 'Amber'
                      ? styles.dotAmber
                      : styles.dotGreen,
                  ]}
                />
                {/* Fotografía Real del Producto (Cero Emojis) */}
                <Image
                  source={{
                    uri:
                      item.imageUrl &&
                      !item.imageUrl.includes('photo-1546069901-ba9599a7e63c')
                        ? item.imageUrl
                        : getProductImageUrl(item.name, item.category),
                  }}
                  style={styles.pantryRealImage}
                  resizeMode="cover"
                />
                <View style={styles.pantryDetails}>
                  <Text style={styles.pantryName}>{item.name}</Text>
                  <Text style={styles.pantrySubText}>
                    Añadido por {userNameOf(item.addedByUserId)} • {item.location}
                  </Text>
                </View>
              </View>

              {/* Cantidad y Acceso a Ficha Detallada */}
              <View style={styles.pantryActionsWrap}>
                <View style={styles.pantryQuantityBadge}>
                  <Text style={styles.pantryQuantityText}>
                    {formatPantryQuantity(item.quantity, item.unit, item.name)}
                  </Text>
                </View>
                <Text style={styles.pantryRowChevron}>›</Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </>
  );
};

const styles = StyleSheet.create({
  verTodoText: {
    fontSize: 13,
    color: Colors.primaryGreen,
    fontWeight: '600',
    fontFamily: Typography.headingSemiBold,
  },
  pantryListCard: {
    backgroundColor: '#1C1C1E',
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 20,
    paddingVertical: 8,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 14,
    elevation: 6,
  },
  pantryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
  },
  pantryRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
  },
  pantryRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  trafficDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    marginRight: 10,
  },
  dotRed: {
    backgroundColor: Colors.urgencyRed,
  },
  dotAmber: {
    backgroundColor: Colors.urgencyAmber,
  },
  dotGreen: {
    backgroundColor: Colors.urgencyGreen,
  },
  pantryRealImage: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#26262E',
    marginRight: 12,
  },
  pantryDetails: {
    flex: 1,
  },
  pantryName: {
    fontSize: 14,
    fontWeight: '600',
    fontFamily: Typography.headingSemiBold,
    color: '#FFFFFF',
  },
  pantrySubText: {
    fontSize: 11,
    color: '#8E8E93',
    marginTop: 2,
  },
  pantryActionsWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pantryRowChevron: {
    color: '#6B7280',
    fontSize: 18,
    fontWeight: 'bold',
    fontFamily: Typography.heading,
    marginLeft: 4,
  },
  pantryQuantityBadge: {
    backgroundColor: '#23232A',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  pantryQuantityText: {
    color: '#E5E7EB',
    fontSize: 12,
    fontWeight: '600',
    fontFamily: Typography.headingSemiBold,
  },
});
