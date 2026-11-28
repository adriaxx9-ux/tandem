/**
 * Puente entre el perfil guardado y el motor: prepara la entrada de
 * `calcularPlanBase` y le pide el plan. No calcula nada por su cuenta.
 * Código puro (sin React).
 */
import { datosFisicosDe } from '../../datos/perfil';
import type { Perfil } from '../../datos/perfil';
import { calcularPlanBase, ritmoPrudente } from '../../motor/plan';
import type { EntradaDePlan, MotivoSinPlan, PlanBase } from '../../motor/plan';
import { evaluarPlazo, semanasEntre } from '../../motor/plazo';
import type { DatosFisicos, Objetivo } from '../../motor/tipos';

export type PlanDePerfil =
  | {
      ok: true;
      plan: PlanBase;
      /** El objetivo del perfil con el que se ha calculado. */
      objetivo: Objetivo;
      /** Agua de un día con sesión, según los minutos por sesión del perfil. */
      aguaConEntrenoMl: number;
    }
  | { ok: false; motivo: MotivoSinPlan };

/**
 * Ritmo que pide el plazo del perfil, según el motor. Sin peso deseado, sin
 * fecha o con un plazo que no da ni un día no se pide ninguno y el motor usa el recomendado.
 *
 * El plazo se mide desde el día en que se fijó el objetivo (`fechaInicio`), no desde hoy:
 * el peso del perfil es el de aquel día, así que contar desde hoy haría crecer el déficit
 * cada día que pasa sin que el usuario toque nada. Los perfiles antiguos sin esa fecha
 * cuentan desde hoy, como antes; la pantalla les invita a repetir el cuestionario
 * (`vigenciaDelObjetivo`, docs/referencias.md, apartado 19, F4).
 */
function ritmoDelPlazo(perfil: Perfil, fisicos: DatosFisicos, hoy: string): number | undefined {
  const { tipo, pesoDeseadoKg, fechaLimite, fechaInicio } = perfil.objetivo;
  if (tipo === 'mantener' || pesoDeseadoKg === undefined || fechaLimite === undefined) return undefined;
  const semanas = semanasEntre(fechaInicio ?? hoy, fechaLimite);
  if (!(semanas > 0)) return undefined;
  const evaluacion = evaluarPlazo({
    pesoKg: perfil.pesoKg,
    pesoDeseadoKg,
    alturaCm: perfil.alturaCm,
    semanas,
    // El plazo se juzga con el mismo criterio que usará el plan.
    prudente: ritmoPrudente({ edad: fisicos.edad, saludDelicada: perfil.saludDelicada }),
  });
  if (evaluacion.objetivo !== tipo || !(evaluacion.ritmoPctSemana > 0)) return undefined;
  return evaluacion.ritmoPctSemana;
}

/**
 * El plan base del perfil para el día indicado (AAAA-MM-DD).
 * Lanza `RangeError` si algún dato físico queda fuera de los límites del motor.
 */
export function planDePerfil(perfil: Perfil, hoy: string): PlanDePerfil {
  const { tipo, pesoDeseadoKg } = perfil.objetivo;
  const fisicos = datosFisicosDe(perfil, hoy);
  const ritmo = ritmoDelPlazo(perfil, fisicos, hoy);
  const entrada: EntradaDePlan = {
    fisicos,
    actividad: perfil.actividad,
    objetivo: tipo,
    saludDelicada: perfil.saludDelicada,
    requiereProfesional: perfil.requiereProfesional,
    ...(tipo !== 'mantener' && pesoDeseadoKg !== undefined ? { pesoDeseadoKg } : {}),
    ...(ritmo !== undefined ? { ritmoPctSemana: ritmo } : {}),
  };

  const descanso = calcularPlanBase(entrada);
  if (!descanso.ok) return descanso;
  const conSesion = calcularPlanBase({ ...entrada, minutosDeEntreno: perfil.entreno.minutosPorSesion });
  return {
    ok: true,
    plan: descanso.plan,
    objetivo: tipo,
    aguaConEntrenoMl: conSesion.ok ? conSesion.plan.aguaMl : descanso.plan.aguaMl,
  };
}
