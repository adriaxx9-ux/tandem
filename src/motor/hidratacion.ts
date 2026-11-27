/**
 * Objetivo diario de agua para beber. Es una orientación: se bebe según la sed,
 * y más con calor o en sesiones largas.
 * Fuentes y valores en docs/referencias.md (apartado 10).
 */
import type { Sexo } from './tipos';

/** Ingesta adecuada de agua total al día (bebidas y alimentos), en ml. EFSA 2010. */
export const AGUA_TOTAL_ML: Record<Sexo, number> = { hombre: 2500, mujer: 2000 };

/** Parte del agua total que se cubre bebiendo; el resto llega con los alimentos. */
export const FRACCION_BEBIDA = 0.8;

/** Agua añadida por cada hora de entrenamiento, en ml. Mínimo orientativo: el sudor varía mucho. */
export const ML_POR_HORA_DE_ENTRENO = 500;

/** Por encima de estos minutos de entrenamiento en un día el dato se considera un error. */
export const MAXIMO_MINUTOS_DE_ENTRENO = 300;

/** El objetivo se redondea a este paso para que sea fácil de registrar. */
export const PASO_ML = 50;

export function objetivoDeAguaMl(peticion: { sexo: Sexo; minutosDeEntreno?: number }): number {
  const minutos = peticion.minutosDeEntreno ?? 0;
  if (!Number.isFinite(minutos) || minutos < 0 || minutos > MAXIMO_MINUTOS_DE_ENTRENO) {
    throw new RangeError(`Los minutos de entrenamiento deben estar entre 0 y ${MAXIMO_MINUTOS_DE_ENTRENO}`);
  }
  const base = AGUA_TOTAL_ML[peticion.sexo] * FRACCION_BEBIDA;
  const porEntreno = (minutos / 60) * ML_POR_HORA_DE_ENTRENO;
  return Math.round((base + porEntreno) / PASO_ML) * PASO_ML;
}
