/**
 * Borrador del cuestionario: lo respondido hasta ahora y el paso en el que se
 * está, guardado en la tabla `borradores` para retomar donde se dejó.
 */
import { bd } from '../../datos/bd';
import { leerRespuestas } from './respuestas';
import type { Respuestas } from './respuestas';

const ID = 'cuestionario';

export interface Borrador {
  /** Identificador del paso en el que se dejó. Quien lo lee comprueba que siga existiendo. */
  paso: string;
  respuestas: Respuestas;
  /** La casilla «Lo he leído y lo entiendo» del aviso de seguridad. */
  avisoLeido: boolean;
  /** Se llegó al resumen y se está corrigiendo una respuesta suelta. */
  editando: boolean;
}

export async function leerBorrador(): Promise<Borrador | null> {
  const fila = await bd.borradores.get(ID);
  if (!fila) return null;
  const { paso, respuestas, avisoLeido, editando } = fila.datos;
  if (typeof paso !== 'string') return null;
  return {
    paso,
    respuestas: leerRespuestas(respuestas),
    avisoLeido: avisoLeido === true,
    editando: editando === true,
  };
}

export async function guardarBorrador(borrador: Borrador, ahora: Date): Promise<void> {
  await bd.borradores.put({ id: ID, datos: { ...borrador }, actualizado: ahora.toISOString() });
}

export async function borrarBorrador(): Promise<void> {
  await bd.borradores.delete(ID);
}
