/**
 * Definición del cuestionario inicial (01-identidad-y-flujos.md, 7.1.4): una
 * lista de preguntas, una por campo de `esquemaPerfil`. La pantalla se pinta a
 * partir de esta lista con unos pocos controles genéricos.
 *
 * Código puro (sin React). Los límites de cada control salen de `LIMITES` y
 * del esquema del perfil; las comprobaciones de salud, del motor.
 */
import {
  ALERGENOS,
  DIAS,
  DIETAS,
  EXPERIENCIAS,
  LUGARES,
  NIVELES_ACTIVIDAD,
  OBJETIVOS,
  PRESUPUESTOS,
  edadEnFecha,
} from '../../datos/perfil';
import { motivoDelRitmoPrudente } from '../../motor/plan';
import type { MotivoDeRitmoPrudente } from '../../motor/plan';
import { evaluarPlazo, semanasEntre } from '../../motor/plazo';
import type { EvaluacionDePlazo } from '../../motor/plazo';
import { LIMITES } from '../../motor/validacion';
import { sumarAnios, sumarDias } from '../../ui/fecha';
import { ESQUEMAS, limitesDe, longitudMaximaDe, tieneMeta } from './respuestas';
import type {
  Campo,
  CampoDeFecha,
  CampoDeLista,
  CampoDeNumero,
  CampoDeOpcion,
  CampoDeSiNo,
  CampoDeTexto,
  Respuestas,
} from './respuestas';

export type Tramo = 'tu' | 'objetivo' | 'comida' | 'entreno';

/** Los cuatro tramos, en orden: son los cuatro segmentos de la barra de progreso. */
export const TRAMOS: readonly Tramo[] = ['tu', 'objetivo', 'comida', 'entreno'];

export const NOMBRE_DE_TRAMO: Record<Tramo, string> = {
  tu: 'Tú',
  objetivo: 'Objetivo',
  comida: 'Comida',
  entreno: 'Entrenamiento',
};

export interface Opcion {
  valor: string;
  etiqueta: string;
  /** Línea de apoyo dentro de la ficha grande. */
  descripcion?: string;
  /** Lectura para VoiceOver cuando la etiqueta es una abreviatura («Lun»). */
  lectura?: string;
}

export interface Limites {
  min: number;
  max: number;
}

interface Comun {
  tramo: Tramo;
  /** Nombre corto del dato, para el resumen. */
  rotulo: string;
  /** La pregunta, tal como se lee en pantalla. */
  titulo: string;
  ayuda?: string;
  /** Lo no imprescindible lleva «Saltar por ahora». */
  opcional?: boolean;
  /** Si falta, la pregunta se hace siempre. */
  visible?: (respuestas: Respuestas) => boolean;
}

export interface PreguntaDeTexto extends Comun {
  tipo: 'texto';
  campo: CampoDeTexto;
  longitudMaxima: number;
  ejemplo: string;
}

/** Dos fichas: la primera guarda «sí» (verdadero) y la segunda, «no». */
export interface PreguntaDeSiNo extends Comun {
  tipo: 'sino';
  campo: CampoDeSiNo;
  si: { etiqueta: string; descripcion?: string };
  no: { etiqueta: string; descripcion?: string };
}

export interface PreguntaDeOpcion extends Comun {
  tipo: 'opcion';
  campo: CampoDeOpcion;
  opciones: readonly Opcion[];
}

export interface PreguntaDeLista extends Comun {
  tipo: 'lista';
  campo: CampoDeLista;
  opciones: readonly Opcion[];
  /** Añade el campo «Algo más» para escribir lo que no esté entre las fichas. */
  conOtro: boolean;
  /** Longitud máxima de lo que se escribe en «Algo más». */
  longitudMaxima: number;
  /** Cuántas hay que marcar como mínimo para poder continuar. */
  minimo: number;
  /** Cómo se lee en el resumen una lista sin nada marcado. */
  vacia: string;
}

export interface PreguntaDeNumero extends Comun {
  tipo: 'numero';
  campo: CampoDeNumero;
  unidad: string;
  decimales: number;
  /** Lo que suman y restan los botones − y +. */
  paso: number;
  /** El paso de la regla deslizante, más grueso. */
  pasoDeRegla: number;
  limites: (respuestas: Respuestas) => Limites;
  /** Posición de partida del control cuando aún no hay respuesta. No es un dato: el usuario lo ajusta. */
  partida: (respuestas: Respuestas, limites: Limites) => number;
}

export interface PreguntaDeFecha extends Comun {
  tipo: 'fecha';
  campo: CampoDeFecha;
  limites: (hoy: string) => { min?: string; max?: string };
}

export type Pregunta =
  | PreguntaDeTexto
  | PreguntaDeSiNo
  | PreguntaDeOpcion
  | PreguntaDeLista
  | PreguntaDeNumero
  | PreguntaDeFecha;

/* --------------------------------------------------------------------------
   Opciones: una etiqueta por cada valor que admite el esquema del perfil.
   -------------------------------------------------------------------------- */

type Etiquetas<T extends string> = Record<T, { etiqueta: string; descripcion?: string; lectura?: string }>;

function opcionesDe<T extends string>(valores: readonly T[], etiquetas: Etiquetas<T>): Opcion[] {
  return valores.map((valor) => ({ valor, ...etiquetas[valor] }));
}

function opcionesLibres(etiquetas: Record<string, string>): Opcion[] {
  return Object.entries(etiquetas).map(([valor, etiqueta]) => ({ valor, etiqueta }));
}

const SEXOS = ['hombre', 'mujer'] as const;

const OPCIONES_DE_SEXO = opcionesDe(SEXOS, {
  hombre: { etiqueta: 'Hombre' },
  mujer: { etiqueta: 'Mujer' },
});

const OPCIONES_DE_ACTIVIDAD = opcionesDe(NIVELES_ACTIVIDAD, {
  // «Muy bajo» y «Bajo»: sin adjetivo con género y con la escala simétrica (05, cambio 23).
  // Tramos sin solape fijados por el revisor científico (docs/referencias.md, apartado 19, S10): son textos
  // de ayuda, no umbrales del motor. Quien hace 3 días cae en «Moderado».
  sedentario: { etiqueta: 'Muy bajo', descripcion: 'Trabajo sentado y poco o ningún ejercicio' },
  ligero: { etiqueta: 'Bajo', descripcion: 'Algo de movimiento o ejercicio suave 1 o 2 días por semana' },
  moderado: { etiqueta: 'Moderado', descripcion: 'Ejercicio de 3 a 5 días por semana' },
  alto: { etiqueta: 'Alto', descripcion: 'Ejercicio intenso 6 o 7 días por semana' },
  'muy-alto': { etiqueta: 'Muy alto', descripcion: 'Trabajo físico exigente o dos entrenos al día' },
});

const OPCIONES_DE_OBJETIVO = opcionesDe(OBJETIVOS, {
  'perder-grasa': { etiqueta: 'Perder grasa', descripcion: 'Bajar de peso poco a poco' },
  mantener: { etiqueta: 'Mantenerme', descripcion: 'Seguir en mi peso' },
  'ganar-musculo': { etiqueta: 'Ganar músculo', descripcion: 'Subir de peso poco a poco' },
});

const OPCIONES_DE_DIETA = opcionesDe(DIETAS, {
  omnivora: { etiqueta: 'Omnívora', descripcion: 'Como de todo' },
  pescetariana: { etiqueta: 'Pescetariana', descripcion: 'Sin carne, con pescado' },
  vegetariana: { etiqueta: 'Vegetariana', descripcion: 'Sin carne ni pescado' },
  vegana: { etiqueta: 'Vegana', descripcion: 'Nada de origen animal' },
});

const OPCIONES_DE_PRESUPUESTO = opcionesDe(PRESUPUESTOS, {
  ajustado: { etiqueta: 'Ajustado', descripcion: 'Lo básico, mirando el precio' },
  medio: { etiqueta: 'Medio', descripcion: 'Una compra normal de supermercado' },
  holgado: { etiqueta: 'Holgado', descripcion: 'Sin mirar mucho el precio' },
});

const OPCIONES_DE_EXPERIENCIA = opcionesDe(EXPERIENCIAS, {
  principiante: { etiqueta: 'Principiante', descripcion: 'Empiezo ahora o llevo menos de 6 meses' },
  intermedio: { etiqueta: 'Intermedio', descripcion: 'Entre 6 meses y 2 años con constancia' },
  avanzado: { etiqueta: 'Avanzado', descripcion: 'Más de 2 años con constancia' },
});

const OPCIONES_DE_LUGAR = opcionesDe(LUGARES, {
  gimnasio: { etiqueta: 'En el gimnasio' },
  casa: { etiqueta: 'En casa' },
  'aire-libre': { etiqueta: 'Al aire libre' },
});

const OPCIONES_DE_DIA = opcionesDe(DIAS, {
  lun: { etiqueta: 'Lun', lectura: 'Lunes' },
  mar: { etiqueta: 'Mar', lectura: 'Martes' },
  mie: { etiqueta: 'Mié', lectura: 'Miércoles' },
  jue: { etiqueta: 'Jue', lectura: 'Jueves' },
  vie: { etiqueta: 'Vie', lectura: 'Viernes' },
  sab: { etiqueta: 'Sáb', lectura: 'Sábado' },
  dom: { etiqueta: 'Dom', lectura: 'Domingo' },
});

const OPCIONES_DE_ALERGIA = opcionesDe(ALERGENOS, {
  gluten: { etiqueta: 'Gluten' },
  crustaceos: { etiqueta: 'Crustáceos' },
  huevo: { etiqueta: 'Huevo' },
  pescado: { etiqueta: 'Pescado' },
  cacahuete: { etiqueta: 'Cacahuete' },
  soja: { etiqueta: 'Soja' },
  leche: { etiqueta: 'Leche' },
  'frutos-secos': { etiqueta: 'Frutos secos' },
  apio: { etiqueta: 'Apio' },
  mostaza: { etiqueta: 'Mostaza' },
  sesamo: { etiqueta: 'Sésamo' },
  sulfitos: { etiqueta: 'Sulfitos' },
  altramuces: { etiqueta: 'Altramuces' },
  moluscos: { etiqueta: 'Moluscos' },
});

/* Sugerencias de las listas abiertas. Lo que no esté aquí se escribe en «Algo más». */

const ALIMENTOS_QUE_GUSTAN = opcionesLibres({
  pollo: 'Pollo',
  pescado: 'Pescado',
  huevos: 'Huevos',
  legumbres: 'Legumbres',
  arroz: 'Arroz',
  pasta: 'Pasta',
  patata: 'Patata',
  verduras: 'Verduras',
  fruta: 'Fruta',
  yogur: 'Yogur',
  queso: 'Queso',
  avena: 'Avena',
  'frutos secos': 'Frutos secos',
});

const ALIMENTOS_QUE_NO_GUSTAN = opcionesLibres({
  'pescado azul': 'Pescado azul',
  marisco: 'Marisco',
  'casquería': 'Casquería',
  'brócoli': 'Brócoli',
  coliflor: 'Coliflor',
  espinacas: 'Espinacas',
  'champiñones': 'Champiñones',
  berenjena: 'Berenjena',
  legumbres: 'Legumbres',
  picante: 'Picante',
});

const MATERIAL = opcionesLibres({
  mancuernas: 'Mancuernas',
  barra: 'Barra y discos',
  banco: 'Banco',
  'máquinas': 'Máquinas',
  poleas: 'Poleas',
  'bandas elásticas': 'Bandas elásticas',
  'barra de dominadas': 'Barra de dominadas',
  'pesa rusa': 'Pesa rusa',
  esterilla: 'Esterilla',
});

const PREFERENCIAS = opcionesLibres({
  pesas: 'Pesas',
  correr: 'Correr',
  bicicleta: 'Bicicleta',
  'natación': 'Natación',
  caminar: 'Caminar',
  yoga: 'Yoga',
  'deportes de equipo': 'Deportes de equipo',
  'pádel': 'Pádel',
});

const ZONAS_CON_LIMITACION = opcionesLibres({
  hombro: 'Hombro',
  codo: 'Codo',
  'muñeca': 'Muñeca',
  cuello: 'Cuello',
  'zona lumbar': 'Zona lumbar',
  cadera: 'Cadera',
  rodilla: 'Rodilla',
  tobillo: 'Tobillo',
});

/* --------------------------------------------------------------------------
   Las preguntas
   -------------------------------------------------------------------------- */

/** Posiciones de partida de las reglas: un punto cómodo desde el que ajustar, no un dato. */
const PARTIDA = { alturaCm: 170, pesoKg: 70, grasaPct: 20, comidasAlDia: 4, minutosDeCocina: 30, minutosPorSesion: 60 } as const;

/**
 * Tope de la fecha deseada, en años desde hoy. No es un criterio de salud: es un límite de sensatez
 * para que una fecha absurda (el año 9999) no se dé por buena. Con él, cualquier plazo realista cabe;
 * los pocos que al ritmo recomendado pasarían de aquí se avisan en la pantalla del plazo.
 */
export const ANIOS_MAXIMOS_DEL_PLAZO = 5;

/** La fecha deseada más lejana que se admite. */
export function fechaMaximaDelPlazo(hoy: string): string {
  return sumarAnios(hoy, ANIOS_MAXIMOS_DEL_PLAZO);
}

const FORMATO_DE_FECHA = /^\d{4}-\d{2}-\d{2}$/;

/**
 * La fecha deseada no pasa del tope. Una fecha con más de cuatro cifras de año (o con otra forma)
 * tampoco vale: así no se compara mal como texto ni llega al motor una fecha que no sabe leer.
 */
export function dentroDelPlazoMaximo(fecha: string, hoy: string): boolean {
  return FORMATO_DE_FECHA.test(fecha) && fecha <= fechaMaximaDelPlazo(hoy);
}

/** Paso de los botones − y + del peso, en kg. */
const PASO_DE_PESO_KG = 0.1;

const LONGITUD_DE_OTRO = longitudMaximaDe(ESQUEMAS.alergias.element);

function dentro(valor: number, limites: Limites): number {
  return Math.min(limites.max, Math.max(limites.min, valor));
}

/**
 * Límites del peso deseado: por debajo del peso actual si el objetivo es
 * perder, por encima si es ganar, y siempre dentro de los del motor.
 */
function limitesDelPesoDeseado(respuestas: Respuestas): Limites {
  const { min, max } = LIMITES.pesoKg;
  const peso = respuestas.pesoKg;
  if (peso === undefined) return { min, max };
  if (respuestas.objetivoTipo === 'perder-grasa') {
    const tope = Number((peso - PASO_DE_PESO_KG).toFixed(1));
    return { min, max: Math.max(min, tope) };
  }
  if (respuestas.objetivoTipo === 'ganar-musculo') {
    const suelo = Number((peso + PASO_DE_PESO_KG).toFixed(1));
    return { min: Math.min(max, suelo), max };
  }
  return { min, max };
}

export const PREGUNTAS: readonly Pregunta[] = [
  /* --- A. Tú --- */
  {
    tipo: 'texto',
    campo: 'nombre',
    tramo: 'tu',
    rotulo: 'Nombre',
    titulo: '¿Cómo te llamas?',
    ayuda: 'Así te saludarán Nuria y Tomás.',
    longitudMaxima: longitudMaximaDe(ESQUEMAS.nombre),
    ejemplo: 'Tu nombre',
  },
  {
    tipo: 'opcion',
    campo: 'sexo',
    tramo: 'tu',
    rotulo: 'Sexo',
    titulo: '¿Cuál es tu sexo?',
    ayuda: 'Las fórmulas de gasto de energía solo están publicadas para estas dos categorías.',
    opciones: OPCIONES_DE_SEXO,
  },
  {
    tipo: 'fecha',
    campo: 'fechaNacimiento',
    tramo: 'tu',
    rotulo: 'Fecha de nacimiento',
    titulo: '¿Cuándo naciste?',
    ayuda: 'La edad cuenta para estimar tu gasto de energía.',
    limites: (hoy) => ({
      min: sumarDias(sumarAnios(hoy, -(LIMITES.edad.max + 1)), 1),
      max: sumarAnios(hoy, -LIMITES.edad.min),
    }),
  },
  {
    tipo: 'numero',
    campo: 'alturaCm',
    tramo: 'tu',
    rotulo: 'Altura',
    titulo: '¿Cuánto mides?',
    unidad: 'cm',
    decimales: 0,
    paso: 1,
    pasoDeRegla: 1,
    limites: () => LIMITES.alturaCm,
    partida: () => PARTIDA.alturaCm,
  },
  {
    tipo: 'numero',
    campo: 'pesoKg',
    tramo: 'tu',
    rotulo: 'Peso',
    titulo: '¿Cuánto pesas ahora?',
    ayuda: 'Si puedes, el peso de esta mañana.',
    unidad: 'kg',
    decimales: 1,
    paso: PASO_DE_PESO_KG,
    pasoDeRegla: 0.5,
    limites: () => LIMITES.pesoKg,
    partida: () => PARTIDA.pesoKg,
  },
  {
    tipo: 'numero',
    campo: 'grasaPct',
    tramo: 'tu',
    rotulo: 'Grasa corporal',
    titulo: '¿Sabes tu porcentaje de grasa?',
    ayuda: 'Solo si te lo han medido. Si no lo sabes, sáltalo: el plan se calcula igual.',
    opcional: true,
    unidad: '%',
    decimales: 1,
    paso: 0.5,
    pasoDeRegla: 1,
    limites: () => LIMITES.grasaPct,
    partida: () => PARTIDA.grasaPct,
  },
  {
    tipo: 'sino',
    campo: 'grasaFiable',
    tramo: 'tu',
    rotulo: 'Medición de la grasa',
    titulo: '¿De dónde sale ese porcentaje?',
    ayuda: 'Solo una medición fiable se usa para estimar tu gasto. Si es aproximado, el cálculo se hace con tu peso, tu altura, tu edad y tu sexo.',
    visible: (respuestas) => respuestas.grasaPct !== undefined,
    si: { etiqueta: 'Medición fiable', descripcion: 'Densitometría (DEXA) o pliegues medidos por un profesional' },
    no: { etiqueta: 'Aproximado', descripcion: 'Báscula doméstica o a ojo' },
  },
  {
    tipo: 'opcion',
    campo: 'actividad',
    tramo: 'tu',
    rotulo: 'Actividad',
    titulo: '¿Cuánto te mueves en una semana normal?',
    ayuda: 'Cuenta tu trabajo y el ejercicio que ya haces.',
    opciones: OPCIONES_DE_ACTIVIDAD,
  },

  /* --- B. Objetivo --- */
  {
    tipo: 'opcion',
    campo: 'objetivoTipo',
    tramo: 'objetivo',
    rotulo: 'Objetivo',
    titulo: '¿Qué quieres conseguir?',
    opciones: OPCIONES_DE_OBJETIVO,
  },
  {
    tipo: 'numero',
    campo: 'pesoDeseadoKg',
    tramo: 'objetivo',
    rotulo: 'Peso deseado',
    titulo: '¿Qué peso te gustaría alcanzar?',
    visible: tieneMeta,
    unidad: 'kg',
    decimales: 1,
    paso: PASO_DE_PESO_KG,
    pasoDeRegla: 0.5,
    limites: limitesDelPesoDeseado,
    // Parte del valor más cercano al peso actual.
    partida: (respuestas, limites) => dentro(respuestas.pesoKg ?? PARTIDA.pesoKg, limites),
  },
  {
    tipo: 'fecha',
    campo: 'fechaLimite',
    tramo: 'objetivo',
    // «Fecha deseada», pareja de «Peso deseado», y un título que se entiende solo (05, cambio 13).
    rotulo: 'Fecha deseada',
    titulo: '¿Cuándo te gustaría llegar a tu peso deseado?',
    // «Saludable» sería un veredicto de salud que el motor no da (docs/referencias.md, apartado 19).
    ayuda: 'Elige una fecha. La app comprueba al momento si el ritmo entra en lo que admite.',
    visible: tieneMeta,
    limites: (hoy) => ({ min: sumarDias(hoy, 1), max: fechaMaximaDelPlazo(hoy) }),
  },

  /* --- C. Comida --- */
  {
    tipo: 'lista',
    campo: 'alergias',
    tramo: 'comida',
    rotulo: 'Alergias e intolerancias',
    titulo: '¿Tienes alguna alergia o intolerancia?',
    ayuda: 'Marca las que tengas. Si no tienes ninguna, continúa.',
    opciones: OPCIONES_DE_ALERGIA,
    conOtro: true,
    longitudMaxima: LONGITUD_DE_OTRO,
    minimo: 0,
    vacia: 'Ninguna',
  },
  {
    tipo: 'opcion',
    campo: 'dieta',
    tramo: 'comida',
    // «Dieta» es el plan de Nuria; lo que come el usuario es su alimentación (05, cambio 12).
    rotulo: 'Alimentación',
    titulo: '¿Qué tipo de alimentación llevas?',
    opciones: OPCIONES_DE_DIETA,
  },
  {
    tipo: 'numero',
    campo: 'comidasAlDia',
    tramo: 'comida',
    rotulo: 'Comidas al día',
    titulo: '¿Cuántas comidas haces al día?',
    ayuda: 'Contando el desayuno y los tentempiés.',
    unidad: 'comidas',
    decimales: 0,
    paso: 1,
    pasoDeRegla: 1,
    limites: () => limitesDe(ESQUEMAS.comidasAlDia),
    partida: () => PARTIDA.comidasAlDia,
  },
  {
    tipo: 'lista',
    campo: 'gustan',
    tramo: 'comida',
    rotulo: 'Te gusta',
    titulo: '¿Qué te gusta comer?',
    ayuda: 'Marca lo que quieras ver a menudo en el plan.',
    opcional: true,
    opciones: ALIMENTOS_QUE_GUSTAN,
    conOtro: true,
    longitudMaxima: LONGITUD_DE_OTRO,
    minimo: 0,
    vacia: 'Sin indicar',
  },
  {
    tipo: 'lista',
    campo: 'noGustan',
    tramo: 'comida',
    rotulo: 'No te gusta',
    titulo: '¿Y qué prefieres no ver en el plato?',
    opcional: true,
    opciones: ALIMENTOS_QUE_NO_GUSTAN,
    conOtro: true,
    longitudMaxima: LONGITUD_DE_OTRO,
    minimo: 0,
    vacia: 'Sin indicar',
  },
  {
    tipo: 'opcion',
    campo: 'presupuesto',
    tramo: 'comida',
    rotulo: 'Presupuesto',
    titulo: '¿Qué presupuesto tienes para la compra?',
    opciones: OPCIONES_DE_PRESUPUESTO,
  },
  {
    tipo: 'numero',
    campo: 'minutosDeCocina',
    tramo: 'comida',
    rotulo: 'Tiempo de cocina',
    titulo: '¿Cuánto tiempo tienes para cocinar?',
    ayuda: 'Al día, de media.',
    unidad: 'min',
    decimales: 0,
    paso: 5,
    pasoDeRegla: 5,
    limites: () => limitesDe(ESQUEMAS.minutosDeCocina),
    partida: () => PARTIDA.minutosDeCocina,
  },

  /* --- D. Entrenamiento --- */
  {
    tipo: 'opcion',
    campo: 'experiencia',
    tramo: 'entreno',
    rotulo: 'Experiencia',
    titulo: '¿Cuánta experiencia tienes entrenando?',
    opciones: OPCIONES_DE_EXPERIENCIA,
  },
  {
    tipo: 'lista',
    campo: 'dias',
    tramo: 'entreno',
    rotulo: 'Días',
    titulo: '¿Qué días puedes entrenar?',
    ayuda: 'Marca al menos uno.',
    opciones: OPCIONES_DE_DIA,
    conOtro: false,
    longitudMaxima: LONGITUD_DE_OTRO,
    minimo: 1,
    vacia: 'Sin responder',
  },
  {
    tipo: 'numero',
    campo: 'minutosPorSesion',
    tramo: 'entreno',
    rotulo: 'Duración de la sesión',
    titulo: '¿Cuánto tiempo tienes para cada sesión?',
    unidad: 'min',
    decimales: 0,
    paso: 5,
    pasoDeRegla: 5,
    limites: () => limitesDe(ESQUEMAS.minutosPorSesion),
    partida: () => PARTIDA.minutosPorSesion,
  },
  {
    tipo: 'opcion',
    campo: 'lugar',
    tramo: 'entreno',
    rotulo: 'Lugar',
    titulo: '¿Dónde vas a entrenar?',
    opciones: OPCIONES_DE_LUGAR,
  },
  {
    tipo: 'lista',
    campo: 'material',
    tramo: 'entreno',
    rotulo: 'Material',
    titulo: '¿Con qué material cuentas?',
    ayuda: 'Si no tienes ninguno, continúa: también hay plan sin material.',
    opciones: MATERIAL,
    conOtro: true,
    longitudMaxima: LONGITUD_DE_OTRO,
    minimo: 0,
    vacia: 'Sin material',
  },
  {
    tipo: 'lista',
    campo: 'preferencias',
    tramo: 'entreno',
    rotulo: 'Te gusta hacer',
    titulo: '¿Qué deportes o ejercicios te gustan?',
    opcional: true,
    opciones: PREFERENCIAS,
    conOtro: true,
    longitudMaxima: LONGITUD_DE_OTRO,
    minimo: 0,
    vacia: 'Sin indicar',
  },
  {
    tipo: 'lista',
    campo: 'limitaciones',
    tramo: 'entreno',
    rotulo: 'Lesiones y limitaciones',
    titulo: '¿Tienes alguna lesión o limitación?',
    ayuda: 'Marca las zonas afectadas: el plan las tendrá en cuenta. Si no tienes ninguna, continúa.',
    opciones: ZONAS_CON_LIMITACION,
    conOtro: true,
    longitudMaxima: LONGITUD_DE_OTRO,
    minimo: 0,
    vacia: 'Ninguna',
  },
];

/** Las preguntas que tocan con las respuestas dadas hasta ahora. */
export function preguntasVisibles(respuestas: Respuestas): Pregunta[] {
  return PREGUNTAS.filter((pregunta) => pregunta.visible?.(respuestas) ?? true);
}

export function preguntaDe(campo: Campo): Pregunta {
  const pregunta = PREGUNTAS.find((una) => una.campo === campo);
  if (!pregunta) throw new Error(`No hay pregunta para el campo ${campo}`);
  return pregunta;
}

/* --------------------------------------------------------------------------
   Comprobaciones: todas preguntan al motor o al esquema, ninguna calcula.
   -------------------------------------------------------------------------- */

/**
 * Lo que el motor dice del peso deseado sin tener aún fecha: si es bajo para
 * la altura y cuántas semanas harían falta. `evaluarPlazo` exige un plazo, así
 * que se le pasa una semana de trámite; de su respuesta solo se usan los datos
 * que no dependen del plazo (los avisos de peso, `pesoMinimoKg`, `semanasMinimas` y `semanasRecomendadas`).
 */
export function referenciaDelPesoDeseado(respuestas: Respuestas, hoy: string): EvaluacionDePlazo | null {
  const { pesoKg, pesoDeseadoKg, alturaCm } = respuestas;
  if (pesoKg === undefined || pesoDeseadoKg === undefined || alturaCm === undefined) return null;
  return evaluarPlazo({ pesoKg, pesoDeseadoKg, alturaCm, semanas: 1, prudente: conRitmoPrudente(respuestas, hoy) });
}

/**
 * El motor aplicará a esta persona el ritmo prudente (el recomendado como máximo):
 * el plazo se juzga con el mismo criterio que usará después el plan.
 */
export function conRitmoPrudente(respuestas: Respuestas, hoy: string): boolean {
  return motivoDeRitmoPrudente(respuestas, hoy) !== null;
}

/**
 * Por qué el motor aplica el ritmo prudente (la edad, la salud o las dos), o `null` si no lo aplica.
 * Lo dice el motor; la pantalla solo lo pone en palabras.
 */
export function motivoDeRitmoPrudente(respuestas: Respuestas, hoy: string): MotivoDeRitmoPrudente | null {
  const saludDelicada = respuestas.saludDelicada === true;
  const { fechaNacimiento } = respuestas;
  // Sin fecha de nacimiento aún no hay edad que contar: solo cuenta la salud.
  if (fechaNacimiento === undefined) return saludDelicada ? 'salud' : null;
  return motivoDelRitmoPrudente({ edad: edadEnFecha(fechaNacimiento, hoy), saludDelicada });
}

/** El motor acepta ese peso deseado: ni es bajo para la altura ni se parte ya de un peso bajo. */
export function pesoDeseadoAceptado(respuestas: Respuestas, hoy: string): boolean {
  const referencia = referenciaDelPesoDeseado(respuestas, hoy);
  if (!referencia) return false;
  return !referencia.avisos.includes('peso-deseado-bajo') && !referencia.avisos.includes('peso-actual-bajo');
}

export interface PlazoEvaluado {
  semanas: number;
  evaluacion: EvaluacionDePlazo;
  /** El peso deseado y el objetivo elegido van en el mismo sentido (perder hacia abajo, ganar hacia arriba). */
  coherente: boolean;
}

/** Evaluación del motor para el peso deseado y la fecha elegidos. `null` si falta algún dato o la fecha ya ha pasado. */
export function evaluarPlazoElegido(respuestas: Respuestas, hoy: string): PlazoEvaluado | null {
  const { pesoKg, pesoDeseadoKg, alturaCm, fechaLimite } = respuestas;
  if (pesoKg === undefined || pesoDeseadoKg === undefined || alturaCm === undefined || fechaLimite === undefined) {
    return null;
  }
  // Una fecha que no tiene la forma AAAA-MM-DD no se puede medir: se trata como sin plazo válido.
  if (!FORMATO_DE_FECHA.test(fechaLimite)) return null;
  const semanas = semanasEntre(hoy, fechaLimite);
  if (!(semanas > 0)) return null;
  const evaluacion = evaluarPlazo({
    pesoKg,
    pesoDeseadoKg,
    alturaCm,
    semanas,
    prudente: conRitmoPrudente(respuestas, hoy),
  });
  return { semanas, evaluacion, coherente: evaluacion.objetivo === respuestas.objetivoTipo };
}

function enLimites(valor: number, limites: Limites): boolean {
  return valor >= limites.min && valor <= limites.max;
}

/** La edad que resulta de la fecha de nacimiento está dentro de lo que admite el motor. */
export function edadAdmitida(fechaNacimiento: string, hoy: string): boolean {
  if (!ESQUEMAS.fechaNacimiento.safeParse(fechaNacimiento).success) return false;
  return enLimites(edadEnFecha(fechaNacimiento, hoy), LIMITES.edad);
}

/** ¿Se puede continuar con lo respondido en esta pregunta? */
export function estaCompleta(pregunta: Pregunta, respuestas: Respuestas, hoy: string): boolean {
  switch (pregunta.tipo) {
    case 'texto': {
      const valor = respuestas[pregunta.campo];
      return valor !== undefined && ESQUEMAS[pregunta.campo].safeParse(valor).success;
    }
    case 'opcion': {
      const valor = respuestas[pregunta.campo];
      return valor !== undefined && ESQUEMAS[pregunta.campo].safeParse(valor).success;
    }
    case 'lista': {
      const valor = respuestas[pregunta.campo];
      if (valor === undefined) return pregunta.opcional === true;
      return valor.length >= pregunta.minimo && ESQUEMAS[pregunta.campo].safeParse(valor).success;
    }
    case 'numero': {
      const valor = respuestas[pregunta.campo];
      if (valor === undefined) return pregunta.opcional === true;
      if (!enLimites(valor, pregunta.limites(respuestas))) return false;
      if (pregunta.campo === 'pesoDeseadoKg') return pesoDeseadoAceptado(respuestas, hoy);
      return true;
    }
    case 'sino':
      return respuestas[pregunta.campo] !== undefined;
    case 'fecha': {
      const valor = respuestas[pregunta.campo];
      if (valor === undefined) return false;
      if (pregunta.campo === 'fechaNacimiento') return edadAdmitida(valor, hoy);
      if (!dentroDelPlazoMaximo(valor, hoy)) return false;
      const plazo = evaluarPlazoElegido(respuestas, hoy);
      return plazo !== null && plazo.coherente && plazo.evaluacion.admitido;
    }
  }
}

/** Primera pregunta que falta o que ha dejado de valer (por ejemplo, el plazo tras cambiar el peso). */
export function primeraIncompleta(respuestas: Respuestas, hoy: string): Pregunta | null {
  return preguntasVisibles(respuestas).find((pregunta) => !estaCompleta(pregunta, respuestas, hoy)) ?? null;
}
