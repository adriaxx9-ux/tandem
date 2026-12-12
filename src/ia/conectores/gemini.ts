/**
 * Conector de Gemini (API de interacciones de Google), llamado directamente desde el
 * navegador con la clave del usuario. Formato y errores: docs/ia.md, apartado 2.
 *
 * Se pide siempre `store: false`: Google no guarda la conversación y el historial lo manda
 * la app en cada petición.
 */
import { z } from 'zod';
import { ErrorDeIA } from '../errores';
import type { Conector, Mensaje, Peticion, Respuesta, UsoDeTokens } from '../tipos';
import { datosDelFallo, enviarJson, leerJsonDelModelo, leerRuta, textoDe, type FalloHttp, type OpcionesDeConector } from './comun';

export const URL_DE_GEMINI = 'https://generativelanguage.googleapis.com/v1beta/interactions';
/** Revisión de la API que usan los ejemplos de la documentación oficial. */
export const REVISION_DE_LA_API_DE_GEMINI = '2026-05-20';

/** Códigos con los que Gemini dice que ha bloqueado la respuesta por sus normas. */
const CODIGOS_DE_BLOQUEO = new Set([
  'safety',
  'recitation',
  'language',
  'prohibited_content',
  'spii',
  'blocklist',
  'content_blocked',
]);

function contenido(mensaje: Mensaje): unknown[] {
  return mensaje.partes.map((p) =>
    p.tipo === 'texto' ? { type: 'text', text: p.texto } : { type: 'image', data: p.base64, mime_type: p.mime },
  );
}

/** Cuerpo de la petición tal como lo pide la API. Exportado para probarlo sin red. */
export function cuerpoParaGemini(peticion: Peticion): Record<string, unknown> {
  const sistema = peticion.sistema
    .map((b) => b.texto.trim())
    .filter((t) => t !== '')
    .join('\n\n');
  return {
    model: peticion.modelo,
    store: false,
    ...(sistema !== '' ? { system_instruction: sistema } : {}),
    input: peticion.mensajes.map((m) => ({ type: m.rol === 'usuario' ? 'user_input' : 'model_output', content: contenido(m) })),
    generation_config: { max_output_tokens: peticion.maxTokensDeSalida },
    ...(peticion.esquema !== undefined
      ? { response_format: { type: 'text', mime_type: 'application/json', schema: peticion.esquema } }
      : {}),
  };
}

function interpretarFallo(clave: string): (fallo: FalloHttp) => ErrorDeIA {
  return (fallo) => {
    const datos = datosDelFallo(fallo, textoDe(leerRuta(fallo.cuerpo, 'error', 'message')), clave);
    const codigo = textoDe(leerRuta(fallo.cuerpo, 'error', 'code'));
    if (codigo !== undefined && CODIGOS_DE_BLOQUEO.has(codigo)) return new ErrorDeIA('rechazada', datos);
    switch (fallo.estado) {
      case 401:
        return new ErrorDeIA('clave-no-valida', datos);
      case 402:
        return new ErrorDeIA('clave-no-valida', { ...datos, codigo: 'sin-saldo' });
      case 403:
        return new ErrorDeIA('clave-no-valida', { ...datos, codigo: 'sin-permiso' });
      case 429:
        // La cuota diaria no se arregla esperando unos segundos: no se reintenta.
        return new ErrorDeIA('limite', codigo === 'quota_exceeded' ? { ...datos, codigo: 'cuota-diaria' } : datos);
      case 404:
        return new ErrorDeIA('peticion-no-valida', { ...datos, codigo: 'modelo-no-disponible' });
      default:
        return new ErrorDeIA(fallo.estado >= 500 ? 'servicio' : 'peticion-no-valida', datos);
    }
  };
}

const numero = z.number().nonnegative();
const esquemaDeRespuesta = z.object({
  status: z.string().optional(),
  model: z.string().optional(),
  steps: z.array(z.object({ type: z.string(), content: z.array(z.object({ type: z.string(), text: z.string().optional() })).optional() })).optional(),
  usage: z
    .object({
      total_input_tokens: numero.optional(),
      total_output_tokens: numero.optional(),
      total_thought_tokens: numero.optional(),
    })
    .optional(),
  error: z.object({ code: z.string().optional() }).optional(),
});

export function crearConectorDeGemini(opciones: OpcionesDeConector): Conector {
  const interpretar = interpretarFallo(opciones.clave);
  return {
    proveedor: 'gemini',

    async generar(peticion: Peticion): Promise<Respuesta> {
      const json = await enviarJson(
        URL_DE_GEMINI,
        // La clave va en una cabecera, nunca en la dirección.
        { 'x-goog-api-key': opciones.clave, 'Api-Revision': REVISION_DE_LA_API_DE_GEMINI },
        cuerpoParaGemini(peticion),
        opciones,
        interpretar,
        peticion.senal,
      );
      const leida = esquemaDeRespuesta.safeParse(json);
      if (!leida.success) throw new ErrorDeIA('respuesta-ilegible', { codigo: 'forma-inesperada' });
      const { status, model, steps, usage, error } = leida.data;
      const uso: UsoDeTokens = {
        entrada: usage?.total_input_tokens ?? 0,
        escrituraDeCache: 0,
        lecturaDeCache: 0,
        // Gemini cobra el razonamiento al precio de la salida y lo cuenta aparte.
        salida: (usage?.total_output_tokens ?? 0) + (usage?.total_thought_tokens ?? 0),
      };
      if (error?.code !== undefined && CODIGOS_DE_BLOQUEO.has(error.code)) throw new ErrorDeIA('rechazada', { uso });
      if (status === 'failed' || status === 'cancelled') throw new ErrorDeIA('servicio', { codigo: 'interaccion-fallida', uso });
      const texto = (steps ?? [])
        .filter((paso) => paso.type === 'model_output')
        .flatMap((paso) => paso.content ?? [])
        .filter((parte) => parte.type === 'text')
        .map((parte) => parte.text ?? '')
        .join('');
      if (texto.trim() === '') throw new ErrorDeIA('respuesta-ilegible', { codigo: 'vacia', uso });
      const modelo = model ?? peticion.modelo;
      if (peticion.esquema === undefined) return { texto, uso, modelo };
      if (status === 'incomplete') throw new ErrorDeIA('respuesta-ilegible', { codigo: 'cortada', uso });
      return { texto, json: leerJsonDelModelo(texto, uso), uso, modelo };
    },
  };
}
