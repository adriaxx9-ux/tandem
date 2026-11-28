/** Fechas de la pantalla Dieta, en español de España. Solo dan formato. */

const DIA_CORTO = new Intl.DateTimeFormat('es-ES', { weekday: 'short', timeZone: 'UTC' });
const DIA_LARGO = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const DIA_Y_MES = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const MES = new Intl.DateTimeFormat('es-ES', { month: 'long', timeZone: 'UTC' });

function aFecha(texto: string): Date {
  return new Date(`${texto}T00:00:00Z`);
}

function sinPunto(texto: string): string {
  return texto.replace(/\./g, '');
}

/** «lun». */
export function diaCorto(fecha: string): string {
  return sinPunto(DIA_CORTO.format(aFecha(fecha)));
}

/** Número del día del mes: «28». */
export function numeroDelDia(fecha: string): string {
  return String(aFecha(fecha).getUTCDate());
}

/** «sábado, 28 de noviembre». */
export function diaLargo(fecha: string): string {
  return DIA_LARGO.format(aFecha(fecha));
}

/** «28 nov». */
export function diaYMes(fecha: string): string {
  return sinPunto(DIA_Y_MES.format(aFecha(fecha)));
}

/** «noviembre». */
export function mesDe(fecha: string): string {
  return MES.format(aFecha(fecha));
}

/** Primera letra en mayúscula, para un título que empieza por el día. */
export function conMayuscula(texto: string): string {
  return texto.charAt(0).toLocaleUpperCase('es-ES') + texto.slice(1);
}
