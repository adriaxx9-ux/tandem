/** Fechas de la pantalla Entreno, en español de España. Solo dan formato. */

const DIA_CORTO = new Intl.DateTimeFormat('es-ES', { weekday: 'short', timeZone: 'UTC' });
const DIA_LARGO = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });

function aFecha(texto: string): Date {
  return new Date(`${texto}T00:00:00Z`);
}

/** «lun». */
export function diaCorto(fecha: string): string {
  return DIA_CORTO.format(aFecha(fecha)).replace(/\./g, '');
}

/** «28». */
export function numeroDelDia(fecha: string): string {
  return String(aFecha(fecha).getUTCDate());
}

/** «sábado 28 de noviembre» (04, 1.5: sin coma). */
export function diaLargo(fecha: string): string {
  return DIA_LARGO.format(aFecha(fecha)).replace(',', '');
}

export function conMayuscula(texto: string): string {
  return texto.charAt(0).toLocaleUpperCase('es-ES') + texto.slice(1);
}
