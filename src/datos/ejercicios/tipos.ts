/**
 * Base de ejercicios incluida en la app: tipos y esquema.
 *
 * El archivo `ejercicios.json` lo genera `herramientas/ejercicios/generar.mjs` a partir de
 * free-exercise-db. Los grupos musculares y el nivel se copian de la fuente (traducidos con una
 * tabla fija) y las instrucciones son traducción fiel de las de la fuente. Nombre, material,
 * tipo, patrón, familia y alternativas son clasificación de este proyecto.
 * Detalle en `docs/datos-ejercicios.md`.
 */
import { z } from 'zod';

/** Grupos musculares. Lista cerrada: la misma de la fuente, traducida 1 a 1. */
export const MUSCULOS = [
  'pectoral',
  'hombros',
  'triceps',
  'biceps',
  'antebrazos',
  'dorsales',
  'espalda-media',
  'trapecios',
  'lumbares',
  'abdominales',
  'gluteos',
  'cuadriceps',
  'isquiotibiales',
  'aductores',
  'abductores',
  'gemelos',
  'cuello',
] as const;

/**
 * Material. El primero de la lista de cada ejercicio es el principal; los demás también hacen
 * falta (banco, soporte, barra de dominadas…). "peso-corporal" no exige nada.
 */
export const MATERIALES = [
  'peso-corporal',
  'mancuernas',
  'barra',
  'barra-z',
  'discos',
  'kettlebell',
  'maquina',
  'multipower',
  'polea',
  'bandas',
  'fitball',
  'rodillo',
  'rueda-abdominal',
  'comba',
  'banco',
  'banco-inclinable',
  'banco-scott',
  'banco-lumbares',
  'rack',
  'barra-dominadas',
  'paralelas',
  'cajon',
  'palo',
  'correa',
] as const;

/** Nivel de la fuente (beginner, intermediate, expert), traducido. */
export const NIVELES = ['principiante', 'intermedio', 'avanzado'] as const;

/** Tipo de ejercicio. Sale de la categoría de la fuente salvo excepciones anotadas en la selección. */
export const TIPOS = ['fuerza', 'pliometria', 'cardio', 'movilidad', 'estiramiento'] as const;

/** Patrón de movimiento. Clasificación de este proyecto, no de la fuente. */
export const PATRONES = [
  'empuje-horizontal',
  'empuje-vertical',
  'traccion-horizontal',
  'traccion-vertical',
  'dominante-rodilla',
  'dominante-cadera',
  'nucleo',
  'acarreo',
  'aislamiento',
  'cardio',
  'movilidad',
] as const;

export type Musculo = (typeof MUSCULOS)[number];
export type Material = (typeof MATERIALES)[number];
export type Nivel = (typeof NIVELES)[number];
export type Tipo = (typeof TIPOS)[number];
export type Patron = (typeof PATRONES)[number];

export const ETIQUETA_MUSCULO: Record<Musculo, string> = {
  pectoral: 'Pectoral',
  hombros: 'Hombros',
  triceps: 'Tríceps',
  biceps: 'Bíceps',
  antebrazos: 'Antebrazos',
  dorsales: 'Dorsales',
  'espalda-media': 'Espalda media',
  trapecios: 'Trapecios',
  lumbares: 'Zona lumbar',
  abdominales: 'Abdominales',
  gluteos: 'Glúteos',
  cuadriceps: 'Cuádriceps',
  isquiotibiales: 'Isquiotibiales',
  aductores: 'Aductores',
  abductores: 'Abductores',
  gemelos: 'Gemelos',
  cuello: 'Cuello',
};

export const ETIQUETA_MATERIAL: Record<Material, string> = {
  'peso-corporal': 'Peso corporal',
  mancuernas: 'Mancuernas',
  barra: 'Barra',
  'barra-z': 'Barra Z',
  discos: 'Discos',
  kettlebell: 'Kettlebell',
  maquina: 'Máquina',
  multipower: 'Multipower',
  polea: 'Polea',
  bandas: 'Bandas elásticas',
  fitball: 'Fitball',
  rodillo: 'Rodillo de espuma',
  'rueda-abdominal': 'Rueda abdominal',
  comba: 'Comba',
  banco: 'Banco',
  'banco-inclinable': 'Banco inclinable',
  'banco-scott': 'Banco Scott',
  'banco-lumbares': 'Banco de lumbares',
  rack: 'Soporte o jaula',
  'barra-dominadas': 'Barra de dominadas',
  paralelas: 'Paralelas o silla romana',
  cajon: 'Cajón o escalón',
  palo: 'Palo',
  correa: 'Correa, cinturón o cuerda',
};

export const ETIQUETA_NIVEL: Record<Nivel, string> = {
  principiante: 'Principiante',
  intermedio: 'Intermedio',
  avanzado: 'Avanzado',
};

export const ETIQUETA_TIPO: Record<Tipo, string> = {
  fuerza: 'Fuerza',
  pliometria: 'Saltos',
  cardio: 'Cardio',
  movilidad: 'Movilidad',
  estiramiento: 'Estiramiento',
};

export const ETIQUETA_PATRON: Record<Patron, string> = {
  'empuje-horizontal': 'Empuje horizontal',
  'empuje-vertical': 'Empuje vertical',
  'traccion-horizontal': 'Tracción horizontal',
  'traccion-vertical': 'Tracción vertical',
  'dominante-rodilla': 'Dominante de rodilla',
  'dominante-cadera': 'Dominante de cadera',
  nucleo: 'Núcleo (abdomen y tronco)',
  acarreo: 'Acarreo',
  aislamiento: 'Aislamiento',
  cardio: 'Cardio',
  movilidad: 'Movilidad y estiramiento',
};

const identificador = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  .max(60);

/** Lista sin repetidos. */
const sinRepetir = <T>(lista: readonly T[]) => new Set(lista).size === lista.length;

export const esquemaEjercicio = z.strictObject({
  /** Identificador estable, en minúsculas y con guiones. No cambia entre versiones. */
  id: identificador,
  /** Nombre en español de España, como se dice en un gimnasio; a veces con el inglés entre paréntesis. */
  nombre: z.string().trim().min(1).max(90),
  /** Copiados de la fuente y traducidos. */
  musculosPrincipales: z.array(z.enum(MUSCULOS)).min(1).max(MUSCULOS.length).refine(sinRepetir, 'Músculo repetido'),
  /** Copiados de la fuente y traducidos. Nunca repiten un principal. */
  musculosSecundarios: z.array(z.enum(MUSCULOS)).max(MUSCULOS.length).refine(sinRepetir, 'Músculo repetido'),
  /** El primero es el principal. Clasificación de este proyecto. */
  material: z.array(z.enum(MATERIALES)).min(1).max(5).refine(sinRepetir, 'Material repetido'),
  /** Copiado de la fuente y traducido. */
  nivel: z.enum(NIVELES),
  tipo: z.enum(TIPOS),
  /** Clasificación de este proyecto. */
  patron: z.enum(PATRONES),
  /** Grupo de ejercicios equivalentes, del que salen las alternativas. Clasificación de este proyecto. */
  familia: identificador,
  /** Traducción fiel de las instrucciones de la fuente, en pasos cortos. */
  instrucciones: z.array(z.string().trim().min(1).max(320)).min(1).max(15),
  /** Identificadores de otros ejercicios de la base con otro material o menor nivel. */
  alternativas: z.array(identificador).max(5).refine(sinRepetir, 'Alternativa repetida'),
  origen: z.strictObject({
    /** Identificador en free-exercise-db. */
    id: z.string().regex(/^[0-9A-Za-z_-]+$/),
    /** Nombre en inglés en la fuente. */
    nombre: z.string().min(1),
    /** Material tal como lo da la fuente (puede faltar). */
    material: z.string().min(1).nullable(),
    /** Categoría tal como la da la fuente. */
    categoria: z.string().min(1),
    /** Rutas de las imágenes en la fuente. Las imágenes NO se incluyen en la app. */
    imagenes: z.array(z.string().min(1)).max(4),
  }),
});

export const ESQUEMA_EJERCICIOS = 1;

export const esquemaBaseDeEjercicios = z.strictObject({
  esquema: z.literal(ESQUEMA_EJERCICIOS),
  fuente: z.strictObject({
    nombre: z.string().min(1),
    url: z.url(),
    licencia: z.string().min(1),
    /** Commit y fecha de la copia usada. */
    version: z.string().min(1),
  }),
  ejercicios: z.array(esquemaEjercicio).min(1),
});

export type Ejercicio = z.infer<typeof esquemaEjercicio>;
export type BaseDeEjercicios = z.infer<typeof esquemaBaseDeEjercicios>;
