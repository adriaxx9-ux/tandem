/**
 * Comparar lo que el usuario escribe (alergias, lo que le gusta y lo que no) con los
 * alimentos de la base. Criterio conservador: ante la duda, el alimento coincide.
 * Para alergias y para lo que no gusta, coincidir significa quedar fuera del plan.
 */
import type { AlimentoDelMotor } from './tipos';

/** Minúsculas, sin tildes ni diéresis (la ñ queda como n), solo letras y números separados por un espacio. */
export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Singular quitando la -s: "kiwis" → "kiwi", "legumbres" → "legumbre". */
function sinS(palabra: string): string {
  return palabra.length > 3 && palabra.endsWith('s') ? palabra.slice(0, -1) : palabra;
}

/** Singular quitando -es, o -ces por -z: "azules" → "azul", "nueces" → "nuez". */
function sinEs(palabra: string): string {
  if (palabra.length > 4 && palabra.endsWith('ces')) return `${palabra.slice(0, -3)}z`;
  if (palabra.length > 4 && palabra.endsWith('es')) return palabra.slice(0, -2);
  return sinS(palabra);
}

/** Hasta este número de palabras se prueban todas las combinaciones de singulares (3^4 = 81 formas). */
const PALABRAS_PARA_COMBINAR = 4;

/**
 * Formas de una frase que se buscan: tal cual y con cada palabra en singular de las dos
 * maneras posibles (no se sabe cuál es la buena, así que se prueban las dos).
 */
export function variantes(texto: string): string[] {
  const palabras = normalizar(texto).split(' ').filter((p) => p !== '');
  if (palabras.length === 0) return [];
  // Todas las combinaciones si son pocas palabras; con muchas, solo las tres formas uniformes.
  if (palabras.length > PALABRAS_PARA_COMBINAR) {
    return [...new Set([palabras, palabras.map(sinS), palabras.map(sinEs)].map((p) => p.join(' ')))];
  }
  let formas: string[][] = [[]];
  for (const p of palabras) {
    const opciones = [...new Set([p, sinS(p), sinEs(p)])];
    formas = formas.flatMap((f) => opciones.map((o) => [...f, o]));
  }
  return [...new Set(formas.map((f) => f.join(' ')))];
}

/**
 * Palabras de grupo: lo que el usuario puede escribir y no aparece en el nombre de los
 * alimentos ("marisco", "pescado azul", "legumbres"…). Cada una se traduce a alérgenos,
 * categorías o comienzos de identificador. Las claves van normalizadas y en singular.
 * Clasificación propia, sin revisar: ver docs/motor-dieta.md.
 */
interface Grupo {
  alergenos?: readonly string[];
  categorias?: readonly string[];
  /** Comienzos de identificador ("salmon" cubre "salmon-crudo" y "salmon-ahumado"). */
  ids?: readonly string[];
}

const PESCADO_AZUL = ['salmon', 'atun', 'bonito', 'caballa', 'sardina', 'boqueron', 'anchoa', 'trucha', 'pez-espada'];
const PESCADO_BLANCO = ['bacalao', 'abadejo', 'lenguado', 'rape', 'rodaballo'];
const CERDO = ['cerdo', 'beicon', 'salami', 'mortadela', 'salchicha', 'jamon', 'manteca-de-cerdo'];
/** Melocotón, nectarina y paraguayo son la misma especie (Prunus persica): se excluyen juntos. */
const MELOCOTON = ['melocoton', 'nectarina', 'paraguayo'];

const GLUTEN: Grupo = { alergenos: ['gluten'] };
const LECHE: Grupo = { alergenos: ['leche'] };
const FRUTOS_DE_CASCARA: Grupo = { alergenos: ['frutos-secos'], categorias: ['frutos-secos'] };

export const GRUPOS_DE_TEXTO: Readonly<Record<string, Grupo>> = {
  gluten: GLUTEN,
  trigo: GLUTEN,
  celiaco: GLUTEN,
  celiaca: GLUTEN,
  celiaquia: GLUTEN,
  // Cereales con gluten del Reglamento (UE) 1169/2011, anexo II (docs/referencias.md, 17, D2).
  cereal: GLUTEN,
  cebada: GLUTEN,
  centeno: GLUTEN,
  espelta: GLUTEN,
  kamut: GLUTEN,
  khorasan: GLUTEN,
  avena: GLUTEN,
  crustaceo: { alergenos: ['crustaceos'] },
  marisco: { alergenos: ['crustaceos', 'moluscos'] },
  molusco: { alergenos: ['moluscos'] },
  cefalopodo: { alergenos: ['moluscos'] },
  huevo: { alergenos: ['huevo'] },
  pescado: { alergenos: ['pescado'] },
  'pescado azul': { ids: PESCADO_AZUL },
  'pescado blanco': { ids: PESCADO_BLANCO },
  cacahuete: { alergenos: ['cacahuete'] },
  cacahuate: { alergenos: ['cacahuete'] },
  mani: { alergenos: ['cacahuete'] },
  soja: { alergenos: ['soja'] },
  soya: { alergenos: ['soja'] },
  leche: LECHE,
  lactosa: LECHE,
  lacteo: LECHE,
  caseina: LECHE,
  'proteina de leche': LECHE,
  'leche de vaca': LECHE,
  aplv: LECHE,
  'fruto seco': FRUTOS_DE_CASCARA,
  'fruto de cascara': FRUTOS_DE_CASCARA,
  nuez: FRUTOS_DE_CASCARA,
  apio: { alergenos: ['apio'] },
  mostaza: { alergenos: ['mostaza'] },
  sesamo: { alergenos: ['sesamo'] },
  ajonjoli: { alergenos: ['sesamo'] },
  sulfito: { alergenos: ['sulfitos'] },
  altramuz: { alergenos: ['altramuces'] },
  lupino: { alergenos: ['altramuces'] },
  melocoton: { ids: MELOCOTON },
  nectarina: { ids: MELOCOTON },
  paraguayo: { ids: MELOCOTON },
  carne: { categorias: ['carnes'] },
  'carne roja': { ids: ['ternera', 'cordero', ...CERDO] },
  cerdo: { ids: CERDO },
  porcino: { ids: CERDO },
  casqueria: { ids: ['pollo-higado', 'ternera-higado'] },
  viscera: { ids: ['pollo-higado', 'ternera-higado'] },
  // El cacahuete, la soja y el altramuz son legumbres: «legumbres» los quita también.
  legumbre: {
    alergenos: ['cacahuete', 'soja', 'altramuces'],
    categorias: ['legumbres'],
    ids: ['edamame', 'guisantes', 'habas'],
  },
  verdura: { categorias: ['verduras'] },
  hortaliza: { categorias: ['verduras'] },
  fruta: { categorias: ['frutas'] },
};

/**
 * Parte un texto del usuario en los alimentos que nombra: por comas, punto y coma, barras
 * y las palabras «y», «e», «o» y «u» («pescado y marisco» → «pescado», «marisco»).
 * Devuelve los trozos sin espacios sobrantes y sin vacíos, en el orden escrito.
 */
export function trozos(texto: string): string[] {
  return texto
    .split(/[,;/]+|\s+(?:y|e|o|u)\s+/i)
    .map((t) => t.trim())
    .filter((t) => normalizar(t) !== '');
}

/** Todas las secuencias seguidas de palabras de una frase: «alergia a la nuez» → …, «la nuez», «nuez». */
function subfrases(texto: string): string[] {
  const palabras = normalizar(texto).split(' ').filter((p) => p !== '');
  const resultado: string[] = [];
  for (let i = 0; i < palabras.length; i++) {
    for (let j = i + 1; j <= palabras.length; j++) resultado.push(palabras.slice(i, j).join(' '));
  }
  return resultado;
}

/**
 * Palabras de grupo que contiene un trozo de texto. Con `porPalabras`, se buscan también
 * dentro de la frase («alergia a la leche» → «leche»): es lo prudente para las alergias,
 * aunque excluya de más; para los gustos se exige la frase entera.
 */
function gruposDe(trozo: string, porPalabras: boolean): Grupo[] {
  const frases = porPalabras ? subfrases(trozo) : [trozo];
  return frases
    .flatMap((frase) => variantes(frase))
    .map((forma) => GRUPOS_DE_TEXTO[forma])
    .filter((grupo): grupo is Grupo => grupo !== undefined);
}

/** Una frase muy corta solo coincide con palabras enteras; si no, "te" encontraría "aguacate". */
const LONGITUD_MINIMA_PARA_SUBCADENA = 3;

function contiene(donde: string, forma: string): boolean {
  if (forma.length >= LONGITUD_MINIMA_PARA_SUBCADENA) return donde.includes(forma);
  return ` ${donde} `.includes(` ${forma} `);
}

export interface OpcionesDeCoincidencia {
  /**
   * Buscar también las palabras de grupo dentro de la frase («intolerancia a la lactosa»).
   * Se usa con las alergias, donde sobra excluir de más.
   */
  porPalabras?: boolean;
}

/** Indica si alguna palabra de grupo del trozo abarca a este alimento. */
function abarcaAlgunGrupo(alimento: AlimentoDelMotor, trozo: string, opciones: OpcionesDeCoincidencia): boolean {
  return gruposDe(trozo, opciones.porPalabras === true).some(
    (grupo) =>
      grupo.alergenos?.some((a) => alimento.alergenos.includes(a)) === true ||
      grupo.categorias?.includes(alimento.categoria) === true ||
      grupo.ids?.some((comienzo) => alimento.id.startsWith(comienzo)) === true,
  );
}

/** Indica si un solo trozo de texto (sin «y», «o» ni comas) se refiere a este alimento. */
export function coincideTrozo(alimento: AlimentoDelMotor, trozo: string, opciones: OpcionesDeCoincidencia = {}): boolean {
  if (alimento.alergenos.includes(trozo.trim())) return true;
  const nombre = normalizar(alimento.nombre);
  const id = normalizar(alimento.id);
  const formas = variantes(trozo);
  if (formas.some((forma) => contiene(nombre, forma) || contiene(id, forma))) return true;
  return abarcaAlgunGrupo(alimento, trozo, opciones);
}

/* --- Reconocer una alergia escrita (docs/referencias.md, apartado 20, R8) --- */

/**
 * Palabras que salen en los nombres de los alimentos pero no nombran ninguno: dicen cómo
 * viene o cómo se prepara («en polvo», «con piel», «crudo»…). Escritas solas como alergia no
 * se dan por reconocidas: quien escribe «polvo» habla del polvo de casa, no del cacao en
 * polvo. Van en singular y sin tildes.
 */
const PALABRAS_QUE_NO_NOMBRAN_UN_ALIMENTO: readonly string[] = [
  ...['de', 'del', 'en', 'sin', 'con', 'al', 'para', 'su', 'y', 'o'],
  ...['polvo', 'piel', 'natural', 'conserva', 'plancha', 'horno', 'integral', 'tipo'],
  ...['crudo', 'cruda', 'cocido', 'cocida', 'cocinado', 'cocinada', 'asado', 'asada', 'frito', 'frita'],
  ...['seco', 'seca', 'fresco', 'fresca', 'congelado', 'congelada', 'envasado', 'envasada'],
  ...['pelado', 'pelada', 'escurrido', 'escurrida', 'tostado', 'tostada', 'picado', 'picada'],
  ...['molido', 'molida', 'rallado', 'rallada', 'entero', 'entera', 'curado', 'curada', 'ahumado', 'ahumada'],
];

/**
 * Alergias que no son a un alimento pero pueden afectar a varios (reacciones cruzadas) sin que
 * la app sepa a cuáles: nunca se dan por reconocidas, aunque la base tuviera un alimento con
 * ese nombre. El polen se trata como «LTP» o «látex», que ya quedan sin reconocer por sí solos.
 */
const ALERGIAS_QUE_NO_SON_A_UN_ALIMENTO: readonly string[] = ['polen'];

const PALABRAS_QUE_NO_SE_RECONOCEN: ReadonlySet<string> = new Set([
  ...PALABRAS_QUE_NO_NOMBRAN_UN_ALIMENTO,
  ...ALERGIAS_QUE_NO_SON_A_UN_ALIMENTO,
]);

function palabrasDe(texto: string): string[] {
  return normalizar(texto).split(' ').filter((p) => p !== '');
}

/** Una palabra tal cual y en singular de las dos maneras posibles. */
function formasDePalabra(palabra: string): string[] {
  return [...new Set([palabra, sinS(palabra), sinEs(palabra)])];
}

/** La misma palabra, sin contar el plural: «gamba» y «gambas», «nuez» y «nueces». */
function esLaMismaPalabra(a: string, b: string): boolean {
  const formasDeB = formasDePalabra(b);
  return formasDePalabra(a).some((forma) => formasDeB.includes(forma));
}

/** Indica si las palabras de `frase` salen seguidas y enteras en `donde`. */
function contienePalabrasEnteras(donde: readonly string[], frase: readonly string[]): boolean {
  for (let i = 0; i + frase.length <= donde.length; i++) {
    if (frase.every((palabra, k) => esLaMismaPalabra(donde[i + k]!, palabra))) return true;
  }
  return false;
}

/**
 * Indica si un trozo de una alergia escrita «se reconoce» en este alimento: es decir, si se
 * puede dar por hecho que el usuario lo nombra. Es más estricto que `coincideTrozo`, que se
 * sigue usando para excluir (ahí sobra quitar de más): aquí el nombre o el identificador
 * deben llevar las palabras enteras, plurales aparte. Así «polen» no se reconoce por
 * «polenta», ni «nada» por «granada», ni «polvo» por «cacao en polvo», y la app pregunta
 * antes de enseñar menús en lugar de dar la alergia por atendida (R8).
 */
export function reconoceTrozo(alimento: AlimentoDelMotor, trozo: string, opciones: OpcionesDeCoincidencia = {}): boolean {
  if (alimento.alergenos.includes(trozo.trim())) return true;
  const palabras = palabrasDe(trozo);
  if (palabras.length === 0) return false;
  if (palabras.every((p) => formasDePalabra(p).some((forma) => PALABRAS_QUE_NO_SE_RECONOCEN.has(forma)))) return false;
  if (contienePalabrasEnteras(palabrasDe(alimento.nombre), palabras)) return true;
  if (contienePalabrasEnteras(palabrasDe(alimento.id), palabras)) return true;
  return abarcaAlgunGrupo(alimento, trozo, opciones);
}

/**
 * Indica si un texto del usuario se refiere a este alimento. El texto se parte antes por
 * comas, barras, «y» y «o» (ver `trozos`); basta con que coincida un trozo, o el texto
 * entero. Un trozo coincide si:
 * - es un alérgeno que el alimento declara (por ejemplo, "soja");
 * - el nombre o el identificador del alimento lo contienen, ignorando mayúsculas,
 *   tildes y plurales ("kiwis" coincide con "Kiwi"; "pollo" también con "repollo",
 *   y es a propósito: sobra excluir de más);
 * - es una palabra de grupo que abarca al alimento ("marisco", "legumbres", "nuez").
 */
export function coincide(alimento: AlimentoDelMotor, texto: string, opciones: OpcionesDeCoincidencia = {}): boolean {
  return [texto, ...trozos(texto)].some((t) => coincideTrozo(alimento, t, opciones));
}
