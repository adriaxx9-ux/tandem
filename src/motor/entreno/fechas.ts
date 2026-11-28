/** Fechas de calendario AAAA-MM-DD, sin leer el reloj. */

const FORMA_FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;

function aUtc(fecha: string): number | undefined {
  const m = FORMA_FECHA.exec(fecha);
  if (!m) return undefined;
  const [a, mes, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const f = new Date(Date.UTC(a, mes - 1, d));
  if (f.getUTCFullYear() !== a || f.getUTCMonth() !== mes - 1 || f.getUTCDate() !== d) return undefined;
  return f.getTime();
}

export function fechaValida(fecha: string): boolean {
  return aUtc(fecha) !== undefined;
}

/** Suma días a una fecha válida. */
export function sumarDias(fecha: string, dias: number): string {
  const t = aUtc(fecha);
  if (t === undefined) throw new RangeError(`Fecha no válida: ${fecha}`);
  const f = new Date(t + dias * 86_400_000);
  const dos = (n: number): string => String(n).padStart(2, '0');
  return `${f.getUTCFullYear()}-${dos(f.getUTCMonth() + 1)}-${dos(f.getUTCDate())}`;
}

/** Días de `desde` a `hasta` (negativo si `hasta` es anterior). */
export function diasEntre(desde: string, hasta: string): number {
  const a = aUtc(desde);
  const b = aUtc(hasta);
  if (a === undefined || b === undefined) throw new RangeError('Fecha no válida');
  return Math.round((b - a) / 86_400_000);
}

/** 0 = lunes … 6 = domingo. */
export function diaDeLaSemana(fecha: string): number {
  const t = aUtc(fecha);
  if (t === undefined) throw new RangeError(`Fecha no válida: ${fecha}`);
  return (new Date(t).getUTCDay() + 6) % 7;
}
