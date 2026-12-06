import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { CookingHeader } from '../src/screens/cooking/CookingHeader';

/**
 * En móviles estrechos el selector de raciones se salía de la pantalla y los filtros quedaban cortados y sin poder
 * deslizarse (lista horizontal dentro del paginador de pestañas). Los filtros deben ir en una fila que ajusta línea,
 * sin ScrollView horizontal, y el título debe poder encogerse.
 */
describe('CookingHeader en pantallas estrechas', () => {
  const render = () => {
    let renderer: any;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <CookingHeader
          targetPersons={1}
          isGenerating={false}
          activeFilter="all"
          onChangeServings={jest.fn()}
          onChangeFilter={jest.fn()}
          onOpenAssistant={jest.fn()}
          onOpenCreate={jest.fn()}
        />,
      );
    });
    return renderer.root;
  };

  const flat = (style: any): any => Object.assign({}, ...[].concat(style).flat(Infinity).filter(Boolean));

  it('los filtros no están en un ScrollView horizontal y ajustan línea', () => {
    const root = render();
    expect(root.findAllByType('RCTScrollView')).toHaveLength(0);
    const pills = root.findByProps({ testID: 'recipe-filter-pills' });
    expect(flat(pills.props.style).flexWrap).toBe('wrap');
  });

  it('muestra las cinco opciones de filtro', () => {
    const texts = render()
      .findAllByType('Text')
      .map((t: any) => String(t.props.children));
    ['Todas', 'Con lo que tengo', 'Aprovechar Urgentes', 'Favoritas', 'Rápidas (<20m)'].forEach(label =>
      expect(texts).toContain(label),
    );
  });
});
