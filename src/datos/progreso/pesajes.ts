/**
 * Pesajes apuntados a mano. El peso que llega de Salud no se copia aquí: se queda en su tabla
 * (../salud) y `pesosParaElMotor` junta los dos sin duplicar.
 */
import { bd, type BaseTandem } from '../bd';
import { comprobarFecha, detalleDe, fallo, type Resultado } from '../comun';
import type { FilaSaludDia } from '../salud/esquemas';
import { esquemaPesaje, type FilaPesaje } from './esquemas';

function ordenar(filas: FilaPesaje[]): FilaPesaje[] {
  return filas.sort((a, b) => a.fecha.localeCompare(b.fecha) || (a.hora ?? '').localeCompare(b.hora ?? '') || a.id - b.id);
}

export async function registrarPesaje(entrada: unknown, base: BaseTandem = bd): Promise<Resultado<FilaPesaje>> {
  const validada = esquemaPesaje.safeParse(entrada);
  if (!validada.success) return fallo('datos-no-validos', detalleDe(validada.error));
  const id = await base.pesajes.add(validada.data);
  return { ok: true, valor: { ...validada.data, id } };
}

export async function corregirPesaje(id: number, entrada: unknown, base: BaseTandem = bd): Promise<Resultado<FilaPesaje>> {
  const validada = esquemaPesaje.safeParse(entrada);
  if (!validada.success) return fallo('datos-no-validos', detalleDe(validada.error));
  return base.transaction('rw', base.pesajes, async () => {
    if ((await base.pesajes.get(id)) === undefined) return fallo('no-existe');
    const fila: FilaPesaje = { ...validada.data, id };
    await base.pesajes.put(fila);
    return { ok: true as const, valor: fila };
  });
}

export async function borrarPesaje(id: number, base: BaseTandem = bd): Promise<Resultado<FilaPesaje>> {
  return base.transaction('rw', base.pesajes, async () => {
    const fila = await base.pesajes.get(id);
    if (fila === undefined) return fallo('no-existe');
    await base.pesajes.delete(id);
    return { ok: true as const, valor: fila };
  });
}

/** Los pesajes entre dos días, ambos incluidos, por fecha y hora. */
export async function leerPesajesEntre(desde: string, hasta: string, base: BaseTandem = bd): Promise<FilaPesaje[]> {
  comprobarFecha(desde);
  comprobarFecha(hasta);
  if (desde > hasta) return [];
  return ordenar(await base.pesajes.where('fecha').between(desde, hasta, true, true).toArray());
}

/** Todos los pesajes, del más antiguo al más reciente. */
export async function leerPesajes(base: BaseTandem = bd): Promise<FilaPesaje[]> {
  return ordenar(await base.pesajes.toArray());
}

export async function leerUltimoPesaje(base: BaseTandem = bd): Promise<FilaPesaje | null> {
  return (await leerPesajes(base)).at(-1) ?? null;
}

/** Un peso con su día y de dónde sale. Tiene la forma que pide el motor de progreso (`Pesaje`: fecha y pesoKg). */
export interface PesoConOrigen {
  fecha: string;
  pesoKg: number;
  origen: 'manual' | 'salud';
}

/**
 * Los pesos que se entregan al motor de progreso: los apuntados a mano y, solo en los días sin
 * ninguno a mano, el de Salud. Así un peso que está en los dos sitios no cuenta dos veces.
 */
export function pesosParaElMotor(
  pesajes: readonly Pick<FilaPesaje, 'fecha' | 'pesoKg'>[],
  salud: readonly Pick<FilaSaludDia, 'fecha' | 'pesoKg'>[] = [],
): PesoConOrigen[] {
  const conPesajeManual = new Set(pesajes.map((p) => p.fecha));
  const pesos: PesoConOrigen[] = pesajes.map((p) => ({ fecha: p.fecha, pesoKg: p.pesoKg, origen: 'manual' }));
  for (const dia of salud) {
    if (dia.pesoKg !== undefined && !conPesajeManual.has(dia.fecha)) pesos.push({ fecha: dia.fecha, pesoKg: dia.pesoKg, origen: 'salud' });
  }
  return pesos.sort((a, b) => a.fecha.localeCompare(b.fecha));
}
