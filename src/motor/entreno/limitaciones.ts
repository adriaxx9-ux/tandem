/**
 * Limitaciones y riesgo: qué ejercicios quedan fuera por lo que escribe el usuario y por
 * prudencia. Criterio conservador: ante la duda, el ejercicio queda fuera. Sobra excluir de
 * más; nunca de menos. Todo es criterio propio pendiente del revisor científico
 * (docs/motor-entreno.md, apartado 4).
 */
import { normalizar } from '../dieta/texto';
import type { EjercicioDelMotor, Musculo, Nivel, Patron } from './tipos';

export const ZONAS = ['rodilla', 'tobillo', 'cadera', 'lumbar', 'hombro', 'codo', 'muneca', 'cuello'] as const;
export type Zona = (typeof ZONAS)[number];

/** Palabras que reconocen cada zona (normalizadas; se buscan como comienzo de palabra). */
const PALABRAS_DE_ZONA: Readonly<Record<Zona, readonly string[]>> = {
  rodilla: ['rodilla', 'menisco', 'rotula', 'ligamento cruzado', 'cruzado', 'tendinitis rotuliana'],
  tobillo: ['tobillo', 'pie', 'aquiles', 'talon', 'fascitis', 'esguince'],
  cadera: ['cadera', 'ingle', 'inguinal', 'pubis', 'pubalgia', 'pelvis'],
  lumbar: ['lumbar', 'lumbago', 'lumbalgia', 'espalda', 'ciatica', 'ciatico', 'hernia', 'disco', 'discal', 'columna', 'escoliosis', 'sacro'],
  hombro: ['hombro', 'manguito', 'rotador', 'clavicula', 'escapula', 'deltoides', 'supraespinoso'],
  codo: ['codo', 'epicondilitis', 'epitrocleitis', 'tenista', 'golfista'],
  muneca: ['muneca', 'mano', 'carpo', 'carpiano', 'dedo'],
  cuello: ['cuello', 'cervical', 'cervicales', 'latigazo', 'nuca'],
};

/**
 * Palabras de enfermedad o situación de salud. No excluyen ejercicios concretos, pero activan
 * el modo prudente y el aviso de consultar a un profesional.
 */
const PALABRAS_DE_SALUD = [
  'corazon',
  'cardiaco',
  'cardiaca',
  'infarto',
  'arritmia',
  'tension',
  'hipertension',
  'diabetes',
  'asma',
  'epoc',
  'operacion',
  'operado',
  'operada',
  'cirugia',
  'protesis',
  'osteoporosis',
  'artrosis',
  'artritis',
  'embarazo',
  'embarazada',
  'mareo',
  'vertigo',
  'epilepsia',
  'cancer',
  'fractura',
  'rotura',
  'lesion',
  'dolor',
  'duele',
  'molestia',
];

/** Textos que significan "ninguna": no son una limitación ni un texto sin reconocer. */
const SIN_LIMITACION = ['ninguna', 'ninguno', 'nada', 'no', 'no tengo'];

export interface LimitacionesInterpretadas {
  zonas: Zona[];
  /** Textos con palabras de salud reconocidas (activan el modo prudente). */
  salud: string[];
  /** Textos que no se han reconocido (también activan el modo prudente). */
  sinReconocer: string[];
}

/** Palabras tan cortas que solo cuentan enteras (o en plural): "pie" no debe encontrar "piernas". */
const LONGITUD_MINIMA_PARA_COMIENZO = 4;

/** La palabra aparece como comienzo de una palabra del texto ("rodilla" en "rodillas"). */
function contienePalabra(texto: string, palabra: string): boolean {
  if (palabra.length < LONGITUD_MINIMA_PARA_COMIENZO) {
    return ` ${texto} `.includes(` ${palabra} `) || ` ${texto} `.includes(` ${palabra}s `);
  }
  return ` ${texto}`.includes(` ${palabra}`);
}

export function interpretarLimitaciones(textos: readonly string[]): LimitacionesInterpretadas {
  const zonas = new Set<Zona>();
  const salud: string[] = [];
  const sinReconocer: string[] = [];
  for (const texto of textos) {
    const limpio = normalizar(texto);
    if (limpio === '' || SIN_LIMITACION.includes(limpio)) continue;
    let reconocido = false;
    for (const zona of ZONAS) {
      if (PALABRAS_DE_ZONA[zona].some((p) => contienePalabra(limpio, p))) {
        zonas.add(zona);
        reconocido = true;
      }
    }
    if (PALABRAS_DE_SALUD.some((p) => contienePalabra(limpio, p))) {
      salud.push(texto);
      reconocido = true;
    }
    if (!reconocido) sinReconocer.push(texto);
  }
  return { zonas: ZONAS.filter((z) => zonas.has(z)), salud, sinReconocer };
}

/** Lo que excluye cada zona. Un ejercicio queda fuera si cumple cualquiera de las condiciones. */
interface ReglaDeZona {
  /** Músculos que, como principales, excluyen el ejercicio. */
  principales: readonly Musculo[];
  /** Músculos que excluyen el ejercicio también como secundarios. */
  secundarios?: readonly Musculo[];
  patrones: readonly Patron[];
  familias: readonly string[];
  ids: readonly string[];
  /** Excluye los saltos (tipo pliometría). */
  saltos: boolean;
}

/** Ejercicios con barra o multipower que cargan la columna o fuerzan el hombro. */
const PRESS_CON_BARRA = ['press-banca-barra', 'press-inclinado-barra', 'press-banca-agarre-cerrado', 'press-banca-multipower'];
const BARRA_SOBRE_LA_ESPALDA = ['sentadilla-barra', 'sentadilla-frontal-barra', 'sentadilla-multipower', 'zancada-barra', 'buenos-dias-barra', 'gemelos-barra'];
const APOYO_EN_LAS_MANOS = ['flexiones', 'flexiones-manos-elevadas', 'flexiones-pies-elevados', 'flexiones-cerradas', 'flexiones-pino', 'escaladores', 'gusano', 'mejor-estiramiento-del-mundo', 'estiramiento-antebrazos', 'fondos-banco', 'fondos-paralelas-pecho', 'fondos-paralelas-triceps'];

export const REGLAS_DE_ZONA: Readonly<Record<Zona, ReglaDeZona>> = {
  rodilla: {
    principales: ['cuadriceps'],
    patrones: ['dominante-rodilla'],
    familias: ['curl-femoral', 'extension-rodilla', 'salto', 'zancada', 'sentadilla'],
    ids: ['postura-nino', 'estiramiento-cuadriceps-lado', 'estiramiento-flexores-cadera'],
    saltos: true,
  },
  tobillo: {
    principales: ['gemelos'],
    patrones: ['dominante-rodilla', 'acarreo'],
    familias: ['salto', 'zancada', 'gemelos'],
    ids: [],
    saltos: true,
  },
  cadera: {
    principales: ['gluteos', 'aductores', 'abductores'],
    patrones: ['dominante-cadera', 'dominante-rodilla'],
    familias: ['salto', 'zancada', 'abduccion', 'aduccion', 'elevacion-piernas'],
    ids: ['estiramiento-flexores-cadera', 'circulos-cadera', 'balanceos-laterales-pierna'],
    saltos: true,
  },
  lumbar: {
    principales: ['lumbares'],
    secundarios: ['lumbares'],
    patrones: ['dominante-cadera', 'acarreo'],
    familias: ['bisagra', 'extension-lumbar', 'rotacion-tronco', 'flexion-lateral'],
    ids: [...BARRA_SOBRE_LA_ESPALDA, 'remo-barra', 'remo-barra-t', 'press-militar-barra', 'rueda-abdominal', 'elevacion-piernas-colgado', 'remo-ergometro'],
    saltos: true,
  },
  hombro: {
    principales: ['hombros'],
    patrones: ['empuje-vertical', 'traccion-vertical'],
    familias: ['fondos', 'pullover', 'aperturas', 'remo-menton', 'est-pecho-hombro'],
    ids: [...PRESS_CON_BARRA, 'flexiones-pino', 'remo-ergometro'],
    saltos: false,
  },
  codo: {
    principales: ['biceps', 'triceps', 'antebrazos'],
    patrones: [],
    familias: ['press-cerrado', 'fondos', 'curl-biceps', 'curl-martillo', 'extension-triceps', 'curl-muneca', 'extension-muneca'],
    ids: [],
    saltos: false,
  },
  muneca: {
    principales: ['antebrazos'],
    patrones: [],
    familias: ['curl-muneca', 'extension-muneca', 'press-cerrado'],
    ids: [...APOYO_EN_LAS_MANOS, ...PRESS_CON_BARRA, 'curl-barra', 'remo-barra', 'paseo-granjero', 'circulos-munecas'],
    saltos: false,
  },
  cuello: {
    principales: ['cuello', 'trapecios'],
    patrones: [],
    familias: ['encogimientos', 'remo-menton', 'crunch', 'est-cuello', 'cuello-isometrico'],
    ids: [...BARRA_SOBRE_LA_ESPALDA, 'press-militar-barra', 'flexiones-pino'],
    saltos: false,
  },
};

/** ¿Afecta esta zona al ejercicio? */
export function afectaA(zona: Zona, ejercicio: EjercicioDelMotor): boolean {
  const regla = REGLAS_DE_ZONA[zona];
  return (
    ejercicio.musculosPrincipales.some((m) => regla.principales.includes(m)) ||
    (regla.secundarios?.some((m) => ejercicio.musculosSecundarios.includes(m)) ?? false) ||
    regla.patrones.includes(ejercicio.patron) ||
    regla.familias.includes(ejercicio.familia) ||
    regla.ids.includes(ejercicio.id) ||
    (regla.saltos && ejercicio.tipo === 'pliometria')
  );
}

/* --- Riesgo --- */

/**
 * Ejercicios que nunca se proponen: casos dudosos de la base por riesgo de lesión
 * (herramientas/ejercicios/seleccion.txt). El usuario puede seguir registrándolos.
 */
export const EXCLUIDOS_POR_RIESGO: readonly string[] = [
  'flexiones-pino',
  'remo-menton-barra',
  'remo-menton-bandas',
  'tiron-alto-sumo-kettlebell',
  'fondos-banco',
  'pullover-mancuerna',
  'estiramiento-cuello-barbilla',
  'sentadilla-con-salto',
  'salto-cajon',
  'escaladores',
  'isometrico-cuello-delante-detras',
  'isometrico-cuello-lados',
];

/**
 * Ejercicios exigentes que solo se proponen desde nivel intermedio y nunca en modo prudente.
 */
export const SOLO_CON_EXPERIENCIA: readonly string[] = [
  'peso-muerto',
  'buenos-dias-barra',
  'curl-nordico',
  'rueda-abdominal',
  'fondos-paralelas-pecho',
  'fondos-paralelas-triceps',
  'sentadilla-frontal-barra',
  'elevacion-piernas-colgado',
];

export function permitidoPorRiesgo(ejercicio: EjercicioDelMotor, nivel: Nivel, prudente: boolean): boolean {
  if (EXCLUIDOS_POR_RIESGO.includes(ejercicio.id)) return false;
  if (SOLO_CON_EXPERIENCIA.includes(ejercicio.id) && (prudente || nivel === 'principiante')) return false;
  return true;
}
