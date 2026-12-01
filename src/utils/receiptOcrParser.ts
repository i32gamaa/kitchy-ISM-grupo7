import { DetectedProduct } from '../types';
import {
  parseReceiptLine,
  categorizeProduct,
  isFoodProduct,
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
    const rawLineObjects: { text: string; top: number; left: number }[] = [];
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
            rawLineObjects.push({ text: trimmed, top, left });
          }
        }
      }
    }

    // Si tenemos coordenadas 'top', agrupar líneas en la misma fila horizontal (tolerancia 14px)
    const hasCoordinates = rawLineObjects.some(l => l.top >= 0);
    if (hasCoordinates) {
      // Ordenar verticalmente de arriba a abajo
      rawLineObjects.sort((a, b) => a.top - b.top);

      const rows: { top: number; items: { text: string; left: number }[] }[] =
        [];
      for (const item of rawLineObjects) {
        const matchedRow = rows.find(r => Math.abs(r.top - item.top) <= 14);
        if (matchedRow) {
          matchedRow.items.push(item);
        } else {
          rows.push({ top: item.top, items: [item] });
        }
      }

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
      const mWeight = nextLine.match(reWeightPrice);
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

          const { name, category, unit } = categorizeProduct(rawName);

          // FILTRO CRÍTICO: Excluir estrictamente artículos que no sean alimentos o bebidas para la despensa
          if (!isFoodProduct(name, category)) {
            i += 2;
            continue;
          }

          products.push({
            name,
            quantity: qty,
            unit: unitOverride || unit,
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
