import { parseOcrBlocksToProducts } from '../src/utils/receiptOcrParser';
import { normalizeOcrDecimals, normalizeOcrLetters, parseReceiptLine } from '../src/utils/sanitizer';
import { formatPantryQuantity } from '../src/utils/quantityFormatter';

/** Fallos reales vistos con el OCR de ML Kit sobre un ticket fotografiado con la tablet (16-dic-2026). */
describe('Ticket: defectos habituales del OCR', () => {
  it('recompone precios con el decimal partido («0, 89»)', () => {
    expect(normalizeOcrDecimals('2 LECHE ENTERA 1L 0, 89 1, 78')).toBe('2 LECHE ENTERA 1L 0,89 1,78');
    expect(normalizeOcrDecimals('PAN 1 ,35')).toBe('PAN 1,35');
    expect(normalizeOcrDecimals('FECHA 16/12/2026 18:42')).toBe('FECHA 16/12/2026 18:42');
  });

  it('la leche con el precio partido ya no lleva el precio en el nombre', () => {
    const p = parseReceiptLine('2 LECHE ENTERA 1L 0, 89 1, 78');
    expect(p?.name).toBe('Leche Entera');
    expect(p?.quantity).toBe(2);
    expect(p?.totalPrice).toBe(1.78);
  });

  it('una docena de huevos se guarda como 12 unidades y sin el 12 en el nombre', () => {
    const p = parseReceiptLine('1 12 HUEVOS GRANDES 2,35');
    expect(p?.name).toBe('Huevos Grandes');
    expect(p?.quantity).toBe(12);
    expect(formatPantryQuantity(p!.quantity, p!.unit, p!.name)).toBe('12 ud.');
  });

  it('un pack de 4 yogures se guarda como 4 unidades', () => {
    const p = parseReceiptLine('1 YOGUR NATURAL 4 UD 1,10');
    expect(p?.name).toBe('Yogur Natural');
    expect(formatPantryQuantity(p!.quantity, p!.unit, p!.name)).toBe('4 ud.');
  });

  it('dos packs multiplican las unidades', () => {
    const p = parseReceiptLine('2 YOGUR NATURAL 4 UD 1,10 2,20');
    expect(p?.quantity).toBe(8);
  });

  it('sin tamaño de envase en el ticket no se inventa la cantidad', () => {
    const p = parseReceiptLine('1 YOGUR NATURAL 1,10');
    expect(p?.quantity).toBe(1);
  });

  it('«ESPAGUE TIS» partido por el OCR se reconoce como pasta', () => {
    const p = parseReceiptLine('1 ESPAGUE TIS 500G 0,89');
    expect(p?.name).toBe('Espaguetis');
    expect(p?.category).toBe('Despensa y Conservas');
  });

  it('formato de dos líneas: también aplica el tamaño del envase', () => {
    const r = parseOcrBlocksToProducts({ text: '12 HUEVOS GRANDES\n2,35' });
    expect(r.products[0].quantity).toBe(12);
    expect(r.products[0].name).toBe('Huevos Grandes');
  });

  it('los decimales partidos también se arreglan en el formato de dos líneas', () => {
    const r = parseOcrBlocksToProducts({ text: 'QUESO RALLADO\n1, 85' });
    expect(r.products[0]?.totalPrice).toBe(1.85);
  });
});

describe('Ticket: letras y cifras que el OCR confunde (ticket fotografiado, 16-dic-2026)', () => {
  it('la O leída como cero se corrige en las palabras', () => {
    expect(normalizeOcrLetters('1 QUES0 RALLADO')).toBe('1 QUESO RALLADO');
    expect(normalizeOcrLetters('1 ARR0Z LARGO 1KG')).toBe('1 ARROZ LARGO 1KG');
  });

  it('no toca cantidades, medidas ni fechas', () => {
    expect(normalizeOcrLetters('1 ESPAGUETIS 500G')).toBe('1 ESPAGUETIS 500G');
    expect(normalizeOcrLetters('16/12/2026 10:05 OP: 8453 21')).toBe('16/12/2026 10:05 OP: 8453 21');
  });

  it('queso rallado y arroz con la O mal leída se reconocen con su categoría', () => {
    expect(parseReceiptLine('1 QUES0 RALLADO 1,85')?.category).toBe('Lácteos y Huevos');
    const arroz = parseReceiptLine('1 ARR0Z LARGO 1KG 1,29');
    expect(arroz?.category).toBe('Despensa y Conservas');
    expect(arroz?.unit).toBe('1kg');
  });

  it('un precio sin el cero inicial («,89») se lee como 0,89', () => {
    expect(normalizeOcrDecimals('1 ESPAGUETIS 500G ,89')).toBe('1 ESPAGUETIS 500G 0,89');
    const p = parseReceiptLine('1 ESPAGUETIS 500G ,89');
    expect(p?.name).toBe('Espaguetis');
    expect(formatPantryQuantity(p!.quantity, p!.unit, p!.name)).toBe('500 g');
  });

  it('el jamón cocido en lonchas es un paquete, no 500 g', () => {
    const p = parseReceiptLine('1 JAMON COCIDO LONCHAS 2,15');
    expect(formatPantryQuantity(p!.quantity, p!.unit, p!.name)).toBe('1 ud.');
  });

  it('la carne fresca sigue con 500 g por defecto', () => {
    const p = parseReceiptLine('1 PECHUGA POLLO 4,20');
    expect(p?.unit).toBe('500 g');
  });
});

describe('Ticket completo con las lecturas reales del OCR (nombres e importes en bloques separados)', () => {
  const L = (text: string, top: number, left: number) => ({ text, frame: { top, left } });
  const names = [
    '2 LECHE ENTERA 1L', '1 PAN DE MOLDE INTEGRAL', '1 12 HUEVOS GRANDES', '1 YOGUR NATURAL 4 UD',
    '1 QUES0 RALLADO', '1 ARR0Z LARGO 1KG', '2 TOMATE FRITO', '1 ESPAGUETIS 500G', '1 JAMON COCIDO LONCHAS',
  ];
  const unit = ['0, 89', '', '', '', '', '', '0,95', ',89', ''];
  const total = ['1,78', '1,35', '2, 35', '1, 10', '1, 85', '1, 29', '1,90', '', '2,15'];
  const lines: any[] = [];
  names.forEach((n, i) => lines.push(L(n, 400 + i * 50, 40)));
  unit.forEach((u, i) => u && lines.push(L(u, 402 + i * 50, 460)));
  total.forEach((t, i) => t && lines.push(L(t, 401 + i * 50, 650)));
  lines.push(L('TOTAL', 900, 40), L('14, 66', 902, 640), L('GRACIAS POR SU VISITA', 1000, 190));

  it('detecta los 9 productos con nombre, cantidad y unidad correctos', () => {
    const { products } = parseOcrBlocksToProducts({ blocks: [{ lines }] });
    const fmt = products.map(p => `${p.name} | ${formatPantryQuantity(p.quantity, p.unit, p.name)} | ${p.category}`);
    expect(products).toHaveLength(9);
    expect(fmt).toEqual([
      'Leche Entera | 2x1L | Lácteos y Huevos',
      'Pan De Molde Integral | 1 ud. | Despensa y Conservas',
      'Huevos Grandes | 12 ud. | Lácteos y Huevos',
      'Yogur Natural | 4 ud. | Lácteos y Huevos',
      'Queso Rallado | 1 ud. | Lácteos y Huevos',
      'Arroz Largo | 1 kg | Despensa y Conservas',
      'Tomate Frito | 2 ud. | Despensa y Conservas',
      'Espaguetis | 500 g | Despensa y Conservas',
      'Jamon Cocido Lonchas | 1 ud. | Carne',
    ]);
  });
});

describe('Ticket con columnas «Descripción | Cantidad | Pvp | Importe» y decimal con apóstrofo', () => {
  it('lee el apóstrofo como coma decimal', () => {
    expect(normalizeOcrDecimals('4\'92')).toBe('4,92');
    expect(normalizeOcrDecimals('0’99')).toBe('0,99');
  });

  it('cantidad en su columna: 2 latas de atún', () => {
    const p = parseReceiptLine("Atún en aceite de girasol ALTEZA vu 2 2'15 4'30");
    expect(p?.quantity).toBe(2);
    expect(p?.unitPrice).toBe(2.15);
    expect(p?.totalPrice).toBe(4.3);
    expect(p?.category).toBe('Pescado');
  });

  it('una unidad con el número del nombre pegado («lata 3») no se confunde con la cantidad', () => {
    const p = parseReceiptLine("Champiñones laminados ALTEZA lata 3 1 1'54 1'54");
    expect(p?.quantity).toBe(1);
    expect(p?.name.toLowerCase()).toContain('champiñones');
  });

  it('«6 ud.» al principio de la descripción son 6 unidades de leche', () => {
    const p = parseReceiptLine("6 ud. Leche semidesnatada LA VAQUER 1 4'92 4'92");
    expect(p?.name).toBe('Leche Semidesnatada La Vaquer');
    expect(formatPantryQuantity(p!.quantity, p!.unit, p!.name)).toBe('6x1L');
    expect(p?.totalPrice).toBe(4.92);
  });

  it('el «1» leído como «!» sigue siendo una unidad', () => {
    const p = parseReceiptLine("Zanahoria rallada SABORALSA 180 g ! 0'85 0'85");
    expect(p?.quantity).toBe(1);
    expect(p?.category).toBe('Frutas y Verduras');
  });

  it('descarta productos que no son comida', () => {
    expect(parseReceiptLine("Gamuza atrapa polvo GAMEX 50 ud 1 2'36 2'36")).toBeNull();
    expect(parseReceiptLine("Limpiador gel wc SELEX pino 1 L 1 1'14 1'14")).toBeNull();
  });

  it('las cabeceras y los totales no se cuelan como productos', () => {
    for (const l of ['Tienda 5-957076920 Deza Calidad, S.A.', 'Caja 05-002002', 'Total 25\'86', 'Pagado con tarjeta 25\'86', 'Tipo Base Iva', '4% 9\'97 0\'40', 'Descripcion Cantidad Pvp Importe']) {
      expect(parseReceiptLine(l)).toBeNull();
    }
  });

  it('con la foto algo torcida, el nombre y su precio siguen en la misma fila', () => {
    const L = (text: string, top: number, left: number) => ({ text, frame: { top, left, height: 50 } });
    const { products } = parseOcrBlocksToProducts({
      blocks: [{ lines: [L('Kéfir natural ALTEZA sabor suave 50', 400, 40), L('1', 418, 820), L("1'09", 424, 930), L("1'09", 430, 1060)] }],
    });
    expect(products).toHaveLength(1);
    expect(products[0].totalPrice).toBe(1.09);
  });
});

describe('Nombres de ticket: errata de OCR, palabras partidas y restos cortados', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { cleanOcrProductName } = require('../src/utils/sanitizer');
  it.each([
    ['Leche senidesnatada LA VAQUER', 'Leche semidesnatada LA VAQUER'],
    ['Atún en 8ceite de girasol ALTEZA vu', 'Atún en aceite de girasol ALTEZA'],
    ['Chanpiñones laninados ALTEZA lata 3', 'Champiñones laminados ALTEZA lata'],
    ['Salchichas Frankfur t ALTEZA 3x165 g', 'Salchichas Frankfurt ALTEZA 3x165 g'],
    ['Zanahor ia rallada SABORAL SA 180 g', 'Zanahoria rallada SABORALSA 180 g'],
    ['Queso de untar ALTEZA cl6sico 200g', 'Queso de untar ALTEZA clásico 200g'],
    ['Queso rallado en polvo ALTEZA espec', 'Queso rallado en polvo ALTEZA especial'],
    ['Atün en aceite de girasol ALTEZA', 'Atún en aceite de girasol ALTEZA'],
    ['Champiñones laminados ALTEZA 1ata', 'Champiñones laminados ALTEZA lata'],
    ['Pingüino de chocolate', 'Pingüino de chocolate'],
    ['Pure de patatas VE NATURAL 230 g', 'Puré de patatas VE NATURAL 230 g'],
    ['Pollo asado', 'Pollo asado'],
  ])('%s', (input, expected) => {
    expect(cleanOcrProductName(input)).toBe(expected);
  });
});

describe('Champiñones en lata', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { categorizeProduct } = require('../src/utils/sanitizer');
  it('son conserva (despensa), no verdura fresca', () => {
    expect(categorizeProduct('Champiñones laminados ALTEZA lata').category).toBe('Despensa y Conservas');
    expect(categorizeProduct('Puré de patatas VE NATURAL 230 g').category).toBe('Despensa y Conservas');
    expect(categorizeProduct('Champiñones frescos 300 g').category).toBe('Frutas y Verduras');
  });
});

describe('El peso del envase no se repite en el nombre (ya sale como cantidad)', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { categorizeProduct } = require('../src/utils/sanitizer');
  it.each([
    ['Gnocchi de patata RIKISSSIMO 500 g', 'Gnocchi De Patata Rikisssimo', '500 g'],
    ['Rulo de queso de cabra ALTEZA 180 g', 'Rulo De Queso De Cabra Alteza', '180 g'],
    ['Salchichas Frankfurt ALTEZA 3x165 g', 'Salchichas Frankfurt Alteza', '495 g'],
    ['Queso de untar ALTEZA clásico 200g', 'Queso De Untar Alteza Clásico', '200g'],
  ])('%s', (raw, name, unit) => {
    const r = categorizeProduct(raw);
    expect(r.name).toBe(name);
    expect(r.unit).toBe(unit);
  });
});
