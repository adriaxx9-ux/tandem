/**
 * Cambios del plan de dieta: alimentos y comidas sustituidos, ligados al día y a la comida.
 *
 * Los cambios se guardan en el orden en que se hacen (el identificador crece) y cada uno lleva el
 * día completo tal como quedó; `reconstruirDia` (menu.ts) devuelve el menú con el último. Por eso
 * no se «corrigen»: se deshace el último y se hace otro. Borrar uno de en medio dejaría los
 * siguientes apoyados en un estado que ya no existe, y no se permite.
 */
import { bd, type BaseTandem } from '../bd';
import {
  detalleDe,
  esquemaCambioDeDieta,
  esquemaFecha,
  fallo,
  type FilaCambioDeDieta,
  type ResultadoDeRegistro,
} from './esquemas';

function comprobarFecha(fecha: string): void {
  if (!esquemaFecha.safeParse(fecha).success) throw new RangeError(`Fecha no válida: ${fecha}`);
}

function ordenar(filas: FilaCambioDeDieta[]): FilaCambioDeDieta[] {
  return filas.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id - b.id);
}

export async function registrarCambio(entrada: unknown, base: BaseTandem = bd): Promise<ResultadoDeRegistro<FilaCambioDeDieta>> {
  const validada = esquemaCambioDeDieta.safeParse(entrada);
  if (!validada.success) return fallo('datos-no-validos', detalleDe(validada.error));
  const id = await base.cambiosDeDieta.add(validada.data);
  return { ok: true, valor: { ...validada.data, id } };
}

/** Cambios de un día, del primero al último. */
export async function leerCambiosDelDia(fecha: string, base: BaseTandem = bd): Promise<FilaCambioDeDieta[]> {
  comprobarFecha(fecha);
  return ordenar(await base.cambiosDeDieta.where('fecha').equals(fecha).toArray());
}

/** Cambios entre dos días, ambos incluidos (por ejemplo, las cuatro semanas de un plan). */
export async function leerCambiosEntre(desde: string, hasta: string, base: BaseTandem = bd): Promise<FilaCambioDeDieta[]> {
  comprobarFecha(desde);
  comprobarFecha(hasta);
  if (desde > hasta) return [];
  return ordenar(await base.cambiosDeDieta.where('fecha').between(desde, hasta, true, true).toArray());
}

/** Deshace el último cambio de un día. Devuelve el cambio borrado, o `no-existe` si no había ninguno. */
export async function deshacerUltimoCambio(fecha: string, base: BaseTandem = bd): Promise<ResultadoDeRegistro<FilaCambioDeDieta>> {
  comprobarFecha(fecha);
  return base.transaction('rw', base.cambiosDeDieta, async () => {
    const filas = await base.cambiosDeDieta.where('fecha').equals(fecha).toArray();
    if (filas.length === 0) return fallo('no-existe');
    const ultimo = filas.reduce((a, b) => (b.id > a.id ? b : a));
    await base.cambiosDeDieta.delete(ultimo.id);
    return { ok: true as const, valor: ultimo };
  });
}

/** Borra un cambio concreto, solo si es el último de su día. */
export async function borrarCambio(id: number, base: BaseTandem = bd): Promise<ResultadoDeRegistro<FilaCambioDeDieta>> {
  return base.transaction('rw', base.cambiosDeDieta, async () => {
    const fila = await base.cambiosDeDieta.get(id);
    if (fila === undefined) return fallo('no-existe');
    const posteriores = await base.cambiosDeDieta
      .where('fecha')
      .equals(fila.fecha)
      .filter((f) => f.id > id)
      .count();
    if (posteriores > 0) return fallo('no-es-el-ultimo');
    await base.cambiosDeDieta.delete(id);
    return { ok: true as const, valor: fila };
  });
}

/** Vuelve al menú del plan en un día: borra todos sus cambios. Devuelve cuántos había. */
export async function borrarCambiosDelDia(fecha: string, base: BaseTandem = bd): Promise<number> {
  comprobarFecha(fecha);
  return base.cambiosDeDieta.where('fecha').equals(fecha).delete();
}
