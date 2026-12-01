import { StyleSheet } from 'react-native';
import { Typography } from '../../theme';

/** Estilos usados por más de un componente del hub de recetas. */
export const shared = StyleSheet.create({
  matchBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  matchBadgeGreen: {
    backgroundColor: 'rgba(0, 230, 118, 0.9)',
  },
  matchBadgeAmber: {
    backgroundColor: 'rgba(255, 160, 0, 0.9)',
  },
  matchBadgeText: {
    color: '#000000',
    fontSize: 11,
    fontWeight: '800',
    fontFamily: Typography.family,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    width: '100%',
    maxWidth: 720, // tablet: no se estira de punta a punta
    alignSelf: 'center',
    backgroundColor: '#1C1C1E',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '90%',
    paddingHorizontal: 20,
    paddingTop: 20,
    borderTopWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalHeaderTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    fontFamily: Typography.family,
  },
  modalCloseButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#27272A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCloseButtonText: {
    color: '#9CA3AF',
    fontSize: 14,
    fontWeight: '700',
  },
  modalBody: {
    flexGrow: 0,
  },
  cardServingsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#162921',
    borderWidth: 1,
    borderColor: 'rgba(0, 230, 118, 0.3)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  cardServingsBadgeText: {
    color: '#00E676',
    fontSize: 11,
    fontWeight: '700',
    fontFamily: Typography.family,
  },
});
