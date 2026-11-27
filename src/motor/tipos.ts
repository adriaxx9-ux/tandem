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
  /** Porcentaje de grasa corporal, si se conoce. Permite usar Katch-McArdle. */
  grasaPct?: number;
}
