/**
 * Catálogo de ejercicios incluido en la app: carga, consulta por identificador, búsqueda por
 * nombre y filtros. Funciona sin conexión: los datos viajan dentro de la propia app.
 */
import {
  NIVELES,
  esquemaBaseDeEjercicios,
  type BaseDeEjercicios,
  type Ejercicio,
  type Material,
  type Musculo,
  type Nivel,
  type Patron,
  type Tipo,
} from './tipos';

export interface FiltrosDeEjercicios {
  /** Solo los que trabajan este músculo como principal (o también como secundario, si se pide). */
  musculo?: Musculo;
  /** Con `musculo`: cuenta también los ejercicios que lo trabajan como secundario. */
  incluirSecundarios?: boolean;
  /** Solo los que usan este material (en cualquier posición de su lista). */
  material?: Material;
  /**
   * Solo los que se pueden hacer con este material: todo lo que piden está en la lista.
   * El peso corporal se da siempre por disponible.
   */
  materialDisponible?: readonly Material[];
  nivel?: Nivel;
  /** Solo los de este nivel o inferior. */
  nivelMaximo?: Nivel;
  patron?: Patron;
  tipo?: Tipo;
  /** Número máximo de resultados. */
  limite?: number;
}

export interface CatalogoDeEjercicios {
  readonly fuente: BaseDeEjercicios['fuente'];
  readonly ejercicios: readonly Ejercicio[];
  porId(id: string): Ejercicio | undefined;
  /** Las alternativas de un ejercicio, ya resueltas. Vacío si el ejercicio no existe. */
  alternativasDe(id: string): Ejercicio[];
  buscar(texto: string, filtros?: FiltrosDeEjercicios): Ejercicio[];
}

/** Pasa a minúsculas, quita tildes y diéresis (la ñ queda como n) y deja solo letras y números. */
export function normalizarTexto(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** ¿Se puede hacer el ejercicio con este material? El peso corporal no exige nada. */
export function sePuedeHacerCon(ejercicio: Ejercicio, disponible: readonly Material[]): boolean {
  return ejercicio.material.every((m) => m === 'peso-corporal' || disponible.includes(m));
}

/** Quita el plural a una palabra buscada, para que "dominada" encuentre "dominadas". */
function sinPlural(palabra: string): string {
  if (palabra.length > 4 && palabra.endsWith('es')) return palabra.slice(0, -2);
  if (palabra.length > 3 && palabra.endsWith('s')) return palabra.slice(0, -1);
  return palabra;
}

interface Ficha {
  ejercicio: Ejercicio;
  nombre: string;
  palabras: string[];
}

function crearFicha(ejercicio: Ejercicio): Ficha {
  const nombre = normalizarTexto(ejercicio.nombre);
  return { ejercicio, nombre, palabras: nombre.split(' ') };
}

/**
 * Lo bien que encaja una palabra buscada: 0 si es una palabra del nombre (con o sin plural),
 * 1 si es el comienzo de una. `undefined` si no aparece. No se busca en mitad de palabra.
 */
function encaje(ficha: Ficha, palabra: string): number | undefined {
  const raiz = sinPlural(palabra);
  if (ficha.palabras.some((p) => p === palabra || sinPlural(p) === raiz)) return 0;
  if (ficha.palabras.some((p) => p.startsWith(raiz))) return 1;
  return undefined;
}

function pasaLosFiltros(ejercicio: Ejercicio, filtros: FiltrosDeEjercicios): boolean {
  if (filtros.musculo !== undefined) {
    const enPrincipales = ejercicio.musculosPrincipales.includes(filtros.musculo);
    const enSecundarios = filtros.incluirSecundarios === true && ejercicio.musculosSecundarios.includes(filtros.musculo);
    if (!enPrincipales && !enSecundarios) return false;
  }
  if (filtros.material !== undefined && !ejercicio.material.includes(filtros.material)) return false;
  if (filtros.materialDisponible !== undefined && !sePuedeHacerCon(ejercicio, filtros.materialDisponible)) return false;
  if (filtros.nivel !== undefined && ejercicio.nivel !== filtros.nivel) return false;
  if (filtros.nivelMaximo !== undefined && NIVELES.indexOf(ejercicio.nivel) > NIVELES.indexOf(filtros.nivelMaximo)) {
    return false;
  }
  if (filtros.patron !== undefined && ejercicio.patron !== filtros.patron) return false;
  if (filtros.tipo !== undefined && ejercicio.tipo !== filtros.tipo) return false;
  return true;
}

const porNombre = (a: Ficha, b: Ficha) => a.ejercicio.nombre.localeCompare(b.ejercicio.nombre, 'es');

function buscarEnFichas(fichas: readonly Ficha[], texto: string, filtros: FiltrosDeEjercicios): Ejercicio[] {
  const consulta = normalizarTexto(texto);
  const palabras = consulta === '' ? [] : consulta.split(' ');
  const limite = filtros.limite ?? Number.POSITIVE_INFINITY;
  const candidatas = fichas.filter((ficha) => pasaLosFiltros(ficha.ejercicio, filtros));

  // Sin texto: todo lo que pase los filtros, por orden alfabético.
  if (palabras.length === 0) {
    return [...candidatas]
      .sort(porNombre)
      .slice(0, limite)
      .map((ficha) => ficha.ejercicio);
  }

  const encontradas: { ficha: Ficha; empiezaPorLaConsulta: boolean; puntos: number }[] = [];
  for (const ficha of candidatas) {
    let puntos = 0;
    let todas = true;
    for (const palabra of palabras) {
      const valor = encaje(ficha, palabra);
      if (valor === undefined) {
        todas = false;
        break;
      }
      puntos += valor;
    }
    if (todas) encontradas.push({ ficha, empiezaPorLaConsulta: ficha.nombre.startsWith(consulta), puntos });
  }

  return encontradas
    .sort(
      (a, b) =>
        Number(b.empiezaPorLaConsulta) - Number(a.empiezaPorLaConsulta) ||
        a.puntos - b.puntos ||
        a.ficha.nombre.length - b.ficha.nombre.length ||
        porNombre(a.ficha, b.ficha),
    )
    .slice(0, limite)
    .map((encontrada) => encontrada.ficha.ejercicio);
}

/**
 * Valida los datos contra el esquema y monta el catálogo.
 * Lanza un error si los datos no cumplen el esquema, si hay identificadores repetidos o si
 * alguna alternativa no existe o apunta al propio ejercicio.
 */
export function crearCatalogo(datos: unknown): CatalogoDeEjercicios {
  const base = esquemaBaseDeEjercicios.parse(datos);
  const porId = new Map<string, Ejercicio>();
  for (const ejercicio of base.ejercicios) {
    if (porId.has(ejercicio.id)) throw new Error(`Ejercicio repetido en la base: ${ejercicio.id}`);
    porId.set(ejercicio.id, ejercicio);
  }
  for (const ejercicio of base.ejercicios) {
    for (const alternativa of ejercicio.alternativas) {
      if (alternativa === ejercicio.id) throw new Error(`El ejercicio ${ejercicio.id} es alternativa de sí mismo`);
      if (!porId.has(alternativa)) {
        throw new Error(`La alternativa ${alternativa} de ${ejercicio.id} no está en la base`);
      }
    }
  }
  const fichas = base.ejercicios.map(crearFicha);

  return {
    fuente: base.fuente,
    ejercicios: base.ejercicios,
    porId: (id) => porId.get(id),
    alternativasDe: (id) =>
      (porId.get(id)?.alternativas ?? []).flatMap((alternativa) => {
        const encontrado = porId.get(alternativa);
        return encontrado === undefined ? [] : [encontrado];
      }),
    buscar: (texto, filtros = {}) => buscarEnFichas(fichas, texto, filtros),
  };
}

let catalogoCargado: Promise<CatalogoDeEjercicios> | undefined;

/**
 * Carga el catálogo incluido en la app. Los datos van en un trozo aparte del código, que
 * solo se descarga y se valida la primera vez que se piden; después se reutiliza.
 */
export function cargarCatalogo(): Promise<CatalogoDeEjercicios> {
  catalogoCargado ??= import('./ejercicios.json')
    .then((modulo) => crearCatalogo(modulo.default))
    .catch((error: unknown) => {
      // Si falla (por ejemplo, sin red la primera vez), se podrá volver a intentar.
      catalogoCargado = undefined;
      throw error;
    });
  return catalogoCargado;
}
