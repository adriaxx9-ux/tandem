/** Estadística robusta mínima para la tendencia de peso. Sin azar: mismo dato, mismo resultado. */

export function mediana(valores: readonly number[]): number {
  if (valores.length === 0) throw new RangeError('No hay valores');
  const orden = [...valores].sort((a, b) => a - b);
  const mitad = Math.floor(orden.length / 2);
  return orden.length % 2 === 1 ? orden[mitad]! : (orden[mitad - 1]! + orden[mitad]!) / 2;
}

export interface Recta {
  /** Cambio de `y` por unidad de `x`. */
  pendiente: number;
  /** Valor de `y` en `x = 0`. */
  origen: number;
}

/**
 * Recta robusta de Theil-Sen: la pendiente es la mediana de las pendientes de todos los pares de
 * puntos, y el origen, la mediana de lo que le falta a cada punto para estar en esa recta.
 * Un dato raro (un pesaje tras una cena copiosa) apenas la mueve, cosa que no pasa con la recta
 * de mínimos cuadrados. Necesita al menos dos puntos con `x` distinta.
 */
export function rectaRobusta(puntos: readonly { x: number; y: number }[]): Recta {
  const pendientes: number[] = [];
  for (let i = 0; i < puntos.length; i++) {
    for (let j = i + 1; j < puntos.length; j++) {
      const dx = puntos[j]!.x - puntos[i]!.x;
      if (dx !== 0) pendientes.push((puntos[j]!.y - puntos[i]!.y) / dx);
    }
  }
  if (pendientes.length === 0) throw new RangeError('Hacen falta al menos dos puntos en días distintos');
  const pendiente = mediana(pendientes);
  const origen = mediana(puntos.map((p) => p.y - pendiente * p.x));
  return { pendiente, origen };
}
