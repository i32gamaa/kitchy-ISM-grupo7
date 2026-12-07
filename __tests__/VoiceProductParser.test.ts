import {
  parsePantryDictation,
  parseShoppingDictation,
  parseSpokenDate,
  toDetectedProduct,
  VOICE_MAX_PRODUCTS,
} from '../src/utils/voiceProductParser';

// Miércoles 9 de diciembre de 2026
const NOW = new Date(2026, 11, 9, 10, 0, 0);
const ymd = (d?: Date) => (d ? `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}` : undefined);
const brief = (text: string) =>
  parsePantryDictation(text, NOW).map(p => `${p.quantity} ${p.unit} ${p.name}`);

describe('parsePantryDictation: cantidades y unidades', () => {
  it('sin cantidad: 1 unidad', () => {
    expect(brief('añade leche')).toEqual(['1 ud Leche']);
  });
  it('litros, kilos y gramos', () => {
    expect(brief('añade dos litros de leche')).toEqual(['2 l Leche']);
    expect(brief('añade un kilo de tomates')).toEqual(['1 kg Tomates']);
    expect(brief('500 gramos de arroz')).toEqual(['500 g Arroz']);
    expect(brief('250 g de jamón')).toEqual(['250 g Jamón']);
    expect(brief('33 ml de licor')).toEqual(['33 ml Licor']);
  });
  it('medios, cuartos y «y medio»', () => {
    expect(brief('medio kilo de pollo')).toEqual(['0.5 kg Pollo']);
    expect(brief('medio litro de nata')).toEqual(['0.5 l Nata']);
    expect(brief('kilo y medio de manzanas')).toEqual(['1.5 kg Manzanas']);
    expect(brief('dos litros y medio de agua')).toEqual(['2.5 l Agua']);
    expect(brief('un cuarto de kilo de queso')).toEqual(['0.25 kg Queso']);
    expect(brief('medio melón')).toEqual(['0.5 ud Melón']);
  });
  it('docenas', () => {
    expect(brief('una docena de huevos')).toEqual(['12 ud Huevos']);
    expect(brief('media docena de huevos')).toEqual(['6 ud Huevos']);
    expect(brief('dos docenas de huevos')).toEqual(['24 ud Huevos']);
  });
  it('envases y números sueltos cuentan como unidades', () => {
    expect(brief('dos paquetes de arroz')).toEqual(['2 ud Arroz']);
    expect(brief('una barra de pan')).toEqual(['1 ud Pan']);
    expect(brief('tres manzanas')).toEqual(['3 ud Manzanas']);
    expect(brief('6 yogures')).toEqual(['6 ud Yogures']);
  });
  it('decimales con coma', () => {
    expect(brief('1,5 kilos de patatas')).toEqual(['1.5 kg Patatas']);
  });
  it('no confunde nombres que empiezan como una unidad', () => {
    expect(brief('2 limones')).toEqual(['2 ud Limones']);
    expect(brief('2 gambas')).toEqual(['2 ud Gambas']);
    expect(brief('3 granadas')).toEqual(['3 ud Granadas']);
  });
});

describe('parsePantryDictation: varios productos', () => {
  it('separa por comas, «y» y «más»', () => {
    expect(brief('añade huevos, leche y pan')).toEqual(['1 ud Huevos', '1 ud Leche', '1 ud Pan']);
    expect(brief('añade arroz más lentejas')).toEqual(['1 ud Arroz', '1 ud Lentejas']);
  });
  it('frase completa con cantidades distintas', () => {
    expect(brief('Añade dos litros de leche, una docena de huevos y medio kilo de pollo.')).toEqual([
      '2 l Leche',
      '12 ud Huevos',
      '0.5 kg Pollo',
    ]);
  });
  it('quita la orden y el destino', () => {
    expect(brief('por favor añádeme leche a la despensa')).toEqual(['1 ud Leche']);
    expect(brief('pon pan en la lista de la compra')).toEqual(['1 ud Pan']);
    expect(brief('leche')).toEqual(['1 ud Leche']);
  });
  it('quita artículos del nombre', () => {
    expect(brief('añade el pan y la leche')).toEqual(['1 ud Pan', '1 ud Leche']);
  });
  it('texto vacío o ruido no produce productos', () => {
    expect(brief('')).toEqual([]);
    expect(brief('   ')).toEqual([]);
    expect(brief('añade')).toEqual([]);
    expect(brief('3')).toEqual([]);
  });
  it('limita el número de productos', () => {
    const many = Array.from({ length: 40 }, (_, i) => `producto${i}`).join(', ');
    expect(parsePantryDictation(many, NOW)).toHaveLength(VOICE_MAX_PRODUCTS);
  });
});

describe('frases SIN comas (así las entrega el reconocedor de Android)', () => {
  it('la frase real de la prueba en la tablet', () => {
    expect(brief('añade dos litros de leche una docena de huevos y medio kilo de pollo')).toEqual([
      '2 l Leche',
      '12 ud Huevos',
      '0.5 kg Pollo',
    ]);
  });
  it('separa donde empieza cada cantidad', () => {
    expect(brief('añade un kilo de tomates dos paquetes de arroz media docena de huevos')).toEqual([
      '1 kg Tomates',
      '2 ud Arroz',
      '6 ud Huevos',
    ]);
    expect(brief('tres manzanas dos peras')).toEqual(['3 ud Manzanas', '2 ud Peras']);
    expect(brief('leche una barra de pan')).toEqual(['1 ud Leche', '1 ud Pan']);
    expect(brief('queso un cuarto de kilo de jamón')).toEqual(['1 ud Queso', '0.25 kg Jamón']);
  });
  it('no parte nombres ni fechas que llevan números', () => {
    expect(brief('pan de dos kilos')).toEqual(['1 ud Pan de dos kilos']);
    expect(brief('leche que caduca en tres días')).toEqual(['1 ud Leche']);
  });
  it('un producto tras una fecha de caducidad es otro producto', () => {
    const r = parsePantryDictation('leche que caduca el viernes huevos que caducan mañana pan', NOW);
    expect(r.map(p => p.name)).toEqual(['Leche', 'Huevos', 'Pan']);
    expect(ymd(r[0].expiration)).toBe('2026-12-11');
    expect(ymd(r[1].expiration)).toBe('2026-12-10');
    expect(r[2].expiration).toBeUndefined();
    const d = parsePantryDictation('yogures que caducan el 15 de diciembre leche', NOW);
    expect(d.map(p => p.name)).toEqual(['Yogures', 'Leche']);
    expect(ymd(d[0].expiration)).toBe('2026-12-15');
  });
  it('lista de la compra sin comas', () => {
    expect(parseShoppingDictation('añade huevos leche dos paquetes de arroz')).toEqual(['Huevos', 'Leche', 'Arroz']);
  });
});

describe('frases sin comas ni cantidades (alimentos seguidos)', () => {
  it('la frase de la prueba: leche, patatas fritas y Cola Cao', () => {
    expect(brief('añádeme leche patatas fritas y Cola Cao')).toEqual([
      '1 ud Leche',
      '1 ud Patatas fritas',
      '1 ud Cola cao',
    ]);
  });
  it('huevos leche y pan', () => {
    expect(brief('huevos leche y pan')).toEqual(['1 ud Huevos', '1 ud Leche', '1 ud Pan']);
    expect(parseShoppingDictation('Añade huevos leche pan')).toEqual(['Huevos', 'Leche', 'Pan']);
  });
  it('no parte nombres compuestos con «de» o «con»', () => {
    expect(brief('pan de molde leche')).toEqual(['1 ud Pan de molde', '1 ud Leche']);
    expect(brief('arroz con leche')).toEqual(['1 ud Arroz con leche']);
    expect(brief('leche de almendras')).toEqual(['1 ud Leche de almendras']);
  });
  it('combina cantidades y alimentos seguidos', () => {
    expect(brief('dos litros de leche pan')).toEqual(['2 l Leche', '1 ud Pan']);
    expect(brief('un kilo de tomates queso rallado')).toEqual(['1 kg Tomates', '1 ud Queso rallado']);
  });
  it('un calificador no abre producto nuevo', () => {
    expect(brief('leche entera yogur natural')).toEqual(['1 ud Leche entera', '1 ud Yogur natural']);
  });
});

describe('caducidad dictada', () => {
  it('mañana, hoy y pasado mañana', () => {
    expect(ymd(parseSpokenDate('mañana', NOW))).toBe('2026-12-10');
    expect(ymd(parseSpokenDate('hoy', NOW))).toBe('2026-12-9');
    expect(ymd(parseSpokenDate('pasado mañana', NOW))).toBe('2026-12-11');
  });
  it('en N días / semanas', () => {
    expect(ymd(parseSpokenDate('en 3 días', NOW))).toBe('2026-12-12');
    expect(ymd(parseSpokenDate('en una semana', NOW))).toBe('2026-12-16');
    expect(ymd(parseSpokenDate('dentro de dos semanas', NOW))).toBe('2026-12-23');
  });
  it('día de la semana: la próxima vez que llegue', () => {
    expect(ymd(parseSpokenDate('el viernes', NOW))).toBe('2026-12-11');
    expect(ymd(parseSpokenDate('el miércoles', NOW))).toBe('2026-12-16'); // hoy es miércoles: el siguiente
    expect(ymd(parseSpokenDate('el lunes', NOW))).toBe('2026-12-14');
  });
  it('fecha concreta, con salto de año si ya pasó', () => {
    expect(ymd(parseSpokenDate('el 15 de diciembre', NOW))).toBe('2026-12-15');
    expect(ymd(parseSpokenDate('el 3 de enero', NOW))).toBe('2027-1-3');
    expect(ymd(parseSpokenDate('el 31 de febrero', NOW))).toBeUndefined();
  });
  it('frase no reconocida: sin fecha', () => {
    expect(parseSpokenDate('cuando me acuerde', NOW)).toBeUndefined();
  });
  it('se asocia al producto que la dice, sin ensuciar el nombre', () => {
    const [leche, pan] = parsePantryDictation('leche que caduca el viernes y pan', NOW);
    expect(leche.name).toBe('Leche');
    expect(ymd(leche.expiration)).toBe('2026-12-11');
    expect(pan.expiration).toBeUndefined();

    const [pollo] = parsePantryDictation('medio kilo de pollo que caduca mañana', NOW);
    expect(pollo.quantity).toBe(0.5);
    expect(pollo.name).toBe('Pollo');
    expect(ymd(pollo.expiration)).toBe('2026-12-10');
  });
  it('una fecha ininteligible no rompe el producto', () => {
    const [p] = parsePantryDictation('queso que caduca cuando sea', NOW);
    expect(p.name).toBe('Queso');
    expect(p.expiration).toBeUndefined();
  });
});

describe('parseShoppingDictation', () => {
  it('solo nombres, sin cantidades', () => {
    expect(parseShoppingDictation('Añade huevos, leche y pan')).toEqual(['Huevos', 'Leche', 'Pan']);
    expect(parseShoppingDictation('añade dos litros de leche y una barra de pan')).toEqual(['Leche', 'Pan']);
  });
  it('sin duplicados', () => {
    expect(parseShoppingDictation('leche, Leche y pan')).toEqual(['Leche', 'Pan']);
  });
});

describe('toDetectedProduct', () => {
  it('deja la caducidad sin fijar si no se dictó', () => {
    const d = toDetectedProduct({ name: 'Leche', quantity: 2, unit: 'l' });
    expect(d.estimatedExpiration).toBeUndefined();
    expect(d.quantity).toBe(2);
    expect(d.unit).toBe('l');
    expect(d.category).toBeTruthy();
  });
  it('conserva la caducidad dictada', () => {
    const date = new Date(2026, 11, 11, 12);
    expect(toDetectedProduct({ name: 'Leche', quantity: 1, unit: 'ud', expiration: date }).estimatedExpiration).toBe(
      date.toISOString(),
    );
  });
});
