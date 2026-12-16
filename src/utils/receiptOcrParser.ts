import { DetectedProduct } from '../types';
import {
  parseReceiptLine,
  categorizeProduct,
  isFoodProduct,
  cleanOcrLine,
  applyPackCount,
} from './sanitizer';
import { ImageMatchingService } from '../services/imageMatchingService';

/**
 * Motor de Fotografías Realistas Kitchy con Cascada Semántica (Paso 1, 2 y 3).
 * Delega en ImageMatchingService para garantizar:
 * - Cero falsos positivos (Queso curado NUNCA recibe imagen de huevos).
 * - Máxima granularidad (Pan de molde vs Pan de Viena vs Baguette).
 * - Diccionario Gastronómico Español para platos preparados (Salmorejo, Gazpacho, Paella, Croquetas).
 */
export function getProductImageUrl(
  name: string,
  category: string = '',
): string {
  return ImageMatchingService.matchProductImage(name, category).imageUrl;
}

export function getCategoryImageUrl(category: string): string {
  return getProductImageUrl('', category);
}

interface OcrLineBox {
  text: string;
  top: number;
  left: number;
  height: number;
  width: number;
}

/**
 * Estima cuánto está torcida la foto del ticket: prueba pendientes y se queda con la que deja menos filas de texto
 * (si las líneas están bien alineadas, al corregir la inclinación se juntan nombre, cantidad y precios).
 * Devuelve también la altura típica de un renglón, que fija la tolerancia para agrupar.
 */
export function estimateOcrSkew(boxes: OcrLineBox[]): { slope: number; textHeight: number } {
  const heights = boxes
    .filter(b => b.height > 0)
    .map(b => b.height)
    .sort((a, b) => a - b);
  if (heights.length === 0) return { slope: 0, textHeight: 0 };
  // Con pocas líneas no hay forma fiable de medir la inclinación: solo se usa la altura típica del texto
  if (boxes.length < 6 || heights.length < 6) return { slope: 0, textHeight: heights[Math.floor(heights.length / 2)] };
  // Percentil 25: las líneas largas y torcidas tienen una caja más alta que el texto real
  const textHeight = heights[Math.floor(heights.length * 0.25)];
  const tol = Math.max(8, 0.5 * textHeight);
  const rowCount = (slope: number) => {
    const ys = boxes
      .map(b => b.top + b.height / 2 - slope * (b.left + b.width / 2))
      .sort((a, b) => a - b);
    let rows = 1;
    for (let k = 1; k < ys.length; k++) if (ys[k] - ys[k - 1] > tol) rows++;
    return rows;
  };
  const base = rowCount(0);
  let min = base;
  const best: number[] = [];
  for (let sl = -0.12; sl <= 0.1201; sl += 0.004) {
    const rc = rowCount(sl);
    if (rc < min) {
      min = rc;
      best.length = 0;
    }
    if (rc === min && min < base) best.push(sl);
  }
  if (best.length === 0) return { slope: 0, textHeight };
  return { slope: best[Math.floor(best.length / 2)], textHeight };
}

export function parseOcrBlocksToProducts(result: any): {
  products: DetectedProduct[];
  rawText: string;
} {
  const products: DetectedProduct[] = [];
  const rawLines: string[] = [];

  if (!result) return { products, rawText: '' };

  const allLines: string[] = [];
  if (result.blocks && Array.isArray(result.blocks)) {
    // 1. Recolectar todas las líneas con información espacial (bounding box) si está disponible
    const rawLineObjects: OcrLineBox[] = [];
    for (const block of result.blocks) {
      if (block.lines && Array.isArray(block.lines)) {
        for (const line of block.lines) {
          const trimmed = (line.text || '').trim();
          if (trimmed.length > 0) {
            rawLines.push(trimmed);
            const top =
              typeof line.frame?.top === 'number'
                ? line.frame.top
                : typeof line.frame?.y === 'number'
                ? line.frame.y
                : -1;
            const left =
              typeof line.frame?.left === 'number'
                ? line.frame.left
                : typeof line.frame?.x === 'number'
                ? line.frame.x
                : 0;
            const height =
              typeof line.frame?.height === 'number' ? line.frame.height : 0;
            const width =
              typeof line.frame?.width === 'number' ? line.frame.width : 0;
            rawLineObjects.push({ text: trimmed, top, left, height, width });
          }
        }
      }
    }

    // Si tenemos coordenadas 'top', agrupar líneas en la misma fila horizontal (tolerancia 14px)
    const hasCoordinates = rawLineObjects.some(l => l.top >= 0);
    if (hasCoordinates) {
      // Ordenar verticalmente de arriba a abajo
      rawLineObjects.sort((a, b) => a.top - b.top);

      // Con una foto torcida los precios (a la derecha) quedan más abajo o arriba que su nombre (a la izquierda), y
      // con una tolerancia fija nunca se juntan. Se estima la inclinación y se corrige la altura de cada línea.
      const { slope, textHeight } = estimateOcrSkew(rawLineObjects);
      const yOf = (it: OcrLineBox) =>
        it.top + it.height / 2 - slope * (it.left + it.width / 2);
      rawLineObjects.sort((a, b) => yOf(a) - yOf(b));

      const groupRows = (tol: number) => {
        const out: { center: number; items: OcrLineBox[] }[] = [];
        for (const item of rawLineObjects) {
          const center = yOf(item);
          let nearest: (typeof out)[number] | undefined;
          for (const r of out) {
            const d = Math.abs(r.center - center);
            if (d <= tol && (!nearest || d < Math.abs(nearest.center - center))) nearest = r;
          }
          if (nearest) nearest.items.push(item);
          else out.push({ center, items: [item] });
        }
        return out;
      };

      // Primera pasada ajustada para medir el interlineado; la inclinación real no es del todo lineal (perspectiva,
      // papel curvado), así que la segunda pasada admite hasta ~42 % del interlineado de desajuste.
      const baseTol = Math.max(14, 0.6 * textHeight);
      let rows = groupRows(baseTol);
      const gaps: number[] = [];
      for (let k = 1; k < rows.length; k++) gaps.push(rows[k].center - rows[k - 1].center);
      gaps.sort((a, b) => a - b);
      const pitch = gaps.length >= 4 ? gaps[Math.floor(gaps.length / 2)] : 0;
      if (pitch > 0) rows = groupRows(Math.max(baseTol, 0.42 * pitch));

      // Para cada fila, ordenar de izquierda a derecha y concatenar
      for (const row of rows) {
        row.items.sort((a, b) => a.left - b.left);
        const mergedLine = row.items.map(i => i.text).join(' ');
        allLines.push(mergedLine);
      }
    } else {
      for (const item of rawLineObjects) {
        allLines.push(item.text);
      }
    }
  } else if (result.text) {
    const split = result.text.split('\n');
    for (const s of split) {
      const trimmed = s.trim();
      if (trimmed.length > 0) {
        allLines.push(trimmed);
        rawLines.push(trimmed);
      }
    }
  }

  // El OCR puede separar los decimales de un precio («0, 89»): se recomponen antes de interpretar cada línea
  for (let k = 0; k < allLines.length; k++) {
    allLines[k] = cleanOcrLine(allLines[k]);
  }

  const ignorePatterns = [
    /mercadona/i,
    /carrefour/i,
    /lidl/i,
    /dia\s*%/i,
    /eroski/i,
    /alcampo/i,
    /supermercado/i,
    /c\/\s*/i,
    /c\.\s*/i,
    /calle/i,
    /avda/i,
    /avenida/i,
    /tel[eé]fono/i,
    /tel\./i,
    /factura/i,
    /simplificada/i,
    /c\.?i\.?f\.?/i,
    /n\.?i\.?f\.?/i,
    /op:\s*\d+/i,
    /operaci[oó]n/i,
    /caja\s*\d+/i,
    /cajero/i,
    /terminal/i,
    /descripci[oó]n/i,
    /p\.?\s*unit/i,
    /importe/i,
    /precio/i,
    /subtotal/i,
    /total/i,
    /tarjeta/i,
    /tarj\./i,
    /bancaria/i,
    /visa/i,
    /mastercard/i,
    /iva\s*\d*%/i,
    /base\s*imp/i,
    /cuota/i,
    /gracias/i,
    /visita/i,
    /atenci[oó]n/i,
    /cliente/i,
    /art[ií]culos/i,
    /www\./i,
    /http/i,
    /aut:/i,
    /aid:/i,
    /pesado\s*en\s*caja/i,
    /importe\s*euros/i,
    /euros/i,
    /cambio/i,
    /entrega/i,
    /descripci[oó]/i,
    /desglose/i,
    /pago\s*confirmado/i,
    /devoluci[oó]n/i,
    /centro:\s*\d*/i,
    /parking/i,
    /\d+[,.]\d+\s*kg/i,
    /€\/kg/i,
    /\/kg/i,
    /importe\s*total/i,
    /bolsa\s+(?:pl[aá]stico|rafia|papel|compra|0[,.]\d{2}|reutilizable)/i,
    /papel\s+(?:higi[eé]nico|aluminio|cocina|film)/i,
    /detergente/i,
    /lej[ií]a/i,
    /suavizante/i,
    /lavavajillas?/i,
    /fregasuelos?/i,
    /champ[uú]/i,
    /gel\s+(?:ducha|ba[nñ]o|wc)/i,
    /servilletas?/i,
    /pilas?\s*(?:alcalinas?|aaa|aa)?/i,
  ];

  // Regex para formato de 2 líneas:
  // Línea i: Nombre con cantidad opcional Ej. "1 12 HUEVOS SUPER GRAN" o "EXPLOSION ACTION ENJ"
  const reNameOnly =
    /^(?:(\d+)\s*(?:x|\*|\s)?\s*)?([A-Za-zÁÉÍÓÚáéíóúñÑàèòÀÈÒçÇïü0-9\s.,\-()/]{3,50})$/;
  // Línea i+1 estándar: Precios Ej. "1,50 3,00" o "3,25" o "3,25 €"
  const rePriceOnly = /^(?:(\d+[.,]\d{2})\s+)?(\d+[.,]\d{2})\s*€?$/;
  // Línea i+1 por peso: Ej. "0,374 kg 1,25 €/kg 0,47" o "1,048 kg 1,79 €/kg 1,88"
  const reWeightPrice =
    /^(?:(\d+[.,]\d{1,3})\s*kg\s+)?(?:(\d+[.,]\d{2})\s*€\/kg\s+)?(\d+[.,]\d{2})\s*€?$/i;

  let i = 0;
  while (i < allLines.length) {
    const line = allLines[i];
    const isIgnored = ignorePatterns.some(p => p.test(line));
    if (isIgnored || /^[\d\s.,€%/*\-:()]+$/.test(line)) {
      i++;
      continue;
    }

    // 1. Probar parsing en una sola línea completa (ej. "2 TOMATE FRITO HACENDADO 1,70" o "2 EXPLOSION ACTION ENJ 1,50 3,00")
    const parsed = parseReceiptLine(line);
    if (parsed) {
      products.push({
        name: parsed.name,
        quantity: parsed.quantity,
        unit: parsed.unit,
        unitPrice: parsed.unitPrice,
        totalPrice: parsed.totalPrice,
        category: parsed.category,
        estimatedExpiration: new Date(
          Date.now() +
            (parsed.category === 'Carne'
              ? 1
              : parsed.category === 'Lácteos y Huevos'
              ? 3
              : 14) *
              24 *
              3600 *
              1000,
        ).toISOString(),
        imageUrl: getProductImageUrl(parsed.name, parsed.category),
      });
      i++;
      continue;
    }

    // 2. Probar formato de 2 líneas partidas (Línea i = Nombre, Línea i+1 = Precios o Peso)
    if (i + 1 < allLines.length) {
      const nextLine = allLines[i + 1].trim();
      const mName = line.match(reNameOnly);
      // reWeightPrice acepta también un precio suelto («2,35»), que no es una línea de peso: solo vale con «kg»
      const mWeight = /kg/i.test(nextLine) ? nextLine.match(reWeightPrice) : null;
      const mPrice = !mWeight ? nextLine.match(rePriceOnly) : null;

      if (mName && (mWeight || mPrice)) {
        const rawName = mName[2].trim();
        const letterCount = (
          rawName.match(/[A-Za-zÁÉÍÓÚáéíóúñÑàèòÀÈÒçÇïü]/g) || []
        ).length;
        const digitCount = (rawName.match(/\d/g) || []).length;

        // Estricto: el nombre debe tener al menos 3 letras alfabéticas y más letras que dígitos
        if (
          letterCount >= 3 &&
          letterCount > digitCount &&
          !rawName.includes('€') &&
          !rawName.toLowerCase().includes('/kg')
        ) {
          let qty = mName[1] ? parseFloat(mName[1].replace(',', '.')) : 1;
          let unitPrice = 0;
          let total = 0;
          let unitOverride: string | undefined;

          if (mWeight) {
            qty = mWeight[1] ? parseFloat(mWeight[1].replace(',', '.')) : 1;
            total = parseFloat(mWeight[3].replace(',', '.'));
            unitPrice = mWeight[2]
              ? parseFloat(mWeight[2].replace(',', '.'))
              : qty > 0
              ? parseFloat((total / qty).toFixed(2))
              : total;
            unitOverride = `${mWeight[1] || '1'} kg`;
          } else if (mPrice) {
            const pUnitOpt = mPrice[1];
            total = parseFloat(mPrice[2].replace(',', '.'));
            unitPrice = pUnitOpt
              ? parseFloat(pUnitOpt.replace(',', '.'))
              : qty > 0
              ? parseFloat((total / qty).toFixed(2))
              : total;
          }

          const categorized = categorizeProduct(rawName);
          const { category } = categorized;
          const name0 = categorized.name;

          // FILTRO CRÍTICO: Excluir estrictamente artículos que no sean alimentos o bebidas para la despensa
          if (!isFoodProduct(name0, category)) {
            i += 2;
            continue;
          }

          const packed = applyPackCount(rawName, name0, qty, categorized.unit);
          const name = packed.name;

          products.push({
            name,
            quantity: packed.quantity,
            unit: unitOverride || packed.unit,
            unitPrice,
            totalPrice: total,
            category,
            estimatedExpiration: new Date(
              Date.now() +
                (category === 'Carne'
                  ? 1
                  : category === 'Lácteos y Huevos'
                  ? 3
                  : 14) *
                  24 *
                  3600 *
                  1000,
            ).toISOString(),
            imageUrl: getProductImageUrl(name, category),
          });
          i += 2;
          continue;
        }
      }
    }

    i++;
  }

  return { products, rawText: rawLines.join('\n') };
}
