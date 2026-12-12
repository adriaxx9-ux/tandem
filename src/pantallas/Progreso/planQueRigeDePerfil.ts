/**
 * El plan que rige hoy, a partir del perfil, los pesajes y la última revisión aceptada.
 * Es el plan que deben enseñar todas las pantallas (Hoy, Progreso y, cuando se aplique, Dieta):
 * `planQueRige` del motor de progreso (docs/motor-progreso.md, apartado 14) con la misma entrada
 * que prepara `planDePerfil`. Aquí no se calcula ninguna cifra: todas las da el motor.
 * Código puro (sin React ni base de datos).
 */
import { datosFisicosDe } from '../../datos/perfil';
import type { Perfil } from '../../datos/perfil';
import { calcularPlanBase, ritmoPrudente } from '../../motor/plan';
import type { EntradaDePlan } from '../../motor/plan';
import { evaluarPlazo, semanasEntre } from '../../motor/plazo';
import { planQueRige } from '../../motor/progreso';
import type { AjusteDeRevision, Pesaje, PlanQueRige } from '../../motor/progreso';
import type { DatosFisicos } from '../../motor/tipos';
import type { PlanDePerfil } from '../Plan/planDePerfil';

/**
 * Ritmo que pide el plazo del perfil. Copia fiel de `ritmoDelPlazo` de `planDePerfil.ts` (que no
 * lo exporta): una prueba comprueba que, sin pesajes ni revisiones, las dos dan el mismo plan.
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
    prudente: ritmoPrudente({ edad: fisicos.edad, saludDelicada: perfil.saludDelicada }),
  });
  if (evaluacion.objetivo !== tipo || !(evaluacion.ritmoPctSemana > 0)) return undefined;
  return evaluacion.ritmoPctSemana;
}

/**
 * La entrada del plan del perfil para hoy, igual que la prepara `planDePerfil`: es la `base` que
 * piden `planQueRige` y `revisionSemanal`. Lanza `RangeError` si algún dato queda fuera de límites.
 */
export function entradaBaseDePerfil(perfil: Perfil, hoy: string): EntradaDePlan {
  const { tipo, pesoDeseadoKg } = perfil.objetivo;
  const fisicos = datosFisicosDe(perfil, hoy);
  const ritmo = ritmoDelPlazo(perfil, fisicos, hoy);
  return {
    fisicos,
    actividad: perfil.actividad,
    objetivo: tipo,
    saludDelicada: perfil.saludDelicada,
    requiereProfesional: perfil.requiereProfesional,
    ...(tipo !== 'mantener' && pesoDeseadoKg !== undefined ? { pesoDeseadoKg } : {}),
    ...(ritmo !== undefined ? { ritmoPctSemana: ritmo } : {}),
  };
}

/** El ajuste guardado de la última revisión aceptada, con el instante en que se aceptó. */
export interface AjusteLeido {
  ajuste: AjusteDeRevision;
  respondida: string;
}

/**
 * El ajuste que vale hoy. Si el perfil se cambió después de aceptar la revisión (se repitió el
 * cuestionario o se pasó a mantener), el ajuste ya no vale: se descarta (docs/datos.md).
 * Los dos instantes son ISO 8601 en UTC, así que se comparan como texto.
 */
export function ajusteVigente(leido: AjusteLeido | null, perfilActualizado: string | undefined): AjusteDeRevision | undefined {
  if (leido === null) return undefined;
  if (perfilActualizado !== undefined && perfilActualizado > leido.respondida) return undefined;
  return leido.ajuste;
}

export interface PlanQueRigeDePerfil {
  /** Lo que da el motor: estado, entrada, plan, parada, pesaje y avisos. */
  rige: PlanQueRige;
  /** El mismo plan en la forma que pinta `ResumenDePlan`. */
  resumen: PlanDePerfil;
}

/**
 * El plan que rige hoy. El agua de un día con sesión la da también el motor, con la misma
 * entrada y los minutos por sesión del perfil (pendiente: que `planQueRige` la devuelva).
 * Lanza `RangeError` si algún dato del perfil queda fuera de los límites del motor.
 */
export function planQueRigeDePerfil(entrada: {
  perfil: Perfil;
  hoy: string;
  ajuste?: AjusteDeRevision | undefined;
  pesajes: readonly Pesaje[];
}): PlanQueRigeDePerfil {
  const { perfil, hoy, ajuste, pesajes } = entrada;
  const base = entradaBaseDePerfil(perfil, hoy);
  const inicio = perfil.objetivo.fechaInicio;
  const rige = planQueRige({
    hoy,
    base,
    pesajes,
    ...(ajuste !== undefined ? { ajuste } : {}),
    ...(inicio !== undefined ? { inicioDelObjetivo: inicio } : {}),
  });
  if (!rige.plan.ok) return { rige, resumen: { ok: false, motivo: rige.plan.motivo } };
  const plan = rige.plan.plan;
  const conSesion = calcularPlanBase({ ...rige.entrada, minutosDeEntreno: perfil.entreno.minutosPorSesion });
  return {
    rige,
    resumen: {
      ok: true,
      plan,
      objetivo: rige.entrada.objetivo,
      aguaConEntrenoMl: conSesion.ok ? conSesion.plan.aguaMl : plan.aguaMl,
    },
  };
}
