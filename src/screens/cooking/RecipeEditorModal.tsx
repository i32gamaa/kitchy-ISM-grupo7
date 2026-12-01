import React from 'react';
import {
  KeyboardSafeView,
  keyboardScrollProps,
} from '../../components/KeyboardSafeView';
import { Typography } from '../../theme';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Modal,
  TextInput,
} from 'react-native';
import { RecipeEditor } from './useRecipeEditor';
import { shared } from './cookingStyles';

/** Modal para crear o editar una receta. El estado vive en useRecipeEditor. */
export const RecipeEditorModal: React.FC<{ editor: RecipeEditor }> = ({
  editor,
}) => {
  return (
    <Modal
      visible={editor.isOpen}
      transparent
      animationType="slide"
      onRequestClose={() => editor.close()}
    >
      <KeyboardSafeView style={shared.modalBackdrop}>
        <View style={shared.modalCard}>
          <View style={shared.modalHeader}>
            <Text style={shared.modalHeaderTitle}>
              {editor.editingRecipe ? 'Editar Receta' : 'Crear Nueva Receta'}
            </Text>
            <TouchableOpacity
              onPress={() => editor.close()}
              style={shared.modalCloseButton}
            >
              <Text style={shared.modalCloseButtonText}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            {...keyboardScrollProps}
            style={shared.modalBody}
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.inputLabel}>Título de la Receta *</Text>
            <TextInput
              style={styles.modalTextInput}
              value={editor.formTitle}
              onChangeText={editor.setFormTitle}
              placeholder="Ej. Pollo al curry con arroz"
              placeholderTextColor="#6B7280"
            />

            <Text style={styles.inputLabel}>Subtítulo</Text>
            <TextInput
              style={styles.modalTextInput}
              value={editor.formSubtitle}
              onChangeText={editor.setFormSubtitle}
              placeholder="Ej. 2 personas · Fácil y sabroso"
              placeholderTextColor="#6B7280"
            />

            <View style={styles.formRowTwoCol}>
              <View style={{ flex: 1, marginRight: 8 }}>
                <Text style={styles.inputLabel}>Raciones</Text>
                <TextInput
                  style={styles.modalTextInput}
                  value={editor.formServings}
                  onChangeText={editor.setFormServings}
                  keyboardType="numeric"
                />
              </View>
              <View style={{ flex: 1, marginLeft: 8 }}>
                <Text style={styles.inputLabel}>Tiempo total (min)</Text>
                <TextInput
                  style={styles.modalTextInput}
                  value={editor.formTotalTime}
                  onChangeText={editor.setFormTotalTime}
                  keyboardType="numeric"
                />
              </View>
            </View>

            <Text style={styles.inputLabel}>Dificultad</Text>
            <View style={styles.difficultyPickerRow}>
              {(['Fácil', 'Media', 'Difícil'] as const).map(diff => (
                <TouchableOpacity
                  key={diff}
                  style={[
                    styles.difficultyChip,
                    editor.formDifficulty === diff &&
                      styles.difficultyChipSelected,
                  ]}
                  onPress={() => editor.setFormDifficulty(diff)}
                >
                  <Text
                    style={[
                      styles.difficultyChipText,
                      editor.formDifficulty === diff &&
                        styles.difficultyChipTextSelected,
                    ]}
                  >
                    {diff}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.inputLabel}>Descripción breve</Text>
            <TextInput
              style={[styles.modalTextInput, { height: 70 }]}
              value={editor.formDescription}
              onChangeText={editor.setFormDescription}
              multiline
              placeholder="Explicación apetecible del plato..."
              placeholderTextColor="#6B7280"
            />

            <Text style={[styles.inputLabel, { marginTop: 12 }]}>
              Ingredientes ({editor.formIngredients.length})
            </Text>
            {editor.formIngredients.map((ing, idx) => (
              <View key={`form-ing-${idx}`} style={styles.ingredientEditRow}>
                <TextInput
                  style={[styles.modalTextInput, { flex: 2, marginRight: 6 }]}
                  value={ing.name}
                  onChangeText={txt => {
                    const updated = [...editor.formIngredients];
                    updated[idx].name = txt;
                    editor.setFormIngredients(updated);
                  }}
                  placeholder="Nombre ingrediente"
                  placeholderTextColor="#6B7280"
                />
                <TextInput
                  style={[styles.modalTextInput, { flex: 1, marginRight: 6 }]}
                  value={String(ing.quantity)}
                  onChangeText={txt => {
                    const updated = [...editor.formIngredients];
                    updated[idx].quantity = parseFloat(txt) || 0;
                    editor.setFormIngredients(updated);
                  }}
                  keyboardType="numeric"
                  placeholder="Cant."
                  placeholderTextColor="#6B7280"
                />
                <TextInput
                  style={[styles.modalTextInput, { flex: 1 }]}
                  value={ing.unit}
                  onChangeText={txt => {
                    const updated = [...editor.formIngredients];
                    updated[idx].unit = txt;
                    editor.setFormIngredients(updated);
                  }}
                  placeholder="Unid."
                  placeholderTextColor="#6B7280"
                />
              </View>
            ))}

            <TouchableOpacity
              style={styles.addItemSmallButton}
              onPress={() => {
                editor.setFormIngredients([
                  ...editor.formIngredients,
                  { name: 'Nuevo ingrediente', quantity: 100, unit: 'g' },
                ]);
              }}
            >
              <Text style={styles.addItemSmallButtonText}>
                + Añadir ingrediente
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.modalSaveButton}
              onPress={editor.save}
              activeOpacity={0.85}
            >
              <Text style={styles.modalSaveButtonText}>
                {editor.editingRecipe ? 'Guardar Cambios' : 'Crear Receta'}
              </Text>
            </TouchableOpacity>

            <View style={{ height: 40 }} />
          </ScrollView>
        </View>
      </KeyboardSafeView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  inputLabel: {
    color: '#D1D5DB',
    fontSize: 13,
    fontWeight: '600',
    fontFamily: Typography.family,
    marginBottom: 6,
  },
  modalTextInput: {
    backgroundColor: '#27272A',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: Typography.family,
    marginBottom: 12,
  },
  formRowTwoCol: {
    flexDirection: 'row',
  },
  difficultyPickerRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  difficultyChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#27272A',
    alignItems: 'center',
  },
  difficultyChipSelected: {
    backgroundColor: '#162921',
    borderWidth: 1,
    borderColor: '#00E676',
  },
  difficultyChipText: {
    color: '#9CA3AF',
    fontSize: 13,
    fontWeight: '600',
  },
  difficultyChipTextSelected: {
    color: '#00E676',
  },
  ingredientEditRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  addItemSmallButton: {
    alignSelf: 'flex-start',
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: '#27272A',
    borderRadius: 8,
    marginBottom: 18,
  },
  addItemSmallButtonText: {
    color: '#60A5FA',
    fontSize: 12,
    fontWeight: '600',
  },
  modalSaveButton: {
    backgroundColor: '#00E676',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 6,
  },
  modalSaveButtonText: {
    color: '#000000',
    fontSize: 15,
    fontWeight: '800',
    fontFamily: Typography.family,
  },
});
