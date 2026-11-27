/**
 * Evalúa si un peso deseado y un plazo son saludables, con los mismos límites
 * de ritmo que el objetivo calórico. Fuentes y valores en docs/referencias.md.
 */
import { imc } from './energia';
import { RITMO_SEMANAL_PCT } from './objetivo';
import type { Objetivo } from './tipos';

/** Por debajo de este IMC el peso deseado se considera bajo y se avisa. */
export const IMC_MINIMO_SALUDABLE = 18.5;

/** Margen para que los decimales del ordenador (5,000000000000001) no cambien un resultado exacto. */
const TOLERANCIA = 1e-9;

export type AvisoDePlazo = 'ritmo-por-encima-del-maximo' | 'peso-deseado-bajo';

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
  alturaCm?: number;
}): EvaluacionDePlazo {
  const { pesoKg, pesoDeseadoKg, semanas, alturaCm } = peticion;
  if (!(pesoKg > 0) || !(pesoDeseadoKg > 0)) throw new RangeError('Los pesos deben ser positivos');
  if (!(semanas > 0)) throw new RangeError('El plazo debe ser de al menos un día');

  const avisos: AvisoDePlazo[] = [];
  if (alturaCm !== undefined && imc(pesoDeseadoKg, alturaCm) < IMC_MINIMO_SALUDABLE) {
    avisos.push('peso-deseado-bajo');
  }

  const kgTotales = pesoDeseadoKg - pesoKg;
  if (kgTotales === 0) {
    return {
      objetivo: 'mantener',
      kgTotales: 0,
      ritmoPctSemana: 0,
      saludable: avisos.length === 0,
      semanasMinimas: 0,
      semanasRecomendadas: 0,
      avisos,
    };
  }

  const objetivo: Objetivo = kgTotales < 0 ? 'perder-grasa' : 'ganar-musculo';
  const limites = RITMO_SEMANAL_PCT[objetivo];
  const kg = Math.abs(kgTotales);
  const ritmoPctSemana = ((kg / pesoKg) * 100) / semanas;
  if (ritmoPctSemana > limites.maximo + TOLERANCIA) avisos.push('ritmo-por-encima-del-maximo');

  return {
    objetivo,
    kgTotales,
    ritmoPctSemana,
    saludable: avisos.length === 0,
    semanasMinimas: Math.ceil(kg / (pesoKg * (limites.maximo / 100)) - TOLERANCIA),
    semanasRecomendadas: Math.ceil(kg / (pesoKg * (limites.porDefecto / 100)) - TOLERANCIA),
    avisos,
  };
}
