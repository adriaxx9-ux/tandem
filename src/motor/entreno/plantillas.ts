/**
 * Plantillas de sesión y reparto de la semana según los días de fuerza. Criterio propio sobre
 * las divisiones habituales (cuerpo completo, torso y pierna, empuje-tirón-pierna) y la idea
 * de trabajar cada grupo al menos dos veces por semana. La evidencia no es unánime: Schoenfeld,
 * Ogborn y Krieger (2016) la favorecen; su actualización (Schoenfeld, Grgic y Krieger, 2019) no
 * ve diferencia con el mismo volumen. No se presenta como demostrado (E12 del revisor).
 * Detalle en docs/motor-entreno.md, apartado 8.
 */
import type { GrupoMuscular, Patron, TipoDeSesion } from './tipos';

/** Hueco de una sesión: qué tipo de ejercicio va ahí. */
export interface Hueco {
  id: string;
  /** El ejercicio debe tener un músculo de este grupo como principal. */
  grupo: GrupoMuscular;
  patrones: readonly Patron[];
  /** Familias preferidas; si ninguna tiene ejercicios posibles, vale cualquiera del patrón y el grupo. */
  familias: readonly string[];
}

export const HUECOS: Readonly<Record<string, Hueco>> = {
  sentadilla: { id: 'sentadilla', grupo: 'cuadriceps', patrones: ['dominante-rodilla'], familias: ['sentadilla'] },
  zancada: { id: 'zancada', grupo: 'cuadriceps', patrones: ['dominante-rodilla'], familias: ['zancada'] },
  bisagra: { id: 'bisagra', grupo: 'isquios', patrones: ['dominante-cadera'], familias: ['bisagra'] },
  puente: { id: 'puente', grupo: 'gluteos', patrones: ['dominante-cadera', 'aislamiento'], familias: ['puente'] },
  'press-pecho': { id: 'press-pecho', grupo: 'pecho', patrones: ['empuje-horizontal'], familias: ['press-pecho'] },
  'press-inclinado': { id: 'press-inclinado', grupo: 'pecho', patrones: ['empuje-horizontal'], familias: ['press-pecho-inclinado'] },
  'press-hombro': { id: 'press-hombro', grupo: 'hombros', patrones: ['empuje-vertical'], familias: ['press-hombro'] },
  jalon: { id: 'jalon', grupo: 'espalda', patrones: ['traccion-vertical'], familias: ['traccion-vertical'] },
  remo: { id: 'remo', grupo: 'espalda', patrones: ['traccion-horizontal'], familias: ['remo'] },
  biceps: { id: 'biceps', grupo: 'biceps', patrones: ['aislamiento'], familias: ['curl-biceps', 'curl-martillo'] },
  triceps: { id: 'triceps', grupo: 'triceps', patrones: ['aislamiento'], familias: ['extension-triceps'] },
  'elevacion-lateral': { id: 'elevacion-lateral', grupo: 'hombros', patrones: ['aislamiento'], familias: ['elevacion-lateral'] },
  'deltoide-posterior': { id: 'deltoide-posterior', grupo: 'hombros', patrones: ['aislamiento', 'traccion-horizontal'], familias: ['deltoide-posterior'] },
  aperturas: { id: 'aperturas', grupo: 'pecho', patrones: ['aislamiento'], familias: ['aperturas'] },
  femoral: { id: 'femoral', grupo: 'isquios', patrones: ['aislamiento', 'dominante-cadera'], familias: ['curl-femoral'] },
  'extension-rodilla': { id: 'extension-rodilla', grupo: 'cuadriceps', patrones: ['aislamiento'], familias: ['extension-rodilla'] },
  gemelos: { id: 'gemelos', grupo: 'gemelos', patrones: ['aislamiento'], familias: ['gemelos'] },
  abdomen: { id: 'abdomen', grupo: 'abdomen', patrones: ['nucleo'], familias: ['antiextension', 'crunch', 'elevacion-piernas', 'rotacion-tronco'] },
};

export interface PlantillaDeSesion {
  tipo: TipoDeSesion;
  variante: string;
  /** Huecos por orden de prioridad: si falta tiempo, se quedan sin series los últimos. */
  huecos: readonly string[];
}

const COMPLETO_A: PlantillaDeSesion = {
  tipo: 'completo',
  variante: 'A',
  huecos: ['sentadilla', 'press-pecho', 'remo', 'bisagra', 'press-hombro', 'biceps', 'triceps', 'gemelos', 'abdomen'],
};
const COMPLETO_B: PlantillaDeSesion = {
  tipo: 'completo',
  variante: 'B',
  huecos: ['puente', 'jalon', 'press-inclinado', 'zancada', 'elevacion-lateral', 'femoral', 'triceps', 'biceps', 'abdomen'],
};
const TORSO_A: PlantillaDeSesion = {
  tipo: 'torso',
  variante: 'A',
  huecos: ['press-pecho', 'remo', 'press-hombro', 'jalon', 'biceps', 'triceps', 'elevacion-lateral', 'abdomen'],
};
const TORSO_B: PlantillaDeSesion = {
  tipo: 'torso',
  variante: 'B',
  huecos: ['jalon', 'press-inclinado', 'remo', 'press-hombro', 'triceps', 'biceps', 'deltoide-posterior', 'abdomen'],
};
const PIERNA_A: PlantillaDeSesion = {
  tipo: 'pierna',
  variante: 'A',
  huecos: ['sentadilla', 'bisagra', 'zancada', 'femoral', 'gemelos', 'abdomen'],
};
const PIERNA_B: PlantillaDeSesion = {
  tipo: 'pierna',
  variante: 'B',
  huecos: ['bisagra', 'sentadilla', 'puente', 'extension-rodilla', 'gemelos', 'abdomen'],
};
const EMPUJE: PlantillaDeSesion = {
  tipo: 'empuje',
  variante: 'A',
  huecos: ['press-pecho', 'press-hombro', 'press-inclinado', 'triceps', 'elevacion-lateral', 'aperturas', 'abdomen'],
};
const TIRON: PlantillaDeSesion = {
  tipo: 'tiron',
  variante: 'A',
  huecos: ['jalon', 'remo', 'deltoide-posterior', 'biceps', 'abdomen'],
};

/** Sesiones de fuerza de la semana según cuántos días hay. */
export const DIVISIONES: Readonly<Record<number, readonly PlantillaDeSesion[]>> = {
  1: [COMPLETO_A],
  2: [COMPLETO_A, COMPLETO_B],
  3: [COMPLETO_A, COMPLETO_B, COMPLETO_A],
  4: [TORSO_A, PIERNA_A, TORSO_B, PIERNA_B],
  5: [TORSO_A, PIERNA_A, TORSO_B, PIERNA_B, COMPLETO_A],
  6: [EMPUJE, TIRON, PIERNA_A, EMPUJE, TIRON, PIERNA_B],
};

/** Tipos de sesión que cargan los mismos grupos: no conviene ponerlos en días seguidos. */
export function chocan(a: TipoDeSesion, b: TipoDeSesion): boolean {
  const piernas = (t: TipoDeSesion) => t === 'completo' || t === 'pierna';
  const torso = (t: TipoDeSesion) => t === 'completo' || t === 'torso' || t === 'empuje' || t === 'tiron';
  if (a === 'empuje' && b === 'tiron') return false;
  if (a === 'tiron' && b === 'empuje') return false;
  return (piernas(a) && piernas(b)) || (torso(a) && torso(b));
}
