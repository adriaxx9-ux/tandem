/**
 * Plan base: junta gasto, objetivo calórico, macros y agua en un solo cálculo.
 * Es lo que enseña la pantalla de resultado del cuestionario.
 * Antes de calcular comprueba las situaciones en las que la app no debe dar un plan.
 */
import { EDAD_MAXIMA_VALIDADA, gastoEnergeticoDiario, tasaMetabolicaBasal, type FormulaTmb } from './energia';
import { objetivoDeAguaMl } from './hidratacion';
import { repartoDeMacros, type RepartoDeMacros } from './macros';
import { caloriasObjetivo, conCaloriasSubidas, RITMO_SEMANAL_PCT, type PlanCalorico } from './objetivo';
import { estadoDePeso } from './seguridad';
import type { DatosFisicos, NivelActividad, Objetivo } from './tipos';

/** A partir de esta edad el ritmo no pasa del recomendado. */
export const EDAD_RITMO_PRUDENTE = 65;

export interface EntradaDePlan {
  fisicos: DatosFisicos;
  actividad: NivelActividad;
  objetivo: Objetivo;
  /** Peso al que se quiere llegar, si lo hay: no se planifica una pérdida hacia un peso bajo. */
  pesoDeseadoKg?: number;
  /** Ritmo deseado en % del peso por semana. Si falta, el recomendado. */
  ritmoPctSemana?: number;
  /** Enfermedad crónica, medicación o lesión seria: modo prudente. */
  saludDelicada: boolean;
  /** Embarazo, lactancia, enfermedad renal o trastorno de la conducta alimentaria: la app no da cifras de dieta. */
  requiereProfesional: boolean;
  /** Minutos de entrenamiento previstos ese día, para el agua. */
  minutosDeEntreno?: number;
}

export type AvisoDePlan =
  | 'modo-prudente'
  | 'ritmo-prudente-por-edad'
  /** Se quería perder, pero con los mínimos de seguridad no queda déficit. */
  | 'deficit-no-viable'
  /** Edad fuera del rango con el que se obtuvo la fórmula de gasto. */
  | 'formula-extrapolada-por-edad';

export interface PlanBase {
  tmb: { kcal: number; formula: FormulaTmb };
  /** Gasto diario estimado. El error individual puede ser del 10 % o más. */
  gastoKcal: number;
  calorias: PlanCalorico;
  macros: RepartoDeMacros;
  aguaMl: number;
  avisos: AvisoDePlan[];
}

export type MotivoSinPlan =
  /** Situación en la que solo un profesional debe pautar la dieta. */
  | 'requiere-profesional'
  /** IMC por debajo de 16: no se calcula ningún plan. */
  | 'peso-muy-bajo'
  /** IMC por debajo de 18,5 y objetivo de perder grasa. */
  | 'perder-con-peso-bajo'
  /** El peso al que se quiere llegar deja el IMC por debajo de 18,5. */
  | 'peso-deseado-bajo';

export type ResultadoDePlan = { ok: true; plan: PlanBase } | { ok: false; motivo: MotivoSinPlan };

function motivoParaNoPlanificar(entrada: EntradaDePlan): MotivoSinPlan | null {
  const { pesoKg, alturaCm } = entrada.fisicos;
  if (entrada.requiereProfesional) return 'requiere-profesional';

  const estado = estadoDePeso(pesoKg, alturaCm);
  if (estado === 'muy-bajo') return 'peso-muy-bajo';
  if (entrada.objetivo !== 'perder-grasa') return null;
  if (estado === 'bajo') return 'perder-con-peso-bajo';
  if (entrada.pesoDeseadoKg !== undefined && estadoDePeso(entrada.pesoDeseadoKg, alturaCm) !== 'sin-peso-bajo') {
    return 'peso-deseado-bajo';
  }
  return null;
}

/**
 * Indica si a esta persona se le aplica el ritmo prudente (el recomendado como máximo):
 * salud delicada o 65 años o más. Sirve también para evaluar un plazo con el mismo criterio que el plan.
 */
export function ritmoPrudente(persona: { edad: number; saludDelicada: boolean }): boolean {
  return persona.saludDelicada || persona.edad >= EDAD_RITMO_PRUDENTE;
}

/**
 * Con salud delicada o a partir de 65 años, el ritmo nunca pasa del recomendado
 * aunque se pida más: no se generan planes agresivos.
 */
function ritmoPermitido(entrada: EntradaDePlan, prudente: boolean): number | undefined {
  if (entrada.objetivo === 'mantener' || !prudente) return entrada.ritmoPctSemana;
  const recomendado = RITMO_SEMANAL_PCT[entrada.objetivo].porDefecto;
  return Math.min(entrada.ritmoPctSemana ?? recomendado, recomendado);
}

export function calcularPlanBase(entrada: EntradaDePlan): ResultadoDePlan {
  const tmb = tasaMetabolicaBasal(entrada.fisicos);

  const motivo = motivoParaNoPlanificar(entrada);
  if (motivo) return { ok: false, motivo };

  const { sexo, pesoKg, alturaCm, edad } = entrada.fisicos;
  const avisos: AvisoDePlan[] = [];
  if (entrada.saludDelicada) avisos.push('modo-prudente');
  const prudentePorEdad = edad >= EDAD_RITMO_PRUDENTE;
  if (prudentePorEdad && entrada.objetivo !== 'mantener') avisos.push('ritmo-prudente-por-edad');
  if (edad > EDAD_MAXIMA_VALIDADA && tmb.formula === 'mifflin-st-jeor') avisos.push('formula-extrapolada-por-edad');

  const gastoKcal = gastoEnergeticoDiario(tmb.kcal, entrada.actividad);
  const ritmo = ritmoPermitido(entrada, ritmoPrudente({ edad, saludDelicada: entrada.saludDelicada }));

  const caloriasIniciales = caloriasObjetivo({
    gastoKcal,
    pesoKg,
    sexo,
    objetivo: entrada.objetivo,
    ...(ritmo !== undefined ? { ritmoPctSemana: ritmo } : {}),
  });

  const macros = repartoDeMacros({
    kcalObjetivo: caloriasIniciales.kcalObjetivo,
    pesoKg,
    alturaCm,
    objetivo: entrada.objetivo,
    proteinaPrudente: entrada.saludDelicada,
  });

  // Si los macros no cabían, el reparto ha subido las calorías: el plan calórico se rehace con ellas.
  const calorias = conCaloriasSubidas(caloriasIniciales, gastoKcal, pesoKg, macros.kcalObjetivo);
  if (entrada.objetivo === 'perder-grasa' && calorias.ajusteDiarioKcal >= 0) avisos.push('deficit-no-viable');

  const aguaMl = objetivoDeAguaMl({
    sexo,
    ...(entrada.minutosDeEntreno !== undefined ? { minutosDeEntreno: entrada.minutosDeEntreno } : {}),
  });

  return { ok: true, plan: { tmb, gastoKcal, calorias, macros, aguaMl, avisos } };
}
