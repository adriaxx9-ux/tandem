/**
 * Reparto de proteína, grasa y carbohidratos para un objetivo calórico.
 * Fuentes y valores en docs/referencias.md.
 */
import { imc } from './energia';
import type { Objetivo } from './tipos';

/** Factores de Atwater: kcal por gramo. */
export const KCAL_POR_GRAMO = { proteina: 4, carbohidratos: 4, grasa: 9 } as const;

/** Proteína diaria en gramos por kilo de peso de referencia. */
export const PROTEINA_G_POR_KG: Record<Objetivo, { min: number; porDefecto: number; max: number }> = {
  'perder-grasa': { min: 1.6, porDefecto: 2.0, max: 2.4 },
  mantener: { min: 1.4, porDefecto: 1.6, max: 2.0 },
  'ganar-musculo': { min: 1.6, porDefecto: 1.8, max: 2.2 },
};

export const GRASA = {
  /** Porcentaje de las calorías que se asigna a la grasa. */
  pctKcalPorDefecto: 25,
  pctKcalMin: 20,
  pctKcalMax: 35,
  /** Suelo en gramos por kilo de peso de referencia. */
  minGPorKg: 0.5,
} as const;

/** A partir de este IMC la proteína y la grasa se calculan con el peso correspondiente a un IMC de 25. */
export const IMC_UMBRAL_PESO_REFERENCIA = 30;
export const IMC_PESO_REFERENCIA = 25;

/**
 * Peso sobre el que se calculan los gramos por kilo. Con mucho peso graso, usar el
 * peso total infla la proteína sin motivo; se usa entonces el peso a IMC 25.
 */
export function pesoDeReferenciaKg(pesoKg: number, alturaCm: number): number {
  if (imc(pesoKg, alturaCm) < IMC_UMBRAL_PESO_REFERENCIA) return pesoKg;
  const alturaM = alturaCm / 100;
  return IMC_PESO_REFERENCIA * alturaM * alturaM;
}

export function kcalDeMacros(macros: { proteinaG: number; carbohidratosG: number; grasaG: number }): number {
  return (
    macros.proteinaG * KCAL_POR_GRAMO.proteina +
    macros.carbohidratosG * KCAL_POR_GRAMO.carbohidratos +
    macros.grasaG * KCAL_POR_GRAMO.grasa
  );
}

export type AvisoMacros = 'sin-margen-para-carbohidratos';

export interface RepartoDeMacros {
  proteinaG: number;
  grasaG: number;
  carbohidratosG: number;
  /** Calorías que suman los gramos ya redondeados. Puede diferir unas pocas kcal del objetivo. */
  kcal: number;
  pesoReferenciaKg: number;
  avisos: AvisoMacros[];
}

export interface PeticionDeMacros {
  kcalObjetivo: number;
  pesoKg: number;
  alturaCm: number;
  objetivo: Objetivo;
}

/**
 * Orden de reparto: primero la proteína (por kilo), después la grasa (porcentaje de las
 * calorías con un suelo por kilo) y el resto, carbohidratos. Los gramos se redondean a la unidad.
 */
export function repartoDeMacros(peticion: PeticionDeMacros): RepartoDeMacros {
  const { kcalObjetivo, pesoKg, alturaCm, objetivo } = peticion;
  if (!(kcalObjetivo > 0) || !(pesoKg > 0) || !(alturaCm > 0)) {
    throw new RangeError('Las calorías, el peso y la altura deben ser positivos');
  }

  const pesoReferenciaKg = pesoDeReferenciaKg(pesoKg, alturaCm);
  const proteinaG = Math.round(PROTEINA_G_POR_KG[objetivo].porDefecto * pesoReferenciaKg);

  const grasaPorPorcentaje = (kcalObjetivo * (GRASA.pctKcalPorDefecto / 100)) / KCAL_POR_GRAMO.grasa;
  const grasaG = Math.round(Math.max(grasaPorPorcentaje, GRASA.minGPorKg * pesoReferenciaKg));

  const kcalRestantes =
    kcalObjetivo - proteinaG * KCAL_POR_GRAMO.proteina - grasaG * KCAL_POR_GRAMO.grasa;
  const avisos: AvisoMacros[] = [];
  if (kcalRestantes < 0) avisos.push('sin-margen-para-carbohidratos');
  const carbohidratosG = Math.max(0, Math.round(kcalRestantes / KCAL_POR_GRAMO.carbohidratos));

  return {
    proteinaG,
    grasaG,
    carbohidratosG,
    kcal: kcalDeMacros({ proteinaG, grasaG, carbohidratosG }),
    pesoReferenciaKg,
    avisos,
  };
}
