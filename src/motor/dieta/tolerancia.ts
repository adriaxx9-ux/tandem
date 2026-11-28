/**
 * Tolerancias: cuánto puede separarse lo planificado del objetivo.
 *
 * CRITERIO PROPIO, A REVISAR. Motivo general: los gramos se redondean a cantidades
 * cocinables y las cifras de la base tienen su propio error, así que pedir el objetivo
 * exacto no tiene sentido; pero el margen debe ser pequeño frente al error del propio
 * cálculo del gasto (10 % o más, docs/referencias.md, apartado 1).
 */
import { CARBOHIDRATOS_MIN_G, GRASA, KCAL_POR_GRAMO } from '../macros';
import type { ObjetivoDiario, Totales } from './tipos';

export type Clave = keyof Totales;
export const CLAVES: readonly Clave[] = ['kcal', 'proteinaG', 'grasaG', 'carbohidratosG'];

export interface Intervalo {
  min: number;
  max: number;
}

/**
 * Margen del día, en fracción del objetivo, por debajo y por encima.
 * - Calorías: −5 % / +3 %. Pasarse erosiona el déficit pactado, por eso arriba es más estrecho.
 *   Nunca por debajo de `kcalMinimo`.
 * - Proteína: −5 % / +10 %. Quedarse corto importa más que pasarse un poco.
 * - Carbohidratos: ±10 %, sin bajar de 130 g (CARBOHIDRATOS_MIN_G) salvo que el objetivo
 *   ya sea menor.
 * - Grasa: ±10 %, sin pasar del 35 % de las calorías (GRASA.pctKcalMax) salvo que el
 *   objetivo ya lo haga.
 */
export const TOLERANCIA_DEL_DIA: Record<Clave, { abajo: number; arriba: number }> = {
  kcal: { abajo: 0.05, arriba: 0.03 },
  proteinaG: { abajo: 0.05, arriba: 0.1 },
  grasaG: { abajo: 0.1, arriba: 0.1 },
  carbohidratosG: { abajo: 0.1, arriba: 0.1 },
};

/**
 * Margen de una comida al cambiar un alimento o la comida entera: fracción del valor de
 * partida, con un mínimo absoluto para que las comidas pequeñas no queden imposibles.
 */
export const TOLERANCIA_DE_COMIDA: Record<Clave, { fraccion: number; minimo: number }> = {
  kcal: { fraccion: 0.1, minimo: 30 },
  proteinaG: { fraccion: 0.15, minimo: 4 },
  grasaG: { fraccion: 0.2, minimo: 4 },
  carbohidratosG: { fraccion: 0.2, minimo: 8 },
};

/** Margen de los decimales del ordenador al comparar. */
const EPSILON = 1e-9;

/**
 * Suelo de la grasa del día, en % de las calorías del objetivo. Mínimo aprobado del
 * apartado 8 de docs/referencias.md; el margen de −10 % no puede dejar el día por debajo
 * salvo que el objetivo ya lo esté (apartado 17, D7).
 */
export const GRASA_PCT_KCAL_MINIMO_DEL_DIA = 20;

export function intervalosDelDia(objetivo: ObjetivoDiario): Record<Clave, Intervalo> {
  const t = TOLERANCIA_DEL_DIA;
  const kcalMin = Math.max(objetivo.kcal * (1 - t.kcal.abajo), objetivo.kcalMinimo);
  const carbohidratosMin = Math.max(
    objetivo.carbohidratosG * (1 - t.carbohidratosG.abajo),
    Math.min(objetivo.carbohidratosG, CARBOHIDRATOS_MIN_G),
  );
  const grasaSuelo = (objetivo.kcal * (GRASA_PCT_KCAL_MINIMO_DEL_DIA / 100)) / KCAL_POR_GRAMO.grasa;
  const grasaMin = Math.max(objetivo.grasaG * (1 - t.grasaG.abajo), Math.min(objetivo.grasaG, grasaSuelo));
  const grasaTecho = (objetivo.kcal * (GRASA.pctKcalMax / 100)) / KCAL_POR_GRAMO.grasa;
  const grasaMax = Math.max(objetivo.grasaG, Math.min(objetivo.grasaG * (1 + t.grasaG.arriba), grasaTecho));
  return {
    kcal: { min: kcalMin, max: objetivo.kcal * (1 + t.kcal.arriba) },
    proteinaG: { min: objetivo.proteinaG * (1 - t.proteinaG.abajo), max: objetivo.proteinaG * (1 + t.proteinaG.arriba) },
    grasaG: { min: grasaMin, max: grasaMax },
    carbohidratosG: { min: carbohidratosMin, max: objetivo.carbohidratosG * (1 + t.carbohidratosG.arriba) },
  };
}

/**
 * Punto al que apunta el ajuste del día: el propio objetivo, metido dentro de su margen
 * (si el mínimo calórico lo sube, por ejemplo). Antes se apuntaba al centro del margen, y
 * como el de calorías es asimétrico la media quedaba un 1-2 % por debajo del objetivo
 * (docs/referencias.md, apartado 17, R2).
 */
export function puntoDeMira(objetivo: ObjetivoDiario, intervalos: Record<Clave, Intervalo>): Totales {
  const dentro = (k: Clave): number => Math.min(Math.max(objetivo[k], intervalos[k].min), intervalos[k].max);
  return { kcal: dentro('kcal'), proteinaG: dentro('proteinaG'), grasaG: dentro('grasaG'), carbohidratosG: dentro('carbohidratosG') };
}

export function intervalosDeComida(referencia: Totales): Record<Clave, Intervalo> {
  const resultado = {} as Record<Clave, Intervalo>;
  for (const k of CLAVES) {
    const margen = Math.max(referencia[k] * TOLERANCIA_DE_COMIDA[k].fraccion, TOLERANCIA_DE_COMIDA[k].minimo);
    resultado[k] = { min: Math.max(0, referencia[k] - margen), max: referencia[k] + margen };
  }
  return resultado;
}

/** Claves que se salen de su intervalo. Vacío si todo está dentro. */
export function fuera(totales: Totales, intervalos: Record<Clave, Intervalo>): Clave[] {
  return CLAVES.filter((k) => totales[k] < intervalos[k].min - EPSILON || totales[k] > intervalos[k].max + EPSILON);
}

export function dentroDelDia(totales: Totales, objetivo: ObjetivoDiario): boolean {
  return fuera(totales, intervalosDelDia(objetivo)).length === 0;
}

/** Centro de cada intervalo: el punto al que apunta el ajuste, para dejar margen a ambos lados. */
export function centros(intervalos: Record<Clave, Intervalo>): Totales {
  return {
    kcal: (intervalos.kcal.min + intervalos.kcal.max) / 2,
    proteinaG: (intervalos.proteinaG.min + intervalos.proteinaG.max) / 2,
    grasaG: (intervalos.grasaG.min + intervalos.grasaG.max) / 2,
    carbohidratosG: (intervalos.carbohidratosG.min + intervalos.carbohidratosG.max) / 2,
  };
}
