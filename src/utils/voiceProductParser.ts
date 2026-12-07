import { DetectedProduct } from '../types';
import { categorizeProduct } from './sanitizer';
import { getProductImageUrl } from './receiptOcrParser';

/**
 * Interpreta en local (sin servidor ni IA externa) lo que el usuario dicta: «añade dos litros de leche y medio kilo de
 * pollo que caduca el viernes». Es una función pura: mismo texto, mismo resultado, y se prueba con frases reales.
 * El reconocedor de voz puede equivocarse, por eso el resultado SIEMPRE se muestra al usuario para confirmarlo.
 */

export interface ParsedVoiceProduct {
  name: string;
  quantity: number;
  unit: string;
  /** Solo si el usuario dijo una fecha; si no, se estima por categoría al guardar. */
  expiration?: Date;
  /** true si el usuario dijo una cantidad o unidad («dos litros», «medio kilo»). */
  explicitQuantity?: boolean;
}

/** Tope de productos por dictado: una frase más larga casi seguro es ruido del reconocedor. */
export const VOICE_MAX_PRODUCTS = 15;

const NUMBER_WORDS: Record<string, number> = {
  un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9,
  diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, dieciséis: 16,
  diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, treinta: 30,
};
const NUM = `(\\d+(?:\\.\\d+)?|${Object.keys(NUMBER_WORDS).join('|')})`;

const toNumber = (token: string): number =>
  /^\d/.test(token) ? parseFloat(token) : NUMBER_WORDS[token] ?? 1;

const WEEKDAYS: Record<string, number> = {
  domingo: 0, lunes: 1, martes: 2, miercoles: 3, miércoles: 3, jueves: 4, viernes: 5, sabado: 6, sábado: 6,
};
const MONTHS: Record<string, number> = {
  enero: 0, febrero: 1, marzo: 2, abril: 3, mayo: 4, junio: 5, julio: 6, agosto: 7,
  septiembre: 8, setiembre: 8, octubre: 9, noviembre: 10, diciembre: 11,
};

const atNoon = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0);
const addDays = (base: Date, days: number) => {
  const d = atNoon(base);
  d.setDate(d.getDate() + days);
  return d;
};

/** Convierte una expresión de fecha dicha en voz en una fecha. undefined si no se entiende. */
export function parseSpokenDate(phrase: string, now: Date = new Date()): Date | undefined {
  const p = phrase.toLowerCase().trim();
  if (!p) return undefined;

  if (/^pasado\s+ma[ñn]ana/.test(p)) return addDays(now, 2);
  if (/^ma[ñn]ana/.test(p)) return addDays(now, 1);
  if (/^hoy/.test(p)) return addDays(now, 0);
  if (/(?:semana\s+que\s+viene|pr[oó]xima\s+semana)/.test(p)) return addDays(now, 7);
  if (/(?:mes\s+que\s+viene|pr[oó]ximo\s+mes)/.test(p)) return addDays(now, 30);

  const relative = new RegExp(`^(?:en|dentro\\s+de)\\s+${NUM}\\s+(d[ií]as?|semanas?|mes(?:es)?)`).exec(p);
  if (relative) {
    const n = toNumber(relative[1]);
    const unit = relative[2];
    const days = unit.startsWith('d') ? n : unit.startsWith('s') ? n * 7 : n * 30;
    return addDays(now, days);
  }

  const weekday = /^(?:el\s+)?(lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)/.exec(p);
  if (weekday) {
    const target = WEEKDAYS[weekday[1]];
    let diff = (target - now.getDay() + 7) % 7;
    if (diff === 0) diff = 7; // «el lunes» dicho un lunes es el siguiente
    return addDays(now, diff);
  }

  const monthNames = Object.keys(MONTHS).join('|');
  const dated = new RegExp(`^(?:el\\s+)?(?:d[ií]a\\s+)?(\\d{1,2})\\s+de\\s+(${monthNames})`).exec(p);
  if (dated) {
    const day = parseInt(dated[1], 10);
    const month = MONTHS[dated[2]];
    let candidate = new Date(now.getFullYear(), month, day, 12, 0, 0);
    // Si esa fecha ya pasó este año, se refiere al año que viene
    if (candidate.getTime() < atNoon(now).getTime()) {
      candidate = new Date(now.getFullYear() + 1, month, day, 12, 0, 0);
    }
    // Descarta fechas imposibles (31 de febrero rueda al mes siguiente)
    if (candidate.getMonth() === month && candidate.getDate() === day) return candidate;
  }
  return undefined;
}

interface QuantityParse {
  quantity: number;
  unit: string;
  rest: string;
}

/** Quita la cantidad y la unidad del principio del fragmento («dos litros de leche» → 2 l + «leche»). */
function extractQuantity(segment: string): QuantityParse {
  const s = segment.trim();
  const ofRest = '(?:\\s+de)?\\s+(.+)$';
  let m: RegExpExecArray | null;

  if ((m = new RegExp(`^media\\s+docena${ofRest}`).exec(s))) return { quantity: 6, unit: 'ud', rest: m[1] };
  if ((m = new RegExp(`^${NUM}\\s+docenas?${ofRest}`).exec(s))) {
    return { quantity: toNumber(m[1]) * 12, unit: 'ud', rest: m[2] };
  }
  if ((m = new RegExp(`^(?:un\\s+)?cuarto\\s+de\\s+kilo${ofRest}`).exec(s))) return { quantity: 0.25, unit: 'kg', rest: m[1] };
  if ((m = new RegExp(`^medio\\s+(?:kilo|kilogramo|kg)s?${ofRest}`).exec(s))) return { quantity: 0.5, unit: 'kg', rest: m[1] };
  if ((m = new RegExp(`^medio\\s+litro${ofRest}`).exec(s))) return { quantity: 0.5, unit: 'l', rest: m[1] };
  // «kilo y medio» / «dos litros y medio» (el «y medio» se protege antes de trocear la frase)
  if ((m = new RegExp(`^(?:${NUM}\\s+)?(kilos?|kilogramos?|kgs?|litros?)\\s+ymedio${ofRest}`).exec(s))) {
    const base = m[1] ? toNumber(m[1]) : 1;
    return { quantity: base + 0.5, unit: m[2].startsWith('l') ? 'l' : 'kg', rest: m[3] };
  }
  if ((m = new RegExp(`^(?:${NUM}\\s+)?(?:kilos?|kilogramos?|kgs?)${ofRest}`).exec(s))) {
    return { quantity: m[1] ? toNumber(m[1]) : 1, unit: 'kg', rest: m[2] };
  }
  if ((m = new RegExp(`^${NUM}\\s*(?:gramos?|gr|g)\\b${ofRest}`).exec(s))) {
    return { quantity: toNumber(m[1]), unit: 'g', rest: m[2] };
  }
  if ((m = new RegExp(`^${NUM}\\s*(?:mililitros?|ml)\\b${ofRest}`).exec(s))) {
    return { quantity: toNumber(m[1]), unit: 'ml', rest: m[2] };
  }
  if ((m = new RegExp(`^(?:${NUM}\\s+)?litros?\\b${ofRest}`).exec(s))) {
    return { quantity: m[1] ? toNumber(m[1]) : 1, unit: 'l', rest: m[2] };
  }
  if ((m = new RegExp(`^${NUM}\\s*l\\b${ofRest}`).exec(s))) {
    return { quantity: toNumber(m[1]), unit: 'l', rest: m[2] };
  }
  // Envases y medidas «sueltas»: se cuentan como unidades (dos paquetes de arroz → 2 ud de arroz)
  const containers =
    'paquetes?|botellas?|botellines?|latas?|bricks?|cartones?|bolsas?|botes?|tarros?|barras?|tabletas?|bandejas?|cajas?|sobres?|unidades?|piezas?|packs?';
  if ((m = new RegExp(`^(?:${NUM}\\s+)?(?:${containers})${ofRest}`).exec(s))) {
    return { quantity: m[1] ? toNumber(m[1]) : 1, unit: 'ud', rest: m[2] };
  }
  if ((m = new RegExp(`^medio${ofRest}`).exec(s))) return { quantity: 0.5, unit: 'ud', rest: m[1] };
  if ((m = new RegExp(`^${NUM}(?:\\s+de)?\\s+(.+)$`).exec(s))) {
    return { quantity: toNumber(m[1]), unit: 'ud', rest: m[2] };
  }
  if ((m = /^(?:un\s+poco\s+de|unos|unas|algo\s+de)\s+(.+)$/.exec(s))) {
    return { quantity: 1, unit: 'ud', rest: m[1] };
  }
  return { quantity: 1, unit: 'ud', rest: s };
}

const UNIT_WORDS = new Set([
  'docena', 'docenas', 'kilo', 'kilos', 'kilogramo', 'kilogramos', 'kg', 'kgs', 'gramo', 'gramos', 'g', 'gr',
  'litro', 'litros', 'l', 'ml', 'mililitro', 'mililitros', 'paquete', 'paquetes', 'botella', 'botellas',
  'botellin', 'botellín', 'botellines', 'lata', 'latas', 'brick', 'bricks', 'carton', 'cartón', 'cartones', 'bolsa',
  'bolsas', 'bote', 'botes', 'tarro', 'tarros', 'barra', 'barras', 'tableta', 'tabletas', 'bandeja', 'bandejas',
  'caja', 'cajas', 'sobre', 'sobres', 'unidad', 'unidades', 'pieza', 'piezas', 'pack', 'packs',
]);
/** Palabras tras las que un número NO inicia un producto nuevo («pan de dos kilos», «en tres días»). */
const NOT_BEFORE_QUANTITY = new Set([
  'de', 'del', 'con', 'para', 'en', 'a', 'el', 'la', 'los', 'las', 'un', 'una', 'y', 'ymedio', 'que', 'por', 'hasta',
  'sin', 'al',
]);
/** Nombres compuestos que se dictan seguidos y no son dos productos. */
const PROTECTED_PHRASES = ['cola cao', 'coca cola', 'papel higiénico', 'papel higienico', 'pasta de dientes'];

/**
 * Alimentos y artículos de la compra habituales. El reconocedor no pone comas, así que «leche patatas fritas» solo se
 * puede separar sabiendo que «patatas» es un producto nuevo y «fritas» solo lo califica.
 */
const FOOD_HEADS = new Set([
  'leche', 'huevo', 'huevos', 'pan', 'queso', 'jamón', 'jamon', 'pollo', 'carne', 'ternera', 'cerdo', 'pavo', 'cordero',
  'chorizo', 'salchichas', 'salchicha', 'bacon', 'pescado', 'salmón', 'salmon', 'atún', 'atun', 'merluza', 'bacalao',
  'gambas', 'mejillones', 'arroz', 'pasta', 'espaguetis', 'macarrones', 'fideos', 'harina', 'azúcar', 'azucar', 'sal',
  'aceite', 'vinagre', 'patata', 'patatas', 'tomate', 'tomates', 'cebolla', 'cebollas', 'ajo', 'ajos', 'zanahoria',
  'zanahorias', 'lechuga', 'pimiento', 'pimientos', 'calabacín', 'calabacines', 'pepino', 'berenjena', 'brócoli',
  'brocoli', 'espinacas', 'champiñones', 'manzana', 'manzanas', 'plátano', 'plátanos', 'platano', 'platanos',
  'naranja', 'naranjas', 'limón', 'limones', 'limon', 'pera', 'peras', 'fresas', 'uvas', 'melón', 'melon', 'sandía',
  'sandia', 'kiwi', 'kiwis', 'aguacate', 'aguacates', 'yogur', 'yogures', 'mantequilla', 'nata', 'cereales', 'galletas',
  'chocolate', 'cacao', 'café', 'cafe', 'té', 'agua', 'zumo', 'refresco', 'refrescos', 'cerveza', 'cervezas', 'vino',
  'lentejas', 'garbanzos', 'alubias', 'mayonesa', 'ketchup', 'mostaza', 'miel', 'mermelada', 'tortilla', 'pizza',
  'lasaña', 'helado', 'helados', 'detergente', 'suavizante', 'lejía', 'lejia', 'jabón', 'jabon', 'champú', 'champu',
  'gel', 'papel', 'servilletas', 'pilas', 'bombillas',
]);

const isNumberToken = (t: string) => /^\d+(\.\d+)?$/.test(t) || t in NUMBER_WORDS;

/** ¿En la posición i empieza la cantidad de un producto nuevo («… leche | una docena de huevos»)? */
function startsQuantity(tokens: string[], i: number): boolean {
  const t = tokens[i];
  const n = tokens[i + 1];
  if (!n) return false;
  if (isNumberToken(t) && UNIT_WORDS.has(n)) return true;
  if (t === 'media' && n === 'docena') return true;
  if (t === 'medio' && ['kilo', 'kilos', 'kg', 'litro', 'litros'].includes(n)) return true;
  if (t === 'un' && n === 'cuarto') return true;
  // «dos manzanas tres peras»: un número suelto (2 o más) seguido de una palabra
  if (isNumberToken(t) && toNumber(t) >= 2 && /^[a-záéíóúñ]/.test(n)) return true;
  return false;
}

/**
 * El reconocedor de Android entrega la frase SIN comas («leche una docena de huevos y medio kilo de pollo»). Se separan
 * los productos donde empieza una cantidad nueva, y justo después de una fecha de caducidad («caduca el viernes leche»).
 */
function splitRunOnProducts(text: string): string {
  const months = Object.keys(MONTHS).join('|');
  const weekdays = 'lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo';
  const date =
    `(?:pasado\\s+ma[ñn]ana|ma[ñn]ana|hoy|(?:el\\s+)?(?:${weekdays})(?:\\s+que\\s+viene)?|` +
    `(?:el\\s+)?(?:d[ií]a\\s+)?\\d{1,2}\\s+de\\s+(?:${months})|(?:en|dentro\\s+de)\\s+${NUM}\\s+(?:d[ií]as?|semanas?|mes(?:es)?))`;
  const afterDate = new RegExp(`((?:caduca\\w*|vence\\w*|hasta)\\s+${date})\\s+(?=\\S)`, 'g');
  const withDateBreaks = text.replace(afterDate, '$1, ');

  // Nombres compuestos que no deben partirse aunque lleven dos alimentos («Cola Cao», «coca cola»)
  let protectedText = withDateBreaks;
  PROTECTED_PHRASES.forEach(phrase => {
    protectedText = protectedText.split(phrase).join(phrase.replace(/ /g, '_'));
  });

  const tokens = protectedText.split(' ');
  const out: string[] = [];
  tokens.forEach((tok, i) => {
    const prev = tokens[i - 1];
    const prevOpensQuantity =
      !!prev && (isNumberToken(prev) || UNIT_WORDS.has(prev) || ['medio', 'media', 'cuarto', 'poco', 'unos', 'unas'].includes(prev));
    const canSplit = i > 0 && !!prev && !prev.endsWith(',') && !NOT_BEFORE_QUANTITY.has(prev);
    // Sin comas ni cantidades («leche patatas fritas»): un alimento conocido tras otro producto completo abre uno nuevo
    const startsFood = canSplit && !prevOpensQuantity && FOOD_HEADS.has(tok);
    if (canSplit && (startsQuantity(tokens, i) || startsFood)) {
      out[out.length - 1] += ',';
    }
    out.push(tok);
  });
  return out.join(' ').replace(/_/g, ' ');
}

/** Orden inicial dictada: «añade», «añádeme», «agrega», «apunta», «pon», «mete», «compra»… */
const COMMAND_RE = /^(?:(?:por favor|oye|kitchy)[, ]+)*(?:a[ñn][aá]d(?:e|eme|ir|id)|agrega(?:me|r)?|apunta(?:me|r)?|pon(?:me|er)?|mete(?:me)?|meter|guarda(?:me|r)?|compra(?:r)?|necesito|falta(?:n)?)(?:\s+|$)/;

/** Prepara el texto dictado: minúsculas, sin signos y sin la orden inicial («añade…», «a la despensa»). */
function normalizeDictation(text: string): string {
  let t = text.toLowerCase().replace(/[¡!¿?"]/g, ' ');
  t = t.replace(/(\d),(\d)/g, '$1.$2'); // decimales: «1,5 kilos»
  t = t.replace(/\.\s+/g, ', ').replace(/\.+\s*$/, '');
  // «kilo y medio» no se debe partir por la «y»; solo tras una unidad (si no, «huevos y medio kilo de pollo» se rompería)
  t = t.replace(/\b(kilos?|kilogramos?|kgs?|litros?)\s+y\s+medio\b/g, '$1 ymedio');
  t = t.replace(/\s+/g, ' ').trim();

  // Orden inicial: «añade», «añádeme», «agrega», «apunta», «pon», «mete», «compra»…
  t = t.replace(COMMAND_RE, '');

  // Destino al final: «… a la despensa», «… a la lista de la compra»
  t = t.replace(/\s+(?:a|en|para)\s+(?:la|mi)\s+(?:despensa|lista(?:\s+de\s+(?:la\s+)?compra)?|nevera)\s*$/, '');
  return splitRunOnProducts(t.trim());
}

const capitalize = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/** Separa «que caduca el viernes» del nombre. Devuelve el resto y la fecha entendida (si hay). */
function splitExpiration(segment: string, now: Date): { text: string; expiration?: Date } {
  const m = /\s*(?:que\s+)?(?:caduca(?:n)?|caducar[aá]n?|vence(?:n)?|dura(?:n)?\s+hasta|hasta)\s+(.+)$/.exec(segment);
  if (!m) return { text: segment };
  return { text: segment.slice(0, m.index).trim(), expiration: parseSpokenDate(m[1], now) };
}

/** Dictado de despensa: nombre, cantidad, unidad y (opcional) caducidad de cada producto. */
export function parsePantryDictation(text: string, now: Date = new Date()): ParsedVoiceProduct[] {
  const normalized = normalizeDictation(text);
  if (!normalized) return [];

  const segments = normalized.split(/\s*(?:,|;|\by\b|\bm[aá]s\b|\btambi[eé]n\b|\badem[aá]s\b)\s*/);
  const products: ParsedVoiceProduct[] = [];

  for (const raw of segments) {
    const seg = raw.trim();
    if (!seg) continue;
    const { text: withoutExpiry, expiration } = splitExpiration(seg, now);
    const { quantity, unit, rest } = extractQuantity(withoutExpiry);
    const name = rest
      .replace(/\bymedio\b/g, 'y medio')
      .replace(/^(?:de\s+)?(?:el|la|los|las|unos|unas)\s+/, '')
      .replace(/^de\s+/, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (name.length < 2 || /^\d+$/.test(name)) continue;

    products.push({
      name: capitalize(name.slice(0, 60)),
      quantity: Math.min(Math.max(quantity, 0.1), 999),
      unit,
      expiration,
      explicitQuantity: rest !== withoutExpiry,
    });
    if (products.length >= VOICE_MAX_PRODUCTS) break;
  }
  return products;
}

/** ¿El nombre contiene un alimento o artículo de la compra que la app conoce? */
export function isKnownFood(name: string): boolean {
  const lower = name.toLowerCase();
  if (lower.split(/\s+/).some(token => FOOD_HEADS.has(token))) return true;
  try {
    return categorizeProduct(name).category !== 'Otros Alimentos';
  } catch {
    return false;
  }
}

/**
 * Un dictado es «ruido» (p. ej. alguien hablando de fondo: «José Juan») cuando no hay orden («añade…»), ninguna
 * cantidad dicha y ningún producto reconocible. Con la orden o una cantidad se acepta cualquier nombre (marcas, etc.).
 */
export function looksLikeNoise(text: string, products: ParsedVoiceProduct[]): boolean {
  if (products.length === 0) return true;
  const spoken = text.toLowerCase().replace(/[¡!¿?"]/g, ' ').trim();
  if (COMMAND_RE.test(spoken)) return false;
  return products.every(p => !p.explicitQuantity && !isKnownFood(p.name));
}

/** Dictado de la lista de la compra: solo importan los nombres («añade huevos, leche y pan»). */
export function parseShoppingDictation(text: string): string[] {
  const seen = new Set<string>();
  const names: string[] = [];
  for (const p of parsePantryDictation(text)) {
    const key = p.name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    names.push(p.name);
  }
  return names;
}

/** Convierte un producto dictado (ya revisado por el usuario) en el formato que guarda la despensa. */
export function toDetectedProduct(p: ParsedVoiceProduct): DetectedProduct {
  const { name, category } = categorizeProduct(p.name);
  return {
    name,
    quantity: p.quantity,
    unit: p.unit,
    unitPrice: 0,
    totalPrice: 0,
    category,
    estimatedExpiration: p.expiration ? p.expiration.toISOString() : undefined,
    imageUrl: getProductImageUrl(name, category),
  };
}
