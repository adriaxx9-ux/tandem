/**
 * Agua: cada vaso o botella es un registro con su día, su hora y sus mililitros.
 * Todo lo que entra se valida con `esquemaAgua`. Ninguna función lee el reloj.
 */
import { bd, type BaseTandem } from '../bd';
import { detalleDe, esquemaAgua, esquemaFecha, fallo, type FilaAgua, type ResultadoDeRegistro } from './esquemas';

function comprobarFecha(fecha: string): void {
  if (!esquemaFecha.safeParse(fecha).success) throw new RangeError(`Fecha no válida: ${fecha}`);
}

function ordenar(filas: FilaAgua[]): FilaAgua[] {
  return filas.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.hora.localeCompare(b.hora) || a.id - b.id);
}

export async function registrarAgua(entrada: unknown, base: BaseTandem = bd): Promise<ResultadoDeRegistro<FilaAgua>> {
  const validada = esquemaAgua.safeParse(entrada);
  if (!validada.success) return fallo('datos-no-validos', detalleDe(validada.error));
  const id = await base.agua.add(validada.data);
  return { ok: true, valor: { ...validada.data, id } };
}

export async function corregirAgua(id: number, entrada: unknown, base: BaseTandem = bd): Promise<ResultadoDeRegistro<FilaAgua>> {
  const validada = esquemaAgua.safeParse(entrada);
  if (!validada.success) return fallo('datos-no-validos', detalleDe(validada.error));
  return base.transaction('rw', base.agua, async () => {
    if ((await base.agua.get(id)) === undefined) return fallo('no-existe');
    const fila: FilaAgua = { ...validada.data, id };
    await base.agua.put(fila);
    return { ok: true as const, valor: fila };
  });
}

export async function borrarAgua(id: number, base: BaseTandem = bd): Promise<ResultadoDeRegistro<FilaAgua>> {
  return base.transaction('rw', base.agua, async () => {
    const fila = await base.agua.get(id);
    if (fila === undefined) return fallo('no-existe');
    await base.agua.delete(id);
    return { ok: true as const, valor: fila };
  });
}

/** Los registros de agua de un día, por hora. */
export async function leerAguaDelDia(fecha: string, base: BaseTandem = bd): Promise<FilaAgua[]> {
  comprobarFecha(fecha);
  return ordenar(await base.agua.where('fecha').equals(fecha).toArray());
}

/** Los registros de agua entre dos días, ambos incluidos. */
export async function leerAguaEntre(desde: string, hasta: string, base: BaseTandem = bd): Promise<FilaAgua[]> {
  comprobarFecha(desde);
  comprobarFecha(hasta);
  if (desde > hasta) return [];
  return ordenar(await base.agua.where('fecha').between(desde, hasta, true, true).toArray());
}

/** Mililitros sumados de una lista de registros. */
export function totalDeAgua(filas: readonly Pick<FilaAgua, 'ml'>[]): number {
  return filas.reduce((total, f) => total + f.ml, 0);
}

/** Mililitros por día, para una semana o un mes. Solo aparecen los días con algún registro. */
export function aguaPorDia(filas: readonly Pick<FilaAgua, 'fecha' | 'ml'>[]): Map<string, number> {
  const dias = new Map<string, number>();
  for (const f of filas) dias.set(f.fecha, (dias.get(f.fecha) ?? 0) + f.ml);
  return dias;
}
