/**
 * Generador de archivos de calendario (.ics, RFC 5545). Código puro: no lee el reloj ni toca
 * el navegador; la hora de generación entra como dato.
 *
 * Decisiones:
 * - Las horas van como «hora local flotante» (RFC 5545, 3.3.5, forma 1: sin «Z» ni TZID).
 *   Un entrenamiento a las 18:00 es a las 18:00 del reloj del iPhone, esté donde esté, y no
 *   hace falta incluir tablas de husos horarios ni preocuparse del cambio de hora.
 * - Cada evento lleva un identificador estable (UID) que sale de su `id`: exportar otra vez la
 *   misma semana no debería duplicar los eventos (comportamiento de Calendario sin verificar
 *   en el iPhone: ver `docs/ios.md`).
 * - Sin repeticiones (RRULE): el plan cambia cada semana, así que cada evento es suelto.
 */

export type TipoDeEvento = 'entreno' | 'comida' | 'pesaje';

export interface EventoDeCalendario {
  /** Identificador estable: letras, cifras y guiones. El mismo `id` da siempre el mismo UID. */
  id: string;
  tipo: TipoDeEvento;
  /** Título que se ve en Calendario. */
  titulo: string;
  /** Día, AAAA-MM-DD. */
  fecha: string;
  /** Hora local de comienzo, HH:MM (24 horas). */
  hora: string;
  /** Duración en minutos, de 1 a 1440. */
  duracionMin: number;
  /** Texto libre que se ve al abrir el evento. Admite saltos de línea. */
  notas?: string;
  /** Minutos de antelación del aviso (0: a la hora en punto). Sin valor o `null`: sin aviso. */
  avisoMinAntes?: number | null;
}

export interface OpcionesDeIcs {
  /** Momento en que se genera el archivo. Lo pone quien llama (`new Date()`): aquí no se lee el reloj. */
  generadoEl: Date;
}

export type MotivoDeErrorDeEvento =
  | 'id-no-valido'
  | 'id-repetido'
  | 'titulo-vacio'
  | 'fecha-no-valida'
  | 'hora-no-valida'
  | 'duracion-no-valida'
  | 'aviso-no-valido';

export interface ErrorDeEvento {
  /** Posición del evento en la lista recibida. */
  indice: number;
  motivo: MotivoDeErrorDeEvento;
}

export type ResultadoDeIcs =
  | { ok: true; texto: string; eventos: number }
  | { ok: false; motivo: 'sin-eventos' | 'fecha-de-generacion-no-valida' }
  | { ok: false; motivo: 'eventos-no-validos'; errores: ErrorDeEvento[] };

/** Tipo de contenido de un archivo .ics. */
export const TIPO_MIME_ICS = 'text/calendar';

const PRODID = '-//Tandem//Plan semanal//ES';
const DOMINIO_UID = 'tandem.invalid';
const MINUTOS_MAXIMOS = 24 * 60;
/** Antelación máxima de un aviso: una semana. */
const AVISO_MAXIMO_MIN = 7 * 24 * 60;
const OCTETOS_POR_LINEA = 75;

const CATEGORIA: Record<TipoDeEvento, string> = {
  entreno: 'Entrenamiento',
  comida: 'Comida',
  pesaje: 'Pesaje',
};

function dos(numero: number): string {
  return String(numero).padStart(2, '0');
}

interface Momento {
  anio: number;
  mes: number;
  dia: number;
  hora: number;
  minuto: number;
}

function leerFecha(texto: string): { anio: number; mes: number; dia: number } | null {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
  if (!partes) return null;
  const anio = Number(partes[1]);
  const mes = Number(partes[2]);
  const dia = Number(partes[3]);
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  const existe = fecha.getUTCFullYear() === anio && fecha.getUTCMonth() === mes - 1 && fecha.getUTCDate() === dia;
  return existe && anio >= 1970 ? { anio, mes, dia } : null;
}

function leerHora(texto: string): { hora: number; minuto: number } | null {
  const partes = /^(\d{2}):(\d{2})$/.exec(texto);
  if (!partes) return null;
  const hora = Number(partes[1]);
  const minuto = Number(partes[2]);
  return hora <= 23 && minuto <= 59 ? { hora, minuto } : null;
}

/** Suma minutos a una hora de reloj, pasando de día, de mes o de año si hace falta. */
function sumarMinutos(momento: Momento, minutos: number): Momento {
  const fecha = new Date(Date.UTC(momento.anio, momento.mes - 1, momento.dia, momento.hora, momento.minuto + minutos));
  return {
    anio: fecha.getUTCFullYear(),
    mes: fecha.getUTCMonth() + 1,
    dia: fecha.getUTCDate(),
    hora: fecha.getUTCHours(),
    minuto: fecha.getUTCMinutes(),
  };
}

/** Hora local flotante: AAAAMMDDTHHMMSS, sin «Z». */
function horaFlotante(momento: Momento): string {
  return `${momento.anio}${dos(momento.mes)}${dos(momento.dia)}T${dos(momento.hora)}${dos(momento.minuto)}00`;
}

/** Instante en UTC: AAAAMMDDTHHMMSSZ. */
function instanteUtc(fecha: Date): string {
  return (
    `${fecha.getUTCFullYear()}${dos(fecha.getUTCMonth() + 1)}${dos(fecha.getUTCDate())}` +
    `T${dos(fecha.getUTCHours())}${dos(fecha.getUTCMinutes())}${dos(fecha.getUTCSeconds())}Z`
  );
}

/** Escapa un texto según RFC 5545, 3.3.11: barra invertida, punto y coma, coma y salto de línea. */
export function escaparTexto(texto: string): string {
  return texto
    .replace(/\r\n?/g, '\n')
    // Caracteres de control que el formato no admite (se conservan el salto de línea y el tabulador).
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\;')
    .replace(/,/g, '\\,')
    .replace(/\n/g, '\\n');
}

function octetosDe(caracter: string): number {
  const codigo = caracter.codePointAt(0) ?? 0;
  if (codigo < 0x80) return 1;
  if (codigo < 0x800) return 2;
  if (codigo < 0x10000) return 3;
  return 4;
}

/**
 * Parte una línea larga en trozos de 75 octetos como mucho (RFC 5545, 3.1). Las líneas de
 * continuación empiezan por un espacio, que cuenta. Nunca corta un carácter por la mitad.
 */
export function plegarLinea(linea: string): string[] {
  const trozos: string[] = [];
  let actual = '';
  let octetos = 0;
  for (const caracter of linea) {
    const peso = octetosDe(caracter);
    if (octetos + peso > OCTETOS_POR_LINEA) {
      trozos.push(actual);
      actual = ' ';
      octetos = 1;
    }
    actual += caracter;
    octetos += peso;
  }
  trozos.push(actual);
  return trozos;
}

function duracionIso(minutos: number): string {
  const dias = Math.floor(minutos / 1440);
  const horas = Math.floor((minutos % 1440) / 60);
  const resto = minutos % 60;
  if (minutos === 0) return 'PT0M';
  const hora = horas || resto ? `T${horas ? `${horas}H` : ''}${resto ? `${resto}M` : ''}` : '';
  return `P${dias ? `${dias}D` : ''}${hora}`;
}

function validar(evento: EventoDeCalendario, indice: number, vistos: Set<string>): ErrorDeEvento[] {
  const errores: ErrorDeEvento[] = [];
  const anotar = (motivo: MotivoDeErrorDeEvento) => errores.push({ indice, motivo });

  if (!/^[A-Za-z0-9]+(-[A-Za-z0-9]+)*$/.test(evento.id) || evento.id.length > 80) anotar('id-no-valido');
  else if (vistos.has(evento.id)) anotar('id-repetido');
  vistos.add(evento.id);

  if (evento.titulo.trim() === '') anotar('titulo-vacio');
  if (!leerFecha(evento.fecha)) anotar('fecha-no-valida');
  if (!leerHora(evento.hora)) anotar('hora-no-valida');
  if (!Number.isInteger(evento.duracionMin) || evento.duracionMin < 1 || evento.duracionMin > MINUTOS_MAXIMOS) {
    anotar('duracion-no-valida');
  }
  const aviso = evento.avisoMinAntes;
  if (aviso !== undefined && aviso !== null && (!Number.isInteger(aviso) || aviso < 0 || aviso > AVISO_MAXIMO_MIN)) {
    anotar('aviso-no-valido');
  }
  return errores;
}

function lineasDeEvento(evento: EventoDeCalendario, sello: string): string[] {
  const fecha = leerFecha(evento.fecha);
  const hora = leerHora(evento.hora);
  if (!fecha || !hora) return [];
  const comienzo: Momento = { ...fecha, ...hora };
  const titulo = escaparTexto(evento.titulo.trim());

  const lineas = [
    'BEGIN:VEVENT',
    `UID:${evento.id}@${DOMINIO_UID}`,
    `DTSTAMP:${sello}`,
    `DTSTART:${horaFlotante(comienzo)}`,
    `DTEND:${horaFlotante(sumarMinutos(comienzo, evento.duracionMin))}`,
    `SUMMARY:${titulo}`,
  ];
  const notas = evento.notas?.trim();
  if (notas) lineas.push(`DESCRIPTION:${escaparTexto(notas)}`);
  lineas.push(`CATEGORIES:${escaparTexto(CATEGORIA[evento.tipo])}`);

  if (evento.avisoMinAntes !== undefined && evento.avisoMinAntes !== null) {
    const antes = evento.avisoMinAntes;
    lineas.push(
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${titulo}`,
      `TRIGGER:${antes === 0 ? '' : '-'}${duracionIso(antes)}`,
      'END:VALARM',
    );
  }
  lineas.push('END:VEVENT');
  return lineas;
}

/**
 * Compone el archivo .ics con los eventos recibidos, ordenados por día y hora.
 * No genera nada si algún evento tiene un dato imposible: devuelve la lista de errores.
 */
export function generarIcs(eventos: readonly EventoDeCalendario[], opciones: OpcionesDeIcs): ResultadoDeIcs {
  if (Number.isNaN(opciones.generadoEl.getTime())) return { ok: false, motivo: 'fecha-de-generacion-no-valida' };
  if (eventos.length === 0) return { ok: false, motivo: 'sin-eventos' };

  const vistos = new Set<string>();
  const errores = eventos.flatMap((evento, indice) => validar(evento, indice, vistos));
  if (errores.length > 0) return { ok: false, motivo: 'eventos-no-validos', errores };

  const sello = instanteUtc(opciones.generadoEl);
  const ordenados = [...eventos].sort(
    (a, b) => a.fecha.localeCompare(b.fecha) || a.hora.localeCompare(b.hora) || a.id.localeCompare(b.id),
  );

  const lineas = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:${PRODID}`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    ...ordenados.flatMap((evento) => lineasDeEvento(evento, sello)),
    'END:VCALENDAR',
  ];

  // RFC 5545, 3.1: cada línea termina en CRLF, también la última.
  const texto = lineas.flatMap(plegarLinea).join('\r\n') + '\r\n';
  return { ok: true, texto, eventos: ordenados.length };
}

/** Nombre del archivo para la semana que empieza el día indicado: «tandem-semana-2026-12-14.ics». */
export function nombreDeArchivoIcs(primerDia: string): string {
  return leerFecha(primerDia) ? `tandem-semana-${primerDia}.ics` : 'tandem.ics';
}
