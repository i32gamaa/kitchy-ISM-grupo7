import AsyncStorage from '@react-native-async-storage/async-storage';
import { Recipe, RecipeIngredient, RecipeStep } from '../types';
import { ApiService, API_BASE_URL } from './api';
import { generateForRequest, reannotateRecipe } from '../utils/recipeEngine';
import { namesOverlap } from '../utils/ingredientMatching';

const RECIPES_STORAGE_KEY = '@kitchy_recipes_cache';

export interface CompleteCookingResult {
  recipeId: string;
  recipeTitle: string;
  itemsDeductedCount: number;
  deductedItemsSummary: string[];
  chatNotificationMessage: string;
}

/**
 * RecipeService - Servicio de Negocio de Recetas, IA Gemini y Modo Cocina.
 *
 * Cumple con Offline-First & Resiliencia (realtime-offline-architect):
 * 1. Hidrata desde AsyncStorage local en arranque.
 * 2. Si el backend responde, sincroniza la base de datos de Supabase.
 * 3. Si la conexión falla o estamos sin red, ejecuta el motor local sin bloquear la UI ni emitir errores.
 */
export class RecipeService {
  /**
   * Obtiene la lista de recetas del hogar con hidratación de caché.
   */
  static async getRecipes(houseId: string): Promise<Recipe[]> {
    try {
      const response = await ApiService.get<Recipe[]>(
        `/api/recipes?houseId=${encodeURIComponent(houseId)}`,
      );
      if (response && Array.isArray(response) && response.length > 0) {
        await AsyncStorage.setItem(
          RECIPES_STORAGE_KEY,
          JSON.stringify(response),
        );
        return response;
      }
    } catch {
      // Fallback a caché local o datos semilla
    }

    try {
      const cached = await AsyncStorage.getItem(RECIPES_STORAGE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {
      // Ignorar fallo de lectura local
    }

    // Sin recetas guardadas no se inventan: la pantalla propone según la despensa
    return [];
  }

  /**
   * Solicita generación de recetas con IA Gemini basadas en la despensa actual,
   * ingredientes forzados por el usuario y antojos personalizados.
   */
  static async generateOptions(
    houseId: string,
    options?: {
      forceUrgentPriority?: boolean;
      forcedIngredients?: string[];
      cravingPrompt?: string;
      maxOptions?: number;
      pantryItems?: any[];
    },
  ): Promise<Recipe[]> {
    const forceUrgent = options?.forceUrgentPriority ?? true;
    const maxOpts = options?.maxOptions ?? 4;
    const forcedIngredients = options?.forcedIngredients;
    const cravingPrompt = options?.cravingPrompt;

    try {
      const response = await ApiService.post<Recipe[]>(
        `/api/recipes/generate-options?houseId=${encodeURIComponent(houseId)}`,
        {
          forceUrgentPriority: forceUrgent,
          maxOptions: maxOpts,
          forcedIngredients,
          cravingPrompt,
        },
      );
      if (response && Array.isArray(response) && response.length > 0) {
        // Se revisa lo que devuelve el servidor: sin repetidas, usando lo elegido, y con lo que falta recalculado
        // con la despensa real (así no depende de que el servidor esté actualizado)
        const forced = (forcedIngredients || []).filter(f => f && f.trim());
        const seenTitles = new Set<string>();
        const reviewed = response
          .filter(r => {
            const key = String(r.title || '').trim().toLowerCase();
            if (!key || seenTitles.has(key)) return false;
            seenTitles.add(key);
            return (
              forced.length === 0 ||
              (r.ingredients || []).some(i => forced.some(f => namesOverlap(i.name, f)))
            );
          })
          .map(r => reannotateRecipe(r, options?.pantryItems || []))
          // Sin antojo ni ingredientes elegidos solo valen platos con buena parte de lo necesario en casa
          .filter(
            r =>
              forced.length > 0 ||
              !!(cravingPrompt && cravingPrompt.trim()) ||
              (r.pantryMatchPercentage ?? 100) >= 50,
          );
        if (reviewed.length > 0) {
        // Asegurar que cada receta recibida tiene un ID único y no duplica existentes
        return reviewed.map((r, idx) => ({
          ...r,
          id:
            r.id && !r.id.startsWith('d0000000')
              ? r.id
              : `recipe-ai-${Date.now()}-${idx}-${Math.random()
                  .toString(36)
                  .substring(2, 7)}`,
        }));
        }
      }
    } catch {
      // Fallback a motor heurístico inteligente offline
    }

    // Motor Generativo Heurístico Inteligente y Adaptativo
    return this.generateAdaptiveRecipes(houseId, {
      forcedIngredients,
      cravingPrompt,
      pantryItems: options?.pantryItems,
      maxOptions: maxOpts,
    });
  }

  /**
   * Respaldo sin IA (sin red o sin clave de Gemini): usa el motor local, que SOLO propone platos que usan los
   * ingredientes elegidos y que responden al antojo; lo que falta en la despensa se marca como faltante.
   * Antes rellenaba con recetas fijas y por eso salía siempre el mismo tipo de plato.
   */
  private static generateAdaptiveRecipes(
    _houseId: string,
    opts: {
      forcedIngredients?: string[];
      cravingPrompt?: string;
      pantryItems?: any[];
      maxOptions?: number;
    },
  ): Recipe[] {
    return generateForRequest(opts.pantryItems || [], {
      forced: opts.forcedIngredients,
      craving: opts.cravingPrompt,
      max: opts.maxOptions || 4,
    });
  }

  /**
   * Crea una nueva receta desde cero.
   */
  static async createRecipe(
    houseId: string,
    recipeData: {
      title: string;
      subtitle?: string;
      description?: string;
      servings: number;
      totalTimeMinutes?: number;
      difficulty?: 'Fácil' | 'Media' | 'Difícil';
      caloriesKcal?: number;
      imageUrl?: string;
      steps: RecipeStep[];
      ingredients: RecipeIngredient[];
    },
  ): Promise<Recipe> {
    const totalTime = recipeData.totalTimeMinutes ?? 20;
    const newRecipe: Recipe = {
      id: `recipe-${Date.now()}`,
      houseId,
      title: recipeData.title,
      subtitle:
        recipeData.subtitle ||
        `${recipeData.servings} personas · Receta casera`,
      description: recipeData.description || '',
      servings: recipeData.servings,
      totalTimeMinutes: totalTime,
      prepTimeMinutes: totalTime,
      difficulty: recipeData.difficulty || 'Media',
      caloriesKcal: recipeData.caloriesKcal || 450,
      pantryMatchPercentage: 100,
      sourceType: 'USER_CREATED',
      imageUrl:
        recipeData.imageUrl ||
        'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600',
      source: 'UserCustom',
      canCookWithCurrentStock: true,
      isFavorite: false,
      steps: recipeData.steps,
      ingredients: recipeData.ingredients,
    };

    try {
      const response = await ApiService.post<Recipe>(
        `/api/recipes/create?houseId=${encodeURIComponent(houseId)}`,
        recipeData,
      );
      if (response && response.id) {
        return response;
      }
    } catch {
      // Guardado local offline
    }

    return newRecipe;
  }

  /**
   * Modifica cualquier receta existente.
   */
  static async updateRecipe(
    recipeId: string,
    houseId: string,
    changes: Partial<Recipe>,
  ): Promise<Recipe> {
    try {
      const response = await ApiService.put<Recipe>(
        `/api/recipes/${encodeURIComponent(
          recipeId,
        )}?houseId=${encodeURIComponent(houseId)}`,
        changes,
      );
      if (response && response.id) {
        return response;
      }
    } catch {
      // Fallback offline
    }

    return changes as Recipe;
  }

  /**
   * Conmuta el estado de favorito de una receta.
   */
  static async toggleFavorite(
    recipeId: string,
    houseId: string,
  ): Promise<boolean> {
    try {
      const response = await ApiService.post<{ isFavorite: boolean }>(
        `/api/recipes/${encodeURIComponent(
          recipeId,
        )}/favorite?houseId=${encodeURIComponent(houseId)}`,
        {},
      );
      return response?.isFavorite ?? true;
    } catch {
      return true;
    }
  }

  /**
   * Comparte la receta con el chat del hogar vía SignalR.
   */
  static async shareToChat(
    recipeId: string,
    houseId: string,
  ): Promise<boolean> {
    try {
      const response = await ApiService.post<{ success: boolean }>(
        `/api/recipes/${encodeURIComponent(
          recipeId,
        )}/share-to-chat?houseId=${encodeURIComponent(houseId)}`,
        {},
      );
      return response?.success ?? true;
    } catch {
      return true;
    }
  }

  /**
   * Finaliza el cocinado: el SERVIDOR descuenta los ingredientes de la despensa (con conversión de unidades) y avisa
   * al chat. Se envían los ingredientes de la receta porque el servidor puede no tenerla (las recetas creadas en el
   * móvil llevan un id local, que no es un GUID). Lanza CookingError si no se pudo completar; nunca inventa un resultado.
   */
  static async completeCooking(
    recipe: Pick<Recipe, 'title' | 'ingredients'>,
    houseId: string,
    servingsMultiplier: number = 1,
  ): Promise<CompleteCookingResult> {
    let response: Response;
    try {
      const headers = await ApiService.getAuthHeader();
      response = await fetch(
        `${API_BASE_URL}/api/recipes/cook?houseId=${encodeURIComponent(
          houseId,
        )}`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            title: recipe.title,
            servingsMultiplier,
            ingredients: (recipe.ingredients || []).map(i => ({
              name: i.name,
              quantity: i.quantity,
              unit: i.unit,
            })),
          }),
        },
      );
    } catch {
      throw new CookingError(
        'network',
        'No se ha podido contactar con el servidor.',
      );
    }

    if (response.status === 401 || response.status === 403) {
      throw new CookingError(
        'forbidden',
        'Tu sesión no tiene acceso a este hogar. Vuelve a iniciar sesión.',
        response.status,
      );
    }
    if (!response.ok) {
      throw new CookingError(
        'server',
        'El servidor no ha podido procesar la receta.',
        response.status,
      );
    }
    const result = (await response.json()) as CompleteCookingResult;
    if (!result || !result.recipeTitle) {
      throw new CookingError(
        'server',
        'Respuesta inesperada del servidor.',
        response.status,
      );
    }
    return result;
  }
}

/** Fallo al terminar una receta: `network` (sin conexión), `forbidden` (sesión/hogar) o `server` (el servidor la rechazó). */
export class CookingError extends Error {
  kind: 'network' | 'forbidden' | 'server';
  status?: number;
  constructor(
    kind: 'network' | 'forbidden' | 'server',
    message: string,
    status?: number,
  ) {
    super(message);
    this.name = 'CookingError';
    this.kind = kind;
    this.status = status;
  }
}
