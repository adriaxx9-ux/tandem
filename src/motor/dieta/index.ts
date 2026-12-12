/**
 * Motor de dietas: punto de entrada. Diseño en docs/motor-dieta.md.
 *
 * Uso típico:
 *   const preparada = prepararDieta({ catalogo, preferencias: perfil.comida, objetivo: objetivoDiarioDesdePlan(plan, perfil.sexo) });
 *   if (preparada.ok) generarPlanMensual(preparada.contexto, { semilla, fechaInicio });
 */
import { MINIMO_KCAL } from '../objetivo';
import type { PlanBase } from '../plan';
import type { Sexo } from '../tipos';
import type { ObjetivoDiario } from './tipos';

/**
 * Objetivo diario a partir del plan base: las calorías que usa el reparto de macros (son
 * las del plan, o algo más si hubo que subirlas para que cupieran los macros) y el mínimo
 * calórico según sexo, que ningún día planificado rebasa por abajo.
 */
export function objetivoDiarioDesdePlan(plan: PlanBase, sexo: Sexo): ObjetivoDiario {
  return {
    kcal: plan.macros.kcalObjetivo,
    proteinaG: plan.macros.proteinaG,
    grasaG: plan.macros.grasaG,
    carbohidratosG: plan.macros.carbohidratosG,
    kcalMinimo: MINIMO_KCAL[sexo],
    proteinaMinimaPorComidaG: proteinaMinimaPorComida(plan.macros.pesoReferenciaKg),
  };
}

/** Proteína por toma de las comidas principales: 0,25 g/kg, al menos 20 g (ISSN 2017; docs/referencias.md, 17, R1). */
export const PROTEINA_POR_COMIDA_G_POR_KG = 0.25;
export const PROTEINA_POR_COMIDA_MINIMA_G = 20;

export function proteinaMinimaPorComida(pesoReferenciaKg: number): number {
  return Math.max(PROTEINA_POR_COMIDA_MINIMA_G, PROTEINA_POR_COMIDA_G_POR_KG * pesoReferenciaKg);
}

export * from './tipos';
export {
  prepararDieta,
  generarDia,
  generarSemana,
  generarPlanMensual,
  MINIMO_FRUTA_Y_VERDURA_G,
  type ContextoDeDieta,
} from './generador';
export {
  sustituirAlimento,
  sustituirComida,
  equivalentes,
  problemasDelCambio,
  reajustarDia,
  type LimitesDelCambio,
  type RegistroDelDia,
  type ResultadoDeReajuste,
  type AvisoDeReajuste,
} from './cambios';
export { listaDeLaCompra, type GrupoDeCompra, type ArticuloDeCompra } from './compra';
export { problemasDelDia, problemasDelPlan } from './garantias';
export {
  LIMITES_DE_FRECUENCIA,
  MAXIMO_DE_PLATOS_DE_HUEVO_EN_7_DIAS,
  MINIMOS_SEMANALES,
  PLATOS_DE_HUEVO_RECOMENDADOS_EN_7_DIAS,
  problemasDeFrecuencia,
} from './frecuencias';
export type { AlimentosQuitados } from './despensa';
export { TOLERANCIA_DEL_DIA, TOLERANCIA_DE_COMIDA, intervalosDelDia, dentroDelDia } from './tolerancia';
