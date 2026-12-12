/**
 * Evalúa si un peso deseado y un plazo entran en lo que la app admite: con los mismos límites
 * de ritmo que el objetivo calórico y los umbrales de peso bajo de la OMS.
 * No juzga si un plazo es saludable para una persona: solo comprueba esos límites
 * (docs/referencias.md, apartado 19, «Plazo saludable»).
 * Fuentes y valores en docs/referencias.md (apartados 5 y 11).
 */
import { RITMO_SEMANAL_PCT, ritmoMaximoPct } from './objetivo';
import { estadoDePeso, IMC_PESO_BAJO, pesoParaImc } from './seguridad';
import type { Objetivo } from './tipos';

/** Margen para que los decimales del ordenador (5,000000000000001) no cambien un resultado exacto. */
const TOLERANCIA = 1e-9;

export type AvisoDePlazo =
  | 'ritmo-por-encima-del-maximo'
  /** El peso deseado deja el IMC por debajo de 18,5. */
  | 'peso-deseado-bajo'
  /** El peso actual ya es bajo: no se planifica una pérdida. */
  | 'peso-actual-bajo';

export interface EvaluacionDePlazo {
  /** Objetivo que se deduce de la diferencia entre el peso actual y el deseado. */
  objetivo: Objetivo;
  /** Kilos a cambiar: negativo al perder, positivo al ganar. */
  kgTotales: number;
  /** Ritmo que exige el plazo, en % del peso actual por semana. */
  ritmoPctSemana: number;
  /** El plazo entra en lo que la app admite: ni pasa del ritmo máximo ni lleva a un peso bajo. */
  admitido: boolean;
  /**
   * El ritmo que exige el plazo es más rápido que el recomendado. Con un plazo admitido,
   * queda entre el recomendado y el máximo: se puede seguir, pero se avisa.
   */
  masRapidoQueElRecomendado: boolean;
  /** Semanas mínimas para no superar el ritmo máximo. */
  semanasMinimas: number;
  /** Semanas al ritmo recomendado. */
  semanasRecomendadas: number;
  /** Peso más bajo que la app admite como objetivo para esta altura (IMC 18,5), en kg. */
  pesoMinimoKg: number;
  avisos: AvisoDePlazo[];
}

/**
 * Ritmo máximo que la app admite para esta persona, en % del peso por semana: el de
 * `ritmoMaximoPct` o, con ritmo prudente (salud delicada o 65 años o más), el recomendado sin
 * pasar de ese máximo. Es el criterio de `evaluarPlazo` y del plan (N4); el motor de progreso lo
 * usa desde aquí para no tenerlo escrito en dos sitios (docs/referencias.md, apartado 22, RP5).
 */
export function ritmoMaximoAdmitidoPct(objetivo: Exclude<Objetivo, 'mantener'>, pesoKg: number, prudente: boolean): number {
  const maximo = ritmoMaximoPct(objetivo, pesoKg);
  return prudente ? Math.min(RITMO_SEMANAL_PCT[objetivo].porDefecto, maximo) : maximo;
}

/** Semanas (con decimales) entre dos fechas AAAA-MM-DD. */
export function semanasEntre(desde: string, hasta: string): number {
  const ms = Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`);
  if (Number.isNaN(ms)) throw new RangeError('Fecha no válida');
  return ms / 86_400_000 / 7;
}

export function evaluarPlazo(peticion: {
  pesoKg: number;
  pesoDeseadoKg: number;
  semanas: number;
  alturaCm: number;
  /**
   * Ritmo prudente (salud delicada o 65 años o más): el máximo admitido es el ritmo
   * recomendado, igual que hará después el plan. Se obtiene con `ritmoPrudente` de plan.ts.
   */
  prudente?: boolean;
}): EvaluacionDePlazo {
  const { pesoKg, pesoDeseadoKg, semanas, alturaCm } = peticion;
  if (!(pesoKg > 0) || !(pesoDeseadoKg > 0) || !(alturaCm > 0)) {
    throw new RangeError('Los pesos y la altura deben ser positivos');
  }
  if (!(semanas > 0)) throw new RangeError('El plazo debe ser de al menos un día');

  const pesoMinimoKg = pesoParaImc(IMC_PESO_BAJO, alturaCm);
  const kgTotales = pesoDeseadoKg - pesoKg;
  const avisos: AvisoDePlazo[] = [];

  if (kgTotales < 0) {
    if (estadoDePeso(pesoKg, alturaCm) !== 'sin-peso-bajo') avisos.push('peso-actual-bajo');
    else if (estadoDePeso(pesoDeseadoKg, alturaCm) !== 'sin-peso-bajo') avisos.push('peso-deseado-bajo');
  }

  if (kgTotales === 0) {
    return {
      objetivo: 'mantener',
      kgTotales: 0,
      ritmoPctSemana: 0,
      admitido: true,
      masRapidoQueElRecomendado: false,
      semanasMinimas: 0,
      semanasRecomendadas: 0,
      pesoMinimoKg,
      avisos,
    };
  }

  const objetivo: Exclude<Objetivo, 'mantener'> = kgTotales < 0 ? 'perder-grasa' : 'ganar-musculo';
  const recomendado = ritmoMaximoAdmitidoPct(objetivo, pesoKg, true);
  const maximo = ritmoMaximoAdmitidoPct(objetivo, pesoKg, peticion.prudente === true);
  const kg = Math.abs(kgTotales);
  const ritmoPctSemana = ((kg / pesoKg) * 100) / semanas;
  if (ritmoPctSemana > maximo + TOLERANCIA) avisos.push('ritmo-por-encima-del-maximo');

  return {
    objetivo,
    kgTotales,
    ritmoPctSemana,
    admitido: avisos.length === 0,
    masRapidoQueElRecomendado: ritmoPctSemana > recomendado + TOLERANCIA,
    semanasMinimas: Math.ceil(kg / (pesoKg * (maximo / 100)) - TOLERANCIA),
    semanasRecomendadas: Math.ceil(kg / (pesoKg * (recomendado / 100)) - TOLERANCIA),
    pesoMinimoKg,
    avisos,
  };
}

/* --------------------------------------------------------------------------
   Vigencia del objetivo (docs/referencias.md, apartado 19, F2 y F4)
   -------------------------------------------------------------------------- */

/**
 * Semanas desde el día en que se fijó un objetivo sin fecha deseada tras las que se pide
 * repetir el cuestionario. Criterio del revisor científico, sin fuente (apartado 19, F2).
 */
export const SEMANAS_SIN_PLAZO_PARA_REVISAR = 12;

export type VigenciaDelObjetivo =
  /** Nada que avisar. */
  | { estado: 'vigente' }
  /** Ha pasado la fecha deseada y el plan sigue con el mismo ajuste diario (F2). */
  | { estado: 'plazo-terminado'; fechaLimite: string }
  /** Sin fecha deseada y con muchas semanas desde que se fijó el objetivo (F2). */
  | { estado: 'sin-plazo-y-muchas-semanas'; fechaInicio: string; semanas: number }
  /** Perfil anterior a `fechaInicio`: el plazo se cuenta desde hoy (F4). */
  | { estado: 'sin-fecha-de-inicio' };

/**
 * Si el objetivo de peso del perfil sigue vigente el día `hoy` (AAAA-MM-DD). Al mantener no hay
 * ajuste diario que se prolongue, así que no se avisa de nada. No cambia ninguna cifra del plan.
 */
export function vigenciaDelObjetivo(
  objetivo: { tipo: Objetivo; fechaLimite?: string | undefined; fechaInicio?: string | undefined },
  hoy: string,
): VigenciaDelObjetivo {
  if (objetivo.tipo === 'mantener') return { estado: 'vigente' };
  const { fechaLimite, fechaInicio } = objetivo;
  if (fechaLimite !== undefined && semanasEntre(fechaLimite, hoy) > 0) return { estado: 'plazo-terminado', fechaLimite };
  if (fechaInicio === undefined) return { estado: 'sin-fecha-de-inicio' };
  if (fechaLimite === undefined) {
    const semanas = semanasEntre(fechaInicio, hoy);
    if (semanas >= SEMANAS_SIN_PLAZO_PARA_REVISAR) {
      return { estado: 'sin-plazo-y-muchas-semanas', fechaInicio, semanas: Math.floor(semanas) };
    }
  }
  return { estado: 'vigente' };
}
