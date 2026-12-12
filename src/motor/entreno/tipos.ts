/**
 * Tipos del motor de entrenamiento.
 *
 * El motor es código puro: el catálogo de ejercicios, el perfil, las fechas, la semilla y lo
 * registrado entran siempre como parámetros. No lee el reloj ni usa azar real.
 * Diseño, fuentes y criterios en docs/motor-entreno.md.
 */

/**
 * Listas cerradas copiadas de la base de ejercicios (src/datos/ejercicios/tipos.ts). El motor
 * no importa la capa de datos; una prueba comprueba que las listas son idénticas.
 */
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

export const NIVELES = ['principiante', 'intermedio', 'avanzado'] as const;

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
export type Patron = (typeof PATRONES)[number];
export type TipoDeEjercicio = 'fuerza' | 'pliometria' | 'cardio' | 'movilidad' | 'estiramiento';

/**
 * Lo que el motor necesita de cada ejercicio. Es un subconjunto de `Ejercicio`
 * (src/datos/ejercicios/tipos.ts): cualquier ejercicio de la base lo cumple.
 */
export interface EjercicioDelMotor {
  readonly id: string;
  readonly nombre: string;
  readonly musculosPrincipales: readonly Musculo[];
  readonly musculosSecundarios: readonly Musculo[];
  /** El primero es el principal; los demás también hacen falta. */
  readonly material: readonly Material[];
  readonly nivel: Nivel;
  readonly tipo: TipoDeEjercicio;
  readonly patron: Patron;
  readonly familia: string;
  readonly alternativas: readonly string[];
}

export interface CatalogoDeEntreno {
  readonly ejercicios: readonly EjercicioDelMotor[];
}

export const DIAS = ['lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom'] as const;
export type Dia = (typeof DIAS)[number];

export type Lugar = 'gimnasio' | 'casa' | 'aire-libre';

/** Preferencias de entrenamiento del perfil (`perfil.entreno` cumple esta forma). */
export interface PreferenciasDeEntreno {
  readonly experiencia: Nivel;
  readonly dias: readonly Dia[];
  readonly minutosPorSesion: number;
  readonly lugar: Lugar;
  /** Textos elegidos o escritos por el usuario ("mancuernas", "pesa rusa"…). */
  readonly material: readonly string[];
  /** Deportes o ejercicios que le gustan ("correr", "sentadilla"…). */
  readonly preferencias: readonly string[];
  /** Zonas o lesiones escritas por el usuario ("rodilla", "hernia discal"…). */
  readonly limitaciones: readonly string[];
}

/** Datos de la persona que afectan a la seguridad del plan. */
export interface PersonaDeEntreno {
  /** Años cumplidos en la fecha del plan (`datosFisicosDe(perfil, fecha).edad`). */
  readonly edad: number;
  readonly pesoKg: number;
  readonly saludDelicada: boolean;
  readonly requiereProfesional: boolean;
}

/* --- Grupos musculares para contar el volumen --- */

/**
 * Grupos en que se cuenta el volumen semanal. La espalda junta dorsales y espalda media
 * (los remos y los jalones trabajan las dos); el resto es un músculo de la base.
 */
export const GRUPOS = [
  'pecho',
  'espalda',
  'hombros',
  'biceps',
  'triceps',
  'cuadriceps',
  'isquios',
  'gluteos',
  'gemelos',
  'abdomen',
  'trapecios',
  'lumbares',
  'antebrazos',
  'aductores',
  'abductores',
  'cuello',
] as const;
export type GrupoMuscular = (typeof GRUPOS)[number];

export const MUSCULOS_DE_GRUPO: Readonly<Record<GrupoMuscular, readonly Musculo[]>> = {
  pecho: ['pectoral'],
  espalda: ['dorsales', 'espalda-media'],
  hombros: ['hombros'],
  biceps: ['biceps'],
  triceps: ['triceps'],
  cuadriceps: ['cuadriceps'],
  isquios: ['isquiotibiales'],
  gluteos: ['gluteos'],
  gemelos: ['gemelos'],
  abdomen: ['abdominales'],
  trapecios: ['trapecios'],
  lumbares: ['lumbares'],
  antebrazos: ['antebrazos'],
  aductores: ['aductores'],
  abductores: ['abductores'],
  cuello: ['cuello'],
};

/**
 * Grupos con volumen mínimo y objetivo. Los demás (trapecios, zona lumbar, antebrazos,
 * aductores, abductores, cuello) reciben trabajo indirecto y solo tienen máximo.
 */
export const GRUPOS_CON_OBJETIVO: readonly GrupoMuscular[] = [
  'pecho',
  'espalda',
  'hombros',
  'biceps',
  'triceps',
  'cuadriceps',
  'isquios',
  'gluteos',
  'gemelos',
  'abdomen',
];

/** Series efectivas por semana de un grupo. */
export interface RangoDeVolumen {
  min: number;
  objetivo: number;
  max: number;
}

/* --- Prescripción y plan --- */

export type MotivoDeCarga =
  /** Primera vez con referencia: sale del 1RM estimado en la prueba de nivel. */
  | 'desde-prueba'
  /** Se hicieron todas las series en lo alto del rango: se sube lo mínimo posible. */
  | 'subir'
  /** Dentro del rango: misma carga, una repetición más. */
  | 'mantener'
  /** No se completó lo previsto: misma carga, mismas repeticiones. */
  | 'repetir'
  /** La mitad o más de las series quedaron por debajo del rango: se baja. */
  | 'bajar'
  /** Hacía tiempo que no se hacía: se baja para retomar. */
  | 'retomar'
  /** La subida mínima disponible superaría el tope semanal: se mantiene. */
  | 'tope-de-subida'
  /**
   * Principiante o modo prudente: llegó a lo alto del rango una vez; se repite la carga para
   * confirmarlo antes de subir (E11: ACSM 2009, dos sesiones seguidas).
   */
  | 'confirmar-subida'
  /** Semana de descarga. */
  | 'descarga';

export type Carga =
  /** Kilos sugeridos por el motor (por mancuerna o kettlebell si se usan dos). */
  | { tipo: 'kg'; kg: number; motivo: MotivoDeCarga }
  /**
   * Carga provisional: no hay referencia (ni prueba ni registro) o la que hay es de hace
   * demasiado (`paron`, E8). El usuario elige una con la que podría hacer al menos `rirMinimo`
   * repeticiones más. Lo que registre será la referencia. En el plan, el `rir` del ejercicio es
   * siempre igual a `rirMinimo` (un solo margen por serie, E4).
   */
  | { tipo: 'por-elegir'; rirMinimo: number; paron?: true }
  /** Ejercicio con el propio cuerpo: progresa por repeticiones o segundos. */
  | { tipo: 'peso-corporal' }
  /** Bandas, fitball…: no se miden en kilos; el usuario elige la resistencia. */
  | { tipo: 'sin-kg' };

export interface EjercicioPlanificado {
  ejercicioId: string;
  nombre: string;
  patron: Patron;
  /** Hueco de la plantilla que ocupa (sirve para cambiar el ejercicio por un equivalente). */
  hueco: string;
  compuesto: boolean;
  /** Series efectivas (cuentan para el volumen). */
  series: number;
  /** Series ligeras previas, que no cuentan para el volumen. */
  seriesDeAproximacion: number;
  medida: 'repeticiones' | 'segundos';
  /** Rango de repeticiones (o de segundos) por serie. */
  minimo: number;
  maximo: number;
  /** Lo que se busca hoy dentro del rango. */
  objetivo: number;
  /** Repeticiones en reserva al acabar cada serie. */
  rir: number;
  descansoS: number;
  carga: Carga;
  /** Sugerencia de pasar a una variante más difícil (peso corporal en lo alto del rango). */
  subirDificultad?: boolean;
}

export interface ItemDeMovilidad {
  ejercicioId: string;
  nombre: string;
  segundos: number;
}

export type ModalidadDeCardio = 'andar' | 'correr' | 'bicicleta' | 'nadar' | 'eliptica' | 'remo';

export interface ItemDeCardio {
  modalidad: ModalidadDeCardio;
  /** Ejercicio de la base, si lo hay (bicicleta estática, cinta, elíptica, remo). */
  ejercicioId?: string;
  minutos: number;
  /** Moderada: se puede hablar con frases cortas. */
  intensidad: 'moderada';
}

export type TipoDeSesion = 'completo' | 'torso' | 'pierna' | 'empuje' | 'tiron' | 'cardio' | 'descanso';

export interface SesionDeEntreno {
  dia: Dia;
  /** AAAA-MM-DD, solo si se indicó el lunes de la semana. */
  fecha?: string;
  tipo: TipoDeSesion;
  /** Variante de la plantilla (A o B). */
  variante: string;
  ejercicios: EjercicioPlanificado[];
  calentamiento: ItemDeMovilidad[];
  vueltaALaCalma: ItemDeMovilidad[];
  cardio?: ItemDeCardio;
  minutosDisponibles: number;
  /** Duración estimada con el modelo de tiempos del motor (tiempos.ts). */
  minutosEstimados: number;
  descarga: boolean;
}

export type AvisoDeEntreno =
  | {
      tipo: 'modo-prudente';
      motivo: 'salud-delicada' | 'edad' | 'limitacion-no-reconocida' | 'condicion-de-salud' | 'limitacion' | 'molestia-en-la-prueba';
    }
  /** Hay una limitación: se recomienda consultar a un profesional. */
  | { tipo: 'consultar-profesional'; zona: string }
  | { tipo: 'texto-no-reconocido'; campo: 'material' | 'limitaciones'; texto: string }
  /** Se pidieron más días de fuerza de los que el motor programa para ese nivel. */
  | { tipo: 'dias-de-fuerza-limitados'; pedidos: number; programados: number }
  /**
   * Un grupo con objetivo queda por debajo de su mínimo: porque no caben más series (minutos o
   * topes de otros grupos que comparten ejercicio) o porque no hay ningún ejercicio posible para él
   * en el plan (material, limitaciones o huecos de la base).
   */
  | { tipo: 'volumen-bajo'; grupo: GrupoMuscular; series: number; minimo: number; causa: 'tiempo-o-topes' | 'sin-ejercicios' }
  /** Un hueco de la plantilla no tiene ningún ejercicio posible. */
  | { tipo: 'hueco-sin-ejercicio'; hueco: string }
  /**
   * Alguna sesión de fuerza tiene tan pocos ejercicios que no es un entrenamiento completo (E15
   * del revisor: `EJERCICIOS_DE_SESION_INCOMPLETA` o menos). `ejercicios`: los que tiene la
   * sesión de fuerza más corta. `grupos`: los grupos con objetivo para los que el plan no tiene
   * ningún ejercicio posible, cuando eso es lo que explica las sesiones más cortas; vacío si
   * quedan cortas porque no cabe más en los minutos o en los topes de series.
   * `sinBandasNiMancuernas`: la persona no tiene ni bandas ni mancuernas (con ellas habría más
   * ejercicios posibles).
   */
  | { tipo: 'plan-incompleto'; grupos: GrupoMuscular[]; ejercicios: number; sinBandasNiMancuernas: boolean }
  /** Hay cargas provisionales: falta la prueba de nivel o un registro previo. */
  | { tipo: 'cargas-provisionales'; ejercicios: number }
  /** Dos sesiones que trabajan los mismos grupos quedan en días seguidos. */
  | { tipo: 'dias-seguidos'; dias: [Dia, Dia] };

export interface SemanaDeEntreno {
  semilla: number;
  /** 0, 1 y 2: semanas de carga; 3: descarga. */
  semanaDelBloque: number;
  descarga: boolean;
  fechaLunes?: string;
  sesiones: SesionDeEntreno[];
  /** Series efectivas por grupo (principal 1, secundario 0,5). */
  volumen: Record<GrupoMuscular, number>;
  rangos: Record<GrupoMuscular, RangoDeVolumen>;
  avisos: AvisoDeEntreno[];
}

/* --- Registros --- */

export interface SerieRegistrada {
  /** Kilos usados; `null` en ejercicios sin kilos. */
  kg: number | null;
  /** Repeticiones hechas (o segundos, en los isométricos). */
  repeticiones: number;
  /** Repeticiones que cree que le quedaban, si lo indica. */
  rir?: number;
}

/** Lo hecho en un ejercicio en una sesión, con lo que estaba previsto. */
export interface RegistroDeEjercicio {
  /** AAAA-MM-DD. */
  fecha: string;
  ejercicioId: string;
  seriesPrevistas: number;
  minimo: number;
  maximo: number;
  rirObjetivo: number;
  descarga: boolean;
  series: readonly SerieRegistrada[];
}

/* --- Resultados --- */

export type MotivoSinPlan =
  /** Embarazo, lactancia, insuficiencia cardiaca…: sin plan sin criterio profesional. */
  | 'requiere-profesional'
  /** Edad fuera de 18 a 90 años. */
  | 'edad-no-valida'
  /** Días, minutos o peso fuera de lo que admite el perfil. */
  | 'datos-no-validos'
  /** Con el material y las limitaciones no queda ningún ejercicio de fuerza. */
  | 'sin-ejercicios'
  | 'fecha-no-valida'
  | 'semana-no-valida'
  | 'posicion-no-valida'
  | 'ejercicio-desconocido'
  /** Choca con el material, una limitación, el nivel o la lista de riesgo. */
  | 'ejercicio-no-permitido'
  | 'ejercicio-no-equivalente'
  /** El cambio no cabe en los minutos de la sesión. */
  | 'no-cabe'
  | 'dia-no-valido';

export interface SinPlan {
  ok: false;
  motivo: MotivoSinPlan;
  detalle?: string;
  /** Con `requiere-profesional` por una limitación: los textos que lo han causado (E1). */
  limitaciones?: string[];
}
