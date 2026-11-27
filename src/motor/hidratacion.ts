/**
 * Objetivo diario de agua para beber.
 * Fuentes y valores en docs/referencias.md.
 */
import type { Sexo } from './tipos';

/** Ingesta adecuada de agua total al día (bebidas y alimentos), en ml. */
export const AGUA_TOTAL_ML: Record<Sexo, number> = { hombre: 2500, mujer: 2000 };

/** Parte del agua total que se cubre bebiendo; el resto llega con los alimentos. */
export const FRACCION_BEBIDA = 0.8;

/** Agua añadida por cada hora de entrenamiento, en ml. */
export const ML_POR_HORA_DE_ENTRENO = 500;

/** El objetivo se redondea a este paso para que sea fácil de registrar. */
export const PASO_ML = 50;

export function objetivoDeAguaMl(peticion: { sexo: Sexo; minutosDeEntreno?: number }): number {
  const minutos = peticion.minutosDeEntreno ?? 0;
  if (!(minutos >= 0)) throw new RangeError('Los minutos de entrenamiento no pueden ser negativos');
  const base = AGUA_TOTAL_ML[peticion.sexo] * FRACCION_BEBIDA;
  const porEntreno = (minutos / 60) * ML_POR_HORA_DE_ENTRENO;
  return Math.round((base + porEntreno) / PASO_ML) * PASO_ML;
}
