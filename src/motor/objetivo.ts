/**
 * Objetivo calórico diario a partir del gasto estimado y del ritmo de cambio de peso.
 * Incluye los dos límites de seguridad: ritmo máximo y mínimo calórico infranqueable.
 * Fuentes y valores en docs/referencias.md.
 */
import type { Objetivo, Sexo } from './tipos';

/** Energía aproximada de un kilo de peso corporal, en kcal. */
export const KCAL_POR_KG_DE_PESO = 7700;

/** Ritmo de cambio de peso, en porcentaje del peso corporal por semana. */
export const RITMO_SEMANAL_PCT = {
  'perder-grasa': { porDefecto: 0.5, maximo: 1.0 },
  'ganar-musculo': { porDefecto: 0.25, maximo: 0.5 },
} as const;

/** Por debajo de estas calorías diarias la app no planifica nunca. */
export const MINIMO_KCAL: Record<Sexo, number> = { mujer: 1200, hombre: 1500 };

export type AvisoCalorico = 'ritmo-recortado' | 'minimo-aplicado';

export interface PlanCalorico {
  kcalObjetivo: number;
  /** Diferencia diaria respecto al gasto: negativa en déficit, positiva en superávit. */
  ajusteDiarioKcal: number;
  /** Cambio de peso esperado por semana, en kg: negativo al perder, positivo al ganar. */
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
    const limites = RITMO_SEMANAL_PCT[objetivo];
    const pedido = peticion.ritmoPctSemana ?? limites.porDefecto;
    const ritmo = Math.min(pedido, limites.maximo);
    if (pedido > limites.maximo) avisos.push('ritmo-recortado');

    const kcalDiarias = (pesoKg * (ritmo / 100) * KCAL_POR_KG_DE_PESO) / 7;
    kcalDeseadas = objetivo === 'perder-grasa' ? gastoKcal - kcalDiarias : gastoKcal + kcalDiarias;
  }

  const kcalObjetivo = Math.max(kcalDeseadas, minimo);
  if (kcalObjetivo > kcalDeseadas) avisos.push('minimo-aplicado');

  const ajusteDiarioKcal = kcalObjetivo - gastoKcal;
  const kgPorSemana = (ajusteDiarioKcal * 7) / KCAL_POR_KG_DE_PESO;
  const ritmoPctSemana = (Math.abs(kgPorSemana) / pesoKg) * 100;

  return { kcalObjetivo, ajusteDiarioKcal, kgPorSemana, ritmoPctSemana, avisos };
}
