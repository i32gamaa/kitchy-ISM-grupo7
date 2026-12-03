import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { House } from '../types';

export interface AuthState {
  token: string | null;
  isAuthenticated: boolean;
  userId: string;
  fullName: string;
  email: string;
  avatarUrl?: string;
  activeHouse: House;
  availableHouses: House[];
  membersInActiveHouse: Array<{ id: string; name: string; avatar: string }>;
}

const initialHouses: House[] = [
  {
    id: 'a0000000-0000-0000-0000-000000000001',
    name: 'Piso Ciudad Jardín',
    address: 'Calle Gran Vía Parque, Córdoba',
    latitude: 37.8847,
    longitude: -4.7892,
    inviteCode: 'UCO2026',
    memberCount: 3,
  },
  {
    id: 'a0000000-0000-0000-0000-000000000002',
    name: 'Casa Moriles',
    address: 'Calle Bodegas, Moriles',
    latitude: 37.4332,
    longitude: -4.6111,
    inviteCode: 'MORILES26',
    memberCount: 2,
  },
];

/**
 * Hogar "vacío" para usuarios que aún no tienen ninguno (id vacío: no coincide con ningún hogar real, así que
 * ninguna llamada a la API puede apuntar a datos de otro hogar).
 */
export const NO_HOUSE: House = {
  id: '',
  name: 'Sin hogar',
  inviteCode: '',
  memberCount: 0,
};

const initialState: AuthState = {
  token: null,
  isAuthenticated: false,
  userId: 'aleja',
  fullName: 'Alejandro Gallardo',
  email: 'aleja@uco.es',
  avatarUrl: undefined, // sin foto: se muestra la inicial del nombre
  activeHouse: initialHouses[0],
  availableHouses: initialHouses,
  membersInActiveHouse: [
    { id: 'jp', name: 'José Pablo', avatar: 'JP' },
    { id: 'david', name: 'David', avatar: 'D' },
    { id: 'aleja', name: 'Alejandro', avatar: 'A' },
  ],
};

export const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials: (
      state,
      action: PayloadAction<{
        token: string;
        userId: string;
        email: string;
        fullName: string;
        defaultHouseId?: string;
      }>,
    ) => {
      state.token = action.payload.token;
      state.isAuthenticated = true;
      state.userId = action.payload.userId;
      state.email = action.payload.email;
      state.fullName = action.payload.fullName;
      if (action.payload.defaultHouseId) {
        const found = state.availableHouses.find(
          h => h.id === action.payload.defaultHouseId,
        );
        if (found) {
          state.activeHouse = found;
        }
      }
    },
    // El reinicio completo del estado lo hace el rootReducer (store/index.ts); la limpieza de servicios
    // (radar, SignalR, voz) vive en services/sessionService.ts: un reducer debe ser una función pura.
    logout: state => {
      state.token = null;
      state.isAuthenticated = false;
    },
    /** Foto de perfil del servidor (undefined = sin foto -> inicial del nombre). */
    setAvatarUrl: (state, action: PayloadAction<string | undefined>) => {
      state.avatarUrl = action.payload;
    },
    updateUserProfile: (
      state,
      action: PayloadAction<{
        fullName?: string;
        email?: string;
        avatarUrl?: string;
      }>,
    ) => {
      if (action.payload.fullName) state.fullName = action.payload.fullName;
      if (action.payload.email) state.email = action.payload.email;
      if (action.payload.avatarUrl) state.avatarUrl = action.payload.avatarUrl;
    },
    setActiveHouse: (state, action: PayloadAction<string>) => {
      const found = state.availableHouses.find(h => h.id === action.payload);
      if (found) {
        state.activeHouse = found;
      }
    },
    addHouse: (state, action: PayloadAction<House>) => {
      if (!state.availableHouses.some(h => h.id === action.payload.id)) {
        state.availableHouses.push(action.payload);
      }
      state.activeHouse = action.payload;
    },
    /**
     * Sustituye los hogares por los reales del servidor y elige el activo: el indicado, si pertenece al usuario,
     * si no el primero; sin hogares queda NO_HOUSE.
     */
    setHouses: (
      state,
      action: PayloadAction<{
        houses: House[];
        preferredHouseId?: string | null;
      }>,
    ) => {
      const { houses, preferredHouseId } = action.payload;
      state.availableHouses = houses;
      state.activeHouse =
        houses.find(h => h.id === preferredHouseId) ?? houses[0] ?? NO_HOUSE;
    },
    setAvailableHouses: (state, action: PayloadAction<House[]>) => {
      state.availableHouses = action.payload;
      if (
        !state.availableHouses.some(h => h.id === state.activeHouse.id) &&
        state.availableHouses.length > 0
      ) {
        state.activeHouse = state.availableHouses[0];
      }
    },
  },
});

export const {
  setCredentials,
  logout,
  updateUserProfile,
  setAvatarUrl,
  setActiveHouse,
  addHouse,
  setAvailableHouses,
  setHouses,
} = authSlice.actions;

export default authSlice.reducer;
