/**
 * Lectura comprobada del perfil guardado. Vive aparte de `bd.ts` para que la validación
 * (y la librería que usa) no entre en el arranque de la app: quien la necesita la carga con `import()`.
 */
import { bd, type BaseTandem } from './bd';
import { esquemaPerfil, type Perfil } from './perfil';

export type PerfilLeido =
  | { estado: 'sin-perfil' }
  | { estado: 'ok'; perfil: Perfil }
  /** Hay algo guardado, pero no tiene la forma de un perfil que esta versión entienda. No se borra. */
  | { estado: 'no-valido' };

/**
 * Lee el perfil y comprueba que tiene la forma esperada antes de entregarlo a las pantallas.
 * Un perfil con otra forma (base dañada, o una versión futura sin migración) no se usa ni se borra.
 */
export async function leerPerfilComprobado(base: BaseTandem = bd): Promise<PerfilLeido> {
  const fila = await base.perfil.get('yo');
  if (!fila) return { estado: 'sin-perfil' };
  const comprobado = esquemaPerfil.safeParse(fila.perfil);
  return comprobado.success ? { estado: 'ok', perfil: comprobado.data } : { estado: 'no-valido' };
}
