import { useState } from 'react';
import { useAppDispatch } from '../../store';
import { addRecipe, updateRecipe } from '../../store/recipesSlice';
import { Recipe, RecipeIngredient, RecipeStep } from '../../types';
import { KitchyAlert } from '../../services/kitchyAlert';
import { RecipeService } from '../../services/recipeService';
import { HapticFeedback } from '../../services/haptics';

/**
 * Estado y acciones del editor de recetas (crear / editar). Extraído de CookingModeScreen para que la
 * pantalla solo orqueste y el modal sea un componente de presentación.
 */
export function useRecipeEditor(houseId: string) {
  const dispatch = useAppDispatch();
  const [isOpen, setIsOpen] = useState(false);
  const [editingRecipe, setEditingRecipe] = useState<Recipe | null>(null);

  const [formTitle, setFormTitle] = useState('');
  const [formSubtitle, setFormSubtitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formServings, setFormServings] = useState('2');
  const [formTotalTime, setFormTotalTime] = useState('20');
  const [formDifficulty, setFormDifficulty] = useState<
    'Fácil' | 'Media' | 'Difícil'
  >('Media');
  const [formIngredients, setFormIngredients] = useState<RecipeIngredient[]>(
    [],
  );
  const [formSteps, setFormSteps] = useState<RecipeStep[]>([]);

  // Abrir editor para crear nueva receta
  const openCreate = () => {
    HapticFeedback.selectionAsync();
    setEditingRecipe(null);
    setFormTitle('');
    setFormSubtitle('2 personas · Receta casera');
    setFormDescription('');
    setFormServings('2');
    setFormTotalTime('20');
    setFormDifficulty('Media');
    setFormIngredients([
      { name: 'Pechuga de pollo', quantity: 300, unit: 'g' },
      { name: 'Aceite de oliva virgen extra', quantity: 15, unit: 'ml' },
    ]);
    setFormSteps([
      {
        step: 1,
        title: 'Preparar ingredientes',
        text: 'Corta y salpimienta los alimentos.',
        timeSeconds: 180,
        tip: 'Usa tabla limpia.',
      },
      {
        step: 2,
        title: 'Cocinar',
        text: 'Cocina en la sartén a fuego medio.',
        timeSeconds: 300,
        tip: 'Comprueba el punto de cocción.',
      },
    ]);
    setIsOpen(true);
  };

  // Abrir editor para modificar receta existente
  const openEdit = (recipe: Recipe) => {
    HapticFeedback.selectionAsync();
    setEditingRecipe(recipe);
    setFormTitle(recipe.title);
    setFormSubtitle(
      recipe.subtitle || `${recipe.servings} personas · Con lo que tienes`,
    );
    setFormDescription(recipe.description || '');
    setFormServings(String(recipe.servings || 2));
    setFormTotalTime(
      String(recipe.totalTimeMinutes || recipe.prepTimeMinutes || 20),
    );
    setFormDifficulty(recipe.difficulty || 'Media');
    setFormIngredients([...recipe.ingredients]);
    setFormSteps([...recipe.steps]);
    setIsOpen(true);
  };

  // Guardar receta en Redux y Backend
  const save = async () => {
    if (!formTitle.trim()) {
      KitchyAlert.show(
        'Campo obligatorio',
        'Por favor, introduce un título para la receta.',
      );
      return;
    }

    HapticFeedback.impactAsync();
    const servingsNum = parseInt(formServings, 10) || 2;
    const timeNum = parseInt(formTotalTime, 10) || 20;

    if (editingRecipe) {
      // Modificar existente
      const updated: Recipe = {
        ...editingRecipe,
        title: formTitle.trim(),
        subtitle: formSubtitle.trim(),
        description: formDescription.trim(),
        servings: servingsNum,
        totalTimeMinutes: timeNum,
        prepTimeMinutes: timeNum,
        difficulty: formDifficulty,
        ingredients: formIngredients,
        steps: formSteps,
      };

      dispatch(updateRecipe(updated));
      RecipeService.updateRecipe(updated.id, houseId, updated).catch(() => {});
      KitchyAlert.show(
        'Receta actualizada',
        `"${updated.title}" ha sido modificada correctamente.`,
      );
    } else {
      // Crear nueva
      const created: Recipe = {
        id: `recipe-custom-${Date.now()}`,
        houseId,
        title: formTitle.trim(),
        subtitle: formSubtitle.trim(),
        description: formDescription.trim(),
        servings: servingsNum,
        totalTimeMinutes: timeNum,
        prepTimeMinutes: timeNum,
        difficulty: formDifficulty,
        caloriesKcal: 450,
        pantryMatchPercentage: 100,
        sourceType: 'USER_CREATED',
        imageUrl:
          'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600',
        source: 'UserCustom',
        canCookWithCurrentStock: true,
        isFavorite: false,
        steps: formSteps,
        ingredients: formIngredients,
      };

      dispatch(addRecipe(created));
      RecipeService.createRecipe(houseId, created).catch(() => {});
      KitchyAlert.show(
        'Receta creada',
        `"${created.title}" se ha añadido a tu recetario.`,
      );
    }

    setIsOpen(false);
  };

  const close = () => setIsOpen(false);

  return {
    isOpen,
    editingRecipe,
    formTitle,
    setFormTitle,
    formSubtitle,
    setFormSubtitle,
    formDescription,
    setFormDescription,
    formServings,
    setFormServings,
    formTotalTime,
    setFormTotalTime,
    formDifficulty,
    setFormDifficulty,
    formIngredients,
    setFormIngredients,
    openCreate,
    openEdit,
    save,
    close,
  };
}

export type RecipeEditor = ReturnType<typeof useRecipeEditor>;
