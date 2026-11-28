/**
 * Avance del modo sesión: qué ejercicio y qué serie tocan después de marcar una como hecha.
 * Código puro (sin React). En esta versión no se guarda nada al terminar.
 */
import type { SesionDeEntreno } from '../../motor/entreno';

/** Posición en la sesión: índice del ejercicio y de la serie (los dos desde 0). */
export interface Posicion {
  ejercicio: number;
  serie: number;
}

/** La serie siguiente, o `null` si era la última de la sesión. */
export function siguientePosicion(sesion: SesionDeEntreno, pos: Posicion): Posicion | null {
  const actual = sesion.ejercicios[pos.ejercicio];
  if (actual === undefined) return null;
  if (pos.serie + 1 < actual.series) return { ejercicio: pos.ejercicio, serie: pos.serie + 1 };
  // Se salta cualquier ejercicio sin series (no debería haberlos).
  for (let i = pos.ejercicio + 1; i < sesion.ejercicios.length; i++) {
    if ((sesion.ejercicios[i]?.series ?? 0) > 0) return { ejercicio: i, serie: 0 };
  }
  return null;
}

/** Series efectivas de toda la sesión. */
export function seriesDeLaSesion(sesion: SesionDeEntreno): number {
  return sesion.ejercicios.reduce((n, e) => n + e.series, 0);
}

/** Series que quedan por hacer, contando la actual. */
export function seriesQueQuedan(sesion: SesionDeEntreno, pos: Posicion): number {
  return sesion.ejercicios.reduce((n, e, i) => {
    if (i < pos.ejercicio) return n;
    if (i === pos.ejercicio) return n + Math.max(0, e.series - pos.serie);
    return n + e.series;
  }, 0);
}
