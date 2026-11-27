/**
 * Plan base: junta gasto, objetivo calórico, macros y agua en un solo cálculo.
 * Es lo que enseña la pantalla de resultado del cuestionario.
 */
import { gastoEnergeticoDiario, tasaMetabolicaBasal, type FormulaTmb } from './energia';
import { objetivoDeAguaMl } from './hidratacion';
import { repartoDeMacros, type RepartoDeMacros } from './macros';
import { caloriasObjetivo, RITMO_SEMANAL_PCT, type PlanCalorico } from './objetivo';
import type { DatosFisicos, NivelActividad, Objetivo } from './tipos';

export interface EntradaDePlan {
  fisicos: DatosFisicos;
  actividad: NivelActividad;
  objetivo: Objetivo;
  /** Ritmo deseado en % del peso por semana. Si falta, el recomendado. */
  ritmoPctSemana?: number;
  /** Enfermedad, medicación o lesión seria: modo prudente. */
  saludDelicada: boolean;
  /** Minutos de entrenamiento previstos ese día, para el agua. */
  minutosDeEntreno?: number;
}

export type AvisoDePlan = 'modo-prudente';

export interface PlanBase {
  tmb: { kcal: number; formula: FormulaTmb };
  gastoKcal: number;
  calorias: PlanCalorico;
  macros: RepartoDeMacros;
  aguaMl: number;
  avisos: AvisoDePlan[];
}

/**
 * En modo prudente el ritmo nunca pasa del recomendado, aunque se pida más:
 * con una enfermedad, medicación o lesión seria no se generan planes agresivos.
 */
function ritmoPermitido(entrada: EntradaDePlan): number | undefined {
  if (entrada.objetivo === 'mantener' || !entrada.saludDelicada) return entrada.ritmoPctSemana;
  const recomendado = RITMO_SEMANAL_PCT[entrada.objetivo].porDefecto;
  return Math.min(entrada.ritmoPctSemana ?? recomendado, recomendado);
}

export function calcularPlanBase(entrada: EntradaDePlan): PlanBase {
  const tmb = tasaMetabolicaBasal(entrada.fisicos);
  const gastoKcal = gastoEnergeticoDiario(tmb.kcal, entrada.actividad);
  const ritmo = ritmoPermitido(entrada);

  const calorias = caloriasObjetivo({
    gastoKcal,
    pesoKg: entrada.fisicos.pesoKg,
    sexo: entrada.fisicos.sexo,
    objetivo: entrada.objetivo,
    ...(ritmo !== undefined ? { ritmoPctSemana: ritmo } : {}),
  });

  const macros = repartoDeMacros({
    kcalObjetivo: calorias.kcalObjetivo,
    pesoKg: entrada.fisicos.pesoKg,
    alturaCm: entrada.fisicos.alturaCm,
    objetivo: entrada.objetivo,
  });

  const aguaMl = objetivoDeAguaMl({
    sexo: entrada.fisicos.sexo,
    ...(entrada.minutosDeEntreno !== undefined ? { minutosDeEntreno: entrada.minutosDeEntreno } : {}),
  });

  return { tmb, gastoKcal, calorias, macros, aguaMl, avisos: entrada.saludDelicada ? ['modo-prudente'] : [] };
}
