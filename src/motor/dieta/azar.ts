/**
 * Azar reproducible: la misma semilla da siempre la misma secuencia. No se usa
 * `Math.random`, para que la misma entrada dé siempre el mismo plan.
 */

/** Mezcla varios enteros en una semilla de 32 bits (variante de la mezcla de MurmurHash3). */
export function mezclar(...numeros: number[]): number {
  let h = 0x9e3779b9;
  for (const n of numeros) {
    let k = Math.trunc(n) | 0;
    k = Math.imul(k ^ (k >>> 16), 0x85ebca6b);
    k = Math.imul(k ^ (k >>> 13), 0xc2b2ae35);
    h = Math.imul(h ^ k ^ (k >>> 16), 0x27d4eb2f) + 0x165667b1;
    h |= 0;
  }
  h ^= h >>> 15;
  return h >>> 0;
}

export interface Azar {
  /** Número en [0, 1). */
  siguiente(): number;
  /** Elige un índice con probabilidad proporcional a cada peso. Pesos no negativos. */
  elegirIndice(pesos: readonly number[]): number;
}

/** Generador mulberry32: pequeño, rápido y suficiente para variar menús. */
export function crearAzar(semilla: number): Azar {
  let estado = semilla >>> 0;
  const siguiente = (): number => {
    estado = (estado + 0x6d2b79f5) | 0;
    let t = estado;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    siguiente,
    elegirIndice(pesos) {
      const total = pesos.reduce((suma, p) => suma + Math.max(0, p), 0);
      if (!(total > 0)) return Math.floor(siguiente() * pesos.length);
      let resto = siguiente() * total;
      for (let i = 0; i < pesos.length; i++) {
        resto -= Math.max(0, pesos[i] ?? 0);
        if (resto < 0) return i;
      }
      return pesos.length - 1;
    },
  };
}
