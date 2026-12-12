/**
 * Lectura tolerante de fechas con hora escritas por la app Atajos. Código puro: no usa el
 * huso horario del aparato en el que se ejecuta.
 *
 * El formato acordado es ISO 8601 («2026-12-08T07:31:00+01:00»). Por si el atajo se montó sin
 * elegir ese formato, también se entienden las formas habituales en español («8/12/2026 7:31»,
 * «8 dic 2026, 7:31») y en inglés («Dec 8, 2026 at 7:31 AM»).
 *
 * El día y la hora que se devuelven son los que marcaba el reloj del iPhone al tomarse el dato
 * (los que están escritos), no una conversión a otro huso.
 */

export interface Momento {
  /** Día de calendario tal como está escrito, AAAA-MM-DD. */
  fecha: string;
  /** Hora de reloj tal como está escrita, HH:MM. `null` si el texto solo traía el día. */
  hora: string | null;
  /**
   * Minutos desde 1970 en tiempo universal. Sirve para restar dos momentos. Si el texto no
   * trae desfase horario, se toma la hora escrita como si fuera universal: las diferencias
   * entre dos momentos del mismo origen siguen saliendo bien.
   */
  minutosAbsolutos: number;
}

const MESES: Record<string, number> = {
  ene: 1, enero: 1, jan: 1, january: 1,
  feb: 2, febrero: 2, february: 2,
  mar: 3, marzo: 3, march: 3,
  abr: 4, abril: 4, apr: 4, april: 4,
  may: 5, mayo: 5,
  jun: 6, junio: 6, june: 6,
  jul: 7, julio: 7, july: 7,
  ago: 8, agosto: 8, aug: 8, august: 8,
  sep: 9, sept: 9, set: 9, septiembre: 9, setiembre: 9, september: 9,
  oct: 10, octubre: 10, october: 10,
  nov: 11, noviembre: 11, november: 11,
  dic: 12, diciembre: 12, dec: 12, december: 12,
};

function dos(numero: number): string {
  return String(numero).padStart(2, '0');
}

function anioCompleto(anio: number, cifras: number): number {
  return cifras <= 2 ? 2000 + anio : anio;
}

function existe(anio: number, mes: number, dia: number): boolean {
  if (anio < 2000 || anio > 2100) return false;
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  return fecha.getUTCFullYear() === anio && fecha.getUTCMonth() === mes - 1 && fecha.getUTCDate() === dia;
}

interface Reloj {
  hora: number;
  minuto: number;
  segundo: number;
}

/** «7:31», «07:31:05», «7:31 p. m.», «7.31» (como escribe a veces iOS en español). */
function leerReloj(texto: string): Reloj | null | 'sin-hora' {
  const limpio = texto.trim().replace(/^(?:,|a las|a la|at|de las)\s*/i, '').trim();
  if (limpio === '') return 'sin-hora';
  const partes = /^(\d{1,2})[:.h](\d{2})(?:[:.](\d{2})(?:[.,]\d+)?)?\s*(a\.?\s?m\.?|p\.?\s?m\.?)?$/i.exec(limpio);
  if (!partes) return null;
  let hora = Number(partes[1]);
  const minuto = Number(partes[2]);
  const segundo = Number(partes[3] ?? 0);
  const mediodia = partes[4]?.toLowerCase().replace(/[^apm]/g, '');
  if (mediodia) {
    if (hora < 1 || hora > 12) return null;
    if (mediodia === 'pm' && hora !== 12) hora += 12;
    if (mediodia === 'am' && hora === 12) hora = 0;
  }
  return hora <= 23 && minuto <= 59 && segundo <= 59 ? { hora, minuto, segundo } : null;
}

function componer(anio: number, mes: number, dia: number, reloj: Reloj | 'sin-hora', desfaseMin: number): Momento | null {
  if (!existe(anio, mes, dia)) return null;
  const tiene = reloj !== 'sin-hora';
  const hora = tiene ? reloj.hora : 0;
  const minuto = tiene ? reloj.minuto : 0;
  const segundo = tiene ? reloj.segundo : 0;
  const milisegundos = Date.UTC(anio, mes - 1, dia, hora, minuto, segundo);
  return {
    fecha: `${anio}-${dos(mes)}-${dos(dia)}`,
    hora: tiene ? `${dos(hora)}:${dos(minuto)}` : null,
    minutosAbsolutos: Math.floor(milisegundos / 60_000) - desfaseMin,
  };
}

function leerIso(texto: string): Momento | null | undefined {
  const partes =
    /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:[.,]\d+)?)?\s*(Z|[+-]\d{2}(?::?\d{2})?)?)?$/i.exec(texto);
  if (!partes) return undefined;
  const reloj: Reloj | 'sin-hora' =
    partes[4] === undefined
      ? 'sin-hora'
      : { hora: Number(partes[4]), minuto: Number(partes[5]), segundo: Number(partes[6] ?? 0) };
  if (reloj !== 'sin-hora' && (reloj.hora > 23 || reloj.minuto > 59 || reloj.segundo > 59)) return null;

  let desfaseMin = 0;
  const zona = partes[7];
  if (zona && zona.toUpperCase() !== 'Z') {
    const cifras = zona.slice(1).replace(':', '');
    const horas = Number(cifras.slice(0, 2));
    const minutos = Number(cifras.slice(2, 4) || 0);
    if (horas > 14 || minutos > 59) return null;
    desfaseMin = (zona.startsWith('-') ? -1 : 1) * (horas * 60 + minutos);
  }
  return componer(Number(partes[1]), Number(partes[2]), Number(partes[3]), reloj, desfaseMin);
}

/** «8/12/2026 7:31», «08-12-26, 07:31»: el día va primero, como en España. */
function leerNumerica(texto: string): Momento | null | undefined {
  const partes = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?!\d)(.*)$/.exec(texto);
  if (!partes) return undefined;
  const reloj = leerReloj(partes[4] ?? '');
  if (reloj === null) return null;
  const anio = anioCompleto(Number(partes[3]), (partes[3] ?? '').length);
  return componer(anio, Number(partes[2]), Number(partes[1]), reloj, 0);
}

/** «8 dic 2026, 7:31», «8 de diciembre de 2026 a las 7:31», «Dec 8, 2026 at 7:31 AM». */
function leerConNombreDeMes(texto: string): Momento | null | undefined {
  const sinTildes = texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const diaPrimero = /^(?:[a-z]+\.?,?\s+)?(\d{1,2})\s+(?:de\s+)?([a-z]+)\.?,?\s+(?:de\s+)?(\d{4})(.*)$/.exec(sinTildes);
  const mesPrimero = /^(?:[a-z]+\.?,\s+)?([a-z]+)\.?\s+(\d{1,2}),?\s+(\d{4})(.*)$/.exec(sinTildes);

  let dia: number;
  let nombre: string;
  let anio: number;
  let resto: string;
  if (diaPrimero && MESES[diaPrimero[2] ?? ''] !== undefined) {
    [dia, nombre, anio, resto] = [Number(diaPrimero[1]), diaPrimero[2] ?? '', Number(diaPrimero[3]), diaPrimero[4] ?? ''];
  } else if (mesPrimero && MESES[mesPrimero[1] ?? ''] !== undefined) {
    [dia, nombre, anio, resto] = [Number(mesPrimero[2]), mesPrimero[1] ?? '', Number(mesPrimero[3]), mesPrimero[4] ?? ''];
  } else {
    return undefined;
  }
  const mes = MESES[nombre];
  const reloj = leerReloj(resto);
  if (mes === undefined || reloj === null) return null;
  return componer(anio, mes, dia, reloj, 0);
}

/** Lee una fecha, con o sin hora. Devuelve `null` si no se entiende o el día no existe. */
export function leerMomento(texto: string): Momento | null {
  const limpio = texto.replace(/[    ]/g, ' ').trim();
  if (limpio === '') return null;
  for (const lector of [leerIso, leerNumerica, leerConNombreDeMes]) {
    const resultado = lector(limpio);
    if (resultado !== undefined) return resultado;
  }
  return null;
}

/** El día siguiente a una fecha AAAA-MM-DD. */
export function diaSiguiente(fecha: string): string {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  const siguiente = new Date(Date.UTC(anio ?? 0, (mes ?? 1) - 1, (dia ?? 1) + 1));
  return `${siguiente.getUTCFullYear()}-${dos(siguiente.getUTCMonth() + 1)}-${dos(siguiente.getUTCDate())}`;
}

/**
 * Lee una duración y la devuelve en minutos: «48» (minutos), «48:10» (minutos y segundos),
 * «1:02:10» (horas, minutos y segundos), «1 h 5 min», «48 min».
 */
export function leerDuracionEnMinutos(texto: string): number | null {
  const limpio = texto.replace(/[    ]/g, ' ').trim().toLowerCase();
  if (limpio === '') return null;

  const reloj = /^(\d+):(\d{2})(?::(\d{2}))?$/.exec(limpio);
  if (reloj) {
    const [a, b, c] = [Number(reloj[1]), Number(reloj[2]), reloj[3] === undefined ? null : Number(reloj[3])];
    if (b > 59 || (c !== null && c > 59)) return null;
    return c === null ? a + b / 60 : a * 60 + b + c / 60;
  }

  const conUnidades = /^(?:(\d+)\s*(?:h|hr|hrs|hora|horas|hour|hours)\.?,?\s*)?(?:(?:y\s+)?(\d+)\s*(?:m|min|mins|minuto|minutos|minute|minutes)\.?,?\s*)?(?:(?:y\s+)?(\d+)\s*(?:s|seg|segundo|segundos|sec|secs|second|seconds)\.?)?$/.exec(limpio);
  if (conUnidades && (conUnidades[1] !== undefined || conUnidades[2] !== undefined || conUnidades[3] !== undefined)) {
    return Number(conUnidades[1] ?? 0) * 60 + Number(conUnidades[2] ?? 0) + Number(conUnidades[3] ?? 0) / 60;
  }

  if (/^\d+(?:[.,]\d+)?$/.test(limpio)) return Number(limpio.replace(',', '.'));
  return null;
}

/** Día y hora de reloj (0 a 23) que marca el iPhone un número de minutos después de un momento. */
export function relojDespues(momento: Momento, minutos: number): { fecha: string; hora: number } {
  const [anio, mes, dia] = momento.fecha.split('-').map(Number);
  const [hora, minuto] = (momento.hora ?? '00:00').split(':').map(Number);
  const despues = new Date(Date.UTC(anio ?? 0, (mes ?? 1) - 1, dia ?? 1, hora ?? 0, (minuto ?? 0) + Math.floor(minutos)));
  return {
    fecha: `${despues.getUTCFullYear()}-${dos(despues.getUTCMonth() + 1)}-${dos(despues.getUTCDate())}`,
    hora: despues.getUTCHours(),
  };
}
