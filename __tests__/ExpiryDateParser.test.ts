import { parseExpiryFromText } from '../src/utils/expiryDateParser';

const now = new Date(2026, 11, 7); // 7 dic 2026
const ymd = (d?: Date) => (d ? [d.getFullYear(), d.getMonth() + 1, d.getDate()] : undefined);
const p = (t: string) => ymd(parseExpiryFromText(t, now));

describe('parseExpiryFromText', () => {
  it('dd/mm/aaaa', () => expect(p('15/12/2026')).toEqual([2026, 12, 15]));
  it('dd.mm.aa', () => expect(p('CAD 05.03.27')).toEqual([2027, 3, 5]));
  it('dd-mm-aaaa', () => expect(p('10-01-2027')).toEqual([2027, 1, 10]));
  it('mes en letras', () => expect(p('15 DIC 2026')).toEqual([2026, 12, 15]));
  it('mes en inglés pegado', () => expect(p('BEST BEFORE 20JAN27')).toEqual([2027, 1, 20]));
  it('solo mes/año → fin de mes', () => expect(p('EXP 02/2027')).toEqual([2027, 2, 28]));
  it('ISO', () => expect(p('2027-04-09')).toEqual([2027, 4, 9]));
  it('compacta', () => expect(p('151226')).toEqual([2026, 12, 15]));
  it('corrige O por 0', () => expect(p('CAD: 1O/O1/2O27')).toEqual([2027, 1, 10]));
  it('prefiere la fecha con palabra de caducidad', () => {
    expect(p('FAB 01/11/2026\nCAD 20/03/2027\nL 12/12/2026')).toEqual([2027, 3, 20]);
  });
  it('ignora fabricación sin palabra de caducidad', () => {
    expect(p('Elaborado 01/12/2026\n30/06/2027')).toEqual([2027, 6, 30]);
  });
  it('la etiqueta puede estar en la línea anterior', () => {
    expect(p('Consumir preferentemente antes de:\n14/08/2027')).toEqual([2027, 8, 14]);
  });
  it('solo día y mes (aún no pasado) → este año', () => {
    expect(p('CAD 15/12')).toEqual([2026, 12, 15]);
    expect(p('EXP 20 DIC')).toEqual([2026, 12, 20]);
  });
  it('solo día y mes (ya pasado) → año siguiente', () => {
    expect(p('CAD 03/02')).toEqual([2027, 2, 3]);
    expect(p('15 MAR')).toEqual([2027, 3, 15]);
  });
  it('mes y año en letras → fin de mes', () => {
    expect(p('Consumir antes de fin de: FEB 2027')).toEqual([2027, 2, 28]);
  });
  it('un precio con punto no se toma como fecha', () => expect(p('LECHE 1.05 EUR')).toBeUndefined());
  it('solo el año (conservas) → 31 de diciembre', () => {
    expect(p('CAD 2027')).toEqual([2027, 12, 31]);
    expect(p('Consumir preferentemente antes de fin de:\n2028')).toEqual([2028, 12, 31]);
    expect(p('2027')).toEqual([2027, 12, 31]);
    expect(p('EXP: 2026')).toEqual([2026, 12, 31]);
  });
  it('un año suelto no gana a una fecha más precisa', () => {
    expect(p('2029\nCAD 10/03/2027')).toEqual([2027, 3, 10]);
  });
  it('un año dentro de un lote o texto sin palabra clave no cuenta', () => {
    expect(p('LOTE 2027 AB')).toBeUndefined();
    expect(p('Peso 2027 g')).toBeUndefined();
  });
  it('año ya pasado → undefined', () => expect(p('CAD 2024')).toBeUndefined());
  it('sin fecha → undefined', () => expect(p('LECHE ENTERA 1L')).toBeUndefined());
  it('rechaza fechas imposibles o fuera de rango', () => {
    expect(p('31/02/2027')).toBeUndefined();
    expect(p('12/05/1999')).toBeUndefined();
  });
});
