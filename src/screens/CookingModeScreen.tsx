import React, { useState, useMemo, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { Typography } from '../theme';
import { useAppDispatch, useAppSelector } from '../store';
import { setCurrentTab } from '../store/hardwareSlice';
import { addMessageOptimistic } from '../store/houseSocialSlice';
import {
  setActiveRecipe,
  setHandsFreeActive,
  setServingsMultiplier,
  setActiveFilter,
  toggleFavorite,
  addRecipe,
  setDeltaModalVisible,
  clearRecipeDetail,
} from '../store/recipesSlice';
import { Recipe, RecipeIngredient } from '../types';
import { reannotateRecipe, suggestFromPantry } from '../utils/recipeEngine';
import { useAddMissingToList } from './cooking/useAddMissingToList';
import { HandsFreeCookingScreen } from './HandsFreeCookingScreen';
import { RecipeDeltaModal } from '../components/RecipeDeltaModal';
import { VectorIcon } from '../components/VectorIcon';
import { KitchyAlert } from '../services/kitchyAlert';
import { RecipeService } from '../services/recipeService';
import { SocialCollaborationService } from '../services/socialCollaborationService';
import { HapticFeedback } from '../services/haptics';
import { formatPantryQuantity } from '../utils/quantityFormatter';
import { useBreakpoint } from '../hooks/useBreakpoint';
import { CookingHeader } from './cooking/CookingHeader';
import { RecipeCard } from './cooking/RecipeCard';
import { RecipeEditorModal } from './cooking/RecipeEditorModal';
import { KitchyAssistantSheet } from './cooking/KitchyAssistantSheet';
import { GeneratedOptionsModal } from './cooking/GeneratedOptionsModal';
import { RecipeDetailModal } from './cooking/RecipeDetailModal';
import { useRecipeEditor } from './cooking/useRecipeEditor';

/**
 * CookingModeScreen - Hub Gastronómico y Orquestador del Modo Cocina Manos Libres.
 *
 * Funcionalidades Arquitectónicas (ui-ux-architect & realtime-offline-architect):
 * 1. Píldoras de Filtros reactivas (Todas, Con lo que tengo, Urgentes, Favoritas, Rápidas).
 * 2. Generador con IA Gemini resiliente que analiza los alimentos de la despensa y prioriza caducidades.
 * 3. Selector Dinámico de Raciones que recalcula matemáticamente los ingredientes en tiempo real.
 * 4. Botones vectoriales de acción (Favorito, Editar receta completa, Compartir al chat del hogar).
 * 5. Transición fluida a HandsFreeCookingScreen con visor de voz y sensor de proximidad.
 */
export const CookingModeScreen: React.FC = () => {
  const dispatch = useAppDispatch();
  const { columns, horizontalMargin } = useBreakpoint();
  const recipesState = useAppSelector(state => state.recipes);
  const inventoryItems = useAppSelector(state => state.inventory.items);
  const auth = useAppSelector(state => state.auth);
  const houseId =
    auth.activeHouse?.id || 'a0000000-0000-0000-0000-000000000001';
  const addMissingToList = useAddMissingToList();

  // Si el modo manos libres está activo, renderizar directamente la vista de cocina
  const isHandsFreeActive = recipesState.isHandsFreeActive;

  // Estados de modales
  const editor = useRecipeEditor(houseId);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedModalVisible, setGeneratedModalVisible] = useState(false);
  const [aiOptions, setAiOptions] = useState<Recipe[]>([]);

  // Estados del Asistente Kitchy
  const [isAssistantOpen, setIsAssistantOpen] = useState(false);
  const [selectedPantryIngredients, setSelectedPantryIngredients] = useState<
    string[]
  >([]);
  const [cravingInput, setCravingInput] = useState('');

  // Estado del Modal de Detalle Completo de Receta
  const [selectedDetailRecipe, setSelectedDetailRecipe] =
    useState<Recipe | null>(null);

  // Sincronizar apertura de detalle cuando se solicita explícitamente (ej. desde el chat)
  useEffect(() => {
    if (recipesState.detailModalRecipe) {
      setSelectedDetailRecipe(recipesState.detailModalRecipe);
      dispatch(clearRecipeDetail());
    }
  }, [recipesState.detailModalRecipe, dispatch]);

  // Sincronización inicial con backend
  useEffect(() => {
    const loadRecipes = async () => {
      try {
        const loaded = await RecipeService.getRecipes(houseId);
        // Se fusionan las recetas guardadas del hogar (addRecipe evita duplicados por id o título)
        (loaded || [])
          .filter(r => !isSeedRecipe(r))
          .forEach(r => dispatch(addRecipe(r)));
      } catch {
        // Fallback local
      }
    };
    loadRecipes();
  }, [houseId, dispatch]);

  const targetPersons = recipesState.servingsMultiplier || 2;

  // Recetas propuestas con lo que hay en la despensa (3-5), con los ingredientes que faltan marcados
  const pantrySuggestions = useMemo(
    () => suggestFromPantry(inventoryItems, { servings: targetPersons }),
    [inventoryItems, targetPersons],
  );

  // Las recetas de ejemplo que traía la app ya no se muestran: solo las guardadas por el hogar + las de la despensa
  const savedRecipes = useMemo(
    // Se recalcula con la despensa actual: las anotaciones guardadas quedan obsoletas al cambiar el stock
    () => recipesState.recipes.filter(r => !isSeedRecipe(r)).map(r => reannotateRecipe(r, inventoryItems)),
    [recipesState.recipes, inventoryItems],
  );
  const allRecipes = useMemo(() => {
    const savedIds = new Set(savedRecipes.map(r => r.id));
    return [...pantrySuggestions.filter(r => !savedIds.has(r.id)), ...savedRecipes];
  }, [pantrySuggestions, savedRecipes]);

  // Filtrado de recetas
  const filteredRecipes = useMemo(() => {
    return allRecipes.filter(recipe => {
      if (recipesState.activeFilter === 'available') {
        return (recipe.pantryMatchPercentage ?? 100) >= 80;
      }
      if (recipesState.activeFilter === 'urgent') {
        return recipe.ingredients.some(
          i => i.isExpiringSoon || i.status === 'Prioritario',
        );
      }
      if (recipesState.activeFilter === 'favorites') {
        return recipe.isFavorite === true;
      }
      if (recipesState.activeFilter === 'quick') {
        return (recipe.totalTimeMinutes ?? recipe.prepTimeMinutes ?? 20) <= 20;
      }
      return true;
    });
  }, [allRecipes, recipesState.activeFilter]);

  // Agrupar alimentos de la despensa por nombre normalizado para evitar chips duplicados en el selector
  const uniquePantryIngredients = useMemo(() => {
    const map = new Map<
      string,
      {
        name: string;
        totalQuantity: number;
        unit: string;
        formattedQuantity: string;
        isUrgent: boolean;
      }
    >();

    for (const item of inventoryItems) {
      const normalizedName = (item.name || '').trim();
      if (!normalizedName) continue;
      const key = normalizedName.toLowerCase();
      const isUrgent =
        item.urgencyLevel === 'Red' ||
        item.urgencyLevel === 'Amber' ||
        (item.remainingDays !== undefined && item.remainingDays <= 2);

      const existing = map.get(key);
      if (existing) {
        existing.totalQuantity += Number(item.quantity) || 1;
        if (isUrgent) existing.isUrgent = true;
        existing.formattedQuantity = formatPantryQuantity(
          existing.totalQuantity,
          existing.unit,
          existing.name,
        );
      } else {
        const qty = Number(item.quantity) || 1;
        map.set(key, {
          name: normalizedName,
          totalQuantity: qty,
          unit: item.unit || 'ud',
          formattedQuantity: formatPantryQuantity(
            qty,
            item.unit,
            normalizedName,
          ),
          isUrgent,
        });
      }
    }

    return Array.from(map.values());
  }, [inventoryItems]);

  // Abrir Bottom Sheet interactivo "Asistente Kitchy"
  const handleOpenAssistant = () => {
    HapticFeedback.impactAsync();
    // Preseleccionar automáticamente alimentos urgentes (<48h) de la despensa si no hay selección previa
    if (selectedPantryIngredients.length === 0) {
      const urgents = uniquePantryIngredients
        .filter(i => i.isUrgent)
        .map(i => i.name);
      if (urgents.length > 0) {
        setSelectedPantryIngredients(urgents);
      }
    }
    setIsAssistantOpen(true);
  };

  const handleTogglePantryIngredient = (name: string) => {
    HapticFeedback.selectionAsync();
    setSelectedPantryIngredients(prev =>
      prev.includes(name) ? prev.filter(n => n !== name) : [...prev, name],
    );
  };

  // Generador IA con Gemini desde el Asistente Kitchy
  const handleGenerateFromAssistant = async () => {
    HapticFeedback.impactAsync();
    setIsGenerating(true);
    try {
      const options = await RecipeService.generateOptions(houseId, {
        forceUrgentPriority: true,
        forcedIngredients:
          selectedPantryIngredients.length > 0
            ? selectedPantryIngredients
            : undefined,
        cravingPrompt: cravingInput.trim() || undefined,
        maxOptions: 4,
        pantryItems: inventoryItems,
      });
      setAiOptions(options);
      setIsAssistantOpen(false);
      setGeneratedModalVisible(true);
    } catch {
      KitchyAlert.show(
        'Aviso',
        'Se han preparado sugerencias gastronómicas con tu despensa.',
      );
    } finally {
      setIsGenerating(false);
    }
  };

  // Guardar en el recetario una opción generada con IA
  // ¿Ya está en el recetario? (mismo id o mismo título: addRecipe también evita duplicados por título)
  const isRecipeSaved = (r: Recipe) => {
    const title = r.title.trim().toLowerCase();
    return recipesState.recipes.some(
      s => s.id === r.id || s.title.trim().toLowerCase() === title,
    );
  };

  const handleSaveGenerated = (opt: Recipe) => {
    if (isRecipeSaved(opt)) {
      KitchyAlert.show('Ya guardada', `"${opt.title}" ya está en tu recetario.`);
      return;
    }
    dispatch(addRecipe(opt));
    RecipeService.createRecipe(houseId, opt).catch(() => {});
    KitchyAlert.show(
      'Guardada',
      `"${opt.title}" se ha añadido a tu recetario.`,
    );
  };

  const handleToggleFavorite = (recipe: Recipe) => {
    HapticFeedback.selectionAsync();
    // Una receta propuesta desde la despensa aún no está en el recetario: se guarda ya como favorita
    if (!recipesState.recipes.some(r => r.id === recipe.id)) {
      dispatch(addRecipe({ ...recipe, isFavorite: true }));
      return;
    }
    dispatch(toggleFavorite(recipe.id));
  };

  const handleAddMissing = (recipe: Recipe, ingredients: RecipeIngredient[]) =>
    addMissingToList(recipe, ingredients, targetPersons);

  const handleCheckStock = (recipe: Recipe) => {
    HapticFeedback.selectionAsync();
    dispatch(setActiveRecipe(recipe));
    dispatch(setDeltaModalVisible(true));
  };

  // Compartir al chat del hogar: Envía tarjeta interactiva de receta y redirige a HouseSocialScreen
  const handleShareToChat = (recipe: Recipe) => {
    HapticFeedback.selectionAsync();
    const senderName =
      auth.fullName || (auth.email ? auth.email.split('@')[0] : 'Tú');
    const tempId = `temp-recipe-${Date.now()}-${Math.random()
      .toString(36)
      .substring(2, 6)}`;
    const content = `¡Mirad qué receta propongo cocinar hoy!: "${
      recipe.title
    }" (${targetPersons} ${targetPersons === 1 ? 'persona' : 'personas'} · ${
      recipe.totalTimeMinutes
    } min)`;

    // Inmediato: Despachar a Redux local (Optimistic UI 0 ms)
    dispatch(
      addMessageOptimistic({
        id: tempId,
        houseId,
        senderId: auth.userId || '',
        senderName: senderName,
        messageType: 'RECIPE_CARD',
        content,
        recipeData: recipe,
        createdAt: new Date().toISOString(),
        status: 'sending',
      }),
    );

    SocialCollaborationService.sendRecipeShareMessage(
      houseId,
      recipe,
      auth.userId || '',
      senderName,
      targetPersons,
    ).catch(() => {});

    dispatch(setCurrentTab('social'));
  };

  // Iniciar Modo Cocina Manos Libres
  const handleStartHandsFree = (recipe: Recipe) => {
    HapticFeedback.impactAsync();
    dispatch(setActiveRecipe(recipe));
    dispatch(setHandsFreeActive(true));
  };

  // Si está activo el modo manos libres, mostrar visor pixel-perfect
  if (isHandsFreeActive) {
    return (
      <HandsFreeCookingScreen
        onBack={() => dispatch(setHandsFreeActive(false))}
      />
    );
  }

  return (
    <View style={styles.container}>
      <CookingHeader
        targetPersons={targetPersons}
        isGenerating={isGenerating}
        activeFilter={recipesState.activeFilter}
        onChangeServings={n => dispatch(setServingsMultiplier(n))}
        onChangeFilter={f => dispatch(setActiveFilter(f))}
        onOpenAssistant={handleOpenAssistant}
        onOpenCreate={editor.openCreate}
      />

      {/* Lista de tarjetas de recetas */}
      <ScrollView
        style={styles.recipesList}
        contentContainerStyle={[
          styles.recipesListContent,
          { paddingHorizontal: horizontalMargin },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {pantrySuggestions.length > 0 && (
          <Text style={styles.sectionHint}>
            Recetas con lo que tienes en la despensa. Si falta algo, pulsa «+»
            para añadirlo a la lista de la compra.
          </Text>
        )}
        {filteredRecipes.length === 0 ? (
          <View style={styles.emptyStateCard}>
            <VectorIcon name="restaurant" size={36} color="#6B7280" />
            <Text style={styles.emptyStateTitle}>
              {allRecipes.length === 0
                ? 'Tu despensa está vacía'
                : 'No hay recetas con este filtro'}
            </Text>
            <Text style={styles.emptyStateSubText}>
              {allRecipes.length === 0
                ? 'Añade alimentos a la despensa y aquí aparecerán recetas pensadas con ellos.'
                : 'Prueba con otro filtro o pulsa "Generar con IA" para crear recetas con los alimentos que elijas.'}
            </Text>
          </View>
        ) : (
          // Cuadrícula adaptativa: 1 columna en móvil vertical, 2 en tablet vertical / móvil horizontal y 2-3 en tablet
          // horizontal (Xiaomi Pad). La `key` depende de las columnas para que React recalcule el reparto al girar.
          <View key={`recipes-grid-${columns}`} style={styles.recipesGrid}>
            {filteredRecipes.map((recipe, rIdx) => (
              <View
                key={`recipe-card-${recipe.id}-${rIdx}`}
                style={[
                  styles.recipeGridCell,
                  {
                    flexBasis:
                      columns === 1 ? '100%' : columns === 2 ? '48%' : '31.5%',
                  },
                ]}
              >
                <RecipeCard
                  recipe={recipe}
                  targetPersons={targetPersons}
                  onOpenDetail={r => setSelectedDetailRecipe(r)}
                  onToggleFavorite={handleToggleFavorite}
                  onEdit={editor.openEdit}
                  onShare={handleShareToChat}
                  onCheckStock={handleCheckStock}
                  onStartHandsFree={handleStartHandsFree}
                  onAddMissing={handleAddMissing}
                />
              </View>
            ))}
          </View>
        )}

        <View style={{ height: 100 }} />
      </ScrollView>

      <RecipeEditorModal editor={editor} />

      <KitchyAssistantSheet
        visible={isAssistantOpen}
        onClose={() => setIsAssistantOpen(false)}
        cravingInput={cravingInput}
        onChangeCraving={setCravingInput}
        selected={selectedPantryIngredients}
        pantry={uniquePantryIngredients}
        onToggle={handleTogglePantryIngredient}
        isGenerating={isGenerating}
        onSubmit={handleGenerateFromAssistant}
      />

      <GeneratedOptionsModal
        visible={generatedModalVisible}
        onClose={() => setGeneratedModalVisible(false)}
        options={aiOptions}
        onCookNow={opt => {
          setGeneratedModalVisible(false);
          handleStartHandsFree(opt);
        }}
        onSave={handleSaveGenerated}
        onAddMissing={handleAddMissing}
        isSaved={isRecipeSaved}
      />

      <RecipeDetailModal
        recipe={selectedDetailRecipe}
        targetPersons={targetPersons}
        onClose={() => setSelectedDetailRecipe(null)}
        onCook={r => {
          setSelectedDetailRecipe(null);
          handleStartHandsFree(r);
        }}
        onShare={r => {
          setSelectedDetailRecipe(null);
          handleShareToChat(r);
        }}
        onEdit={r => {
          setSelectedDetailRecipe(null);
          editor.openEdit(r);
        }}
        onAddMissing={handleAddMissing}
      />

      {/* Modal de Conciliación Delta */}
      <RecipeDeltaModal />
    </View>
  );
};

/** Las recetas de ejemplo (ids d0000000-…) venían con la app y no tenían que ver con la despensa del hogar. */
const isSeedRecipe = (r: Recipe) => String(r.id || '').startsWith('d0000000-');

const styles = StyleSheet.create({
  sectionHint: {
    color: '#9CA3AF',
    fontSize: 12.5,
    lineHeight: 18,
    fontFamily: Typography.family,
    marginBottom: 14,
  },
  container: {
    flex: 1,
    backgroundColor: '#0A0A0C',
  },
  recipesList: {
    flex: 1,
  },
  recipesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    columnGap: 16,
  },
  recipeGridCell: {
    flexGrow: 1,
    minWidth: 0,
  },
  recipesListContent: {
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  emptyStateCard: {
    backgroundColor: '#1C1C1E',
    borderRadius: 18,
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
  },
  emptyStateTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    fontFamily: Typography.family,
    marginTop: 12,
  },
  emptyStateSubText: {
    color: '#9CA3AF',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    fontFamily: Typography.family,
    lineHeight: 18,
  },
});
