/** Fechas del motor de progreso: reutiliza las del motor de entrenamiento y añade la semana de lunes a domingo. */
import { diaDeLaSemana, diasEntre, fechaValida, sumarDias } from '../entreno/fechas';

export { diaDeLaSemana, diasEntre, fechaValida, sumarDias };

/** El lunes de la semana de esa fecha. */
export function lunesDe(fecha: string): string {
  return sumarDias(fecha, -diaDeLaSemana(fecha));
}

/** Los siete días de la semana de esa fecha, de lunes a domingo. */
export function diasDeLaSemana(fecha: string): string[] {
  const lunes = lunesDe(fecha);
  return Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i));
}

/** Lanza `RangeError` si la fecha no tiene la forma AAAA-MM-DD o no existe. */
export function exigirFecha(fecha: string): void {
  if (!fechaValida(fecha)) throw new RangeError(`Fecha no válida: ${fecha}`);
}
