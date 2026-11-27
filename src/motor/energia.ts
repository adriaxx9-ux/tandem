/**
 * Gasto energético: tasa metabólica basal y gasto diario estimado.
 * Fuentes y valores en docs/referencias.md.
 */
import type { DatosFisicos, NivelActividad, Sexo } from './tipos';
import { exigirDatosValidos } from './validacion';

export type FormulaTmb = 'mifflin-st-jeor' | 'katch-mcardle';

/** Multiplicadores de la tasa metabólica basal según el nivel de actividad. */
export const FACTOR_ACTIVIDAD: Record<NivelActividad, number> = {
  sedentario: 1.2,
  ligero: 1.375,
  moderado: 1.55,
  alto: 1.725,
  'muy-alto': 1.9,
};

/** Mifflin-St Jeor (1990): kcal al día en reposo. */
export function tmbMifflinStJeor(datos: { sexo: Sexo; pesoKg: number; alturaCm: number; edad: number }): number {
  const base = 10 * datos.pesoKg + 6.25 * datos.alturaCm - 5 * datos.edad;
  return datos.sexo === 'hombre' ? base + 5 : base - 161;
}

export function masaMagraKg(pesoKg: number, grasaPct: number): number {
  return pesoKg * (1 - grasaPct / 100);
}

/** Katch-McArdle: kcal al día en reposo a partir de la masa magra. */
export function tmbKatchMcArdle(pesoKg: number, grasaPct: number): number {
  return 370 + 21.6 * masaMagraKg(pesoKg, grasaPct);
}

/** Usa Katch-McArdle si se conoce el porcentaje de grasa; si no, Mifflin-St Jeor. */
export function tasaMetabolicaBasal(datos: DatosFisicos): { kcal: number; formula: FormulaTmb } {
  exigirDatosValidos(datos);
  if (datos.grasaPct !== undefined) {
    return { kcal: tmbKatchMcArdle(datos.pesoKg, datos.grasaPct), formula: 'katch-mcardle' };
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
