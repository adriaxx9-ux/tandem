/**
 * Revisiones respondidas: la semanal y la mensual de cada experto, aceptadas o rechazadas.
 * Quedan todas guardadas (son el historial que enseña Expertos). Una revisión por experto, tipo
 * y periodo: responderla otra vez devuelve `ya-existe`. Cada una guarda los avisos que dio el
 * motor, para dárselos a la revisión siguiente (`leerAvisosAnteriores`).
 */
import type { IdDeAvisoDeRevision } from '../../motor/progreso/revision';
import { bd, type BaseTandem } from '../bd';
import { comprobarFecha, detalleDe, fallo, type Resultado } from '../comun';
import { esquemaRevision, type AjusteDePlan, type FilaRevision } from './esquemas';

function ordenar(filas: FilaRevision[]): FilaRevision[] {
  return filas.sort((a, b) => a.respondida.localeCompare(b.respondida) || a.id - b.id);
}

export async function registrarRevision(entrada: unknown, base: BaseTandem = bd): Promise<Resultado<FilaRevision>> {
  const validada = esquemaRevision.safeParse(entrada);
  if (!validada.success) return fallo('datos-no-validos', detalleDe(validada.error));
  const datos = validada.data;
  return base.transaction('rw', base.revisiones, async () => {
    const delPeriodo = await base.revisiones.where('[experto+desde]').equals([datos.experto, datos.desde]).toArray();
    if (delPeriodo.some((r) => r.tipo === datos.tipo)) return fallo('ya-existe');
    const id = await base.revisiones.add(datos);
    return { ok: true as const, valor: { ...datos, id } };
  });
}

export async function borrarRevision(id: number, base: BaseTandem = bd): Promise<Resultado<FilaRevision>> {
  return base.transaction('rw', base.revisiones, async () => {
    const fila = await base.revisiones.get(id);
    if (fila === undefined) return fallo('no-existe');
    await base.revisiones.delete(id);
    return { ok: true as const, valor: fila };
  });
}

/** Todas las revisiones, de la más antigua a la más reciente. */
export async function leerRevisiones(base: BaseTandem = bd): Promise<FilaRevision[]> {
  return ordenar(await base.revisiones.toArray());
}

/** Las revisiones respondidas entre dos días, ambos incluidos. */
export async function leerRevisionesEntre(desde: string, hasta: string, base: BaseTandem = bd): Promise<FilaRevision[]> {
  comprobarFecha(desde);
  comprobarFecha(hasta);
  if (desde > hasta) return [];
  return ordenar(await base.revisiones.where('fecha').between(desde, hasta, true, true).toArray());
}

/** La revisión de ese experto, tipo y periodo, si ya se respondió. */
export async function leerRevisionDelPeriodo(
  experto: FilaRevision['experto'],
  tipo: FilaRevision['tipo'],
  desde: string,
  base: BaseTandem = bd,
): Promise<FilaRevision | null> {
  comprobarFecha(desde);
  const delPeriodo = await base.revisiones.where('[experto+desde]').equals([experto, desde]).toArray();
  return delPeriodo.find((r) => r.tipo === tipo) ?? null;
}

/**
 * Los avisos de la revisión anterior de ese experto y tipo, se aceptara o se rechazara: lo que el
 * motor de progreso pide como `avisosAnteriores` (P9 del revisor: `sin-margen-para-aflojar` dos
 * veces seguidas lleva texto de consulta). «Anterior» es la del periodo más reciente que empieza
 * antes de `desde`, el primer día del periodo que se va a revisar; si se respondió dos veces el
 * mismo periodo (no debería: `registrarRevision` lo impide), vale la última respondida. Lista
 * vacía si no hay ninguna.
 */
export async function leerAvisosAnteriores(
  experto: FilaRevision['experto'],
  tipo: FilaRevision['tipo'],
  desde: string,
  base: BaseTandem = bd,
): Promise<IdDeAvisoDeRevision[]> {
  comprobarFecha(desde);
  // Las de ese experto con el primer día anterior a `desde` (las fechas AAAA-MM-DD se ordenan como texto).
  const anteriores = (await base.revisiones.where('[experto+desde]').between([experto, ''], [experto, desde], true, false).toArray()).filter((r) => r.tipo === tipo);
  const ultima = anteriores.sort((a, b) => a.desde.localeCompare(b.desde) || a.respondida.localeCompare(b.respondida) || a.id - b.id).at(-1);
  return ultima === undefined ? [] : [...ultima.avisos];
}

/**
 * El ajuste del plan de la última revisión aceptada que recalculó el plan, con el instante en
 * que se aceptó. Es lo que el motor de progreso llama `ajuste` (`entradaVigente`). Si el perfil
 * se cambió después de `respondida`, el ajuste ya no vale: lo decide quien llama, comparando con
 * la fecha de actualización del perfil.
 */
export async function leerAjusteDePlanVigente(base: BaseTandem = bd): Promise<{ ajuste: AjusteDePlan; respondida: string } | null> {
  const conAjuste = (await leerRevisiones(base)).filter((r) => r.estado === 'aceptada' && r.ajusteDePlan !== undefined);
  const ultima = conAjuste.at(-1);
  return ultima?.ajusteDePlan !== undefined ? { ajuste: ultima.ajusteDePlan, respondida: ultima.respondida } : null;
}
