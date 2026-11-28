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
  };
}

export * from './tipos';
export { prepararDieta, generarDia, generarSemana, generarPlanMensual, type ContextoDeDieta } from './generador';
export {
  sustituirAlimento,
  sustituirComida,
  equivalentes,
  reajustarDia,
  type RegistroDelDia,
  type ResultadoDeReajuste,
  type AvisoDeReajuste,
} from './cambios';
export { listaDeLaCompra, type GrupoDeCompra, type ArticuloDeCompra } from './compra';
export { problemasDelDia } from './garantias';
export { TOLERANCIA_DEL_DIA, TOLERANCIA_DE_COMIDA, intervalosDelDia, dentroDelDia } from './tolerancia';
