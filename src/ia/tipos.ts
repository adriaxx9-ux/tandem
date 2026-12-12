/**
 * Tipos comunes de la capa de IA. Diseño y fuentes en docs/ia.md.
 *
 * Nada de esta carpeta se carga en el arranque de la app: las pantallas la importan con
 * `import()` cuando hace falta.
 */

export const PROVEEDORES = ['claude', 'gemini'] as const;
export type Proveedor = (typeof PROVEEDORES)[number];

export const EXPERTOS = ['nuria', 'tomas'] as const;
/** Nuria es la nutricionista y Tomás el entrenador (docs/diseno/04-voz-y-expertos.md). */
export type Experto = (typeof EXPERTOS)[number];

export const NOMBRE_DE_EXPERTO: Record<Experto, string> = { nuria: 'Nuria', tomas: 'Tomás' };

/** Formatos de imagen que aceptan los dos proveedores (docs/ia.md, apartado 2). */
export type MimeDeImagen = 'image/jpeg' | 'image/png' | 'image/webp';

export type Parte =
  | { tipo: 'texto'; texto: string }
  /** Imagen en base64, sin el prefijo `data:`. */
  | { tipo: 'imagen'; mime: MimeDeImagen; base64: string; anchoPx: number; altoPx: number };

export interface Mensaje {
  rol: 'usuario' | 'experto';
  partes: Parte[];
}

export interface BloqueDeSistema {
  texto: string;
  /** Marca el final de un tramo que no cambia entre peticiones, para que el proveedor lo guarde en caché. */
  cache?: boolean;
}

/**
 * Subconjunto de JSON Schema que admiten los dos proveedores para la salida estructurada.
 * Sin mínimos, máximos ni longitudes: esos límites los comprueba Zod al recibir la respuesta.
 */
export type EsquemaJson =
  | { type: 'string'; description?: string; enum?: readonly string[] }
  | { type: 'number' | 'integer' | 'boolean'; description?: string }
  | { type: 'array'; description?: string; items: EsquemaJson }
  | {
      type: 'object';
      description?: string;
      properties: Record<string, EsquemaJson>;
      required: readonly string[];
      additionalProperties: false;
    };

export type Esfuerzo = 'bajo' | 'medio' | 'alto';

export interface Peticion {
  modelo: string;
  sistema: BloqueDeSistema[];
  mensajes: Mensaje[];
  /** Tope de tokens de salida. Acota también el coste máximo de la petición. */
  maxTokensDeSalida: number;
  /** Si se indica, la respuesta es un JSON que cumple este esquema. */
  esquema?: EsquemaJson;
  esfuerzo?: Esfuerzo;
  senal?: AbortSignal;
}

/** Tokens que devuelve el proveedor. El coste se calcula con ellos, nunca a ojo. */
export interface UsoDeTokens {
  /** Entrada sin caché. */
  entrada: number;
  /** Entrada escrita en la caché del proveedor (más cara que la normal). */
  escrituraDeCache: number;
  /** Entrada leída de la caché (más barata). */
  lecturaDeCache: number;
  /** Salida, incluido el razonamiento interno del modelo si lo cobra. */
  salida: number;
}

export const USO_CERO: UsoDeTokens = Object.freeze({ entrada: 0, escrituraDeCache: 0, lecturaDeCache: 0, salida: 0 });

export interface Respuesta {
  texto: string;
  /** Solo si la petición llevaba esquema: el JSON ya leído (sin validar todavía con Zod). */
  json?: unknown;
  uso: UsoDeTokens;
  modelo: string;
}

export interface Conector {
  readonly proveedor: Proveedor;
  generar(peticion: Peticion): Promise<Respuesta>;
  /** Recuento exacto de la entrada antes de enviar, si el proveedor lo ofrece gratis. */
  contarTokens?(peticion: Peticion): Promise<number>;
}

/** `fetch` inyectable: en las pruebas se sustituye por uno falso. */
export type Buscar = (url: string, opciones: RequestInit) => Promise<Response>;
