/**
 * Apoyo para las pruebas de la capa de IA: red simulada y respuestas de los proveedores con
 * la forma que documenta cada API. En este proyecto no hay clave: nada sale a Internet.
 */
import { AJUSTE, ajustesEnMemoria, type AlmacenDeAjustes, type ValorDeAjuste } from '../ajustes';
import type { EntornoDeChat } from '../expertos/chat';
import { almacenEnMemoria, type AlmacenDeIA } from '../expertos/memoria';
import type { Buscar, Proveedor } from '../tipos';

/** Clave inventada para las pruebas. No es de ningún proveedor. */
export const CLAVE_DE_PRUEBA = 'clave-inventada-para-pruebas-0123456789';

export interface Llamada {
  url: string;
  cabeceras: Record<string, string>;
  /** El cuerpo enviado, ya leído como JSON. */
  cuerpo: Record<string, unknown>;
}

export function respuestaHttp(estado: number, cuerpo: unknown, cabeceras: Record<string, string> = {}): Response {
  const texto = typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo);
  return new Response(texto, { status: estado, headers: cabeceras });
}

/**
 * `fetch` falso: devuelve por orden lo que se le da (una respuesta, o un error que lanzar).
 * Si se piden más respuestas de las previstas, la prueba falla.
 */
export function redSimulada(guion: readonly (Response | Error | (() => Response))[]): { buscar: Buscar; llamadas: Llamada[] } {
  const llamadas: Llamada[] = [];
  let turno = 0;
  const buscar: Buscar = async (url, opciones) => {
    llamadas.push({
      url,
      cabeceras: { ...(opciones.headers as Record<string, string>) },
      cuerpo: JSON.parse(String(opciones.body)) as Record<string, unknown>,
    });
    const paso = guion[turno++];
    if (paso === undefined) throw new Error('La prueba ha hecho más llamadas de las previstas');
    if (paso instanceof Error) throw paso;
    return typeof paso === 'function' ? paso() : paso;
  };
  return { buscar, llamadas };
}

export interface UsoSimulado {
  entrada?: number;
  salida?: number;
  escrituraDeCache?: number;
  lecturaDeCache?: number;
}

/** Cuerpo de una respuesta correcta de la API de mensajes de Claude. `contenido`: texto, o un objeto que se envía como JSON. */
export function cuerpoDeClaude(contenido: unknown, uso: UsoSimulado = {}, extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'msg_prueba',
    type: 'message',
    role: 'assistant',
    model: 'claude-haiku-5-5',
    stop_reason: 'end_turn',
    content: [{ type: 'text', text: typeof contenido === 'string' ? contenido : JSON.stringify(contenido) }],
    usage: {
      input_tokens: uso.entrada ?? 1000,
      output_tokens: uso.salida ?? 200,
      cache_creation_input_tokens: uso.escrituraDeCache ?? 0,
      cache_read_input_tokens: uso.lecturaDeCache ?? 0,
    },
    ...extra,
  };
}

export function deClaude(contenido: unknown, uso: UsoSimulado = {}, extra: Record<string, unknown> = {}): Response {
  return respuestaHttp(200, cuerpoDeClaude(contenido, uso, extra));
}

/** Cuerpo de una respuesta correcta de la API de interacciones de Gemini. */
export function cuerpoDeGemini(contenido: unknown, uso: UsoSimulado & { razonamiento?: number } = {}, extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'interaccion_prueba',
    status: 'completed',
    model: 'gemini-3.5-flash-lite',
    steps: [{ type: 'model_output', content: [{ type: 'text', text: typeof contenido === 'string' ? contenido : JSON.stringify(contenido) }] }],
    usage: {
      total_input_tokens: uso.entrada ?? 1000,
      total_output_tokens: uso.salida ?? 200,
      total_thought_tokens: uso.razonamiento ?? 0,
    },
    ...extra,
  };
}

export function deGemini(contenido: unknown, uso: UsoSimulado & { razonamiento?: number } = {}, extra: Record<string, unknown> = {}): Response {
  return respuestaHttp(200, cuerpoDeGemini(contenido, uso, extra));
}

export function errorDeClaude(estado: number, tipo: string, mensaje: string, detalles?: Record<string, unknown>, cabeceras: Record<string, string> = {}): Response {
  return respuestaHttp(estado, { type: 'error', error: { type: tipo, message: mensaje, ...(detalles !== undefined ? { details: detalles } : {}) }, request_id: 'req_prueba' }, cabeceras);
}

export function errorDeGemini(estado: number, codigo: string, mensaje: string, cabeceras: Record<string, string> = {}): Response {
  return respuestaHttp(estado, { error: { code: codigo, message: mensaje } }, cabeceras);
}

export const HOY = '2026-12-09';

export interface EntornoDePrueba {
  entorno: EntornoDeChat;
  ajustes: AlmacenDeAjustes & { datos: Map<string, ValorDeAjuste> };
  almacen: AlmacenDeIA;
  llamadas: Llamada[];
}

/** Entorno completo con clave, tope y red simulada. */
export function entornoDePrueba(
  guion: readonly (Response | Error | (() => Response))[] = [],
  opciones: { proveedor?: Proveedor; topeEur?: number | null; sinClave?: boolean; conexion?: boolean; ajustes?: Record<string, ValorDeAjuste> } = {},
): EntornoDePrueba {
  const proveedor = opciones.proveedor ?? 'claude';
  const ajustes = ajustesEnMemoria({
    [AJUSTE.proveedor]: proveedor,
    ...(opciones.sinClave ? {} : { [AJUSTE.clave(proveedor)]: CLAVE_DE_PRUEBA }),
    ...(opciones.topeEur === null ? {} : { [AJUSTE.topeEur]: opciones.topeEur ?? 5 }),
    ...opciones.ajustes,
  });
  const { buscar, llamadas } = redSimulada(guion);
  const almacen = almacenEnMemoria();
  let reloj = 0;
  const entorno: EntornoDeChat = {
    ajustes,
    hoy: HOY,
    hayConexion: () => opciones.conexion ?? true,
    buscar,
    esperar: async () => undefined,
    almacen,
    ahora: () => `${HOY}T10:00:${String(reloj++ % 60).padStart(2, '0')}Z`,
  };
  return { entorno, ajustes, almacen, llamadas };
}

/** Todo lo que hay guardado en los ajustes, como texto: para comprobar que algo no está. */
export function volcado(ajustes: { datos: Map<string, ValorDeAjuste> }, sinSecretos = false): string {
  return JSON.stringify([...ajustes.datos.entries()].filter(([clave]) => !sinSecretos || !clave.startsWith('secreto.')));
}
