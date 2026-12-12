/**
 * El plan que rige hoy: el que deben enseñar las pantallas (Hoy, Dieta, el plan del Perfil).
 *
 * Parte de `entradaVigente` (perfil más la última revisión aceptada) y aplica, sin esperar a la
 * revisión semanal, las salvaguardas del revisor (docs/referencias.md, apartado 22):
 * - P1: las paradas por IMC con el peso más reciente para las paradas.
 * - P6: tras una parada por IMC perdiendo, solo se ofrece mantener hasta repetir el cuestionario.
 * - P7: perdiendo, a los 14 días sin pesaje hay aviso fijo; a los 28, el plan de mantener hasta
 *   que haya un pesaje.
 * Toda cifra sale de `calcularPlanBase` (N2). Detalle en docs/motor-progreso.md, apartado 14.
 */
import { calcularPlanBase, type EntradaDePlan, type ResultadoDePlan } from '../plan';
import { exigirFecha } from './fechas';
import { pesosParaParadas, type Pesaje } from './peso';
import { entradaVigente, redondearPeso, type AjusteDeRevision } from './revision';
import {
  conPeso,
  entradaDeMantener,
  estadoDelPesaje,
  primeraParadaPorImcEn,
  type AvisoDePesaje,
  type EstadoDelPesaje,
  type ParadaPorImc,
} from './salvaguardas';

export interface EntradaDePlanQueRige {
  hoy: string;
  /** La entrada del perfil tal como la prepara `planDePerfil` hoy (la misma de `revisionSemanal`). */
  base: EntradaDePlan;
  /** La última revisión aceptada, si la hay. */
  ajuste?: AjusteDeRevision;
  pesajes: readonly Pesaje[];
  /** Día en que se fijó el objetivo (`perfil.objetivo.fechaInicio`). */
  inicioDelObjetivo?: string;
}

export type EstadoDelPlanQueRige =
  /** El plan de siempre: perfil más la última revisión aceptada. */
  | 'vigente'
  /** Hubo una parada por IMC perdiendo: plan de mantener hasta repetir el cuestionario (P6). */
  | 'mantener-tras-parada'
  /** Perdiendo y 28 días o más sin pesaje: plan de mantener hasta que haya un pesaje (P7). */
  | 'mantener-hasta-pesarse'
  /** `calcularPlanBase` no da plan: no se enseña ninguno (ver `plan.motivo`). */
  | 'sin-plan';

export type AvisoDelPlanQueRige = AvisoDePesaje | 'parada-por-imc';

export interface PlanQueRige {
  estado: EstadoDelPlanQueRige;
  /** La entrada con la que se ha calculado `plan`. */
  entrada: EntradaDePlan;
  /** `calcularPlanBase(entrada)`. Si no es `ok`, no hay plan que enseñar. */
  plan: ResultadoDePlan;
  /** La parada por IMC que rige, si la hay (P6). */
  parada: ParadaPorImc | null;
  pesaje: EstadoDelPesaje;
  /** Avisos fijos para Hoy y para el plan. */
  avisos: AvisoDelPlanQueRige[];
}

export function planQueRige(entrada: EntradaDePlanQueRige): PlanQueRige {
  const { hoy, base, ajuste, pesajes, inicioDelObjetivo } = entrada;
  exigirFecha(hoy);
  const vigente = entradaVigente(base, ajuste);
  const serie = pesosParaParadas(pesajes, hoy);
  const reciente = serie[serie.length - 1];
  const pesaje = estadoDelPesaje({ hoy, objetivo: base.objetivo, ultimoPesaje: reciente?.fecha, inicioDelObjetivo });
  const resultado = (estado: EstadoDelPlanQueRige, e: EntradaDePlan, parada: ParadaPorImc | null, avisos: AvisoDelPlanQueRige[]): PlanQueRige => {
    const plan = calcularPlanBase(e);
    return { estado: plan.ok ? estado : 'sin-plan', entrada: e, plan, parada, pesaje, avisos };
  };

  // Con IMC por debajo de 16 en el pesaje más reciente (P1) no hay ningún plan, con cualquier objetivo.
  if (reciente !== undefined) {
    const control = conPeso(base, reciente.pesoKg);
    const r = calcularPlanBase(control);
    if (!r.ok && r.motivo === 'peso-muy-bajo') return { estado: 'sin-plan', entrada: control, plan: r, parada: null, pesaje, avisos: [] };
  }

  // P6: perdiendo, una parada por IMC desde que se fijó el objetivo no se deshace sola.
  const parada = primeraParadaPorImcEn(base, serie, inicioDelObjetivo);
  if (parada !== null) {
    const pesoKg = reciente === undefined ? vigente.fisicos.pesoKg : redondearPeso(reciente.tendenciaKg);
    return resultado('mantener-tras-parada', entradaDeMantener(conPeso(base, pesoKg)), parada, ['parada-por-imc']);
  }

  // Si el plan vigente no se puede calcular (requiere profesional, peso deseado bajo…), no se cambia por otro.
  if (!calcularPlanBase(vigente).ok) return resultado('vigente', vigente, null, []);

  // P7: perdiendo y sin pesarse.
  const avisos: AvisoDelPlanQueRige[] = pesaje.aviso === null ? [] : [pesaje.aviso];
  if (pesaje.aviso === 'plan-de-mantener-hasta-pesarse') return resultado('mantener-hasta-pesarse', entradaDeMantener(vigente), null, avisos);
  return resultado('vigente', vigente, null, avisos);
}
