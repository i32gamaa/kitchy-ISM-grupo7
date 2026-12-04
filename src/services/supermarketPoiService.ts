/**
 * Servicio de Puntos de Interés (POI) para Detección de Supermercados.
 *
 * Estrategia Híbrida:
 * 1. Consulta en tiempo real a la API geoespacial Overpass (OpenStreetMap) con timeout estricto.
 * 2. Fallback instantáneo a base de datos local de alta precisión para modo sin conexión o baja cobertura.
 * 3. Filtrado geodésico mediante fórmula de Haversine con precisión métrica.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface SupermarketPOI {
  id: string;
  name: string;
  brand: string;
  latitude: number;
  longitude: number;
  address?: string;
  distanceMeters?: number;
}

// Base de datos local offline de supermercados de alta frecuencia
export const OFFLINE_SUPERMARKETS: SupermarketPOI[] = [
  {
    id: 'poi-mercadona-gvp',
    name: 'Mercadona Gran Vía Parque',
    brand: 'Mercadona',
    latitude: 37.8821,
    longitude: -4.7932,
    address: 'Av. Gran Vía Parque, 28, Córdoba',
  },
  {
    id: 'poi-dia-cj',
    name: 'Dia Market Ciudad Jardín',
    brand: 'Dia',
    latitude: 37.8845,
    longitude: -4.7901,
    address: 'Calle Camino de los Sastres, 12, Córdoba',
  },
  {
    id: 'poi-carrefour-zahira',
    name: 'Carrefour Zahira',
    brand: 'Carrefour',
    latitude: 37.8924,
    longitude: -4.7578,
    address: 'Ctra. Madrid-Cádiz Km 396, Córdoba',
  },
  {
    id: 'poi-lidl-trassierra',
    name: 'Lidl Trassierra',
    brand: 'Lidl',
    latitude: 37.8965,
    longitude: -4.7981,
    address: 'Av. de Trassierra, 54, Córdoba',
  },
  {
    id: 'poi-mercadona-vinuela',
    name: 'Mercadona Viñuela',
    brand: 'Mercadona',
    latitude: 37.8911,
    longitude: -4.7672,
    address: 'Calle Jesús Rescatado, 18, Córdoba',
  },
  {
    id: 'poi-aldi-aeropuerto',
    name: 'Aldi Aeropuerto',
    brand: 'Aldi',
    latitude: 37.8689,
    longitude: -4.8095,
    address: 'Av. del Aeropuerto, 32, Córdoba',
  },
];

/**
 * Servidores Overpass (OpenStreetMap) que se consultan A LA VEZ: los servidores públicos se caen o se saturan con
 * frecuencia (overpass-api.de llegaba a no responder en >12 s), así que depender de uno solo dejaba el radar ciego.
 */
export const OVERPASS_ENDPOINTS = [
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass-api.de/api/interpreter',
];
const OVERPASS_TIMEOUT_MS = 6000;
const POI_CACHE_KEY = '@kitchy_poi_cache';
const CUSTOM_POI_KEY = '@kitchy_custom_supermarkets';
const POI_CACHE_TTL_MS = 14 * 24 * 3600 * 1000;
/** Tamaño de la «celda» de caché (~450 m): cada consulta online se recuerda para usarla sin red. */
const POI_CELL_DEG = 0.004;

export class SupermarketPoiService {
  /** ¿La última consulta en línea consiguió respuesta de algún servidor? (para el diagnóstico del radar) */
  static lastOnlineOk = false;

  /**
   * Calcula la distancia geodésica exacta en metros entre dos coordenadas mediante la fórmula del Haversine.
   */
  static calculateDistanceMeters(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number,
  ): number {
    const R = 6371e3; // Radio de la Tierra en metros
    const phi1 = (lat1 * Math.PI) / 180;
    const phi2 = (lat2 * Math.PI) / 180;
    const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
    const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;

    const a =
      Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
      Math.cos(phi1) *
        Math.cos(phi2) *
        Math.sin(deltaLambda / 2) *
        Math.sin(deltaLambda / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return Math.round(R * c);
  }

  /** Consulta un servidor Overpass; devuelve el JSON solo si es válido (los errores de base de datos llegan como HTML). */
  private static async queryEndpoint(
    url: string,
    query: string,
  ): Promise<any | null> {
    const controller =
      typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = controller
      ? setTimeout(() => controller.abort(), OVERPASS_TIMEOUT_MS)
      : null;
    try {
      const response = await fetch(`${url}?data=${encodeURIComponent(query)}`, {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'Kitchy-SmartPantry/2.0',
        },
        signal: controller ? controller.signal : undefined,
      });
      if (!response.ok) return null;
      const json = await response.json();
      return json && Array.isArray(json.elements) ? json : null;
    } catch {
      return null; // timeout, sin red o respuesta no JSON
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }
  }

  /**
   * Consulta Overpass (OpenStreetMap) en tiempo real: lanza la petición a todos los servidores a la vez y se queda con
   * la primera respuesta válida. Si ninguno responde devuelve [] y marca `lastOnlineOk = false`.
   */
  static async fetchFromOverpassApi(
    coords: Coordinates,
    radiusMeters: number = 500,
  ): Promise<SupermarketPOI[]> {
    const query = `[out:json][timeout:5];(node["shop"~"supermarket|convenience|grocery"](around:${radiusMeters},${coords.latitude},${coords.longitude});way["shop"~"supermarket|convenience|grocery"](around:${radiusMeters},${coords.latitude},${coords.longitude}););out center 20;`;

    const json = await new Promise<any | null>(resolve => {
      let pending = OVERPASS_ENDPOINTS.length;
      OVERPASS_ENDPOINTS.forEach(url => {
        this.queryEndpoint(url, query).then(result => {
          if (result) resolve(result);
          else if (--pending === 0) resolve(null);
        });
      });
    });

    this.lastOnlineOk = !!json;
    if (!json) return [];

    const results: SupermarketPOI[] = [];
    for (const el of json.elements) {
      const lat = el.lat ?? el.center?.lat;
      const lon = el.lon ?? el.center?.lon;
      if (typeof lat !== 'number' || typeof lon !== 'number') continue;

      const name = el.tags?.name || el.tags?.brand || 'Supermercado Cercano';
      const brand = el.tags?.brand || el.tags?.operator || name;
      const address = el.tags?.['addr:street']
        ? `${el.tags['addr:street']} ${
            el.tags['addr:housenumber'] || ''
          }`.trim()
        : undefined;

      results.push({
        id: `osm-${el.id}`,
        name,
        brand,
        latitude: lat,
        longitude: lon,
        address,
      });
    }
    return results;
  }

  private static cellKey(coords: Coordinates): string {
    return `${Math.round(coords.latitude / POI_CELL_DEG)}:${Math.round(
      coords.longitude / POI_CELL_DEG,
    )}`;
  }

  /** Guarda en caché local lo que devolvió el mapa en línea, para que el radar siga funcionando sin red. */
  private static async storeInCache(
    coords: Coordinates,
    pois: SupermarketPOI[],
  ): Promise<void> {
    try {
      const raw = await AsyncStorage.getItem(POI_CACHE_KEY);
      const cache: Record<string, { t: number; pois: SupermarketPOI[] }> = raw
        ? JSON.parse(raw)
        : {};
      const now = Date.now();
      for (const k of Object.keys(cache)) {
        if (now - cache[k].t > POI_CACHE_TTL_MS) delete cache[k];
      }
      cache[this.cellKey(coords)] = { t: now, pois };
      await AsyncStorage.setItem(POI_CACHE_KEY, JSON.stringify(cache));
    } catch {
      // la caché es solo una mejora
    }
  }

  private static async readCache(): Promise<SupermarketPOI[]> {
    try {
      const raw = await AsyncStorage.getItem(POI_CACHE_KEY);
      if (!raw) return [];
      const cache: Record<string, { t: number; pois: SupermarketPOI[] }> =
        JSON.parse(raw);
      const now = Date.now();
      return Object.values(cache)
        .filter(c => now - c.t <= POI_CACHE_TTL_MS)
        .flatMap(c => c.pois);
    } catch {
      return [];
    }
  }

  /** Supermercados que el propio usuario ha marcado («guardar este punto como súper»). */
  static async getCustomSupermarkets(): Promise<SupermarketPOI[]> {
    try {
      const raw = await AsyncStorage.getItem(CUSTOM_POI_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  static async addCustomSupermarket(
    coords: Coordinates,
    name: string,
  ): Promise<SupermarketPOI> {
    const poi: SupermarketPOI = {
      id: `custom-${Date.now()}`,
      name: name.trim() || 'Mi supermercado',
      brand: name.trim() || 'Mi supermercado',
      latitude: coords.latitude,
      longitude: coords.longitude,
    };
    const list = await this.getCustomSupermarkets();
    await AsyncStorage.setItem(
      CUSTOM_POI_KEY,
      JSON.stringify([poi, ...list].slice(0, 30)),
    );
    return poi;
  }

  /** Elimina un súper guardado a mano por el usuario. */
  static async removeCustomSupermarket(id: string): Promise<void> {
    const list = await this.getCustomSupermarkets();
    await AsyncStorage.setItem(
      CUSTOM_POI_KEY,
      JSON.stringify(list.filter(p => p.id !== id)),
    );
  }

  /** Busca supermercados locales en la base de datos offline (lista fija). */
  static findInOfflineDatabase(
    coords: Coordinates,
    maxDistanceMeters: number = 150,
  ): SupermarketPOI[] {
    return this.withinRange(OFFLINE_SUPERMARKETS, coords, maxDistanceMeters);
  }

  private static withinRange(
    list: SupermarketPOI[],
    coords: Coordinates,
    maxDistanceMeters: number,
  ): SupermarketPOI[] {
    const seen = new Set<string>();
    const matches: SupermarketPOI[] = [];
    for (const sm of list) {
      if (seen.has(sm.id)) continue;
      seen.add(sm.id);
      const dist = this.calculateDistanceMeters(
        coords.latitude,
        coords.longitude,
        sm.latitude,
        sm.longitude,
      );
      if (dist <= maxDistanceMeters)
        matches.push({ ...sm, distanceMeters: dist });
    }
    return matches.sort(
      (a, b) => (a.distanceMeters || 0) - (b.distanceMeters || 0),
    );
  }

  /**
   * Localiza el supermercado más cercano dentro del radio máximo (150 m por defecto).
   * Orden: lista fija + los marcados por el usuario + caché de consultas anteriores (0 ms, sin red), y si no hay
   * coincidencia, consulta en vivo a Overpass (varios servidores a la vez).
   */
  static async findNearbySupermarket(
    coords: Coordinates,
    maxDistanceMeters: number = 150,
  ): Promise<{ supermarket: SupermarketPOI; distanceMeters: number } | null> {
    const known = [
      ...OFFLINE_SUPERMARKETS,
      ...(await this.getCustomSupermarkets()),
      ...(await this.readCache()),
    ];
    const localMatches = this.withinRange(known, coords, maxDistanceMeters);
    if (localMatches.length > 0) {
      return {
        supermarket: localMatches[0],
        distanceMeters: localMatches[0].distanceMeters || 0,
      };
    }

    try {
      // Se pide un radio mayor al de aviso para poblar la caché de la zona
      const remote = await this.fetchFromOverpassApi(
        coords,
        Math.max(maxDistanceMeters + 50, 400),
      );
      if (remote.length > 0) await this.storeInCache(coords, remote);
      const matches = this.withinRange(remote, coords, maxDistanceMeters);
      if (matches.length > 0) {
        return {
          supermarket: matches[0],
          distanceMeters: matches[0].distanceMeters || 0,
        };
      }
    } catch {
      // Ignorar error online
    }

    return null;
  }

  /**
   * Diagnóstico para «Comprobar radar ahora»: el supermercado más cercano en 500 m (aunque esté fuera de los 150 m
   * de aviso) y si el mapa en línea respondió, para poder explicar al usuario por qué no se detecta algo.
   */
  static async diagnose(
    coords: Coordinates,
  ): Promise<{ nearest: SupermarketPOI | null; onlineOk: boolean }> {
    const remote = await this.fetchFromOverpassApi(coords, 500);
    if (remote.length > 0) await this.storeInCache(coords, remote);
    const known = [
      ...remote,
      ...OFFLINE_SUPERMARKETS,
      ...(await this.getCustomSupermarkets()),
      ...(await this.readCache()),
    ];
    const nearest = this.withinRange(known, coords, 500)[0] ?? null;
    return { nearest, onlineOk: this.lastOnlineOk };
  }
}
