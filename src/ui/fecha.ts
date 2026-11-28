/**
 * Fechas de calendario en la capa de interfaz. El motor nunca lee el reloj:
 * la fecha de hoy se obtiene aquí (fecha local) y se le pasa como dato.
 * Todas las fechas van sin hora, en formato AAAA-MM-DD.
 */

function dosCifras(numero: number): string {
  return String(numero).padStart(2, '0');
}

function aTexto(fecha: Date): string {
  return `${fecha.getUTCFullYear()}-${dosCifras(fecha.getUTCMonth() + 1)}-${dosCifras(fecha.getUTCDate())}`;
}

function aFecha(texto: string): Date {
  const fecha = new Date(`${texto}T00:00:00Z`);
  if (Number.isNaN(fecha.getTime())) throw new RangeError('Fecha no válida');
  return fecha;
}

/** La fecha de hoy según el reloj del dispositivo. */
export function fechaLocalDeHoy(ahora: Date = new Date()): string {
  return `${ahora.getFullYear()}-${dosCifras(ahora.getMonth() + 1)}-${dosCifras(ahora.getDate())}`;
}

/** Desplaza una fecha un número de días (negativo: hacia atrás). */
export function sumarDias(fecha: string, dias: number): string {
  const resultado = aFecha(fecha);
  resultado.setUTCDate(resultado.getUTCDate() + dias);
  return aTexto(resultado);
}

/** Desplaza una fecha un número de años (negativo: hacia atrás). */
export function sumarAnios(fecha: string, anios: number): string {
  const resultado = aFecha(fecha);
  resultado.setUTCFullYear(resultado.getUTCFullYear() + anios);
  return aTexto(resultado);
}

const FORMATO_LARGO = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const FORMATO_DE_HOY = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });

/** «20 de mayo de 1990». */
export function formatearFecha(fecha: string): string {
  return FORMATO_LARGO.format(aFecha(fecha));
}

/** «viernes, 27 de noviembre»: la línea de apoyo de la pantalla Hoy. */
export function formatearDiaDeHoy(fecha: string): string {
  return FORMATO_DE_HOY.format(aFecha(fecha));
}
