/**
 * Objetivo calórico diario a partir del gasto estimado y del ritmo de cambio de peso.
 * Incluye los límites de seguridad: ritmo máximo y mínimo calórico infranqueable.
 * Fuentes y valores en docs/referencias.md (apartados 4 a 6).
 */
import type { Objetivo, Sexo } from './tipos';

/**
 * Energía aproximada de un kilo de peso corporal, en kcal. Sirve como punto de
 * partida, no como predicción: el ritmo real se corrige con el recálculo semanal.
 */
export const KCAL_POR_KG_DE_PESO = 7700;

/** Ritmo de cambio de peso, en porcentaje del peso corporal por semana. */
export const RITMO_SEMANAL_PCT = {
  'perder-grasa': { porDefecto: 0.5, maximo: 1.0 },
  'ganar-musculo': { porDefecto: 0.25, maximo: 0.5 },
} as const;

/** Además del porcentaje, la pérdida nunca supera estos kilos por semana. */
export const MAXIMO_KG_POR_SEMANA_AL_PERDER = 1;

/**
 * Por debajo de estas calorías diarias la app no planifica nunca. Son un suelo
 * absoluto, no una recomendación: casi nadie debería comer tan poco.
 */
export const MINIMO_KCAL: Record<Sexo, number> = { mujer: 1200, hombre: 1500 };

export type AvisoCalorico = 'ritmo-recortado' | 'minimo-aplicado' | 'subidas-para-cuadrar-macros';

export interface PlanCalorico {
  kcalObjetivo: number;
  /** Diferencia diaria respecto al gasto: negativa en déficit, positiva en superávit. */
  ajusteDiarioKcal: number;
  /** Cambio de peso esperado por semana, en kg: negativo al perder, positivo al ganar. Orientativo. */
  kgPorSemana: number;
  /** Ritmo realmente aplicado tras los límites, en % del peso por semana (siempre positivo). */
  ritmoPctSemana: number;
  avisos: AvisoCalorico[];
}

export interface PeticionCalorica {
  gastoKcal: number;
  pesoKg: number;
  sexo: Sexo;
  objetivo: Objetivo;
  /** Ritmo deseado en % del peso por semana. Si falta, se usa el recomendado. */
  ritmoPctSemana?: number;
}

/** Ritmo máximo permitido, en % del peso por semana: el porcentaje máximo o, al perder, 1 kg por semana si es menos. */
export function ritmoMaximoPct(objetivo: Exclude<Objetivo, 'mantener'>, pesoKg: number): number {
  const porcentaje = RITMO_SEMANAL_PCT[objetivo].maximo;
  if (objetivo === 'ganar-musculo') return porcentaje;
  return Math.min(porcentaje, (MAXIMO_KG_POR_SEMANA_AL_PERDER / pesoKg) * 100);
}

function construir(kcalObjetivo: number, gastoKcal: number, pesoKg: number, avisos: AvisoCalorico[]): PlanCalorico {
  const ajusteDiarioKcal = kcalObjetivo - gastoKcal;
  const kgPorSemana = (ajusteDiarioKcal * 7) / KCAL_POR_KG_DE_PESO;
  const ritmoPctSemana = (Math.abs(kgPorSemana) / pesoKg) * 100;
  return { kcalObjetivo, ajusteDiarioKcal, kgPorSemana, ritmoPctSemana, avisos };
}

export function caloriasObjetivo(peticion: PeticionCalorica): PlanCalorico {
  const { gastoKcal, pesoKg, sexo, objetivo } = peticion;
  if (!(gastoKcal > 0) || !(pesoKg > 0)) throw new RangeError('El gasto y el peso deben ser positivos');
  if (peticion.ritmoPctSemana !== undefined && !(peticion.ritmoPctSemana > 0)) {
    throw new RangeError('El ritmo debe ser positivo');
  }

  const avisos: AvisoCalorico[] = [];
  const minimo = MINIMO_KCAL[sexo];
  let kcalDeseadas = gastoKcal;

  if (objetivo !== 'mantener') {
    const pedido = peticion.ritmoPctSemana ?? RITMO_SEMANAL_PCT[objetivo].porDefecto;
    const ritmo = Math.min(pedido, ritmoMaximoPct(objetivo, pesoKg));
    if (ritmo < pedido) avisos.push('ritmo-recortado');

    const kcalDiarias = (pesoKg * (ritmo / 100) * KCAL_POR_KG_DE_PESO) / 7;
    kcalDeseadas = objetivo === 'perder-grasa' ? gastoKcal - kcalDiarias : gastoKcal + kcalDiarias;
  }

  const kcalObjetivo = Math.max(kcalDeseadas, minimo);
  if (kcalObjetivo > kcalDeseadas) avisos.push('minimo-aplicado');

  return construir(kcalObjetivo, gastoKcal, pesoKg, avisos);
}

/**
 * Devuelve el plan con un objetivo calórico más alto, cuando el reparto de macros
 * no cabía en el original. Recalcula el ajuste y el ritmo, y deja constancia en los avisos.
 */
export function conCaloriasSubidas(plan: PlanCalorico, gastoKcal: number, pesoKg: number, kcal: number): PlanCalorico {
  if (kcal <= plan.kcalObjetivo) return plan;
  return construir(kcal, gastoKcal, pesoKg, [...plan.avisos, 'subidas-para-cuadrar-macros']);
}
