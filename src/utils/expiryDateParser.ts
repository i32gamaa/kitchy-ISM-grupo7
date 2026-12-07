/**
 * Extrae la fecha de caducidad de un texto leído por OCR (foto del envase).
 *
 * Por qué es tan defensivo: los envases mezclan varias fechas (fabricación, envasado,
 * caducidad), lotes con números parecidos y el OCR confunde O/0 e I/1. Por eso puntuamos
 * candidatos en lugar de coger «la primera fecha»: gana la que acompaña a una palabra de
 * caducidad (CAD, EXP, «consumir preferentemente antes de»…) y, sin palabras clave, la más
 * tardía que no esté marcada como fabricación (la caducidad siempre es posterior).
 */

export interface ExpiryCandidate {
  date: Date;
  hasExpiryKeyword: boolean;
  /** Solo se leyó el año (conservas: «CAD 2027»): es la opción menos precisa, solo se usa si no hay otra. */
  yearOnly?: boolean;
}

/** «2027» suelto → 31 de diciembre de ese año (el año en curso también vale). */
function extractYearOnly(rawLine: string, now: Date): Date | null {
  const line = fixOcrDigits(rawLine.toUpperCase());
  const m = /(?<![\d/.\-,])\b(20\d{2})\b(?![/.\-,]?\d)/.exec(line);
  if (!m) return null;
  const year = +m[1];
  if (year < now.getFullYear() || year > now.getFullYear() + 15) return null;
  // Sin palabra de caducidad solo se acepta si la línea es únicamente el año (evita lotes y códigos)
  const onlyYear = line.replace(/[^A-Z0-9]/g, '') === m[1];
  if (!onlyYear && !EXPIRY_KEYWORDS.test(line)) return null;
  return new Date(year, 11, 31, 12, 0, 0, 0);
}

const MONTHS: Record<string, number> = {
  ENE: 1, JAN: 1, FEB: 2, MAR: 3, ABR: 4, APR: 4, MAY: 5, JUN: 6,
  JUL: 7, AGO: 8, AUG: 8, SEP: 9, SET: 9, OCT: 10, NOV: 11, DIC: 12, DEC: 12,
};
const MONTH_NAMES = Object.keys(MONTHS).join('|');

const EXPIRY_KEYWORDS = /CAD|EXP|CONSUM|BEST|USE\s*BY|ANTES|BBE|\bBB\b|VENC|VALID|PREF/;
const PRODUCTION_KEYWORDS = /FAB|ELAB|ENV\b|ENVAS|PROD|PACK|MFG|EMPAQ|PRODUCED/;

/** Fecha válida (con corrección de día/mes si se leyó en formato americano) a las 12:00 locales. */
function buildDate(day: number, month: number, year: number, now: Date): Date | null {
  if (year < 100) year += 2000;
  if (month > 12 && day <= 12) {
    const t = day;
    day = month;
    month = t;
  }
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  // Rango razonable: un envase no caduca en 1990 ni dentro de 40 años
  if (year < now.getFullYear() - 1 || year > now.getFullYear() + 15) return null;
  const d = new Date(year, month - 1, day, 12, 0, 0, 0);
  if (d.getMonth() !== month - 1) return null; // 31 de febrero, etc.
  return d;
}

/** Día y mes sin año: si ya pasó este año, se entiende el siguiente. */
function buildDateNoYear(day: number, month: number, now: Date): Date | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let d = new Date(now.getFullYear(), month - 1, day, 12, 0, 0, 0);
  if (d.getMonth() !== month - 1) return null;
  if (d.getTime() < today.getTime()) d = new Date(now.getFullYear() + 1, month - 1, day, 12, 0, 0, 0);
  return d.getMonth() === month - 1 ? d : null;
}

/** Solo mes y año («12/2026»): el producto caduca el último día de ese mes. */
function endOfMonth(month: number, year: number, now: Date): Date | null {
  if (year < 100) year += 2000;
  if (month < 1 || month > 12) return null;
  if (year < now.getFullYear() - 1 || year > now.getFullYear() + 15) return null;
  return new Date(year, month, 0, 12, 0, 0, 0);
}

/** Corrige confusiones típicas del OCR pegadas a dígitos (O→0, I/l→1). */
function fixOcrDigits(line: string): string {
  let s = line;
  for (let i = 0; i < 2; i++) {
    s = s.replace(/(\d)[OQ]/g, '$10').replace(/[OQ](\d)/g, '0$1');
    s = s.replace(/(\d)[Il|]/g, '$11').replace(/[Il|](\d)/g, '1$1');
  }
  return s;
}

function extractFromLine(rawLine: string, now: Date): Date[] {
  let line = fixOcrDigits(rawLine.toUpperCase());
  const found: Date[] = [];
  const take = (re: RegExp, build: (m: RegExpExecArray) => Date | null) => {
    line = line.replace(re, (...args) => {
      const m = args as unknown as RegExpExecArray;
      const d = build(m);
      if (d) {
        found.push(d);
        return ' ';
      }
      return args[0] as string;
    });
  };

  // 2026-12-15
  take(/\b(\d{4})\s*[/.-]\s*(\d{1,2})\s*[/.-]\s*(\d{1,2})\b/g, m =>
    buildDate(+m[3], +m[2], +m[1], now),
  );
  // 15/12/2026, 15.12.26, 15-12-2026, 15 12 26
  take(/\b(\d{1,2})\s*[/.\-\s]\s*(\d{1,2})\s*[/.\-\s]\s*(\d{4}|\d{2})\b/g, m =>
    buildDate(+m[1], +m[2], +m[3], now),
  );
  // 15 DIC 2026, 15DIC26, 15-DEC-2026
  take(
    new RegExp(`\\b(\\d{1,2})\\s*[/.\\-]?\\s*(${MONTH_NAMES})[A-Z]*\\.?\\s*[/.\\-]?\\s*(\\d{4}|\\d{2})\\b`, 'g'),
    m => buildDate(+m[1], MONTHS[m[2]], +m[3], now),
  );
  // DIC 2026 / DEC.26 (sin día)
  take(
    new RegExp(`\\b(${MONTH_NAMES})[A-Z]*\\.?\\s*[/.\\-]?\\s*(\\d{4}|\\d{2})\\b`, 'g'),
    m => endOfMonth(MONTHS[m[1]], +m[2], now),
  );
  // 12/2026, 12-26 (mes/año)
  take(/(?<![\d/.\-])\b(\d{1,2})\s*[/.\-]\s*(\d{4})\b/g, m => endOfMonth(+m[1], +m[2], now));

  // Sin año: «15 DIC», «15/12». El envase caduca ese día en el próximo año en que aún no ha pasado.
  take(
    new RegExp(`\\b(\\d{1,2})\\s*[/.\\-]?\\s*(${MONTH_NAMES})[A-Z]*\\b`, 'g'),
    m => buildDateNoYear(+m[1], MONTHS[m[2]], now),
  );
  // El punto se admite solo con palabra de caducidad en la línea: «1.05» suele ser un precio
  const dotOk = EXPIRY_KEYWORDS.test(rawLine.toUpperCase());
  take(/(?<![\d/.\-])\b(\d{1,2})\s*([/.\-])\s*(\d{1,2})\b(?![/.\-]\d)/g, m =>
    m[2] === '.' && !dotOk ? null : buildDateNoYear(+m[1], +m[3], now),
  );

  // Pegadas: 151226 / 15122026, solo si no hubo nada mejor en la línea
  if (found.length === 0) {
    take(/\b(\d{2})(\d{2})(\d{4})\b/g, m => buildDate(+m[1], +m[2], +m[3], now));
    take(/\b(\d{2})(\d{2})(\d{2})\b/g, m => buildDate(+m[1], +m[2], +m[3], now));
  }
  return found;
}

/** Todas las fechas plausibles del texto, con indicación de si llevan palabra de caducidad. */
export function extractExpiryCandidates(text: string, now: Date = new Date()): ExpiryCandidate[] {
  const lines = (text || '').split(/\r?\n/);
  const out: ExpiryCandidate[] = [];
  let prevLine = '';

  for (const raw of lines) {
    const upper = raw.toUpperCase();
    const dates = extractFromLine(raw, now);
    if (dates.length > 0) {
      // La etiqueta puede estar en la línea anterior («CONSUMIR PREFERENTEMENTE ANTES DE:» / fecha)
      // (solo si esa línea no es a su vez otra fecha: la etiqueta de una no debe contaminar a la otra)
      const prevIsDate = extractFromLine(prevLine, now).length > 0;
      const ctx =
        EXPIRY_KEYWORDS.test(upper) || PRODUCTION_KEYWORDS.test(upper) || prevIsDate
          ? upper
          : `${prevLine} ${upper}`;
      const production = PRODUCTION_KEYWORDS.test(ctx) && !EXPIRY_KEYWORDS.test(ctx);
      if (!production) {
        const hasExpiryKeyword = EXPIRY_KEYWORDS.test(ctx);
        for (const date of dates) out.push({ date, hasExpiryKeyword });
      }
    }
    if (dates.length === 0 && !PRODUCTION_KEYWORDS.test(upper)) {
      const y = extractYearOnly(raw, now);
      if (y) out.push({ date: y, hasExpiryKeyword: EXPIRY_KEYWORDS.test(upper), yearOnly: true });
    }
    if (upper.trim()) prevLine = upper;
  }
  return out;
}

/** Mejor fecha de caducidad del texto, o undefined si no hay ninguna fiable. */
export function parseExpiryFromText(text: string, now: Date = new Date()): Date | undefined {
  const candidates = extractExpiryCandidates(text, now);
  if (candidates.length === 0) return undefined;
  // El año suelto es lo menos preciso: solo manda si no hay ninguna fecha más concreta
  const precise = candidates.filter(c => !c.yearOnly);
  const base = precise.length > 0 ? precise : candidates;
  const withKeyword = base.filter(c => c.hasExpiryKeyword);
  const pool = withKeyword.length > 0 ? withKeyword : base;
  return pool.reduce((best, c) => (c.date.getTime() > best.date.getTime() ? c : best)).date;
}
