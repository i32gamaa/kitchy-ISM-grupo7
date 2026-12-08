/**
 * Comparación de ingredientes de receta con los alimentos de la despensa.
 *
 * Por qué no basta con `includes`: «pan» está dentro de «panceta», «leche» dentro de «lechuga» y «cola» dentro de
 * «Cola Cao». Aquí se compara por PALABRAS completas (con plural tolerado), sin acentos ni mayúsculas, y los
 * ingredientes llevan una lista de sinónimos («pollo» = pechuga, muslo…).
 */

/** Minúsculas, sin acentos ni signos: «Pechuga de Pollo (L)» → «pechuga de pollo l». */
export function normalizeText(value: string): string {
  return String(value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** ¿La palabra es el alias o su plural («huevo» / «huevos», «macarron» / «macarrones»)? */
function wordMatches(word: string, alias: string): boolean {
  return word === alias || word === `${alias}s` || word === `${alias}es`;
}

/** ¿Alguno de los sinónimos aparece como palabra (o frase) completa en el nombre? */
export function nameMatchesAny(name: string, aliases: string[]): boolean {
  const normalized = normalizeText(name);
  if (!normalized) return false;
  const words = normalized.split(' ');
  return aliases.some(raw => {
    const alias = normalizeText(raw);
    if (!alias) return false;
    if (alias.includes(' ')) return ` ${normalized} `.includes(` ${alias} `);
    return words.some(w => wordMatches(w, alias));
  });
}

export type UnitFamily = 'mass' | 'volume' | 'count' | 'other';

export interface BaseQuantity {
  value: number;
  family: UnitFamily;
}

/**
 * Lleva cantidad+unidad a una base común (gramos, mililitros o unidades) para poder compararlas.
 * Acepta formatos de la despensa como «1L» o «1.5 kg» en el campo unidad (entonces la cantidad multiplica).
 */
export function toBaseQuantity(quantity: number, rawUnit?: string): BaseQuantity {
  const q = Number(quantity);
  const qty = Number.isFinite(q) ? q : 0;
  const unit = String(rawUnit ?? '').trim().toLowerCase().replace(',', '.');

  const packed = /^(\d+(?:\.\d+)?)\s*(kg|g|gr|l|ml|cl)$/.exec(unit);
  if (packed) {
    const inner = toBaseQuantity(Number(packed[1]), packed[2]);
    return { value: inner.value * qty, family: inner.family };
  }

  switch (unit) {
    case 'g':
    case 'gr':
    case 'gramo':
    case 'gramos':
      return { value: qty, family: 'mass' };
    case 'kg':
    case 'kilo':
    case 'kilos':
      return { value: qty * 1000, family: 'mass' };
    case 'ml':
      return { value: qty, family: 'volume' };
    case 'cl':
      return { value: qty * 10, family: 'volume' };
    case 'l':
    case 'litro':
    case 'litros':
      return { value: qty * 1000, family: 'volume' };
    case '':
    case 'ud':
    case 'ud.':
    case 'u':
    case 'unidad':
    case 'unidades':
    case 'lata':
    case 'latas':
    case 'paquete':
    case 'paquetes':
      return { value: qty, family: 'count' };
    default:
      // «diente», «cucharada»…: no se puede comparar con lo que hay en la despensa
      return { value: qty, family: 'other' };
  }
}

const IGNORED_WORDS = new Set([
  'del', 'con', 'sin', 'para', 'las', 'los', 'hacendado', 'mercadona', 'carrefour', 'dia', 'lidl', 'eroski',
  'alcampo', 'aldi', 'pascual', 'danone', 'nestle', 'fresco', 'fresca', 'natural', 'entero', 'entera', 'casero',
  'casera', 'extra',
]);

// Básicos que se dan por supuestos en casa: no se marcan como faltantes ni se proponen para comprar
const STAPLE_WORDS = new Set([
  'sal', 'pimienta', 'aceite', 'agua', 'azucar', 'harina', 'oregano', 'perejil', 'pimenton', 'comino', 'vinagre',
  'especias', 'laurel', 'canela', 'oliva', 'virgen', 'girasol', 'gruesa', 'fina', 'negra', 'molida',
]);

/** Palabras significativas de un nombre (sin artículos, marcas ni calificativos). */
export function nameWords(value: string): string[] {
  return normalizeText(value)
    .split(' ')
    .filter(w => w.length >= 3 && !IGNORED_WORDS.has(w));
}

/** ¿Dos nombres comparten alguna palabra significativa? («Pollo» ~ «Pechuga de pollo», «Huevos L» ~ «Huevos») */
export function namesOverlap(a: string, b: string): boolean {
  const wa = nameWords(a);
  const wb = nameWords(b);
  return wa.some(x => wb.some(y => wordMatches(x, y) || wordMatches(y, x)));
}

export function isStaple(name: string): boolean {
  const words = nameWords(name);
  return words.length > 0 && words.every(w => STAPLE_WORDS.has(w));
}
