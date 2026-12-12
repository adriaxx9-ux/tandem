/**
 * Borrado de los datos del dispositivo. Lo usa Perfil, siempre tras una confirmación clara:
 * ninguna de las dos funciones se puede deshacer (salvo restaurando una copia de seguridad).
 */
import { bd, type BaseTandem } from './bd';

/**
 * Borra TODO lo guardado en la base: perfil, ajustes (también los secretos, es decir, las claves
 * de la IA), borradores, registros, planes, fotos, lo importado de Salud y las conversaciones.
 * Una sola transacción: o se borra todo o no se borra nada.
 *
 * No toca lo que no es dato personal y vive fuera de la base: las preferencias de aspecto
 * (src/ui/preferencias.ts, en localStorage) y los archivos de la app que guarda el navegador para
 * funcionar sin conexión. Después de llamar, la app debe recargarse para volver a la bienvenida.
 */
export async function borrarTodo(base: BaseTandem = bd): Promise<void> {
  // `base.tables` son todas las tablas de la versión actual: una tabla nueva entra aquí sola.
  await base.transaction('rw', base.tables, async () => {
    await Promise.all(base.tables.map((tabla) => tabla.clear()));
  });
}

/** Borra solo las fotos de progreso (fichas e imágenes). Devuelve cuántas había. */
export async function borrarFotos(base: BaseTandem = bd): Promise<number> {
  return base.transaction('rw', [base.fotos, base.imagenesDeFoto], async () => {
    const habia = await base.fotos.count();
    await Promise.all([base.fotos.clear(), base.imagenesDeFoto.clear()]);
    return habia;
  });
}
