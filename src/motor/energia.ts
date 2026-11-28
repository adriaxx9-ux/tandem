/**
 * Gasto energético: tasa metabólica basal y gasto diario estimado.
 * Fuentes y valores en docs/referencias.md (apartados 1 a 3).
 * El resultado es una estimación: la fórmula de reposo tiene un error individual de en torno
 * al ±10 % y el factor de actividad añade más, así que el error del gasto puede ser del 10 % o más.
 */
import type { DatosFisicos, NivelActividad, Sexo } from './tipos';
import { exigirDatosValidos } from './validacion';

export type FormulaTmb = 'mifflin-st-jeor' | 'cunningham';

/**
 * Multiplicadores de la tasa basal según el nivel de actividad. Son los de uso
 * habitual, pero no se ha encontrado su fuente primaria ni una validación sobre
 * Mifflin-St Jeor; los dos más bajos quedan por debajo del mínimo de la FAO (1,40),
 * así que pueden infravalorar el gasto. La app lo corrige con el recálculo semanal.
 */
export const FACTOR_ACTIVIDAD: Record<NivelActividad, number> = {
  sedentario: 1.2,
  ligero: 1.375,
  moderado: 1.55,
  alto: 1.725,
  'muy-alto': 1.9,
};

/** Mifflin-St Jeor (1990): kcal al día en reposo. Obtenida con personas de 19 a 78 años. */
export function tmbMifflinStJeor(datos: { sexo: Sexo; pesoKg: number; alturaCm: number; edad: number }): number {
  const base = 10 * datos.pesoKg + 6.25 * datos.alturaCm - 5 * datos.edad;
  return datos.sexo === 'hombre' ? base + 5 : base - 161;
}

/** A partir de esta edad Mifflin-St Jeor se usa fuera del rango en que se obtuvo. */
export const EDAD_MAXIMA_VALIDADA = 78;

export function masaMagraKg(pesoKg: number, grasaPct: number): number {
  return pesoKg * (1 - grasaPct / 100);
}

/** Cunningham (1991): kcal al día en reposo a partir de la masa magra. Suele citarse como "Katch-McArdle". */
export function tmbCunningham(pesoKg: number, grasaPct: number): number {
  return 370 + 21.6 * masaMagraKg(pesoKg, grasaPct);
}

/**
 * Mifflin-St Jeor por defecto. La ecuación de masa magra solo se usa si el porcentaje
 * de grasa viene de una medición fiable: con un porcentaje aproximado es peor, no mejor.
 */
export function tasaMetabolicaBasal(datos: DatosFisicos): { kcal: number; formula: FormulaTmb } {
  exigirDatosValidos(datos);
  if (datos.grasaPct !== undefined && datos.grasaMedidaFiable === true) {
    return { kcal: tmbCunningham(datos.pesoKg, datos.grasaPct), formula: 'cunningham' };
  }
  return { kcal: tmbMifflinStJeor(datos), formula: 'mifflin-st-jeor' };
}

/** Gasto diario estimado: tasa basal por el factor de actividad. */
export function gastoEnergeticoDiario(tmbKcal: number, nivel: NivelActividad): number {
  return tmbKcal * FACTOR_ACTIVIDAD[nivel];
}

/** Índice de masa corporal, en kg/m². */
export function imc(pesoKg: number, alturaCm: number): number {
  const alturaM = alturaCm / 100;
  return pesoKg / (alturaM * alturaM);
}
