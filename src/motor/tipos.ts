/**
 * Tipos compartidos del motor de planificación.
 * El motor es código puro: sin React, sin red y sin leer la fecha del sistema.
 */

/** Sexo a efectos de las fórmulas metabólicas, que solo están publicadas para estas dos categorías. */
export type Sexo = 'hombre' | 'mujer';

export type NivelActividad = 'sedentario' | 'ligero' | 'moderado' | 'alto' | 'muy-alto';

export type Objetivo = 'perder-grasa' | 'mantener' | 'ganar-musculo';

export interface DatosFisicos {
  sexo: Sexo;
  /** Años cumplidos. */
  edad: number;
  pesoKg: number;
  alturaCm: number;
  /** Porcentaje de grasa corporal, si se conoce. */
  grasaPct?: number;
  /** El porcentaje de grasa viene de una medición fiable (no de una estimación a ojo o de una báscula doméstica). */
  grasaMedidaFiable?: boolean;
}
