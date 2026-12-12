/**
 * Errores tipados de la capa de IA. Las pantallas deciden el texto por el `tipo`; el
 * `detalle` es solo para depurar y nunca lleva la clave.
 */

import type { UsoDeTokens } from './tipos';

export type TipoDeError =
  /** No hay red o no se pudo llegar al proveedor. */
  | 'sin-conexion'
  /** El proveedor rechaza la clave: mal copiada, caducada, sin permiso o sin saldo. */
  | 'clave-no-valida'
  /** Demasiadas peticiones o cuota del proveedor agotada. */
  | 'limite'
  /** La respuesta no se puede leer o no cumple el formato pedido. */
  | 'respuesta-ilegible'
  /** El proveedor se negó a responder por sus normas de uso. */
  | 'rechazada'
  /** Fallo del proveedor (saturado, caído o sin responder a tiempo). */
  | 'servicio'
  /** La petición no es válida para el proveedor (modelo, tamaño, formato). Es un fallo de la app. */
  | 'peticion-no-valida'
  /** La canceló la propia app (el usuario salió de la pantalla). */
  | 'cancelada';

export class ErrorDeIA extends Error {
  readonly tipo: TipoDeError;
  /** Código corto del proveedor o de la app (`sin-saldo`, `tope-del-proveedor`, `tiempo-agotado`…). */
  readonly codigo: string | undefined;
  readonly estadoHttp: number | undefined;
  /** Segundos que el proveedor pide esperar antes de reintentar, si lo dice. */
  readonly reintentarEnS: number | undefined;

  /** Tokens que el proveedor ya ha cobrado aunque la respuesta no sirva (respuesta cortada, ilegible o rechazada). */
  readonly uso: UsoDeTokens | undefined;

  constructor(
    tipo: TipoDeError,
    opciones: { codigo?: string; estadoHttp?: number; reintentarEnS?: number; detalle?: string; uso?: UsoDeTokens } = {},
  ) {
    // El mensaje es siempre el tipo: así un `console.error(error)` no puede enseñar nada sensible.
    super(tipo);
    this.name = 'ErrorDeIA';
    this.tipo = tipo;
    this.codigo = opciones.codigo;
    this.estadoHttp = opciones.estadoHttp;
    this.reintentarEnS = opciones.reintentarEnS;
    this.detalle = opciones.detalle;
    this.uso = opciones.uso;
  }

  /** Texto del proveedor ya limpio de secretos y recortado. No se enseña al usuario. */
  readonly detalle: string | undefined;
}

export function esErrorDeIA(error: unknown): error is ErrorDeIA {
  return error instanceof ErrorDeIA;
}

const MAXIMO_DE_DETALLE = 200;

/**
 * Quita de un texto cualquier secreto conocido y lo recorta. Se aplica a todo texto que
 * venga del proveedor o de una excepción antes de guardarlo en un error.
 */
export function sinSecretos(texto: string, secretos: readonly string[]): string {
  let limpio = texto;
  for (const secreto of secretos) {
    if (secreto.length >= 4) limpio = limpio.split(secreto).join('[clave]');
  }
  return limpio.length > MAXIMO_DE_DETALLE ? `${limpio.slice(0, MAXIMO_DE_DETALLE)}…` : limpio;
}
