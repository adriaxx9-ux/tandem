/**
 * Lo que comparten los dos conectores: la llamada HTTP con tiempo máximo, un único
 * reintento prudente y la traducción de fallos de red a errores tipados.
 */
import { ErrorDeIA, sinSecretos } from '../errores';
import type { Buscar, UsoDeTokens } from '../tipos';

export interface OpcionesDeConector {
  /** Clave del usuario. Solo viaja en la cabecera de autenticación; nunca en la URL ni en un error. */
  clave: string;
  /** `fetch` a usar. Por defecto, el del navegador. */
  buscar?: Buscar;
  /** Espera entre reintentos. Inyectable para que las pruebas no esperen de verdad. */
  esperar?: (ms: number) => Promise<void>;
  tiempoMaximoMs?: number;
}

/** Una respuesta larga del modelo puede tardar; pasado este tiempo se da por perdida. */
export const TIEMPO_MAXIMO_MS = 90_000;
/** Un solo reintento: en una app personal es mejor decir pronto que no se pudo. */
export const INTENTOS = 2;
/** Si el proveedor pide esperar más que esto, no se reintenta: se avisa al usuario. */
export const ESPERA_MAXIMA_S = 8;
const ESPERA_POR_DEFECTO_S = 1;

export interface FalloHttp {
  estado: number;
  /** Cuerpo ya leído como JSON, o `undefined` si no era JSON. */
  cuerpo: unknown;
  cabeceras: Headers;
}

function segundosDeEspera(cabeceras: Headers): number | undefined {
  const cabecera = cabeceras.get('retry-after');
  if (cabecera === null || cabecera.trim() === '') return undefined;
  // Solo se entiende el formato en segundos; una fecha se trata como «no se sabe».
  const valor = Number(cabecera);
  return Number.isFinite(valor) && valor >= 0 ? valor : undefined;
}

function sePuedeReintentar(error: ErrorDeIA, cabeceras: Headers): boolean {
  if (cabeceras.get('x-should-retry') === 'false') return false;
  if (error.tipo === 'servicio') return true;
  // Un límite por minuto se puede reintentar; una cuota o un tope agotados, no.
  return error.tipo === 'limite' && error.codigo === undefined;
}

/**
 * Envía un JSON por POST y devuelve el JSON de la respuesta. `interpretar` convierte un
 * fallo HTTP del proveedor en un error tipado.
 */
export async function enviarJson(
  url: string,
  cabeceras: Record<string, string>,
  cuerpo: unknown,
  opciones: OpcionesDeConector,
  interpretar: (fallo: FalloHttp) => ErrorDeIA,
  senal?: AbortSignal,
): Promise<unknown> {
  const buscar: Buscar = opciones.buscar ?? ((u, o) => fetch(u, o));
  const esperar = opciones.esperar ?? ((ms: number) => new Promise<void>((resolver) => setTimeout(resolver, ms)));
  const secretos = [opciones.clave];

  for (let intento = 1; ; intento++) {
    const control = new AbortController();
    let agotado = false;
    const reloj = setTimeout(() => {
      agotado = true;
      control.abort();
    }, opciones.tiempoMaximoMs ?? TIEMPO_MAXIMO_MS);
    const alCancelar = (): void => control.abort();
    if (senal?.aborted) control.abort();
    senal?.addEventListener('abort', alCancelar);

    let respuesta: Response;
    let texto: string;
    try {
      respuesta = await buscar(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...cabeceras },
        body: JSON.stringify(cuerpo),
        signal: control.signal,
      });
      texto = await respuesta.text();
    } catch (causa) {
      if (senal?.aborted) throw new ErrorDeIA('cancelada');
      if (agotado) throw new ErrorDeIA('servicio', { codigo: 'tiempo-agotado' });
      // `fetch` falla así cuando no hay red o el navegador bloquea la llamada.
      const detalle = causa instanceof Error ? sinSecretos(causa.message, secretos) : undefined;
      throw new ErrorDeIA('sin-conexion', detalle === undefined ? {} : { detalle });
    } finally {
      clearTimeout(reloj);
      senal?.removeEventListener('abort', alCancelar);
    }

    let json: unknown;
    try {
      json = texto === '' ? undefined : JSON.parse(texto);
    } catch {
      json = undefined;
    }

    if (respuesta.ok) {
      if (json === undefined) throw new ErrorDeIA('respuesta-ilegible', { estadoHttp: respuesta.status, codigo: 'no-es-json' });
      return json;
    }

    const error = interpretar({ estado: respuesta.status, cuerpo: json, cabeceras: respuesta.headers });
    const espera = segundosDeEspera(respuesta.headers) ?? ESPERA_POR_DEFECTO_S;
    if (intento < INTENTOS && sePuedeReintentar(error, respuesta.headers) && espera <= ESPERA_MAXIMA_S) {
      await esperar(espera * 1000);
      continue;
    }
    throw error;
  }
}

/** Lee `objeto.a.b.c` sin fiarse de la forma: devuelve `undefined` si algo no existe. */
export function leerRuta(objeto: unknown, ...ruta: string[]): unknown {
  let actual = objeto;
  for (const clave of ruta) {
    if (typeof actual !== 'object' || actual === null) return undefined;
    actual = (actual as Record<string, unknown>)[clave];
  }
  return actual;
}

export function textoDe(valor: unknown): string | undefined {
  return typeof valor === 'string' ? valor : undefined;
}

/** Datos comunes para construir un error a partir de un fallo HTTP. */
export function datosDelFallo(fallo: FalloHttp, mensaje: string | undefined, clave: string): { estadoHttp: number; detalle?: string; reintentarEnS?: number } {
  const espera = segundosDeEspera(fallo.cabeceras);
  return {
    estadoHttp: fallo.estado,
    ...(mensaje !== undefined ? { detalle: sinSecretos(mensaje, [clave]) } : {}),
    ...(espera !== undefined ? { reintentarEnS: espera } : {}),
  };
}

/** Lee como JSON el texto de una respuesta estructurada. Lanza `respuesta-ilegible` si no lo es. */
export function leerJsonDelModelo(texto: string, uso: UsoDeTokens): unknown {
  try {
    return JSON.parse(texto);
  } catch {
    throw new ErrorDeIA('respuesta-ilegible', { codigo: 'json-mal-formado', uso });
  }
}
