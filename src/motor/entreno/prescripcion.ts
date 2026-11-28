/**
 * Rangos de la prescripción: volumen semanal por grupo, repeticiones, repeticiones en reserva
 * (RIR), descansos, series por ejercicio y días de fuerza. Cada valor lleva su fuente o la
 * marca de criterio propio en docs/motor-entreno.md, apartados 6 a 8.
 *
 * "Perfil de carga" es el nivel efectivo, o `prudente` con salud delicada, a partir de 65 años
 * o con limitaciones de salud o sin reconocer.
 */
import { GRUPOS, GRUPOS_CON_OBJETIVO, type GrupoMuscular, type Nivel, type RangoDeVolumen } from './tipos';

export type PerfilDeCarga = Nivel | 'prudente';

/** A partir de esta edad, modo prudente (el mismo umbral que el ritmo prudente de la dieta). */
export const EDAD_MODO_PRUDENTE = 65;

/**
 * Series efectivas por semana de cada grupo con objetivo. El mínimo y el máximo son los
 * límites; el generador apunta al objetivo.
 * Fuentes: Schoenfeld, Ogborn y Krieger (2017); Baz-Valle y otros (2022); ACSM (2009) y
 * Fragala y otros (2019) para el modo prudente. Los cortes por nivel son criterio propio.
 */
export const VOLUMEN_SEMANAL: Readonly<Record<PerfilDeCarga, RangoDeVolumen>> = {
  prudente: { min: 4, objetivo: 6, max: 8 },
  principiante: { min: 6, objetivo: 8, max: 10 },
  intermedio: { min: 10, objetivo: 12, max: 16 },
  avanzado: { min: 12, objetivo: 15, max: 20 },
};

/** Una serie cuenta 1 para los grupos de sus músculos principales y esto para los secundarios. */
export const PESO_SECUNDARIO = 0.5;

/** Tope de series efectivas de un mismo grupo en una sesión. Criterio propio. */
export const SERIES_MAXIMAS_POR_GRUPO_Y_SESION: Readonly<Record<PerfilDeCarga, number>> = {
  prudente: 6,
  principiante: 8,
  intermedio: 10,
  avanzado: 10,
};

/** Series efectivas de un ejercicio en una sesión. Mínimo 2 salvo en descarga o planes reducidos. Criterio propio sobre ACSM (2009). */
export const SERIES_MINIMAS_POR_EJERCICIO = 2;
/** Series con que se abre cada ejercicio antes de repartir el resto. Criterio propio sobre ACSM (2009): 1-3 series en principiantes, varias en avanzados. */
export const SERIES_DE_BASE: Readonly<Record<PerfilDeCarga, number>> = {
  prudente: 2,
  principiante: 3,
  intermedio: 3,
  avanzado: 3,
};
export const SERIES_MAXIMAS_POR_EJERCICIO: Readonly<Record<PerfilDeCarga, number>> = {
  prudente: 3,
  principiante: 4,
  intermedio: 5,
  avanzado: 5,
};

/** Ejercicios de fuerza por sesión, como mucho. Criterio propio. */
export const EJERCICIOS_MAXIMOS_POR_SESION = 8;

/**
 * Días de fuerza por semana según el nivel: ACSM (2009), principiantes 2-3, intermedios 3-4,
 * avanzados 4-6; adultos mayores 2-3 (Chodzko-Zajko y otros, 2009). Los demás días
 * disponibles se usan para cardio suave.
 */
export const DIAS_DE_FUERZA_MAXIMOS: Readonly<Record<PerfilDeCarga, number>> = {
  prudente: 3,
  principiante: 3,
  intermedio: 4,
  avanzado: 6,
};

export interface Rango {
  min: number;
  max: number;
}

/**
 * Repeticiones por serie. ACSM (2009): 8-12 para principiantes, 1-12 periodizado en
 * avanzados; 10-15 con cargas moderadas para adultos mayores (Fragala y otros, 2019).
 * Los rangos concretos son criterio propio dentro de esos márgenes.
 */
export const REPETICIONES: Readonly<Record<PerfilDeCarga, { compuesto: Rango; aislamiento: Rango }>> = {
  prudente: { compuesto: { min: 10, max: 15 }, aislamiento: { min: 12, max: 15 } },
  principiante: { compuesto: { min: 8, max: 12 }, aislamiento: { min: 10, max: 15 } },
  intermedio: { compuesto: { min: 6, max: 10 }, aislamiento: { min: 10, max: 15 } },
  avanzado: { compuesto: { min: 5, max: 8 }, aislamiento: { min: 8, max: 12 } },
};

/** Ejercicios con el propio cuerpo: el rango es más ancho porque la carga no se puede ajustar. Criterio propio. */
export const REPETICIONES_PESO_CORPORAL: Readonly<Record<PerfilDeCarga, Rango>> = {
  prudente: { min: 5, max: 15 },
  principiante: { min: 5, max: 20 },
  intermedio: { min: 5, max: 20 },
  avanzado: { min: 5, max: 20 },
};

/** Isométricos (plancha, superman): segundos por serie. Criterio propio. */
export const SEGUNDOS_ISOMETRICO: Readonly<Record<PerfilDeCarga, Rango>> = {
  prudente: { min: 15, max: 30 },
  principiante: { min: 20, max: 45 },
  intermedio: { min: 20, max: 60 },
  avanzado: { min: 20, max: 60 },
};
/** Subida de un isométrico cuando todas las series llegan al máximo del rango. */
export const SUBIDA_SEGUNDOS = 5;

/** Ejercicios que se miden en segundos. */
export const ISOMETRICOS: readonly string[] = ['plancha', 'superman', 'isometrico-cuello-delante-detras', 'isometrico-cuello-lados'];

/**
 * Repeticiones en reserva por semana del bloque (semanas 0, 1 y 2; la 3 es de descarga).
 * Escala de Zourdos y otros (2016) y Helms y otros (2016). Nunca se programa el fallo (RIR 0):
 * no hace falta para ganar fuerza ni músculo (Refalo y otros, 2023). Criterio propio dentro de eso.
 */
export const RIR_POR_SEMANA: Readonly<Record<PerfilDeCarga, readonly [number, number, number]>> = {
  prudente: [3, 3, 3],
  principiante: [3, 2, 2],
  intermedio: [3, 2, 1],
  avanzado: [2, 1, 1],
};
/** RIR mínimo en semana de descarga. */
export const RIR_DESCARGA = 4;
/** Sin carga de referencia, se elige una que deje al menos estas repeticiones en reserva. */
export const RIR_CARGA_PROVISIONAL = 3;

/**
 * Descanso entre series, en segundos. ACSM (2009): 2-3 min en ejercicios multiarticulares
 * con cargas altas, 1-2 min en el resto; Grgic y otros (2018). Criterio propio dentro de eso.
 */
export const DESCANSO_S: Readonly<Record<PerfilDeCarga, { compuesto: number; aislamiento: number }>> = {
  prudente: { compuesto: 120, aislamiento: 90 },
  principiante: { compuesto: 120, aislamiento: 75 },
  intermedio: { compuesto: 120, aislamiento: 75 },
  avanzado: { compuesto: 150, aislamiento: 90 },
};

/* --- Semanas de descarga --- */

/** Semanas por bloque: tres de carga y una de descarga. Bell y otros (2023): descargas cada 4-8 semanas. */
export const SEMANAS_POR_BLOQUE = 4;
export const SEMANA_DE_DESCARGA = 3;
/** En descarga, las series se multiplican por esto (Bell y otros, 2023: bajar el volumen un 30-50 %). */
export const FACTOR_SERIES_DESCARGA = 0.5;
/** En descarga, la carga se multiplica por esto. Criterio propio. */
export const FACTOR_CARGA_DESCARGA = 0.9;

/* --- Progresión --- */

/**
 * Tope de subida de carga de una sesión a la siguiente: ACSM (2009) recomienda subir un 2-10 %
 * cuando se superan las repeticiones previstas. Se usa el extremo alto como techo (nunca se
 * pasa) y la mitad en modo prudente (criterio propio). La subida real es siempre el salto
 * mínimo del material, si cabe en el tope.
 */
export const TOPE_DE_SUBIDA: Readonly<Record<PerfilDeCarga, number>> = {
  prudente: 0.05,
  principiante: 0.1,
  intermedio: 0.1,
  avanzado: 0.1,
};
/** Si la mitad o más de las series quedaron por debajo del rango, la carga se multiplica por esto. Criterio propio. */
export const FACTOR_BAJADA = 0.9;
/** Tras estos días sin hacer un ejercicio, se retoma con menos carga. Criterio propio. */
export const DIAS_PARA_RETOMAR: readonly { dias: number; factor: number }[] = [
  { dias: 28, factor: 0.8 },
  { dias: 14, factor: 0.9 },
];
/** Si se hace menos de esta fracción de las sesiones de la semana, se repite la semana del bloque. Criterio propio. */
export const CUMPLIMIENTO_MINIMO_PARA_AVANZAR = 0.5;

export function rangosDeVolumen(perfil: PerfilDeCarga, sinEjercicios: ReadonlySet<GrupoMuscular>): Record<GrupoMuscular, RangoDeVolumen> {
  const base = VOLUMEN_SEMANAL[perfil];
  const rangos = {} as Record<GrupoMuscular, RangoDeVolumen>;
  for (const g of GRUPOS) {
    const conObjetivo = GRUPOS_CON_OBJETIVO.includes(g) && !sinEjercicios.has(g);
    rangos[g] = conObjetivo ? { ...base } : { min: 0, objetivo: 0, max: base.max };
  }
  return rangos;
}
