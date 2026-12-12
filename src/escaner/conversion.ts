/**
 * Conversión de un producto de Open Food Facts a los tipos de alimento de la app. Código puro.
 *
 * Reglas:
 * - Las cifras por 100 g se copian de la fuente; aquí no se inventa ni se estima ninguna. Lo
 *   único que se calcula es el paso de kilojulios a kilocalorías cuando la etiqueta solo trae
 *   kilojulios (1 kcal = 4,184 kJ, por definición) y lo que aporta una ración (regla de tres).
 * - Si falta la energía o un macro, el producto queda como incompleto: no se rellena con ceros.
 * - Los alérgenos se devuelven siempre, también cuando el producto está incompleto, y se
 *   distingue «no declara ninguno» de «no hay datos».
 * - Open Food Facts lo rellenan voluntarios: los datos pueden estar mal. La pantalla debe
 *   decirlo y enseñar el envase como referencia (textos en `textosDeEscaner.ts`).
 */
import type { Alergeno, Racion } from '../datos/alimentos/tipos';
import { normalizarCodigo } from './ean';
import type {
  AlimentoEscaneado,
  AporteDeRacion,
  AvisoDeProducto,
  CifrasPor100,
  DatoQueFalta,
  InformacionDeAlergenos,
  ProductoEscaneado,
} from './tipos';

/** Topes físicos, los mismos que usan la base de alimentos y el registro de la app. */
export const KCAL_MAXIMAS_POR_100 = 902;
export const MACROS_MAXIMOS_POR_100 = 101;
const GRAMOS_MAXIMOS_DE_RACION = 1000;
const GRAMOS_MAXIMOS_COMIDOS = 3000;
const KJ_POR_KCAL = 4.184;
const LARGO_DEL_NOMBRE = 80;
const LARGO_DE_LA_MARCA = 80;
const LARGO_DE_LA_RACION = 60;

/** Etiquetas de alérgenos de Open Food Facts (taxonomía `allergens`) → los catorce de la app. */
export const ALERGENO_DE_ETIQUETA: Readonly<Record<string, Alergeno>> = {
  'en:gluten': 'gluten',
  'en:crustaceans': 'crustaceos',
  'en:eggs': 'huevo',
  'en:fish': 'pescado',
  'en:peanuts': 'cacahuete',
  'en:soybeans': 'soja',
  'en:milk': 'leche',
  'en:nuts': 'frutos-secos',
  'en:celery': 'apio',
  'en:mustard': 'mostaza',
  'en:sesame-seeds': 'sesamo',
  'en:sulphur-dioxide-and-sulphites': 'sulfitos',
  'en:lupin': 'altramuces',
  'en:molluscs': 'moluscos',
};

type Objeto = Record<string, unknown>;

function esObjeto(valor: unknown): valor is Objeto {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function texto(objeto: Objeto, clave: string): string {
  const valor = objeto[clave];
  return typeof valor === 'string' ? valor.replace(/\s+/g, ' ').trim() : '';
}

/** Open Food Facts da los números unas veces como número y otras como texto. */
function numero(objeto: Objeto, clave: string): number | null {
  const valor = objeto[clave];
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : null;
  if (typeof valor === 'string' && /^\s*-?\d+(?:[.,]\d+)?\s*$/.test(valor)) return Number(valor.trim().replace(',', '.'));
  return null;
}

function etiquetas(objeto: Objeto, clave: string): string[] {
  const valor = objeto[clave];
  return Array.isArray(valor) ? valor.filter((elemento): elemento is string => typeof elemento === 'string') : [];
}

function redondear(valor: number, decimales: number): number {
  const factor = 10 ** decimales;
  return Math.round(valor * factor) / factor;
}

function recortar(valor: string, largo: number): string {
  return valor.length <= largo ? valor : `${valor.slice(0, largo - 1).trimEnd()}…`;
}

function leerAlergenos(producto: Objeto): InformacionDeAlergenos {
  const contiene = new Set<Alergeno>();
  const trazas = new Set<Alergeno>();
  const otros = new Set<string>();

  const repartir = (lista: string[], destino: Set<Alergeno>) => {
    for (const etiqueta of lista) {
      const limpia = etiqueta.trim().toLowerCase();
      if (limpia === '' || limpia === 'en:none') continue;
      const alergeno = ALERGENO_DE_ETIQUETA[limpia];
      if (alergeno) destino.add(alergeno);
      else otros.add(limpia.replace(/^[a-z]{2}:/, '').replace(/-/g, ' '));
    }
  };
  repartir(etiquetas(producto, 'allergens_tags'), contiene);
  repartir(etiquetas(producto, 'traces_tags'), trazas);
  for (const alergeno of contiene) trazas.delete(alergeno);

  const hayDeclarados = contiene.size > 0 || trazas.size > 0 || otros.size > 0;
  const hayIngredientes =
    texto(producto, 'ingredients_text_es') !== '' ||
    texto(producto, 'ingredients_text') !== '' ||
    etiquetas(producto, 'states_tags').includes('en:ingredients-completed');

  return {
    estado: hayDeclarados ? 'declarados' : hayIngredientes ? 'ninguno-declarado' : 'sin-datos',
    contiene: [...contiene],
    trazas: [...trazas],
    otros: [...otros],
  };
}

function esLiquido(producto: Objeto): boolean {
  const unidades = [texto(producto, 'product_quantity_unit'), texto(producto, 'serving_quantity_unit')].map((u) => u.toLowerCase());
  if (unidades.some((unidad) => ['ml', 'cl', 'dl', 'l'].includes(unidad))) return true;
  if (unidades.some((unidad) => ['g', 'kg', 'mg'].includes(unidad))) return false;
  if (texto(producto, 'nutrition_data_per').toLowerCase() === '100ml') return true;
  return /\d\s*(ml|cl|dl|l|litros?)\b/i.test(texto(producto, 'quantity'));
}

interface Energia {
  kcal: number;
  deKilojulios: boolean;
}

function leerEnergia(nutrientes: Objeto): Energia | null {
  const kcal = numero(nutrientes, 'energy-kcal_100g');
  if (kcal !== null) return { kcal: redondear(kcal, 1), deKilojulios: false };
  const kj = numero(nutrientes, 'energy-kj_100g') ?? (texto(nutrientes, 'energy_unit').toLowerCase() === 'kcal' ? null : numero(nutrientes, 'energy_100g'));
  return kj === null ? null : { kcal: Math.round(kj / KJ_POR_KCAL), deKilojulios: true };
}

function tieneCifrasAproximadas(nutrientes: Objeto): boolean {
  return ['energy-kcal', 'energy-kj', 'energy', 'proteins', 'fat', 'carbohydrates'].some((clave) => texto(nutrientes, `${clave}_modifier`) !== '');
}

function leerRaciones(producto: Objeto, base: 'g' | 'ml'): Racion[] {
  const raciones: Racion[] = [{ nombre: `100 ${base}`, gramos: 100 }];
  const cantidad = numero(producto, 'serving_quantity');
  if (cantidad !== null && cantidad > 0 && cantidad <= GRAMOS_MAXIMOS_DE_RACION && cantidad !== 100) {
    const gramos = redondear(cantidad, 1);
    const descrita = texto(producto, 'serving_size');
    const detalle = descrita !== '' ? descrita : `${String(gramos).replace('.', ',')} ${base}`;
    raciones.push({ nombre: recortar(`1 ración (${detalle})`, LARGO_DE_LA_RACION), gramos });
  }
  return raciones;
}

/** Página del producto en Open Food Facts. */
export function fichaDeProducto(codigo: string): string {
  return `https://world.openfoodfacts.org/product/${encodeURIComponent(codigo)}`;
}

/**
 * Convierte la respuesta de `GET /api/v2/product/{código}` (ya leída como JSON).
 * `codigoPedido` es el código que se buscó, por si la respuesta no lo trae.
 */
export function convertirProducto(respuesta: unknown, codigoPedido?: string): ProductoEscaneado {
  if (!esObjeto(respuesta)) return { estado: 'respuesta-no-valida' };

  const producto = respuesta['product'];
  const encontrado = respuesta['status'] === 1 || respuesta['status'] === '1' || respuesta['status'] === 'success';
  if (!encontrado || producto === undefined || producto === null) {
    return 'status' in respuesta || 'status_verbose' in respuesta ? { estado: 'no-encontrado' } : { estado: 'respuesta-no-valida' };
  }
  if (!esObjeto(producto)) return { estado: 'respuesta-no-valida' };

  const codigo = normalizarCodigo(codigoPedido ?? (texto(producto, 'code') || texto(respuesta, 'code')));
  if (!codigo.ok) return { estado: 'respuesta-no-valida' };
  const codigoDeBarras = codigo.codigo;
  const ficha = fichaDeProducto(codigoDeBarras);
  const alergenos = leerAlergenos(producto);

  const nombreCompleto =
    texto(producto, 'product_name_es') || texto(producto, 'product_name') || texto(producto, 'generic_name_es') || texto(producto, 'generic_name');
  const nombre = nombreCompleto === '' ? undefined : recortar(nombreCompleto, LARGO_DEL_NOMBRE);
  const primeraMarca = (texto(producto, 'brands').split(',')[0] ?? '').trim();
  const marca = primeraMarca === '' ? undefined : recortar(primeraMarca, LARGO_DE_LA_MARCA);

  const nutrientes = esObjeto(producto['nutriments']) ? producto['nutriments'] : {};
  const energia = leerEnergia(nutrientes);
  const proteina = numero(nutrientes, 'proteins_100g');
  const grasa = numero(nutrientes, 'fat_100g');
  const carbohidratos = numero(nutrientes, 'carbohydrates_100g');
  const fibra = numero(nutrientes, 'fiber_100g');

  const faltan: DatoQueFalta[] = [];
  if (nombre === undefined) faltan.push('nombre');
  if (energia === null) faltan.push('kcal');
  if (proteina === null) faltan.push('proteina');
  if (grasa === null) faltan.push('grasa');
  if (carbohidratos === null) faltan.push('carbohidratos');

  const macros = [proteina, grasa, carbohidratos].filter((valor): valor is number => valor !== null);
  const cifrasImposibles =
    macros.some((valor) => valor < 0 || valor > 100) ||
    macros.reduce((suma, valor) => suma + valor, 0) > MACROS_MAXIMOS_POR_100 ||
    (energia !== null && (energia.kcal < 0 || energia.kcal > KCAL_MAXIMAS_POR_100));

  if (nombre === undefined || energia === null || proteina === null || grasa === null || carbohidratos === null || cifrasImposibles) {
    return {
      estado: 'incompleto',
      codigoDeBarras,
      ...(nombre === undefined ? {} : { nombre }),
      ...(marca === undefined ? {} : { marca }),
      faltan,
      cifrasImposibles,
      alergenos,
      ficha,
    };
  }

  const base = esLiquido(producto) ? 'ml' : 'g';
  const avisos: AvisoDeProducto[] = [];
  if (base === 'ml') avisos.push('por-100-ml');
  if (energia.deKilojulios) avisos.push('kcal-de-kilojulios');
  if (tieneCifrasAproximadas(nutrientes)) avisos.push('cifras-aproximadas');

  const por100g: CifrasPor100 = {
    kcal: energia.kcal,
    proteinaG: redondear(proteina, 2),
    grasaG: redondear(grasa, 2),
    carbohidratosG: redondear(carbohidratos, 2),
  };

  const alimento: AlimentoEscaneado = {
    origen: 'open-food-facts',
    nombre,
    ...(marca === undefined ? {} : { marca }),
    codigoDeBarras,
    por100g,
    // La fibra es opcional: una cifra imposible se descarta sin invalidar el resto.
    ...(fibra !== null && fibra >= 0 && fibra <= 100 ? { fibraG: redondear(fibra, 2) } : {}),
    raciones: leerRaciones(producto, base),
    ...(alergenos.estado === 'sin-datos' ? {} : { alergenos: [...alergenos.contiene, ...alergenos.trazas] }),
    aproximado: base === 'ml' || avisos.includes('cifras-aproximadas'),
  };

  return { estado: 'completo', alimento, base, alergenos, avisos, ficha };
}

/**
 * Lo que aporta una cantidad de un alimento escaneado: regla de tres sobre las cifras por
 * 100 g. Devuelve `null` si la cantidad no es válida (de más de 0 a 3000 g).
 * Las kcal se redondean a la unidad y los macros a una décima, como en una etiqueta.
 */
export function aporteDeRacion(alimento: Pick<AlimentoEscaneado, 'por100g' | 'fibraG'>, gramos: number): AporteDeRacion | null {
  if (!Number.isFinite(gramos) || gramos <= 0 || gramos > GRAMOS_MAXIMOS_COMIDOS) return null;
  const proporcion = gramos / 100;
  return {
    gramos,
    kcal: Math.round(alimento.por100g.kcal * proporcion),
    proteinaG: redondear(alimento.por100g.proteinaG * proporcion, 1),
    grasaG: redondear(alimento.por100g.grasaG * proporcion, 1),
    carbohidratosG: redondear(alimento.por100g.carbohidratosG * proporcion, 1),
    ...(alimento.fibraG === undefined ? {} : { fibraG: redondear(alimento.fibraG * proporcion, 1) }),
  };
}

/** Las kcal de una cantidad. Atajo de `aporteDeRacion`. */
export function kcalDeRacion(alimento: Pick<AlimentoEscaneado, 'por100g'>, gramos: number): number | null {
  return aporteDeRacion(alimento, gramos)?.kcal ?? null;
}
