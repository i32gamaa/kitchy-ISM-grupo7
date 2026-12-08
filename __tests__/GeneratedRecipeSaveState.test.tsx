import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { GeneratedOptionsModal } from '../src/screens/cooking/GeneratedOptionsModal';

const recipe = (title: string): any => ({
  id: `r-${title}`, title, description: 'd', steps: [], servings: 2, totalTimeMinutes: 10, difficulty: 'Fácil',
  caloriesKcal: 300, sourceType: 'AI_GENERATED', source: 'x', canCookWithCurrentStock: true,
  ingredients: [{ name: 'Huevos', quantity: 2, unit: 'ud', status: 'Disponible' }],
});

const texts = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root.findAllByType('Text' as any).map(t => [t.props.children].flat().join(''));

describe('Recetas generadas: botón Guardar / Guardado', () => {
  it('muestra «Guardar» y pasa a «✓ Guardado» cuando la receta ya está en el recetario', () => {
    const saved = new Set<string>();
    const onSave = jest.fn((r: any) => saved.add(r.id));
    const options = [recipe('Tortilla'), recipe('Revuelto')];

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    const render = () =>
      ReactTestRenderer.create(
        <GeneratedOptionsModal
          visible
          onClose={() => {}}
          options={options}
          onCookNow={() => {}}
          onSave={onSave}
          isSaved={r => saved.has(r.id)}
        />,
      );
    ReactTestRenderer.act(() => {
      renderer = render();
    });
    expect(texts(renderer).filter(t => t === 'Guardar')).toHaveLength(2);
    expect(texts(renderer).filter(t => t === '✓ Guardado')).toHaveLength(0);

    const btn = renderer.root.findAll(n => n.props?.testID === 'btn-save-generated-0' && typeof n.props.onPress === 'function')[0];
    ReactTestRenderer.act(() => btn.props.onPress());
    expect(onSave).toHaveBeenCalledTimes(1);

    ReactTestRenderer.act(() => renderer.unmount());
    ReactTestRenderer.act(() => {
      renderer = render();
    });
    expect(texts(renderer).filter(t => t === '✓ Guardado')).toHaveLength(1);
    expect(texts(renderer).filter(t => t === 'Guardar')).toHaveLength(1);
    ReactTestRenderer.act(() => renderer.unmount());
  });
});
