/**
 * Estimación de la repetición máxima (1RM) a partir de una serie submáxima, y la carga que
 * corresponde a unas repeticiones dadas.
 *
 * Fórmula de Brzycki (1993): 1RM = kg × 36 / (37 − r), con r las repeticiones hasta el fallo.
 * Se elige frente a la de Epley porque, por debajo de 10 repeticiones, da un 1RM algo menor
 * (más prudente) y las dos coinciden en 10. Fuente y límites en docs/motor-entreno.md, apartado 5.
 */

/**
 * Por encima de estas repeticiones hasta el fallo las ecuaciones lineales pierden precisión
 * (Reynolds, Gordon y Robergs, 2006): se usa este valor (subestima). El resultado es una
 * estimación, no una marca.
 */
export const REPETICIONES_MAXIMAS_PARA_ESTIMAR = 10;

/**
 * Repeticiones en reserva que se suman como mucho. Estimar el RIR es menos exacto cuanto más
 * lejos del fallo (Helms y otros, 2016; Halperin y otros, 2022; la escala es de Zourdos y otros,
 * 2016), así que no se cuenta más de esto.
 */
export const RIR_MAXIMO_CONTADO = 3;

export interface EstimacionDe1RM {
  kg: number;
  /** Repeticiones hasta el fallo que se usaron (hechas más las que quedaban en reserva). */
  repeticionesHastaElFallo: number;
  /** La serie pasó de 10 repeticiones hasta el fallo: se calculó con 10 y el 1RM queda por debajo del real. */
  subestimada: boolean;
}

/**
 * 1RM estimado con la fórmula de Brzycki. `rir` son las repeticiones que la persona cree que
 * le quedaban (0 si llegó al fallo); se cuentan hasta `RIR_MAXIMO_CONTADO`.
 * Devuelve `undefined` si los datos no son válidos.
 */
export function estimar1RM(kg: number, repeticiones: number, rir = 0): EstimacionDe1RM | undefined {
  if (!(kg > 0) || !Number.isInteger(repeticiones) || repeticiones < 1 || !(rir >= 0)) return undefined;
  const hastaElFallo = repeticiones + Math.min(Math.floor(rir), RIR_MAXIMO_CONTADO);
  const usadas = Math.min(hastaElFallo, REPETICIONES_MAXIMAS_PARA_ESTIMAR);
  return {
    kg: (kg * 36) / (37 - usadas),
    repeticionesHastaElFallo: usadas,
    subestimada: hastaElFallo > REPETICIONES_MAXIMAS_PARA_ESTIMAR,
  };
}

/**
 * Carga con la que se pueden hacer `repeticiones` dejando `rir` en reserva: la fórmula de
 * Brzycki al revés, kg = 1RM × (37 − (repeticiones + rir)) / 36. Sin redondear.
 */
export function cargaPara(unoRM: number, repeticiones: number, rir: number): number {
  const hastaElFallo = Math.min(repeticiones + rir, 36);
  return (unoRM * (37 - hastaElFallo)) / 36;
}

/** Porcentaje del 1RM que supone esa carga (para mostrarlo o comprobarlo). */
export function porcentajeDe1RM(repeticiones: number, rir: number): number {
  return cargaPara(100, repeticiones, rir);
}
