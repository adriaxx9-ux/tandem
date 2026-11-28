/**
 * Catálogo de alimentos incluido en la app: carga, consulta por identificador y búsqueda
 * por nombre. Funciona sin conexión: los datos viajan dentro de la propia app.
 */
import {
  ESTADOS,
  ETIQUETA_ESTADO,
  esquemaBaseDeAlimentos,
  type Alergeno,
  type Alimento,
  type BaseDeAlimentos,
  type Categoria,
  type Dieta,
} from './tipos';

export interface FiltrosDeBusqueda {
  categoria?: Categoria;
  /** Solo alimentos compatibles con esta dieta. */
  dieta?: Dieta;
  /** Descarta los alimentos que lleven cualquiera de estos alérgenos. */
  sinAlergenos?: readonly Alergeno[];
  /** Número máximo de resultados. */
  limite?: number;
}

export interface CatalogoDeAlimentos {
  readonly fuentes: BaseDeAlimentos['fuentes'];
  readonly alimentos: readonly Alimento[];
  porId(id: string): Alimento | undefined;
  buscar(texto: string, filtros?: FiltrosDeBusqueda): Alimento[];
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

/** Nombre para mostrar con el estado al lado: "Arroz integral (cocido)". */
export function nombreConEstado(alimento: Alimento): string {
  return `${alimento.nombre} (${ETIQUETA_ESTADO[alimento.estado]})`;
}

/** Quita el plural a una palabra buscada, para que "tomates" encuentre "tomate". */
function sinPlural(palabra: string): string {
  if (palabra.length > 4 && palabra.endsWith('es')) return palabra.slice(0, -2);
  if (palabra.length > 3 && palabra.endsWith('s')) return palabra.slice(0, -1);
  return palabra;
}

interface Ficha {
  alimento: Alimento;
  nombre: string;
  palabrasDelNombre: string[];
  palabrasDelEstado: string[];
}

function crearFicha(alimento: Alimento): Ficha {
  const nombre = normalizarTexto(alimento.nombre);
  return {
    alimento,
    nombre,
    palabrasDelNombre: nombre.split(' '),
    palabrasDelEstado: normalizarTexto(ETIQUETA_ESTADO[alimento.estado]).split(' '),
  };
}

/**
 * Lo bien que encaja una palabra buscada en un alimento: 0 es una palabra del nombre,
 * 1 el comienzo de una, 2 solo coincide con el estado ("cocido"). `undefined` si no aparece.
 * No se busca en mitad de palabra: "pollo" no debe encontrar "repollo".
 */
function encaje(ficha: Ficha, palabra: string): number | undefined {
  const raiz = sinPlural(palabra);
  if (ficha.palabrasDelNombre.some((p) => p === palabra || sinPlural(p) === raiz)) return 0;
  if (ficha.palabrasDelNombre.some((p) => p.startsWith(raiz))) return 1;
  if (ficha.palabrasDelEstado.some((p) => p.startsWith(raiz))) return 2;
  return undefined;
}

function pasaLosFiltros(alimento: Alimento, filtros: FiltrosDeBusqueda): boolean {
  if (filtros.categoria !== undefined && alimento.categoria !== filtros.categoria) return false;
  if (filtros.dieta !== undefined && !alimento.dietas.includes(filtros.dieta)) return false;
  if (filtros.sinAlergenos?.some((alergeno) => alimento.alergenos.includes(alergeno))) return false;
  return true;
}

function porNombreYEstado(a: Alimento, b: Alimento): number {
  return a.nombre.localeCompare(b.nombre, 'es') || ESTADOS.indexOf(a.estado) - ESTADOS.indexOf(b.estado);
}

function buscarEnFichas(fichas: readonly Ficha[], texto: string, filtros: FiltrosDeBusqueda): Alimento[] {
  const consulta = normalizarTexto(texto);
  const palabras = consulta === '' ? [] : consulta.split(' ');
  const limite = filtros.limite ?? Number.POSITIVE_INFINITY;
  const candidatas = fichas.filter((ficha) => pasaLosFiltros(ficha.alimento, filtros));

  // Sin texto: todo lo que pase los filtros, por orden alfabético.
  if (palabras.length === 0) {
    return candidatas
      .map((ficha) => ficha.alimento)
      .sort(porNombreYEstado)
      .slice(0, limite);
  }

  const encontradas: { ficha: Ficha; empiezaPorLaConsulta: boolean; puntos: number }[] = [];
  for (const ficha of candidatas) {
    let puntos = 0;
    let algunaEnElNombre = false;
    let todas = true;
    for (const palabra of palabras) {
      const valor = encaje(ficha, palabra);
      if (valor === undefined) {
        todas = false;
        break;
      }
      if (valor < 2) algunaEnElNombre = true;
      puntos += valor;
    }
    // Buscar solo "crudo" no debe devolver media base: hace falta acertar algo del nombre.
    if (!todas || !algunaEnElNombre) continue;
    encontradas.push({ ficha, empiezaPorLaConsulta: ficha.nombre.startsWith(consulta), puntos });
  }

  return encontradas
    .sort(
      (a, b) =>
        Number(b.empiezaPorLaConsulta) - Number(a.empiezaPorLaConsulta) ||
        a.puntos - b.puntos ||
        a.ficha.nombre.length - b.ficha.nombre.length ||
        porNombreYEstado(a.ficha.alimento, b.ficha.alimento),
    )
    .slice(0, limite)
    .map((encontrada) => encontrada.ficha.alimento);
}

/**
 * Valida los datos contra el esquema y monta el catálogo.
 * Lanza un error si los datos no cumplen el esquema o hay identificadores repetidos.
 */
export function crearCatalogo(datos: unknown): CatalogoDeAlimentos {
  const base = esquemaBaseDeAlimentos.parse(datos);
  const porId = new Map<string, Alimento>();
  for (const alimento of base.alimentos) {
    if (porId.has(alimento.id)) throw new Error(`Alimento repetido en la base: ${alimento.id}`);
    porId.set(alimento.id, alimento);
  }
  const fichas = base.alimentos.map(crearFicha);

  return {
    fuentes: base.fuentes,
    alimentos: base.alimentos,
    porId: (id) => porId.get(id),
    buscar: (texto, filtros = {}) => buscarEnFichas(fichas, texto, filtros),
  };
}

let catalogoCargado: Promise<CatalogoDeAlimentos> | undefined;

/**
 * Carga el catálogo incluido en la app. Los datos van en un trozo aparte del código, que
 * solo se descarga y se valida la primera vez que se piden; después se reutiliza.
 */
export function cargarCatalogo(): Promise<CatalogoDeAlimentos> {
  catalogoCargado ??= import('./alimentos.json')
    .then((modulo) => crearCatalogo(modulo.default))
    .catch((error: unknown) => {
      // Si falla (por ejemplo, sin red la primera vez), se podrá volver a intentar.
      catalogoCargado = undefined;
      throw error;
    });
  return catalogoCargado;
}
