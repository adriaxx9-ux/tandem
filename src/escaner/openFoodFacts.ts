/**
 * Consulta de un producto en Open Food Facts por su código de barras. Necesita conexión.
 *
 * Condiciones de uso de su API (https://openfoodfacts.github.io/openfoodfacts-server/api/,
 * leídas el 11 de diciembre de 2026):
 * - Leer un producto no exige cuenta ni clave.
 * - Límite: 15 consultas de producto por minuto. Si las peticiones salen del aparato del
 *   usuario, el límite cuenta por usuario. Aquí se frena antes (12 por minuto) y no se repite
 *   una consulta ya hecha en la sesión.
 * - Piden identificar la app con un «User-Agent» propio, con el formato
 *   «Nombre/Versión (correo de contacto)». Se envía el nombre y la versión, SIN correo: la app
 *   no lleva datos personales en el código (regla 3 del proyecto). Su servidor admite esa
 *   cabecera desde un navegador (CORS comprobado el 11 de diciembre de 2026). Si el navegador
 *   no deja cambiarla, la ignora y la petición sale igual.
 * - Datos bajo licencia ODbL (base de datos) y Database Contents License (contenidos): hay que
 *   citar la fuente. Las fotos (CC BY-SA) no se piden ni se usan.
 *
 * En la petición solo viaja el código de barras: ni perfil, ni identificadores, ni cookies.
 */
import { convertirProducto } from './conversion';
import { normalizarCodigo } from './ean';
import type { ResultadoDeCodigo } from './ean';
import type { ProductoEscaneado } from './tipos';

export const SERVIDOR_DE_OPEN_FOOD_FACTS = 'https://world.openfoodfacts.org';

/** Texto de atribución que debe verse junto a cualquier dato que salga de aquí. */
export const ATRIBUCION_DE_OPEN_FOOD_FACTS = 'Datos de Open Food Facts, bajo licencia ODbL';

export const IDENTIFICACION_DE_LA_APP = 'Tandem/1.0 (app personal sin servidor)';

/** Solo los campos que se usan: respuesta más pequeña y nada que no haga falta. */
export const CAMPOS_PEDIDOS = [
  'code',
  'product_name',
  'product_name_es',
  'generic_name',
  'generic_name_es',
  'brands',
  'quantity',
  'product_quantity_unit',
  'serving_size',
  'serving_quantity',
  'serving_quantity_unit',
  'nutrition_data_per',
  'nutriments',
  'allergens_tags',
  'traces_tags',
  'ingredients_text',
  'ingredients_text_es',
  'states_tags',
] as const;

const CONSULTAS_POR_MINUTO = 12;
const ESPERA_MAXIMA_MS = 10_000;

export type ResultadoDeBusqueda =
  | ProductoEscaneado
  | { estado: 'codigo-no-valido'; motivo: Extract<ResultadoDeCodigo, { ok: false }>['motivo'] }
  /** Sin red, o el servidor no contesta a tiempo. */
  | { estado: 'sin-conexion' }
  /** Demasiadas consultas seguidas: hay que esperar un minuto. */
  | { estado: 'limite' }
  | { estado: 'error-del-servicio' };

export interface OpcionesDeBusqueda {
  /** Para las pruebas. Por defecto, el `fetch` del navegador. */
  fetch?: typeof fetch;
  /** Para las pruebas. Por defecto, `Date.now`. */
  ahora?: () => number;
  /** Para cancelar la consulta si el usuario cierra el escáner. */
  senal?: AbortSignal;
}

/** Dirección de la consulta de un código ya normalizado. */
export function urlDeProducto(codigo: string): string {
  return `${SERVIDOR_DE_OPEN_FOOD_FACTS}/api/v2/product/${encodeURIComponent(codigo)}?fields=${CAMPOS_PEDIDOS.join(',')}`;
}

const yaBuscados = new Map<string, ProductoEscaneado>();
let consultasRecientes: number[] = [];

/** Olvida lo consultado en esta sesión (para las pruebas y para «volver a intentarlo»). */
export function olvidarBusquedas(): void {
  yaBuscados.clear();
  consultasRecientes = [];
}

async function pedir(url: string, buscar: typeof fetch, senal: AbortSignal): Promise<Response> {
  const comunes: RequestInit = { method: 'GET', credentials: 'omit', referrerPolicy: 'no-referrer', signal: senal };
  try {
    return await buscar(url, { ...comunes, headers: { 'User-Agent': IDENTIFICACION_DE_LA_APP } });
  } catch (error) {
    if (senal.aborted) throw error;
    // Si lo que ha fallado es la cabecera propia (el navegador la consulta antes al servidor),
    // se repite sin ella: mejor una consulta anónima que ninguna.
    return buscar(url, comunes);
  }
}

/**
 * Busca un producto por su código de barras (leído o escrito a mano) y lo convierte.
 * Nunca lanza errores: todo lo que puede pasar está en `ResultadoDeBusqueda`.
 */
export async function buscarProducto(codigoLeido: string, opciones: OpcionesDeBusqueda = {}): Promise<ResultadoDeBusqueda> {
  const codigo = normalizarCodigo(codigoLeido);
  if (!codigo.ok) return { estado: 'codigo-no-valido', motivo: codigo.motivo };

  const guardado = yaBuscados.get(codigo.codigo);
  if (guardado) return guardado;

  if (typeof navigator !== 'undefined' && navigator.onLine === false) return { estado: 'sin-conexion' };

  const ahora = (opciones.ahora ?? Date.now)();
  consultasRecientes = consultasRecientes.filter((momento) => ahora - momento < 60_000);
  if (consultasRecientes.length >= CONSULTAS_POR_MINUTO) return { estado: 'limite' };
  consultasRecientes.push(ahora);

  const control = new AbortController();
  const cancelar = () => control.abort();
  opciones.senal?.addEventListener('abort', cancelar, { once: true });
  const espera = setTimeout(cancelar, ESPERA_MAXIMA_MS);

  try {
    const respuesta = await pedir(urlDeProducto(codigo.codigo), opciones.fetch ?? fetch, control.signal);
    if (respuesta.status === 429) return { estado: 'limite' };
    if (respuesta.status >= 500) return { estado: 'error-del-servicio' };

    let cuerpo: unknown;
    try {
      cuerpo = await respuesta.json();
    } catch {
      return respuesta.status === 404 ? { estado: 'no-encontrado' } : { estado: 'respuesta-no-valida' };
    }
    const producto = convertirProducto(cuerpo, codigo.codigo);
    if (producto.estado !== 'respuesta-no-valida') yaBuscados.set(codigo.codigo, producto);
    return producto;
  } catch {
    return { estado: 'sin-conexion' };
  } finally {
    clearTimeout(espera);
    opciones.senal?.removeEventListener('abort', cancelar);
  }
}
