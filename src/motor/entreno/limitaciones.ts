/**
 * Limitaciones y riesgo: qué ejercicios quedan fuera por lo que escribe el usuario y por
 * prudencia. Criterio conservador: ante la duda, el ejercicio queda fuera. Sobra excluir de
 * más; nunca de menos. Las listas son criterio propio y del revisor científico
 * (docs/referencias.md, apartado 18, E1 a E3 y E9; docs/motor-entreno.md, apartado 3).
 */
import { normalizar } from './texto';
import type { EjercicioDelMotor, Musculo, Nivel, Patron } from './tipos';

export const ZONAS = ['rodilla', 'tobillo', 'cadera', 'lumbar', 'hombro', 'codo', 'muneca', 'cuello'] as const;
export type Zona = (typeof ZONAS)[number];

/** Palabras que reconocen cada zona (normalizadas; se buscan como comienzo de palabra). */
const PALABRAS_DE_ZONA: Readonly<Record<Zona, readonly string[]>> = {
  rodilla: ['rodilla', 'menisco', 'rotula', 'ligamento cruzado', 'cruzado', 'tendinitis rotuliana'],
  tobillo: ['tobillo', 'pie', 'aquiles', 'talon', 'fascitis', 'esguince'],
  cadera: ['cadera', 'ingle', 'inguinal', 'pubis', 'pubalgia', 'pelvis'],
  // «hernia» sola no es zona lumbar (E2): solo cuando habla del disco o de la columna.
  lumbar: ['lumbar', 'lumbago', 'lumbalgia', 'espalda', 'ciatica', 'ciatico', 'disco', 'discal', 'columna', 'escoliosis', 'sacro', 'vertebra'],
  hombro: ['hombro', 'manguito', 'rotador', 'clavicula', 'escapula', 'deltoides', 'supraespinoso'],
  codo: ['codo', 'epicondilitis', 'epitrocleitis', 'tenista', 'golfista'],
  muneca: ['muneca', 'mano', 'carpo', 'carpiano', 'dedo'],
  cuello: ['cuello', 'cervical', 'cervicales', 'latigazo', 'nuca'],
};

/**
 * Situaciones que exigen criterio profesional antes de cualquier plan de ejercicio, escritas
 * como limitación (E1 del revisor: las mismas que en el cuestionario dan `requiereProfesional`,
 * más corazón, ictus, trombosis, cáncer, epilepsia y similares). Se buscan como comienzo de
 * palabra, así que «embaraz» encuentra «embarazo» y «embarazada».
 * Extensiones propias, por prudencia y anotadas en docs/motor-entreno.md: lactancia (como el
 * cuestionario), trastornos de la conducta alimentaria (como el cuestionario), desmayos,
 * desprendimiento de retina e insuficiencia de cualquier órgano.
 */
const PALABRAS_DE_PROFESIONAL: readonly string[] = [
  // Embarazo, parto y lactancia (ACOG 804).
  'embaraz', 'gestacion', 'gestante', 'encinta', 'posparto', 'postparto', 'puerperio', 'cesarea', 'parto', 'lactancia', 'lactando', 'amamant', 'dando el pecho', 'dar el pecho',
  // Corazón y circulación.
  'corazon', 'cardiac', 'cardiopat', 'coronari', 'insuficiencia', 'infarto', 'angina', 'arritmia', 'fibrilacion', 'taquicardia', 'bradicardia', 'marcapaso', 'desfibrilador', 'stent', 'bypass', 'baipas', 'valvula', 'soplo', 'miocard', 'pericard', 'cateterismo',
  'ictus', 'derrame cerebral', 'embolia', 'trombo', 'flebitis', 'aneurisma', 'hipertension pulmonar',
  'anticoagula', 'sintrom', 'acenocumarol', 'warfarina', 'heparina', 'apixaban', 'rivaroxaban', 'dabigatran', 'edoxaban',
  // Cáncer.
  'cancer', 'tumor', 'oncolog', 'quimio', 'radioterapia', 'metastasis', 'leucemia', 'linfoma', 'sarcoma', 'carcinoma',
  // Sistema nervioso y pérdidas de conocimiento.
  'epilep', 'convulsion', 'desmay', 'sincope', 'perdida de conocimiento',
  // Ojo.
  'retina',
  // Conducta alimentaria (también en el cuestionario).
  'anorexia', 'bulimia', 'trastorno alimentario', 'trastorno de la alimentacion', 'trastorno de la conducta alimentaria', 'tca',
  'postoperatorio', 'posoperatorio',
];

/** Palabras de operación: sin plan salvo que el texto diga que fue hace años (E1, «operación o cirugía recientes»). */
const PALABRAS_DE_OPERACION = ['operad', 'operacion', 'opero', 'operaron', 'intervencion', 'intervenid', 'cirugia', 'quirurg'];
/** Una operación de hace años ya no se trata como reciente: modo prudente. */
const HACE_ANOS = /\bhace (mas de )?(\d+|un|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|muchos|varios) anos?\b/;

/** Dolor o presión en el pecho: sin plan (E1). */
const PALABRAS_DE_DOLOR = ['dolor', 'duele', 'opresion', 'presion', 'molestia', 'pinchazo'];

/**
 * Palabras de enfermedad o situación de salud. No excluyen ejercicios concretos, pero activan
 * el modo prudente y el aviso de consultar a un profesional.
 */
const PALABRAS_DE_SALUD = [
  'tension',
  'hipertension',
  'diabetes',
  'asma',
  'epoc',
  'hernia',
  'operacion',
  'operado',
  'operada',
  'cirugia',
  'protesis',
  'osteoporosis',
  'artrosis',
  'artritis',
  'tendinitis',
  'tendinopatia',
  'fibromialgia',
  'renal',
  'glaucoma',
  'mareo',
  'vertigo',
  'fractura',
  'rotura',
  'lesion',
  'dolor',
  'duele',
  'molestia',
];

/** Palabras de disco o columna: con ellas, «hernia» sí es zona lumbar (o cervical). */
const HERNIA_DE_COLUMNA = ['disco', 'discal', 'lumbar', 'columna', 'vertebra', 'cervical', 'lumbares', 'espalda'];
/** Con una hernia que no es de columna (inguinal, de hiato…), estas palabras no se leen como zona. */
const NO_ZONA_CON_HERNIA = ['inguinal', 'ingle'];

/** Textos que significan "ninguna": no son una limitación ni un texto sin reconocer (RE10). */
const SIN_LIMITACION = [
  'ninguna',
  'ninguno',
  'ningunas',
  'nada',
  'no',
  'no tengo',
  'no tengo ninguna',
  'sin lesiones',
  'sin lesion',
  'ninguna lesion',
  'no tengo lesiones',
  'sin limitaciones',
  'ninguna limitacion',
  'no tengo limitaciones',
  'sin problemas',
  'ningun problema',
];

export interface LimitacionesInterpretadas {
  zonas: Zona[];
  /** Textos con palabras de salud reconocidas (activan el modo prudente). */
  salud: string[];
  /** Textos que no se han reconocido (también activan el modo prudente). */
  sinReconocer: string[];
  /** Textos que exigen criterio profesional: sin plan (E1). */
  profesional: string[];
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

/** El texto exige criterio profesional antes de cualquier plan (E1). */
export function exigeProfesional(limpio: string): boolean {
  if (PALABRAS_DE_PROFESIONAL.some((p) => contienePalabra(limpio, p))) return true;
  if (contienePalabra(limpio, 'pecho') && PALABRAS_DE_DOLOR.some((p) => contienePalabra(limpio, p))) return true;
  if (contienePalabra(limpio, 'toracico') || contienePalabra(limpio, 'toracica')) return true;
  if (PALABRAS_DE_OPERACION.some((p) => contienePalabra(limpio, p)) && !HACE_ANOS.test(limpio)) return true;
  return false;
}

export function interpretarLimitaciones(textos: readonly string[]): LimitacionesInterpretadas {
  const zonas = new Set<Zona>();
  const salud: string[] = [];
  const sinReconocer: string[] = [];
  const profesional: string[] = [];
  for (const texto of textos) {
    const limpio = normalizar(texto);
    if (limpio === '' || SIN_LIMITACION.includes(limpio)) continue;
    let reconocido = false;
    if (exigeProfesional(limpio)) {
      profesional.push(texto);
      reconocido = true;
    }
    const herniaSinColumna = contienePalabra(limpio, 'hernia') && !HERNIA_DE_COLUMNA.some((p) => contienePalabra(limpio, p));
    for (const zona of ZONAS) {
      const palabras = PALABRAS_DE_ZONA[zona].filter((p) => !(herniaSinColumna && NO_ZONA_CON_HERNIA.includes(p)));
      if (palabras.some((p) => contienePalabra(limpio, p))) {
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
  return { zonas: ZONAS.filter((z) => zonas.has(z)), salud, sinReconocer, profesional };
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
  /** Ejercicios que esta zona no excluye aunque cumplan alguna condición. */
  salvo?: readonly string[];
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
    // RE4 del revisor: también crunch y elevación de piernas (quedan plancha, bicho muerto y press Pallof).
    familias: ['bisagra', 'extension-lumbar', 'rotacion-tronco', 'flexion-lateral', 'crunch', 'elevacion-piernas'],
    ids: [...BARRA_SOBRE_LA_ESPALDA, 'remo-barra', 'remo-barra-t', 'press-militar-barra', 'rueda-abdominal', 'elevacion-piernas-colgado', 'remo-ergometro'],
    saltos: true,
    // El press Pallof es antirrotación (el tronco no gira): el revisor lo deja con limitación lumbar (RE4).
    salvo: ['press-pallof'],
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
  if (regla.salvo?.includes(ejercicio.id) === true) return false;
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
  // E9 del revisor: hay equivalentes más seguros.
  'buenos-dias-barra',
  // E9: su texto acababa con las pesas detrás de la cabeza. El texto ya está corregido
  // (herramientas/ejercicios), pero sigue fuera hasta que el revisor lo vea.
  'press-militar-kettlebells',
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
  'curl-nordico',
  'rueda-abdominal',
  'fondos-paralelas-pecho',
  'fondos-paralelas-triceps',
  'sentadilla-frontal-barra',
  'elevacion-piernas-colgado',
  // E3 del revisor: la fuente los da como principiante, pero son exigentes.
  'dominadas',
  'dominadas-supinas',
  'flexiones-pies-elevados',
];

/**
 * Lista propia del modo prudente (E3 del revisor): barra libre sobre la espalda, sobre la
 * cabeza o sobre el pecho, remos con barra, hiperextensiones y sentadilla búlgara. En modo
 * prudente no hay supervisión y la persona puede ser mayor o tener algo de salud: se prefieren
 * máquinas, poleas, mancuernas y el propio cuerpo. Criterio de prudencia del revisor, sin fuente
 * que los prohíba. Añadidos por prudencia (mismo criterio, barra libre sobre la cara o la
 * espalda): press francés con barra Z y zancada con barra.
 */
export const PROHIBIDOS_EN_PRUDENTE: readonly string[] = [
  'sentadilla-barra',
  'gemelos-barra',
  'press-militar-barra',
  'press-banca-barra',
  'press-inclinado-barra',
  'press-banca-agarre-cerrado',
  'remo-barra',
  'remo-barra-t',
  'hiperextensiones',
  'sentadilla-bulgara-mancuernas',
  'press-frances-barra-z',
  'zancada-barra',
];

/**
 * Ejercicios que el motor no propone porque sus datos en la base son erróneos (E9: la fuente da
 * el cuádriceps como principal de la aducción en polea y el motor le contaría volumen de
 * cuádriceps). No se corrige en la base porque `src/datos/ejercicios/ejercicios.test.ts`
 * comprueba que ese dato es el de la fuente; queda propuesto al director de proyecto.
 */
export const EXCLUIDOS_POR_DATOS: readonly string[] = ['aduccion-cadera-polea'];

export function permitidoPorRiesgo(ejercicio: EjercicioDelMotor, nivel: Nivel, prudente: boolean): boolean {
  if (EXCLUIDOS_POR_RIESGO.includes(ejercicio.id) || EXCLUIDOS_POR_DATOS.includes(ejercicio.id)) return false;
  if (SOLO_CON_EXPERIENCIA.includes(ejercicio.id) && (prudente || nivel === 'principiante')) return false;
  if (prudente && PROHIBIDOS_EN_PRUDENTE.includes(ejercicio.id)) return false;
  return true;
}
