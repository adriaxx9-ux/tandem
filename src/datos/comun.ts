/**
 * Piezas comunes de los esquemas de la capa de datos: fechas, horas, instantes, identificadores,
 * valores JSON acotados y la forma del resultado de las funciones que guardan.
 *
 * Este archivo importa Zod: lo cargan las funciones de lectura y escritura, nunca el arranque de
 * la app (`bd.ts` solo importa tipos).
 */
import { z } from 'zod';
import { esquemaFecha } from './perfil';

export { esquemaFecha };

/** Hora del día en HH:MM, de 00:00 a 23:59. */
export const esquemaHora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'La hora debe ser HH:MM');

/** Instante con fecha y hora en ISO 8601 (lo que da `Date.toISOString()`). Debe poder leerse como fecha. */
export const esquemaInstante = z
  .string()
  .max(40)
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/)
  .refine((texto) => !Number.isNaN(Date.parse(texto)), 'El instante no se puede leer');

/** Mes de calendario, AAAA-MM. */
export const esquemaMes = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'El mes debe ser AAAA-MM');

/** Identificador numérico que pone la base (clave que crece sola). */
export const identificador = z.number().int().positive();

function esLunes(fecha: string): boolean {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  return new Date(Date.UTC(anio ?? 0, (mes ?? 1) - 1, dia ?? 1)).getUTCDay() === 1;
}

/** Fecha AAAA-MM-DD que cae en lunes (las semanas del plan empiezan en lunes). */
export const esquemaLunes = esquemaFecha.refine(esLunes, 'La fecha debe ser un lunes');

/**
 * Valor JSON cualquiera (texto, número, booleano, null, lista u objeto) con un tope de tamaño.
 * Sirve para contenido cuya forma definirá otra capa (revisiones, propuestas de la IA): se
 * comprueba que es JSON de verdad y que no es desmesurado, no lo que significa.
 */
export function esquemaJson(caracteresMaximos: number) {
  return z.json().refine((valor) => JSON.stringify(valor).length <= caracteresMaximos, 'El contenido es demasiado grande');
}

export type ValorJson = z.infer<ReturnType<typeof esquemaJson>>;

/* --- Resultado común de las funciones que guardan --- */

export type MotivoComun =
  /** Lo que se quería guardar no cumple el esquema. */
  | 'datos-no-validos'
  /** No hay ninguna fila con esa clave. */
  | 'no-existe'
  /** Ya hay una fila que ocupa ese sitio (misma clave de negocio): no se duplica ni se pisa. */
  | 'ya-existe';

export type Resultado<T, M extends string = MotivoComun> = { ok: true; valor: T } | { ok: false; motivo: M; detalle?: string };

export function fallo<M extends string>(motivo: M, detalle?: string): { ok: false; motivo: M; detalle?: string } {
  return { ok: false, motivo, ...(detalle !== undefined ? { detalle } : {}) };
}

/** Primer problema de una validación de Zod, en texto, para depurar. */
export function detalleDe(error: z.ZodError): string {
  const primero = error.issues[0];
  if (!primero) return 'datos no válidos';
  return primero.path.length > 0 ? `${primero.path.join('.')}: ${primero.message}` : primero.message;
}

/** Las consultas con una fecha mal escrita lanzan un error en vez de devolver una lista vacía. */
export function comprobarFecha(fecha: string): void {
  if (!esquemaFecha.safeParse(fecha).success) throw new RangeError(`Fecha no válida: ${fecha}`);
}

/** Primer valor repetido de una lista, o undefined. */
export function repetido<T>(valores: readonly T[]): T | undefined {
  const vistos = new Set<T>();
  for (const v of valores) {
    if (vistos.has(v)) return v;
    vistos.add(v);
  }
  return undefined;
}
