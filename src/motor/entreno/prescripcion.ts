/**
 * Rangos de la prescripción: volumen semanal por grupo, repeticiones, repeticiones en reserva
 * (RIR), descansos, series por ejercicio y días de fuerza. Cada valor lleva su fuente o la
 * marca de criterio propio en docs/motor-entreno.md, apartados 6 a 8.
 *
 * "Perfil de carga" es el nivel efectivo, o `prudente` con salud delicada, a partir de 65 años,
 * con cualquier limitación (una zona, una palabra de salud o un texto sin reconocer) o con una
 * molestia en la prueba de nivel (E2 del revisor).
 */
import { GRUPOS, GRUPOS_CON_OBJETIVO, type GrupoMuscular, type Nivel, type RangoDeVolumen } from './tipos';

export type PerfilDeCarga = Nivel | 'prudente';

/** A partir de esta edad, modo prudente (el mismo umbral que el ritmo prudente de la dieta). */
export const EDAD_MODO_PRUDENTE = 65;

/**
 * Series efectivas por semana de cada grupo con objetivo. El mínimo y el máximo son los
 * límites; el generador apunta al objetivo.
 * Fuentes: Schoenfeld, Ogborn y Krieger (2017: relación gradual entre series y ganancia; la
 * comparación por tramos fue solo una tendencia); Baz-Valle y otros (2022: 12-20 series en
 * hombres jóvenes entrenados). Principiante y prudente: criterio propio coherente con ACSM
 * (2009). Los cortes por nivel son criterio propio (docs/referencias.md, apartado 18).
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
/** RE1 del revisor: principiante, 3 como máximo (ACSM 2009: 1-3 series al empezar). */
export const SERIES_MAXIMAS_POR_EJERCICIO: Readonly<Record<PerfilDeCarga, number>> = {
  prudente: 3,
  principiante: 3,
  intermedio: 5,
  avanzado: 5,
};

/** Ejercicios de fuerza por sesión, como mucho. Criterio propio. */
export const EJERCICIOS_MAXIMOS_POR_SESION = 8;
/**
 * Con estos ejercicios o menos, una sesión de fuerza no es un entrenamiento completo y el plan
 * lo avisa («Plan incompleto», E15). Corte del revisor, sin fuente; Garber y otros (2011) piden
 * ejercicios de fuerza para cada uno de los grandes grupos musculares.
 */
export const EJERCICIOS_DE_SESION_INCOMPLETA = 2;

/**
 * Días de fuerza por semana según el nivel: ACSM (2009), principiantes 2-3, intermedios 3-4,
 * avanzados 4-6; adultos mayores 2-3 (también ACSM 2009; la cifra no se ha verificado en
 * Chodzko-Zajko y otros, 2009). Los demás días disponibles se usan para cardio suave.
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
 * avanzados, 8-12 con el 60-80 % en mayores. El 10-15 del modo prudente es criterio propio
 * (más ligero que ACSM; la cifra de Fragala y otros, 2019, no se ha verificado).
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
 * Repeticiones en reserva por semana del bloque (semanas 0, 1 y 2; la 3 es de descarga), para
 * ejercicios de aislamiento. Escala de Zourdos y otros (2016) y Helms y otros (2016). Nunca se
 * programa el fallo (RIR 0): no hay evidencia de que sea superior para la hipertrofia (Refalo y
 * otros, 2023). Criterio propio dentro de eso.
 */
export const RIR_POR_SEMANA: Readonly<Record<PerfilDeCarga, readonly [number, number, number]>> = {
  prudente: [3, 3, 3],
  principiante: [3, 2, 2],
  intermedio: [3, 2, 1],
  avanzado: [2, 1, 1],
};
/**
 * En ejercicios compuestos, nunca menos de 2 repeticiones en reserva (E5 del revisor): Helms y
 * otros (2016) proponen 2-4 en los ejercicios principales, y la estimación del RIR se equivoca
 * en una repetición de media (Halperin y otros, 2022), así que con 1 parte de las series
 * acabarían en el fallo.
 */
export const RIR_MINIMO_COMPUESTO = 2;
export const RIR_POR_SEMANA_COMPUESTO: Readonly<Record<PerfilDeCarga, readonly [number, number, number]>> = {
  prudente: [3, 3, 3],
  principiante: [3, 2, 2],
  intermedio: [3, 2, 2],
  avanzado: [2, 2, 2],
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

/**
 * Semanas por bloque: tres de carga y una de descarga. Bell y otros (2023, consenso de
 * entrenadores) describen descargas cada 4-8 semanas, con poca evidencia de que sean
 * necesarias; en no entrenados no perjudican (Pancar y otros, 2026). Se presenta como una
 * semana más suave, no como imprescindible (RE5).
 */
export const SEMANAS_POR_BLOQUE = 4;
export const SEMANA_DE_DESCARGA = 3;
/** En descarga, las series se multiplican por esto. Criterio propio (la cifra del 30-50 % no está en Bell y otros, 2023). */
export const FACTOR_SERIES_DESCARGA = 0.5;
/** En descarga, la carga se multiplica por esto. Criterio propio. */
export const FACTOR_CARGA_DESCARGA = 0.9;

/* --- Progresión --- */

/**
 * Tope de subida de carga de una sesión a la siguiente: ACSM (2009) recomienda subir un 2-10 %
 * (menos en ejercicios de poca masa muscular) cuando se hacen 1-2 repeticiones más de las
 * previstas en dos sesiones seguidas. Se usa el extremo alto como techo (nunca se pasa) y la
 * mitad en modo prudente (criterio propio). La subida real es siempre el salto mínimo del
 * material, si cabe en el tope. Las dos sesiones seguidas se exigen en principiante y prudente
 * (`SESIONES_EN_TOPE_PARA_SUBIR`, E11); en intermedio y avanzado basta una.
 */
export const TOPE_DE_SUBIDA: Readonly<Record<PerfilDeCarga, number>> = {
  prudente: 0.05,
  principiante: 0.1,
  intermedio: 0.1,
  avanzado: 0.1,
};
/** Si la mitad o más de las series quedaron por debajo del rango, la carga se multiplica por esto. Criterio propio. */
export const FACTOR_BAJADA = 0.9;
/** Sesiones seguidas en lo alto del rango para subir la carga (E11: ACSM 2009). */
export const SESIONES_EN_TOPE_PARA_SUBIR: Readonly<Record<PerfilDeCarga, number>> = {
  prudente: 2,
  principiante: 2,
  intermedio: 1,
  avanzado: 1,
};
/**
 * Tras estos días sin hacer un ejercicio, se retoma con menos carga. Criterio propio; Mujika y
 * Padilla (2000) solo describen parones de menos de 4 semanas (la fuerza baja poco).
 */
export const DIAS_PARA_RETOMAR: readonly { dias: number; factor: number }[] = [
  { dias: 28, factor: 0.8 },
  { dias: 14, factor: 0.9 },
];
/**
 * Con estos días o más sin registrar el ejercicio (o con una prueba de nivel así de antigua y
 * sin registros) no se da cifra de kilos: carga por elegir con al menos 3 en reserva (E8).
 * Criterio del revisor: no hay fuente para parones largos.
 */
export const DIAS_SIN_CIFRA = 56;
/**
 * Con estas semanas seguidas sin ninguna sesión registrada, el bloque vuelve a la semana 0
 * (RE16 del revisor: «tras varias semanas»). Se usa el mismo corte que `DIAS_SIN_CIFRA` (56 días
 * son 8 semanas): cuando las cargas vuelven a ser «por elegir», el bloque empieza de nuevo.
 */
export const SEMANAS_SIN_SESION_PARA_REINICIAR = Math.ceil(DIAS_SIN_CIFRA / 7);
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
