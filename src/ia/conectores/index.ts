import type { Conector, Proveedor } from '../tipos';
import { crearConectorDeClaude } from './claude';
import { crearConectorDeGemini } from './gemini';
import type { OpcionesDeConector } from './comun';

export type { OpcionesDeConector } from './comun';
export { crearConectorDeClaude } from './claude';
export { crearConectorDeGemini } from './gemini';

/** El conector del proveedor que el usuario ha elegido en Ajustes. */
export function crearConector(proveedor: Proveedor, opciones: OpcionesDeConector): Conector {
  return proveedor === 'claude' ? crearConectorDeClaude(opciones) : crearConectorDeGemini(opciones);
}
