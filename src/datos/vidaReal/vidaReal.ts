/**
 * Vida real: días saltados, viajes y enfermedades, cada uno con su primer y su último día.
 *
 * Dos del mismo tipo no se pueden pisar (no hay dos viajes a la vez ni un día saltado dos
 * veces): devuelve `ya-existe`. De tipos distintos sí (ponerse enfermo durante un viaje).
 * Son pocas filas (unas decenas al año), así que las consultas las leen todas y filtran.
 */
import { bd, type BaseTandem } from '../bd';
import { comprobarFecha, detalleDe, fallo, type Resultado } from '../comun';
import { esquemaVidaReal, type FilaVidaReal, type TipoDeVidaReal, type VidaReal } from './esquemas';

type Tramo = Pick<VidaReal, 'desde' | 'hasta'>;

/** ¿Cae ese día dentro? Uno abierto (`hasta: null`) cubre desde su primer día en adelante. Código puro. */
export function cubre(tramo: Tramo, fecha: string): boolean {
  return tramo.desde <= fecha && (tramo.hasta === null || fecha <= tramo.hasta);
}

function sePisan(a: Tramo, b: Tramo): boolean {
  return (a.hasta === null || b.desde <= a.hasta) && (b.hasta === null || a.desde <= b.hasta);
}

function ordenar(filas: FilaVidaReal[]): FilaVidaReal[] {
  return filas.sort((a, b) => a.desde.localeCompare(b.desde) || a.id - b.id);
}

async function chocaConOtro(base: BaseTandem, nuevo: VidaReal, salvoId?: number): Promise<boolean> {
  const todos = await base.vidaReal.toArray();
  return todos.some((p) => p.id !== salvoId && p.tipo === nuevo.tipo && sePisan(p, nuevo));
}

export async function registrarVidaReal(entrada: unknown, base: BaseTandem = bd): Promise<Resultado<FilaVidaReal>> {
  const validada = esquemaVidaReal.safeParse(entrada);
  if (!validada.success) return fallo('datos-no-validos', detalleDe(validada.error));
  const datos = validada.data;
  return base.transaction('rw', base.vidaReal, async () => {
    if (await chocaConOtro(base, datos)) return fallo('ya-existe');
    const id = await base.vidaReal.add(datos);
    return { ok: true as const, valor: { ...datos, id } };
  });
}

/** Sustituye los datos de uno ya guardado (cambiar la fecha de vuelta, añadir la respuesta de hoy al detalle…). */
export async function corregirVidaReal(id: number, entrada: unknown, base: BaseTandem = bd): Promise<Resultado<FilaVidaReal>> {
  const validada = esquemaVidaReal.safeParse(entrada);
  if (!validada.success) return fallo('datos-no-validos', detalleDe(validada.error));
  const datos = validada.data;
  return base.transaction('rw', base.vidaReal, async () => {
    if ((await base.vidaReal.get(id)) === undefined) return fallo('no-existe');
    if (await chocaConOtro(base, datos, id)) return fallo('ya-existe');
    const fila: FilaVidaReal = { ...datos, id };
    await base.vidaReal.put(fila);
    return { ok: true as const, valor: fila };
  });
}

/** Pone el último día a uno abierto o lo cambia («Terminar» el viaje, «Ya estoy bien»). */
export async function terminarVidaReal(id: number, hasta: string, base: BaseTandem = bd): Promise<Resultado<FilaVidaReal>> {
  const previa = await base.vidaReal.get(id);
  if (previa === undefined) return fallo('no-existe');
  const { id: _id, ...datos } = previa;
  return corregirVidaReal(id, { ...datos, hasta }, base);
}

export async function borrarVidaReal(id: number, base: BaseTandem = bd): Promise<Resultado<FilaVidaReal>> {
  return base.transaction('rw', base.vidaReal, async () => {
    const fila = await base.vidaReal.get(id);
    if (fila === undefined) return fallo('no-existe');
    await base.vidaReal.delete(id);
    return { ok: true as const, valor: fila };
  });
}

/** Todo lo que toca algún día entre los dos dados, ambos incluidos, por fecha de comienzo. */
export async function leerVidaRealEntre(desde: string, hasta: string, base: BaseTandem = bd): Promise<FilaVidaReal[]> {
  comprobarFecha(desde);
  comprobarFecha(hasta);
  if (desde > hasta) return [];
  return ordenar((await base.vidaReal.toArray()).filter((p) => sePisan(p, { desde, hasta })));
}

/** Lo que está en marcha ese día (puede haber más de uno, de tipos distintos). */
export async function leerVidaRealDelDia(fecha: string, base: BaseTandem = bd): Promise<FilaVidaReal[]> {
  return leerVidaRealEntre(fecha, fecha, base);
}

/** ¿Hay algo de ese tipo en marcha ese día? Para `saltado` del motor de progreso: `hayVidaReal(filas, 'dia-saltado', fecha)`. Código puro. */
export function hayVidaReal(filas: readonly Pick<FilaVidaReal, 'tipo' | 'desde' | 'hasta'>[], tipo: TipoDeVidaReal, fecha: string): boolean {
  return filas.some((p) => p.tipo === tipo && cubre(p, fecha));
}
