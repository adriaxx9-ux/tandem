/**
 * Rangos de fechas para las consultas del registro: una semana (de lunes a domingo) y los
 * últimos N días. Fechas en AAAA-MM-DD; se cuentan como días de calendario, sin horas ni zona
 * horaria (se calcula en UTC solo para contar días). No lee el reloj: el día de partida llega
 * como parámetro.
 */

const MS_POR_DIA = 86_400_000;

export interface Rango {
  /** Primer día, incluido. */
  desde: string;
  /** Último día, incluido. */
  hasta: string;
}

function numeroDeDia(fecha: string): number {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  return Math.round(Date.UTC(anio ?? 0, (mes ?? 1) - 1, dia ?? 1) / MS_POR_DIA);
}

function fechaDeNumero(numero: number): string {
  const f = new Date(numero * MS_POR_DIA);
  const dos = (n: number): string => String(n).padStart(2, '0');
  return `${String(f.getUTCFullYear()).padStart(4, '0')}-${dos(f.getUTCMonth() + 1)}-${dos(f.getUTCDate())}`;
}

/** La fecha `dias` días después (o antes, si es negativo). */
export function sumarDias(fecha: string, dias: number): string {
  return fechaDeNumero(numeroDeDia(fecha) + dias);
}

/** La semana de esa fecha, de lunes a domingo. */
export function semanaDe(fecha: string): Rango {
  const n = numeroDeDia(fecha);
  const lunes = n - ((new Date(n * MS_POR_DIA).getUTCDay() + 6) % 7);
  return { desde: fechaDeNumero(lunes), hasta: fechaDeNumero(lunes + 6) };
}

/** Los `dias` días que acaban en `hasta`, ambos incluidos. «El último mes» son 30 días. */
export function ultimosDias(hasta: string, dias: number): Rango {
  if (!Number.isInteger(dias) || dias < 1) throw new RangeError('El número de días debe ser un entero positivo');
  return { desde: sumarDias(hasta, -(dias - 1)), hasta };
}

/** Días que cuenta «el último mes» en las consultas. */
export const DIAS_DEL_ULTIMO_MES = 30;
