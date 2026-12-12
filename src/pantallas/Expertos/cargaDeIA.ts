/**
 * Único punto por el que las pantallas cargan la capa de IA y su almacén. Nada de `src/ia/`
 * entra en el arranque de la app: aquí solo hay `import()` (docs/ia.md, apartado 13). El resto
 * de archivos de Expertos, Perfil y Foto del plato solo importan tipos de `src/ia/`.
 */
import type { AlmacenDeAjustes, AlmacenDeIA } from '../../ia';

export type ModuloDeIA = typeof import('../../ia');

let modulo: Promise<ModuloDeIA> | undefined;
let almacen: Promise<AlmacenDeIA> | undefined;

/** La capa de IA. Se descarga la primera vez que se pide y después se reutiliza. */
export function cargarIA(): Promise<ModuloDeIA> {
  modulo ??= import('../../ia').catch((error: unknown) => {
    // Si falla la descarga (sin conexión antes de tenerla en caché), se reintenta la próxima vez.
    modulo = undefined;
    throw error;
  });
  return modulo;
}

/** Los ajustes de IA guardados en el dispositivo (proveedor, clave, tope y gasto). */
export async function cargarAjustesDeIA(): Promise<AlmacenDeAjustes> {
  const { ajustesDelDispositivo } = await import('../../ia/ajustesDelDispositivo');
  return ajustesDelDispositivo;
}

/**
 * Dónde se guardan las conversaciones de Nuria y Tomás: la base del dispositivo
 * (`src/datos/ia/almacen.ts`). Es el único sitio que decide qué almacén se usa.
 */
export function abrirAlmacenDeIA(): Promise<AlmacenDeIA> {
  almacen ??= import('../../datos/ia/almacen').then(
    (m) => m.crearAlmacenDeIA(),
    (error: unknown) => {
      almacen = undefined;
      throw error;
    },
  );
  return almacen;
}
