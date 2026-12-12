/**
 * Conector de Claude (API de mensajes de Anthropic), llamado directamente desde el
 * navegador con la clave del usuario. Formato, cabeceras y errores: docs/ia.md, apartado 2.
 *
 * No se usa el SDK oficial porque el proyecto no puede añadir paquetes: es HTTP directo,
 * siguiendo la documentación oficial al pie de la letra.
 */
import { z } from 'zod';
import { ErrorDeIA } from '../errores';
import type { Conector, Esfuerzo, Mensaje, Peticion, Respuesta, UsoDeTokens } from '../tipos';
import { datosDelFallo, enviarJson, leerJsonDelModelo, leerRuta, textoDe, type FalloHttp, type OpcionesDeConector } from './comun';

export const URL_DE_CLAUDE = 'https://api.anthropic.com/v1/messages';
export const URL_DE_RECUENTO_DE_CLAUDE = 'https://api.anthropic.com/v1/messages/count_tokens';
/** Versión de la API que usan los ejemplos de la documentación oficial. */
export const VERSION_DE_LA_API_DE_CLAUDE = '2026-10-21';

const ESFUERZO: Record<Esfuerzo, string> = { bajo: 'low', medio: 'medium', alto: 'high' };

function cabeceras(clave: string): Record<string, string> {
  return {
    'x-api-key': clave,
    'anthropic-version': VERSION_DE_LA_API_DE_CLAUDE,
    // Sin esta cabecera la API no acepta llamadas hechas desde un navegador.
    'anthropic-dangerous-direct-browser-access': 'true',
  };
}

function contenido(mensaje: Mensaje): unknown[] {
  // Las imágenes van antes que el texto, como recomienda la guía de visión.
  const imagenes = mensaje.partes.filter((p) => p.tipo === 'imagen');
  const textos = mensaje.partes.filter((p) => p.tipo === 'texto');
  return [
    ...imagenes.map((p) => ({ type: 'image', source: { type: 'base64', media_type: p.mime, data: p.base64 } })),
    ...textos.map((p) => ({ type: 'text', text: p.texto })),
  ];
}

function cuerpoBase(peticion: Peticion): Record<string, unknown> {
  const sistema = peticion.sistema
    .filter((b) => b.texto.trim() !== '')
    .map((b) => ({ type: 'text', text: b.texto, ...(b.cache ? { cache_control: { type: 'ephemeral' } } : {}) }));
  return {
    model: peticion.modelo,
    ...(sistema.length > 0 ? { system: sistema } : {}),
    messages: peticion.mensajes.map((m) => ({ role: m.rol === 'usuario' ? 'user' : 'assistant', content: contenido(m) })),
  };
}

/** Cuerpo de la petición tal como lo pide la API. Exportado para probarlo sin red. */
export function cuerpoParaClaude(peticion: Peticion): Record<string, unknown> {
  const salida: Record<string, unknown> = {};
  if (peticion.esfuerzo !== undefined) salida['effort'] = ESFUERZO[peticion.esfuerzo];
  if (peticion.esquema !== undefined) salida['format'] = { type: 'json_schema', schema: peticion.esquema };
  return {
    ...cuerpoBase(peticion),
    max_tokens: peticion.maxTokensDeSalida,
    ...(Object.keys(salida).length > 0 ? { output_config: salida } : {}),
  };
}

function interpretarFallo(clave: string): (fallo: FalloHttp) => ErrorDeIA {
  return (fallo) => {
    const mensaje = textoDe(leerRuta(fallo.cuerpo, 'error', 'message'));
    const datos = datosDelFallo(fallo, mensaje, clave);
    const codigoDelProveedor = textoDe(leerRuta(fallo.cuerpo, 'error', 'details', 'error_code'));
    switch (fallo.estado) {
      case 401:
        // La cuenta bloquea las llamadas hechas desde un navegador (retención cero de datos, cifrado
        // propio…). Llega como 401 aunque la clave sea buena: no hay que decirle que la revise.
        if ((mensaje ?? '').startsWith('CORS requests are not allowed')) return new ErrorDeIA('clave-no-valida', { ...datos, codigo: 'navegador-bloqueado' });
        return new ErrorDeIA('clave-no-valida', datos);
      case 402:
        return new ErrorDeIA('clave-no-valida', { ...datos, codigo: 'sin-saldo' });
      case 403:
        return new ErrorDeIA('clave-no-valida', { ...datos, codigo: 'sin-permiso' });
      case 429:
        // El tope de gasto del proveedor también llega como 429, con su propio código.
        return new ErrorDeIA('limite', codigoDelProveedor === 'enforced_spend_limit_reached' ? { ...datos, codigo: 'tope-del-proveedor' } : datos);
      case 404:
        return new ErrorDeIA('peticion-no-valida', { ...datos, codigo: 'modelo-no-disponible' });
      case 413:
        return new ErrorDeIA('peticion-no-valida', { ...datos, codigo: 'demasiado-grande' });
      default:
        return new ErrorDeIA(fallo.estado >= 500 ? 'servicio' : 'peticion-no-valida', datos);
    }
  };
}

const numero = z.number().nonnegative();
const esquemaDeRespuesta = z.object({
  model: z.string(),
  stop_reason: z.string().nullable(),
  content: z.array(z.object({ type: z.string(), text: z.string().optional() })),
  usage: z.object({
    input_tokens: numero,
    output_tokens: numero,
    cache_creation_input_tokens: numero.nullable().optional(),
    cache_read_input_tokens: numero.nullable().optional(),
  }),
});

export function crearConectorDeClaude(opciones: OpcionesDeConector): Conector {
  const interpretar = interpretarFallo(opciones.clave);
  return {
    proveedor: 'claude',

    async generar(peticion: Peticion): Promise<Respuesta> {
      const json = await enviarJson(URL_DE_CLAUDE, cabeceras(opciones.clave), cuerpoParaClaude(peticion), opciones, interpretar, peticion.senal);
      const leida = esquemaDeRespuesta.safeParse(json);
      if (!leida.success) throw new ErrorDeIA('respuesta-ilegible', { codigo: 'forma-inesperada' });
      const { model, stop_reason, content, usage } = leida.data;
      const uso: UsoDeTokens = {
        entrada: usage.input_tokens,
        escrituraDeCache: usage.cache_creation_input_tokens ?? 0,
        lecturaDeCache: usage.cache_read_input_tokens ?? 0,
        // Incluye el razonamiento interno: es el total que se cobra.
        salida: usage.output_tokens,
      };
      if (stop_reason === 'refusal') throw new ErrorDeIA('rechazada', { uso });
      // La respuesta puede empezar por bloques de razonamiento: solo se leen los de texto.
      const texto = content
        .filter((bloque) => bloque.type === 'text')
        .map((bloque) => bloque.text ?? '')
        .join('');
      if (peticion.esquema === undefined) {
        if (texto.trim() === '') throw new ErrorDeIA('respuesta-ilegible', { codigo: 'vacia', uso });
        return { texto, uso, modelo: model };
      }
      if (stop_reason === 'max_tokens' || stop_reason === 'model_context_window_exceeded') {
        throw new ErrorDeIA('respuesta-ilegible', { codigo: 'cortada', uso });
      }
      return { texto, json: leerJsonDelModelo(texto, uso), uso, modelo: model };
    },

    async contarTokens(peticion: Peticion): Promise<number> {
      const json = await enviarJson(URL_DE_RECUENTO_DE_CLAUDE, cabeceras(opciones.clave), cuerpoBase(peticion), opciones, interpretar, peticion.senal);
      const tokens = leerRuta(json, 'input_tokens');
      if (typeof tokens !== 'number' || !Number.isFinite(tokens) || tokens < 0) {
        throw new ErrorDeIA('respuesta-ilegible', { codigo: 'forma-inesperada' });
      }
      return tokens;
    },
  };
}
