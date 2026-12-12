/**
 * Marca de «hay una sesión de entrenamiento en marcha» (modo sesión o prueba de nivel). La lee
 * src/main.tsx: cuando llega una versión nueva de la app, la recarga automática espera a que la
 * sesión termine, para no cortarla a mitad de una serie.
 *
 * Sin dependencias a propósito: main.tsx la importa en el arranque y no debe arrastrar nada más.
 * Las marcas viven en memoria: si iOS cierra la app, no queda ninguna, y al volver la sesión
 * guardada se ofrece con «Tienes una sesión a medias».
 */

const activas = new Set<symbol>();
const esperas = new Set<() => void>();

/** Avisa de que empieza una sesión. Devuelve la función que la da por terminada (se puede llamar más de una vez). */
export function marcarSesionActiva(): () => void {
  const marca = Symbol('sesion');
  activas.add(marca);
  return () => {
    if (!activas.delete(marca) || activas.size > 0) return;
    const pendientes = [...esperas];
    esperas.clear();
    for (const accion of pendientes) accion();
  };
}

export function haySesionActiva(): boolean {
  return activas.size > 0;
}

/** Ejecuta `accion` ya si no hay ninguna sesión en marcha; si la hay, en cuanto terminen todas. */
export function cuandoNoHayaSesion(accion: () => void): void {
  if (activas.size === 0) {
    accion();
    return;
  }
  esperas.add(accion);
}
