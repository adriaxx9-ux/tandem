/**
 * Evalúa si un peso deseado y un plazo son saludables, con los mismos límites
 * de ritmo que el objetivo calórico y los umbrales de peso bajo de la OMS.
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
  saludable: boolean;
  /** Semanas mínimas para no superar el ritmo máximo. */
  semanasMinimas: number;
  /** Semanas al ritmo recomendado. */
  semanasRecomendadas: number;
  /** Peso más bajo que la app acepta como objetivo para esta altura (IMC 18,5), en kg. */
  pesoMinimoKg: number;
  avisos: AvisoDePlazo[];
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
      saludable: true,
      semanasMinimas: 0,
      semanasRecomendadas: 0,
      pesoMinimoKg,
      avisos,
    };
  }

  const objetivo: Exclude<Objetivo, 'mantener'> = kgTotales < 0 ? 'perder-grasa' : 'ganar-musculo';
  const maximoGeneral = ritmoMaximoPct(objetivo, pesoKg);
  const recomendado = Math.min(RITMO_SEMANAL_PCT[objetivo].porDefecto, maximoGeneral);
  const maximo = peticion.prudente ? recomendado : maximoGeneral;
  const kg = Math.abs(kgTotales);
  const ritmoPctSemana = ((kg / pesoKg) * 100) / semanas;
  if (ritmoPctSemana > maximo + TOLERANCIA) avisos.push('ritmo-por-encima-del-maximo');

  return {
    objetivo,
    kgTotales,
    ritmoPctSemana,
    saludable: avisos.length === 0,
    semanasMinimas: Math.ceil(kg / (pesoKg * (maximo / 100)) - TOLERANCIA),
    semanasRecomendadas: Math.ceil(kg / (pesoKg * (recomendado / 100)) - TOLERANCIA),
    pesoMinimoKg,
    avisos,
  };
}
