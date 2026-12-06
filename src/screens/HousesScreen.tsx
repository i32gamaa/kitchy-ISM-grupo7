import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Colors, Typography } from '../theme';
import { useAppDispatch, useAppSelector } from '../store';
import { addHouse } from '../store/authSlice';
import { setCurrentTab } from '../store/hardwareSlice';
import { markHouseAsRead } from '../store/houseSocialSlice';
import { House } from '../types';
import { VectorIcon } from '../components/VectorIcon';
import { ApiService, HouseApiError } from '../services/api';
import { KitchyAlert } from '../services/kitchyAlert';
import { switchActiveHouse } from '../services/sessionBootstrap';
import { HouseCard } from './houses/HouseCard';
import { QrInviteModal } from './houses/QrInviteModal';
import { CreateHouseModal } from './houses/CreateHouseModal';
import { JoinHouseModal } from './houses/JoinHouseModal';
import { scanJoinCodeFromCamera } from './houses/scanJoinCode';

/**
 * HousesScreen - Gestor multihogar: lista de hogares, crear, unirse por código o QR y compartir invitación.
 * La parte visual vive en ./houses/*.
 */
export const HousesScreen: React.FC = () => {
  const dispatch = useAppDispatch();
  const auth = useAppSelector(state => state.auth);
  const houseSocial = useAppSelector(state => state.houseSocial);
  const currentUserId = auth.userId;

  // Estados de modales
  const [selectedHouseForQr, setSelectedHouseForQr] = useState<House | null>(
    null,
  );
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isJoinModalOpen, setIsJoinModalOpen] = useState(false);

  // Estados de formulario
  const [newHouseName, setNewHouseName] = useState('');
  const [newHouseAddress, setNewHouseAddress] = useState('');
  const [manualCodeInput, setManualCodeInput] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Cambiar casa activa y recargar sus datos (aislamiento de datos entre hogares)
  const handleSelectActiveHouse = async (house: House) => {
    await switchActiveHouse(dispatch, house.id);
    KitchyAlert.show(
      'Hogar Activo',
      `Ahora estás gestionando la despensa de «${house.name}».`,
    );
  };

  // Crear nuevo hogar (lo crea el servidor; sin red no se fabrica uno local)
  const handleConfirmCreateHouse = async () => {
    if (!newHouseName.trim()) {
      KitchyAlert.show(
        'Campo Requerido',
        'Por favor ingresa un nombre para el nuevo hogar.',
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await ApiService.createHouse(
        newHouseName.trim(),
        newHouseAddress.trim() || 'Córdoba, España',
      );
      dispatch(addHouse(created));
      setIsCreateModalOpen(false);
      setNewHouseName('');
      setNewHouseAddress('');

      // Mostrar directamente el QR del hogar recién creado
      setSelectedHouseForQr(created);
      KitchyAlert.show(
        'Hogar Creado con Éxito',
        `Se ha generado el hogar «${created.name}» con el código de invitación ${created.inviteCode}.`,
        [{ text: 'Ver Código y QR' }],
      );
    } catch (err) {
      KitchyAlert.show(
        'Error',
        err instanceof HouseApiError
          ? err.message
          : 'No fue posible crear el hogar.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // Unirse a un hogar con código alfanumérico (escrito o leído de un QR)
  const handleConfirmJoinCode = async (codeToJoin?: string) => {
    const rawCode = (codeToJoin || manualCodeInput).trim();
    if (!rawCode) {
      KitchyAlert.show('Código Requerido', 'Introduce el código del hogar.');
      return;
    }

    setIsSubmitting(true);
    try {
      const joined = await ApiService.joinHouse(rawCode);
      dispatch(addHouse(joined));
      await switchActiveHouse(dispatch, joined.id);

      setIsJoinModalOpen(false);
      setManualCodeInput('');

      KitchyAlert.show(
        '¡Te has unido con éxito!',
        `Has sido añadido a «${joined.name}». Su inventario ya está sincronizado en tu cuenta.`,
        [{ text: 'Entendido' }],
      );
    } catch (err) {
      KitchyAlert.show(
        'Error de Vinculación',
        err instanceof HouseApiError
          ? err.message
          : 'No se encontró ningún hogar para el código proporcionado.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // Lee un código QR real de una foto (cámara) con ML Kit y se une al hogar
  const handleScanQr = async () => {
    const result = await scanJoinCodeFromCamera();
    if (result.status === 'found') {
      await handleConfirmJoinCode(result.code);
    } else if (result.status === 'not-found') {
      KitchyAlert.show(
        'QR no reconocido',
        'No se ha encontrado un código de Kitchy en la foto. Enfoca bien el QR de tu compañero e inténtalo de nuevo.',
      );
    }
  };

  const unreadFor = (houseId: string) =>
    houseSocial.messages.filter(m => {
      if (m.houseId !== houseId) return false;
      if (m.senderId === currentUserId) return false;
      const lastRead = houseSocial.lastReadTimestamps[houseId];
      if (!lastRead) return true;
      return new Date(m.createdAt) > new Date(lastRead);
    }).length;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Gestión Multihogar</Text>
        <Text style={styles.subtitle}>
          Aislamiento de despensas, listas colaborativas y códigos QR
        </Text>

        {/* Botones de acción rápida: crear hogar / unirse con QR */}
        <View style={styles.topActionsRow}>
          <TouchableOpacity
            style={styles.primaryActionBtn}
            onPress={() => setIsCreateModalOpen(true)}
            activeOpacity={0.85}
          >
            <VectorIcon name="plus" size={16} color="#000000" />
            <Text style={styles.primaryActionBtnText}>Crear Nuevo Hogar</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryActionBtn}
            onPress={() => setIsJoinModalOpen(true)}
            activeOpacity={0.85}
          >
            <VectorIcon name="camera" size={16} color={Colors.primaryGreen} />
            <Text style={styles.secondaryActionBtnText}>Unirse con QR</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={styles.scrollContent}
        contentContainerStyle={styles.scrollInner}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.sectionHeader}>TUS HOGARES ACTIVOS</Text>

        {auth.availableHouses.length === 0 && (
          <Text style={styles.emptyHint}>
            Aún no tienes ningún hogar. Crea uno nuevo o únete con el código de
            un compañero.
          </Text>
        )}

        {auth.availableHouses.map(h => (
          <HouseCard
            key={h.id}
            house={h}
            isActive={h.id === auth.activeHouse.id}
            unreadCount={unreadFor(h.id)}
            onSelect={handleSelectActiveHouse}
            onOpenChat={house => {
              // El cambio de hogar carga sus datos en segundo plano; la navegación al chat es inmediata
              if (house.id !== auth.activeHouse.id) {
                switchActiveHouse(dispatch, house.id).catch(() => {});
              }
              dispatch(markHouseAsRead(house.id));
              dispatch(setCurrentTab('social'));
            }}
            onShowQr={setSelectedHouseForQr}
          />
        ))}
      </ScrollView>

      <QrInviteModal
        house={selectedHouseForQr}
        onClose={() => setSelectedHouseForQr(null)}
      />

      <CreateHouseModal
        visible={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        name={newHouseName}
        onChangeName={setNewHouseName}
        address={newHouseAddress}
        onChangeAddress={setNewHouseAddress}
        isSubmitting={isSubmitting}
        onConfirm={handleConfirmCreateHouse}
      />

      <JoinHouseModal
        visible={isJoinModalOpen}
        onClose={() => setIsJoinModalOpen(false)}
        code={manualCodeInput}
        onChangeCode={setManualCodeInput}
        isSubmitting={isSubmitting}
        onScanQr={handleScanQr}
        onConfirm={() => handleConfirmJoinCode()}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 14,
  },
  title: {
    fontSize: 24,
    fontFamily: Typography.headingSemiBold,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 12,
    fontFamily: Typography.body,
    color: '#9CA3AF',
    marginTop: 3,
  },
  topActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  primaryActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Colors.primaryGreen,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 14,
    shadowColor: Colors.primaryGreen,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  primaryActionBtnText: {
    flexShrink: 1,
    textAlign: 'center',
    color: '#000000',
    fontSize: 12.5,
    fontFamily: Typography.bodySemiBold,
    fontWeight: '800',
  },
  secondaryActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(0, 230, 118, 0.12)',
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 14,
    borderWidth: 1.2,
    borderColor: 'rgba(0, 230, 118, 0.35)',
  },
  secondaryActionBtnText: {
    flexShrink: 1,
    textAlign: 'center',
    color: Colors.primaryGreen,
    fontSize: 12.5,
    fontFamily: Typography.bodySemiBold,
    fontWeight: '700',
  },
  scrollContent: {
    flex: 1,
  },
  scrollInner: {
    paddingHorizontal: 20,
    paddingBottom: 110,
  },
  sectionHeader: {
    fontSize: 11,
    fontFamily: Typography.bodySemiBold,
    fontWeight: '800',
    color: '#6B7280',
    letterSpacing: 1.2,
    marginBottom: 12,
    marginTop: 8,
  },
  emptyHint: {
    color: '#9CA3AF',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    paddingVertical: 24,
    paddingHorizontal: 16,
  },
});
