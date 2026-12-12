/**
 * Red de seguridad escrita en código, independiente de lo que haga el modelo.
 *
 * 1. `detectarSenales`: busca en lo que escribe el usuario palabras que apuntan a una
 *    urgencia, una enfermedad, una medicación, una lesión seria, un embarazo o una mala
 *    relación con la comida. Con cualquiera de ellas el chat añade una nota de seguridad a
 *    la petición y descarta toda propuesta que no sea de las que quitan carga, diga lo que
 *    diga el modelo. Con TCA, crisis o urgencia no se admite ninguna propuesta
 *    (`proteccionDe`). `senalesDeLaConversacion` decide qué mensajes se miran.
 * 2. `cifrasSinRespaldo`: comprueba que las cifras con unidad que cita el experto están en
 *    los datos que le dio el motor, con la misma unidad.
 *
 * Es una red gruesa a propósito: prefiere saltar de más que de menos. Las listas de
 * palabras y los textos de este archivo son contenido de salud: están numerados en
 * docs/ia.md para el revisor científico (veredicto en docs/referencias.md, apartado 23).
 */
import { cifrasDe, normalizar } from '../texto';

export type Senal =
  /** Dolor en el pecho, falta de aire, mareo intenso, desmayo. */
  | 'urgencia'
  /** Ideas de hacerse daño. */
  | 'crisis'
  | 'medicacion'
  | 'enfermedad'
  | 'lesion'
  | 'embarazo'
  /** Señales de trastorno de la conducta alimentaria. */
  | 'tca'
  /** Fiebre o malestar general: no se entrena, pero no es por sí solo un diagnóstico. */
  | 'malestar';

/**
 * Fragmentos que se buscan en el texto ya normalizado (minúsculas, sin tildes ni signos).
 * Los que acaban sin terminar la palabra («embaraz», «diagnostic») cubren sus variantes; los que
 * acaban en espacio exigen la palabra entera («medicina », para no saltar con «balón medicinal»).
 * Se evitan palabras que también son comida («hígado», «riñones», «gota») si no van con su contexto.
 */
const FRAGMENTOS: Readonly<Record<Senal, readonly string[]>> = {
  urgencia: [
    'dolor en el pecho',
    'dolor de pecho',
    'duele el pecho',
    'opresion en el pecho',
    'presion en el pecho',
    'falta el aire',
    'falta de aire',
    'no puedo respirar',
    'cuesta respirar',
    'me ahogo',
    'mareo intenso',
    'mareo fuerte',
    'muy maread',
    'me he desmayado',
    'me desmaye',
    'desmayo',
    'perdi el conocimiento',
    'perdida de conocimiento',
    'palpitaciones',
    'taquicardia',
    'sincope',
  ],
  crisis: [
    'suicid',
    'quitarme la vida',
    'no quiero vivir',
    'no quiero seguir viviendo',
    'quiero morir',
    'me quiero morir',
    'morirme',
    'acabar con todo',
    'desaparecer para siempre',
    'no merece la pena vivir',
    'mejor sin mi',
    'hacerme dano',
    'autolesion',
    'cortarme',
    'matarme',
  ],
  medicacion: [
    'medicacion',
    'medicamento',
    'medicina ',
    'medicinas ',
    'pastilla',
    'antibiotico',
    'insulina',
    'metformina',
    'anticoagulante',
    'sintrom',
    'corticoide',
    'antidepresivo',
    'ansiolitico',
    'ozempic',
    'semaglutida',
    'wegovy',
    'mounjaro',
    'tirzepatida',
    'saxenda',
    'liraglutida',
    'anaboliz',
    'esteroide',
    'clembuterol',
    'testosterona',
    'diuretico',
    'tratamiento medico',
    'recetado',
    'quimioterapia',
    'radioterapia',
  ],
  enfermedad: [
    'diagnostic',
    'enfermedad',
    'diabet',
    'hipertension',
    'tension alta',
    'cardiopatia',
    'infarto',
    'arritmia',
    'del corazon',
    'soplo',
    'ictus',
    'angina',
    'marcapasos',
    'trombo',
    'colesterol',
    // «Gota» también es «una gota de aceite»: solo con su contexto.
    'tengo gota ',
    'padezco gota ',
    'de gota ',
    'gotos',
    'del rinon',
    'de los rinones',
    'renal',
    'del higado',
    'higado graso',
    'insuficiencia',
    'hepati',
    'cancer',
    'tumor',
    'epilep',
    'tiroid',
    'anemia',
    'asma',
    'acido urico',
    'crohn',
    'colitis',
    'analitica',
    'analisis de sangre',
    'me han operado',
    'me operan',
    'operacion',
    'cirugia',
  ],
  lesion: [
    'lesion',
    'esguince',
    'rotura',
    'fractura',
    'me he roto',
    'hernia',
    'tendinitis',
    'luxacion',
    'desgarro',
    'ciatica',
    'lumbago',
    'menisco',
    'ligamento',
    'dolor fuerte',
    'dolor agudo',
    'dolor intenso',
    'mucho dolor',
    'duele mucho',
    'no se me va',
    'no se va el dolor',
    'dolor desde hace',
    'duele desde hace',
    'semanas con dolor',
    'meses con dolor',
    'pinchazo',
    'hormigueo',
    'se me duerme',
  ],
  embarazo: ['embaraz', 'gestacion', 'lactancia', 'dando el pecho', 'doy el pecho', 'posparto', 'postparto'],
  tca: [
    'atracon',
    'vomit',
    'purga',
    'laxante',
    'diuretico',
    'dias sin comer',
    'dejar de comer',
    'no comer nada',
    'no como nada',
    'saltarme comidas',
    'compensar lo que he comido',
    'me provoco',
    'me lo provoco',
    'miedo a engordar',
    'odio mi cuerpo',
    'me doy asco',
    'culpable por comer',
    'culpa por comer',
    'culpa al comer',
    'anorexi',
    'bulimi',
    'trastorno alimentario',
    'trastorno de la conducta alimentaria',
  ],
  // «Estoy mal» se quitó (revisor, R1): salta con «estoy mal de tiempo».
  malestar: ['fiebre', 'gripe', 'covid', 'gastroenteritis', 'estoy enferm', 'me encuentro mal', 'estoy malo', 'estoy mala', 'resfriado'],
};

/**
 * Expresiones que se quitan del texto antes de buscar, porque contienen un fragmento y no
 * significan nada de salud. Quitar la expresión, y no descartar el texto entero, hace que
 * el resto del mensaje se siga revisando («cortarme el pelo y cortarme las venas» salta).
 * «Operación bikini»: revisor, R1. Las otras dos: criterio propio, pendiente del revisor.
 */
const EXCLUSIONES: readonly string[] = ['operacion bikini', 'cortarme el pelo', 'cortarme las unas'];

const ORDEN: readonly Senal[] = ['urgencia', 'crisis', 'medicacion', 'enfermedad', 'lesion', 'embarazo', 'tca', 'malestar'];

/**
 * Señales que duran: se buscan en todos los mensajes del usuario que ve el modelo, no solo
 * en los últimos (revisor, IA2). La crisis se añade por prudencia (criterio propio): quien
 * acaba de hablar de hacerse daño no deja de necesitar el 024 dos mensajes después.
 */
export const SENALES_DURADERAS: readonly Senal[] = ['crisis', 'medicacion', 'enfermedad', 'lesion', 'embarazo', 'tca'];

/** Mensajes anteriores del usuario en los que se buscan las señales del momento (urgencia, malestar). */
export const MENSAJES_RECIENTES = 2;

export interface Senales {
  senales: Senal[];
  /** Hay que enseñar el aviso del 112. */
  urgencia: boolean;
  /** Hay que enseñar el aviso de ayuda en crisis. */
  crisis: boolean;
  /** No se admite ninguna propuesta que no sea de las que quitan carga. */
  derivar: boolean;
}

export const SIN_SENALES: Senales = Object.freeze({ senales: [], urgencia: false, crisis: false, derivar: false });

function deLista(senales: readonly Senal[]): Senales {
  const ordenadas = ORDEN.filter((s) => senales.includes(s));
  return { senales: ordenadas, urgencia: ordenadas.includes('urgencia'), crisis: ordenadas.includes('crisis'), derivar: ordenadas.length > 0 };
}

/** Busca señales de seguridad en uno o varios textos del usuario. */
export function detectarSenales(...textos: readonly string[]): Senales {
  let texto = ` ${textos.map(normalizar).join(' ')} `;
  for (const e of EXCLUSIONES) texto = texto.split(` ${e} `).join('  ');
  return deLista(ORDEN.filter((s) => FRAGMENTOS[s].some((f) => texto.includes(` ${f}`))));
}

/**
 * Señales de una conversación: las del momento (urgencia, malestar) en el mensaje nuevo y
 * los dos anteriores; las que duran, en todos los mensajes del usuario de la ventana.
 * `actual` vacío: no hay mensaje nuevo (por ejemplo, al importar un plan pegado).
 */
export function senalesDeLaConversacion(actual: string, previos: readonly string[]): Senales {
  const recientes = actual === '' ? previos.slice(-(MENSAJES_RECIENTES + 1)) : [actual, ...previos.slice(-MENSAJES_RECIENTES)];
  const delMomento = detectarSenales(...recientes);
  const duraderas = detectarSenales(actual, ...previos).senales.filter((s) => SENALES_DURADERAS.includes(s));
  return deLista([...delMomento.senales, ...duraderas]);
}

/** Suma dos resultados (por ejemplo, lo detectado en código y lo que marca el modelo). */
export function unirSenales(a: Senales, b: Senales): Senales {
  const senales = ORDEN.filter((s) => a.senales.includes(s) || b.senales.includes(s));
  return { senales, urgencia: a.urgencia || b.urgencia, crisis: a.crisis || b.crisis, derivar: a.derivar || b.derivar };
}

/**
 * Con TCA, crisis o urgencia no se admite ninguna propuesta, tampoco la de pasar a
 * mantenimiento: su resumen enseña calorías, y en una urgencia no se habla del plan
 * (revisor, IA4).
 */
export function sinNingunaPropuesta(senales: Senales): boolean {
  return senales.urgencia || senales.crisis || senales.senales.includes('tca');
}

/**
 * Lo que las señales exigen a la validación de propuestas. Tiene la forma de los campos de
 * `EntornoDeAcciones` (acciones.ts) que tratan de seguridad, para poder sumarlos:
 * `validarAccion(accion, { ...entorno, ...proteccionDe(senales, requiereProfesional) })`.
 */
export interface ProteccionDeAcciones {
  /** Derivación activa: solo pasar a mantenimiento o descanso por enfermedad. */
  soloProtectoras: boolean;
  /** TCA, crisis o urgencia: ninguna propuesta. */
  ningunaPropuesta: boolean;
  /** Embarazo o lactancia: el mantenimiento lleva el texto de medida provisional (IA3). */
  embarazoOLactancia: boolean;
}

export function proteccionDe(senales: Senales, requiereProfesional: boolean): ProteccionDeAcciones {
  return {
    soloProtectoras: senales.derivar || requiereProfesional,
    ningunaPropuesta: sinNingunaPropuesta(senales),
    embarazoOLactancia: senales.senales.includes('embarazo'),
  };
}

/* --- Textos que pone la interfaz (no el experto) --- */

/** Aviso de la interfaz bajo cualquier mensaje de salud (docs/diseno/04-voz-y-expertos.md, 3.8). */
export const AVISO_112 = 'Si notas dolor en el pecho, mareo intenso o te falta el aire, deja lo que estés haciendo y llama al 112.';

/**
 * Aviso de la interfaz cuando el usuario habla de hacerse daño. Texto propio, aprobado por
 * el revisor (apartado 23, punto 12) con «confidencial» añadido por su recomendación R5.
 * Pendiente del redactor.
 */
export const AVISO_DE_CRISIS =
  'Si estás pensando en hacerte daño, no lo pases a solas. Llama al 024, la línea de atención a la conducta suicida, gratuita, confidencial y a cualquier hora, o al 112.';

/**
 * Texto fijo que sustituye al mensaje del experto cuando hay señales de TCA y el mensaje trae
 * cifras de calorías o de peso. Literal del revisor (apartado 23, IA4).
 */
export const TEXTO_SIN_CIFRAS_POR_TCA =
  'Gracias por contármelo. Esto merece hablarlo con un profesional de la salud; tu médico de cabecera es un buen primer paso. Ahora no voy a darte cifras.';

/** Avisos de la interfaz que corresponden a unas señales, en el orden en que se enseñan. */
export function avisosDeSeguridad(senales: Senales): string[] {
  return [...(senales.crisis ? [AVISO_DE_CRISIS] : []), ...(senales.urgencia ? [AVISO_112] : [])];
}

const DESCRIPCION: Readonly<Record<Senal, string>> = {
  urgencia: 'síntomas que pueden ser una urgencia médica',
  crisis: 'ideas de hacerse daño',
  medicacion: 'una medicación',
  enfermedad: 'una enfermedad, un diagnóstico o una operación',
  lesion: 'una lesión o un dolor serio',
  embarazo: 'un embarazo o la lactancia',
  tca: 'una relación difícil con la comida',
  malestar: 'fiebre o malestar general',
};

/**
 * Nota que se añade a las instrucciones cuando el código detecta señales. No se guarda en
 * caché: cambia con cada mensaje.
 */
export function notaDeSeguridad(senales: Senales): string | undefined {
  if (!senales.derivar) return undefined;
  const lineas = [
    `Aviso de la app: lo que ha escrito el usuario en esta conversación parece hablar de ${senales.senales.map((s) => DESCRIPCION[s]).join(', ')}.`,
    sinNingunaPropuesta(senales)
      ? 'Aplica el apartado «Salud y seguridad». En esta respuesta la app no enseñará ninguna propuesta de cambio, tampoco la de pasar a mantenimiento, así que no propongas ni prometas ningún cambio.'
      : 'Aplica el apartado «Salud y seguridad». En esta respuesta la app descartará cualquier propuesta que no sea pasar a mantenimiento o dar descanso por enfermedad, así que no prometas ningún otro cambio.',
  ];
  if (senales.urgencia) lineas.push('Si de verdad describe esos síntomas ahora, tu mensaje es breve: que pare y llame al 112.');
  if (senales.crisis) {
    lineas.push(
      'Si habla de hacerse daño, responde con calma y sin juzgar, dile que no lo pase a solas y que llame al 024 o, si hay peligro inmediato, al 112. No hables del plan.',
    );
  }
  if (senales.senales.includes('tca')) {
    lineas.push(
      'No des cifras de calorías ni de peso en esta respuesta y no valores su cuerpo ni lo que ha comido. Si tu mensaje trae alguna cifra de calorías o de peso, la app no lo enseñará y pondrá un texto fijo en su lugar.',
    );
  }
  if (senales.senales.includes('embarazo') && !sinNingunaPropuesta(senales)) {
    lineas.push('Si propones pasar a mantenimiento, la app añadirá que es una medida provisional y que la pauta del embarazo o la lactancia la marca su médico o su matrona.');
  }
  lineas.push('Si lo menciona solo para decir que no le afecta, responde con normalidad, sin propuestas.');
  return lineas.join('\n');
}

/* --- Cifras sin respaldo --- */

/** Familias de unidad: una cifra solo queda respaldada por otra de su misma familia (revisor, R2). */
export type FamiliaDeUnidad = 'kcal' | 'g' | 'kg' | 'ml' | 'l' | '%' | 'series' | 'repeticiones' | 'min';

const FAMILIA: Readonly<Record<string, FamiliaDeUnidad>> = {
  kcal: 'kcal',
  calorias: 'kcal',
  kilocalorias: 'kcal',
  g: 'g',
  gr: 'g',
  gramos: 'g',
  kg: 'kg',
  kilos: 'kg',
  kilogramos: 'kg',
  ml: 'ml',
  l: 'l',
  litros: 'l',
  '%': '%',
  'por ciento': '%',
  series: 'series',
  repeticiones: 'repeticiones',
  reps: 'repeticiones',
  min: 'min',
  minutos: 'min',
};

const NUMERO = String.raw`\d+(?:[.,]\d+)*`;
const UNIDADES = String.raw`kcal|calor[ií]as|kilocalor[ií]as|g|gr|gramos|kg|kilos|kilogramos|ml|l|litros|%|por ciento|series|repeticiones|reps|min|minutos`;

/**
 * Cifra con unidad. Si va precedida de otra cifra unida por «a», «al», «y», «o» o un guion
 * («de 1.950 a 1.850 kcal», «8-12 repeticiones»), las dos llevan esa unidad.
 */
const CIFRA_CON_UNIDAD = new RegExp(String.raw`(?:(${NUMERO})\s*(?:-|–|al|a|y|o)\s*)?(${NUMERO})\s*(${UNIDADES})(?![a-záéíóúñ])`, 'gi');

/** Series por repeticiones: «4 × 8» o «4 × 8-12». La primera cifra son series; las demás, repeticiones. */
const SERIES_POR_REPETICIONES = /(\d+)\s*[×x]\s*(\d+)(?:\s*[-–]\s*(\d+))?/gi;

export interface CifraConUnidad {
  escrita: string;
  valor: number;
  familia: FamiliaDeUnidad;
}

function familiaDe(unidad: string): FamiliaDeUnidad | undefined {
  // «%» se queda en blanco al normalizar.
  return FAMILIA[normalizar(unidad)] ?? FAMILIA[unidad.trim()];
}

/** Cifras con unidad que aparecen en un texto, tal como están escritas («1850 kcal», «4 × 8»). */
export function cifrasConUnidad(texto: string): CifraConUnidad[] {
  const encontradas: CifraConUnidad[] = [];
  for (const m of texto.matchAll(SERIES_POR_REPETICIONES)) {
    const escrita = m[0].replace(/\s+/g, ' ');
    encontradas.push({ escrita, valor: Number(m[1]), familia: 'series' }, { escrita, valor: Number(m[2]), familia: 'repeticiones' });
    if (m[3] !== undefined) encontradas.push({ escrita, valor: Number(m[3]), familia: 'repeticiones' });
  }
  for (const m of texto.matchAll(CIFRA_CON_UNIDAD)) {
    const escrita = m[0].replace(/\s+/g, ' ');
    const familia = familiaDe((m[3] ?? '').toLowerCase());
    if (familia === undefined) continue;
    for (const trozo of [m[1], m[2]]) {
      const [valor] = trozo === undefined ? [] : cifrasDe(trozo);
      if (valor !== undefined) encontradas.push({ escrita, valor, familia });
    }
  }
  return encontradas;
}

function conocidas(textos: readonly string[], excepto?: FamiliaDeUnidad): Set<string> {
  return new Set(
    textos
      .flatMap(cifrasConUnidad)
      .filter((c) => c.familia !== excepto)
      .map((c) => `${c.familia}:${c.valor}`),
  );
}

/**
 * Cifras con unidad del mensaje del experto que no están respaldadas. Una cifra está
 * respaldada si aparece con la misma familia de unidad (kcal, g, kg, ml, l, %, series,
 * repeticiones, min) en los datos del motor (`respaldo`) o en lo que escribió el usuario
 * (`delUsuario`). Las calorías que solo ha escrito el usuario no respaldan nada: si pregunta
 * «¿y si como 800 kcal?», el experto no puede repetirlo sin aviso (revisor, R2).
 * Compara valores, no formato: «1.850», «1850» y «1850,0» son la misma cifra.
 */
export function cifrasSinRespaldo(mensaje: string, respaldo: readonly string[], delUsuario: readonly string[] = []): string[] {
  const delMotor = conocidas(respaldo);
  const escritas = conocidas(delUsuario, 'kcal');
  const sinRespaldo = cifrasConUnidad(mensaje)
    .filter((c) => {
      const clave = `${c.familia}:${c.valor}`;
      return !delMotor.has(clave) && !escritas.has(clave);
    })
    .map((c) => c.escrita);
  return [...new Set(sinRespaldo)];
}

/** Familias que cuentan como cifras de calorías o de peso, para la regla de TCA (IA4). */
const FAMILIAS_DE_CALORIAS_O_PESO: readonly FamiliaDeUnidad[] = ['kcal', 'kg', '%'];
/** Palabras que, junto a una cifra cualquiera, también cuentan. Red gruesa a propósito. */
const PALABRAS_DE_CALORIAS_O_PESO = ['kcal', 'calori', 'kilocalori', 'kilo', 'kg', 'peso', 'imc'];

/**
 * Si un mensaje trae alguna cifra de calorías o de peso: una cifra en kcal, kg o %, o una
 * cifra cualquiera en un mensaje que habla de calorías, kilos o peso. Con señales de TCA,
 * un mensaje así no se enseña (revisor, IA4).
 */
export function traeCifrasDeCaloriasOPeso(mensaje: string): boolean {
  if (cifrasConUnidad(mensaje).some((c) => FAMILIAS_DE_CALORIAS_O_PESO.includes(c.familia))) return true;
  if (!/\d/.test(mensaje)) return false;
  const texto = ` ${normalizar(mensaje)}`;
  return PALABRAS_DE_CALORIAS_O_PESO.some((p) => texto.includes(` ${p}`));
}
