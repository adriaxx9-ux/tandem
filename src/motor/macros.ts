/**
 * Reparto de proteína, grasa y carbohidratos para un objetivo calórico.
 * Fuentes y valores en docs/referencias.md (apartados 7 a 9).
 */
import { pesoParaImc } from './seguridad';
import type { Objetivo } from './tipos';

/** Factores de Atwater: kcal por gramo. */
export const KCAL_POR_GRAMO = { proteina: 4, carbohidratos: 4, grasa: 9 } as const;

/** Proteína diaria en gramos por kilo de peso de referencia. Cifras para adultos sanos que entrenan fuerza. */
export const PROTEINA_G_POR_KG: Record<Objetivo, { min: number; porDefecto: number; max: number }> = {
  'perder-grasa': { min: 1.6, porDefecto: 2.0, max: 2.4 },
  mantener: { min: 1.4, porDefecto: 1.6, max: 2.0 },
  'ganar-musculo': { min: 1.6, porDefecto: 1.8, max: 2.2 },
};

export const GRASA = {
  /** Porcentaje de las calorías que se asigna a la grasa. */
  pctKcalPorDefecto: 25,
  /** La grasa nunca supera este porcentaje de las calorías. */
  pctKcalMax: 35,
  /** Suelo en gramos por kilo de peso de referencia. */
  minGPorKg: 0.5,
} as const;

/**
 * Carbohidratos mínimos al día, en gramos. Es la referencia mínima del Institute of
 * Medicine (2002), por la glucosa que necesita el cerebro; no es un umbral de daño demostrado.
 */
export const CARBOHIDRATOS_MIN_G = 130;

/** Por encima de este porcentaje de la energía en proteína, la app debe explicarlo al mostrar el plan. */
export const PROTEINA_PCT_KCAL_A_EXPLICAR = 35;

/** Los gramos por kilo se calculan con el peso real, con el tope del peso que corresponde a este IMC. */
export const IMC_TOPE_PESO_REFERENCIA = 30;

/**
 * Peso sobre el que se calculan los gramos por kilo: el real, limitado al peso a IMC 30.
 * Con mucho peso graso, usar el peso total infla la proteína sin motivo. La evidencia
 * sobre este ajuste es limitada.
 */
export function pesoDeReferenciaKg(pesoKg: number, alturaCm: number): number {
  return Math.min(pesoKg, pesoParaImc(IMC_TOPE_PESO_REFERENCIA, alturaCm));
}

export function kcalDeMacros(macros: { proteinaG: number; carbohidratosG: number; grasaG: number }): number {
  return (
    macros.proteinaG * KCAL_POR_GRAMO.proteina +
    macros.carbohidratosG * KCAL_POR_GRAMO.carbohidratos +
    macros.grasaG * KCAL_POR_GRAMO.grasa
  );
}

export type AvisoMacros = 'proteina-reducida' | 'calorias-subidas';

export interface RepartoDeMacros {
  proteinaG: number;
  grasaG: number;
  carbohidratosG: number;
  /** Calorías que suman los gramos. Nunca superan `kcalObjetivo`. */
  kcal: number;
  /** Objetivo calórico usado. Es mayor que el pedido solo si los macros no cabían (aviso 'calorias-subidas'). */
  kcalObjetivo: number;
  pesoReferenciaKg: number;
  /** Parte de las calorías que aporta la proteína, en %. */
  proteinaPctKcal: number;
  avisos: AvisoMacros[];
}

export interface PeticionDeMacros {
  kcalObjetivo: number;
  pesoKg: number;
  alturaCm: number;
  objetivo: Objetivo;
  /**
   * Modo prudente (salud delicada): la proteína parte del mínimo de su rango en vez
   * del valor por defecto. Ese mínimo ya basta para quien entrena.
   */
  proteinaPrudente?: boolean;
}

/** Margen para que los decimales del ordenador no cambien un redondeo exacto. */
const TOLERANCIA = 1e-9;

/** Grasa en gramos: porcentaje de las calorías con un suelo por kilo, sin pasar del porcentaje máximo. */
function grasaPara(kcal: number, pesoReferenciaKg: number): number {
  const porDefecto = (kcal * (GRASA.pctKcalPorDefecto / 100)) / KCAL_POR_GRAMO.grasa;
  const suelo = GRASA.minGPorKg * pesoReferenciaKg;
  const techo = (kcal * (GRASA.pctKcalMax / 100)) / KCAL_POR_GRAMO.grasa;
  return Math.round(Math.min(Math.max(porDefecto, suelo), techo));
}

/**
 * Orden de reparto: grasa (porcentaje con suelo y techo), proteína (por kilo) y el
 * resto, carbohidratos. Si así no quedan los carbohidratos mínimos, se baja la proteína
 * hasta el mínimo de su rango; si aun así no caben, se sube el objetivo calórico.
 * Nunca entrega cero carbohidratos ni más calorías que el objetivo.
 */
export function repartoDeMacros(peticion: PeticionDeMacros): RepartoDeMacros {
  const { pesoKg, alturaCm, objetivo } = peticion;
  if (!(peticion.kcalObjetivo > 0) || !(pesoKg > 0) || !(alturaCm > 0)) {
    throw new RangeError('Las calorías, el peso y la altura deben ser positivos');
  }

  const pesoReferenciaKg = pesoDeReferenciaKg(pesoKg, alturaCm);
  const rango = PROTEINA_G_POR_KG[objetivo];
  const proteinaMinimaG = Math.round(rango.min * pesoReferenciaKg);
  const proteinaDeseadaG = peticion.proteinaPrudente
    ? proteinaMinimaG
    : Math.round(rango.porDefecto * pesoReferenciaKg);
  const kcalDeCarbohidratosMin = CARBOHIDRATOS_MIN_G * KCAL_POR_GRAMO.carbohidratos;
  const avisos: AvisoMacros[] = [];

  let kcalObjetivo = peticion.kcalObjetivo;
  let grasaG = grasaPara(kcalObjetivo, pesoReferenciaKg);
  let proteinaG = proteinaDeseadaG;

  /** Proteína máxima que deja sitio a los carbohidratos mínimos. */
  const proteinaQueCabeG = Math.floor(
    (kcalObjetivo - grasaG * KCAL_POR_GRAMO.grasa - kcalDeCarbohidratosMin) / KCAL_POR_GRAMO.proteina + TOLERANCIA,
  );

  if (proteinaQueCabeG < proteinaDeseadaG) {
    avisos.push('proteina-reducida');
    if (proteinaQueCabeG >= proteinaMinimaG) {
      proteinaG = proteinaQueCabeG;
    } else {
      // Ni con la proteína mínima caben: el objetivo calórico es demasiado bajo y se sube lo justo.
      proteinaG = proteinaMinimaG;
      const fijo = proteinaG * KCAL_POR_GRAMO.proteina + kcalDeCarbohidratosMin;
      const conGrasaPorPorcentaje = fijo / (1 - GRASA.pctKcalPorDefecto / 100);
      const conGrasaPorSuelo = fijo + GRASA.minGPorKg * pesoReferenciaKg * KCAL_POR_GRAMO.grasa;
      grasaG = grasaPara(Math.max(conGrasaPorPorcentaje, conGrasaPorSuelo), pesoReferenciaKg);
      kcalObjetivo = fijo + grasaG * KCAL_POR_GRAMO.grasa;
      avisos.push('calorias-subidas');
    }
  }

  const kcalRestantes = kcalObjetivo - proteinaG * KCAL_POR_GRAMO.proteina - grasaG * KCAL_POR_GRAMO.grasa;
  const carbohidratosG = Math.floor(kcalRestantes / KCAL_POR_GRAMO.carbohidratos + TOLERANCIA);
  const kcal = kcalDeMacros({ proteinaG, grasaG, carbohidratosG });

  return {
    proteinaG,
    grasaG,
    carbohidratosG,
    kcal,
    kcalObjetivo,
    pesoReferenciaKg,
    proteinaPctKcal: ((proteinaG * KCAL_POR_GRAMO.proteina) / kcal) * 100,
    avisos,
  };
}
