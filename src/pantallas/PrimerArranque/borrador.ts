/**
 * Borrador del cuestionario: lo respondido hasta ahora y el paso en el que se
 * está, guardado en la tabla `borradores` para retomar donde se dejó.
 *
 * Hay dos borradores que no se mezclan nunca:
 * - el del primer arranque (sin perfil guardado), con el identificador de siempre;
 * - el de la repetición desde Perfil, con otro identificador y la huella del perfil
 *   del que partió. Si ese perfil ya no es el guardado (se terminó la repetición, se
 *   restauró una copia…), el borrador ya no vale y se borra.
 */
import { bd } from '../../datos/bd';
import type { Perfil } from '../../datos/perfil';
import { leerRespuestas } from './respuestas';
import type { Respuestas } from './respuestas';

export type TipoDeBorrador = 'primer-arranque' | 'repeticion';

/** El del primer arranque conserva el identificador anterior: así se retoman los borradores ya guardados. */
const ID: Record<TipoDeBorrador, string> = {
  'primer-arranque': 'cuestionario',
  repeticion: 'repeticion',
};

export interface Borrador {
  /** Identificador del paso en el que se dejó. Quien lo lee comprueba que siga existiendo. */
  paso: string;
  respuestas: Respuestas;
  /** La casilla «Lo he leído y lo entiendo» del aviso de seguridad. */
  avisoLeido: boolean;
  /** Se llegó al resumen y se está corrigiendo una respuesta suelta. */
  editando: boolean;
}

/** Huella del perfil del que parte una repetición: el mismo perfil da siempre la misma huella. */
export function huellaDe(perfil: Perfil): string {
  return JSON.stringify(perfil);
}

/**
 * Lee el borrador de un tipo. El de la repetición solo se devuelve si partió de `perfil`;
 * si partió de otro, se borra para que no quede huérfano.
 */
export async function leerBorrador(tipo: TipoDeBorrador, perfil?: Perfil): Promise<Borrador | null> {
  const fila = await bd.borradores.get(ID[tipo]);
  if (!fila) return null;
  const { paso, respuestas, avisoLeido, editando, huella } = fila.datos;
  if (tipo === 'repeticion' && (perfil === undefined || huella !== huellaDe(perfil))) {
    await bd.borradores.delete(ID[tipo]);
    return null;
  }
  if (typeof paso !== 'string') return null;
  return {
    paso,
    respuestas: leerRespuestas(respuestas),
    avisoLeido: avisoLeido === true,
    editando: editando === true,
  };
}

/** Guarda el borrador. El de la repetición necesita el perfil del que parte. */
export async function guardarBorrador(
  borrador: Borrador,
  ahora: Date,
  tipo: TipoDeBorrador,
  perfil?: Perfil,
): Promise<void> {
  const datos: Record<string, unknown> = { ...borrador };
  if (tipo === 'repeticion') {
    if (perfil === undefined) throw new Error('El borrador de una repetición necesita su perfil de partida');
    datos.huella = huellaDe(perfil);
  }
  await bd.borradores.put({ id: ID[tipo], datos, actualizado: ahora.toISOString() });
}

export async function borrarBorrador(tipo: TipoDeBorrador): Promise<void> {
  await bd.borradores.delete(ID[tipo]);
}

/**
 * Al arrancar, con lo leído del perfil, ordena los borradores y dice si hay una
 * repetición a medias que retomar:
 * - con perfil, el borrador del primer arranque ya no sirve (es de antes de tener
 *   perfil) y se borra; la repetición se retoma solo si partió de este perfil;
 * - sin perfil, no hay nada que repetir y el borrador de repetición se borra.
 */
export async function hayRepeticionPendiente(perfil: Perfil | null): Promise<boolean> {
  if (perfil === null) {
    await borrarBorrador('repeticion');
    return false;
  }
  await borrarBorrador('primer-arranque');
  return (await leerBorrador('repeticion', perfil)) !== null;
}
