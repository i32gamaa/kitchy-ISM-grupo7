const { parseTree, analyze } = require('../scripts/ui-audit');

const node = (attrs: string, children = '') =>
  `<node ${attrs}>${children}</node>`;
const attrs = (o: Record<string, string>) =>
  Object.entries(o)
    .map(([k, v]) => `${k}="${v}"`)
    .join(' ');
const xml = (inner: string) =>
  `<?xml version='1.0'?><hierarchy rotation="1">${inner}</hierarchy>`;
const screen = { width: 2000, height: 1200, density: 2 };

const view = (
  bounds: string,
  extra: Record<string, string> = {},
  children = '',
) =>
  node(
    attrs({
      class: 'android.view.ViewGroup',
      text: '',
      'content-desc': '',
      clickable: 'false',
      scrollable: 'false',
      bounds,
      ...extra,
    }),
    children,
  );
const text = (bounds: string, t: string, extra: Record<string, string> = {}) =>
  node(
    attrs({
      class: 'android.widget.TextView',
      text: t,
      'content-desc': '',
      clickable: 'false',
      scrollable: 'false',
      bounds,
      ...extra,
    }),
  );

const run = (inner: string) => analyze(parseTree(xml(inner)), screen);
const types = (issues: any[]) => issues.map(i => i.type);

describe('herramienta ui-audit: detecta problemas medibles en la jerarquía de Android', () => {
  test('pantalla correcta: sin problemas', () => {
    const issues = run(
      view(
        '[0,0][2000,1200]',
        {},
        text('[40,40][600,120]', 'Cocinar') +
          view('[40,200][900,400]', { clickable: 'true' }),
      ),
    );
    expect(issues).toEqual([]);
  });

  test('OFFSCREEN: un elemento que se sale por la derecha de la pantalla', () => {
    const issues = run(
      view(
        '[0,0][2000,1200]',
        {},
        text('[1800,40][2300,120]', 'Texto muy largo fuera'),
      ),
    );
    expect(types(issues)).toContain('OFFSCREEN');
  });

  test('CLIPPED: botón más ancho que su tarjeta (el «Cocinar Manos Libres» cortado)', () => {
    const card = view(
      '[100,500][700,900]',
      {},
      view('[339,910][700,980]', { clickable: 'true' }, '') +
        text('[339,910][800,980]', 'Cocinar Manos Libres'),
    );
    const issues = run(view('[0,0][2000,1200]', {}, card));
    expect(types(issues)).toContain('CLIPPED');
  });

  test('SQUASHED: la cita aplastada en una columna de 1-3 letras', () => {
    const issues = run(
      view('[0,0][2000,1200]', {}, text('[1890,840][1930,960]', 'Juan')),
    );
    expect(types(issues)).toContain('SQUASHED');
  });

  test('un texto normal de varias líneas NO es aplastado', () => {
    const issues = run(
      view(
        '[0,0][2000,1200]',
        {},
        text(
          '[100,100][900,300]',
          'Una frase larga que ocupa varias líneas del párrafo',
        ),
      ),
    );
    expect(types(issues)).not.toContain('SQUASHED');
  });

  test('OVERLAP: dos botones pulsables encima uno de otro', () => {
    const issues = run(
      view(
        '[0,0][2000,1200]',
        {},
        view('[100,100][300,200]', { clickable: 'true' }) +
          view('[120,110][320,210]', { clickable: 'true' }),
      ),
    );
    expect(types(issues)).toContain('OVERLAP');
  });

  test('TINY_TOUCH: control pulsable menor de 40 dp', () => {
    const issues = run(
      view(
        '[0,0][2000,1200]',
        {},
        view('[100,100][150,150]', { clickable: 'true' }),
      ),
    ); // 25 dp con densidad 2
    expect(types(issues)).toContain('TINY_TOUCH');
  });

  test('los scroll horizontales (chips, carruseles) no cuentan como desbordamiento', () => {
    const scroller = node(
      attrs({
        class: 'android.widget.HorizontalScrollView',
        text: '',
        'content-desc': '',
        clickable: 'false',
        scrollable: 'true',
        bounds: '[0,300][2000,400]',
      }),
      text('[1800,320][2600,380]', 'Chip que continúa fuera'),
    );
    const issues = run(view('[0,0][2000,1200]', {}, scroller));
    expect(types(issues)).not.toContain('OFFSCREEN');
  });
});
