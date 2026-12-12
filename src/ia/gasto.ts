/**
 * Control de gasto: coste de cada petición calculado por código a partir de los tokens que
 * devuelve el proveedor, contador mensual, tope fijado por el usuario, aviso al 80 % y
 * estimación previa. Al llegar al tope no se llama a la IA.
 *
 * El contador es una estimación propia: la factura la emite el proveedor (y puede llevar
 * impuestos). Detalle y fuentes en docs/ia.md, apartado 4.
 */
import { z } from 'zod';
import { AJUSTE, type AlmacenDeAjustes } from './ajustes';
import { PRECIOS, type Tarifa } from './modelos';
import type { Peticion, Proveedor, UsoDeTokens } from './tipos';

const POR_MILLON = 1_000_000;

/** A partir de esta fracción del tope se avisa. */
export const FRACCION_DE_AVISO = 0.8;
/** Tope máximo que se deja fijar: evita un cero de más al teclear. Criterio propio. */
export const TOPE_MAXIMO_EUR = 200;

/**
 * Euros por dólar que se usan si el usuario no indica otro valor. Se cuenta 1 a 1 a
 * propósito: no hay servidor que dé el cambio del día y así el contador no depende de un
 * dato que caduca. Se puede corregir en Ajustes.
 */
export const EUR_POR_USD_POR_DEFECTO = 1;
const EUR_POR_USD_MIN = 0.5;
const EUR_POR_USD_MAX = 2;

/**
 * Caracteres por token al estimar un texto antes de enviarlo. Criterio propio y prudente
 * (cuenta de más): el recuento real llega con la respuesta y es el que se cobra.
 */
export const CARACTERES_POR_TOKEN = 2.5;
/** Tokens fijos que se suman a la estimación por el formato de la petición. Criterio propio. */
const TOKENS_FIJOS_POR_PETICION = 300;
/** Salida que se supone en una respuesta normal al dar el coste esperado. Criterio propio. */
export const SALIDA_ESPERADA_TOKENS = 500;

/** Mes de una fecha AAAA-MM-DD, como AAAA-MM. */
export function mesDe(fecha: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) throw new RangeError('Fecha no válida');
  return fecha.slice(0, 7);
}

/** Primer día del mes siguiente: cuando el contador vuelve a cero. */
export function fechaDeReinicio(fecha: string): string {
  const [anio, mes] = mesDe(fecha).split('-').map(Number) as [number, number];
  const siguiente = mes === 12 ? { a: anio + 1, m: 1 } : { a: anio, m: mes + 1 };
  return `${siguiente.a}-${String(siguiente.m).padStart(2, '0')}-01`;
}

function tarifaDe(modelo: string, tokensDeEntrada: number): Tarifa {
  const precio = PRECIOS[modelo];
  // Sin precio conocido no se puede contar el gasto, así que tampoco se llama.
  if (precio === undefined) throw new RangeError(`Modelo sin precio: ${modelo}`);
  const largo = precio.tramoLargo;
  return largo !== undefined && tokensDeEntrada > largo.desdeTokensDeEntrada ? largo.tarifa : precio.tarifa;
}

/** Coste en dólares de una petición ya hecha, con los tokens que devolvió el proveedor. */
export function costeEnUsd(modelo: string, uso: UsoDeTokens): number {
  const entradaTotal = uso.entrada + uso.escrituraDeCache + uso.lecturaDeCache;
  const tarifa = tarifaDe(modelo, entradaTotal);
  return (
    (uso.entrada * tarifa.entrada +
      uso.escrituraDeCache * tarifa.escrituraDeCache +
      uso.lecturaDeCache * tarifa.lecturaDeCache +
      uso.salida * tarifa.salida) /
    POR_MILLON
  );
}

export function estimarTokensDeTexto(texto: string): number {
  return Math.ceil(texto.length / CARACTERES_POR_TOKEN);
}

/**
 * Tokens que cuesta una imagen según la documentación de cada proveedor (docs/ia.md, 2):
 * Claude, un token por cada bloque de 28 × 28 píxeles; Gemini, 258 por imagen pequeña o por
 * cada tesela de 768 × 768.
 */
export function tokensDeImagen(proveedor: Proveedor, anchoPx: number, altoPx: number): number {
  if (!(anchoPx > 0) || !(altoPx > 0)) throw new RangeError('Tamaño de imagen no válido');
  if (proveedor === 'claude') return Math.ceil(anchoPx / 28) * Math.ceil(altoPx / 28);
  if (anchoPx <= 384 && altoPx <= 384) return 258;
  return Math.ceil(anchoPx / 768) * Math.ceil(altoPx / 768) * 258;
}

export interface EstimacionDeCoste {
  tokensDeEntrada: number;
  /** Con una respuesta de tamaño normal. */
  esperadoEur: number;
  /** Con la respuesta más larga que se permite: nunca costará más que esto. */
  maximoEur: number;
}

/** Tokens de entrada estimados de una petición. Si se conoce el recuento exacto, se usa ese. */
export function estimarTokensDeEntrada(peticion: Peticion, proveedor: Proveedor): number {
  let tokens = TOKENS_FIJOS_POR_PETICION;
  for (const bloque of peticion.sistema) tokens += estimarTokensDeTexto(bloque.texto);
  for (const mensaje of peticion.mensajes) {
    for (const parte of mensaje.partes) {
      tokens += parte.tipo === 'texto' ? estimarTokensDeTexto(parte.texto) : tokensDeImagen(proveedor, parte.anchoPx, parte.altoPx);
    }
  }
  if (peticion.esquema !== undefined) tokens += estimarTokensDeTexto(JSON.stringify(peticion.esquema));
  return tokens;
}

export interface OpcionesDeCambio {
  eurPorUsd: number;
  /** Nivel gratuito de Gemini declarado por el usuario: sus peticiones cuentan 0 €. */
  geminiGratuito: boolean;
}

function aEuros(modelo: string, usd: number, cambio: OpcionesDeCambio): number {
  if (cambio.geminiGratuito && PRECIOS[modelo]?.proveedor === 'gemini') return 0;
  return usd * cambio.eurPorUsd;
}

/**
 * Coste previsto de una petición antes de enviarla. Para el máximo se supone que toda la
 * entrada paga la tarifa más cara (la de escritura en caché) y que la salida llega al tope.
 */
export function estimarCoste(
  peticion: Peticion,
  proveedor: Proveedor,
  cambio: OpcionesDeCambio,
  tokensDeEntradaExactos?: number,
): EstimacionDeCoste {
  const tokensDeEntrada = tokensDeEntradaExactos ?? estimarTokensDeEntrada(peticion, proveedor);
  const tarifa = tarifaDe(peticion.modelo, tokensDeEntrada);
  const entradaUsd = (tokensDeEntrada * Math.max(tarifa.entrada, tarifa.escrituraDeCache)) / POR_MILLON;
  const salidaUsd = (tokens: number): number => (tokens * tarifa.salida) / POR_MILLON;
  return {
    tokensDeEntrada,
    esperadoEur: aEuros(peticion.modelo, entradaUsd + salidaUsd(Math.min(SALIDA_ESPERADA_TOKENS, peticion.maxTokensDeSalida)), cambio),
    maximoEur: aEuros(peticion.modelo, entradaUsd + salidaUsd(peticion.maxTokensDeSalida), cambio),
  };
}

/* --- Contador del mes --- */

const esquemaGasto = z.strictObject({
  eur: z.number().nonnegative(),
  peticiones: z.number().int().nonnegative(),
  tokensDeEntrada: z.number().nonnegative(),
  tokensDeSalida: z.number().nonnegative(),
});
export type GastoDelMes = z.infer<typeof esquemaGasto>;

const GASTO_CERO: GastoDelMes = { eur: 0, peticiones: 0, tokensDeEntrada: 0, tokensDeSalida: 0 };

export async function leerGastoDelMes(ajustes: AlmacenDeAjustes, mes: string): Promise<GastoDelMes> {
  const valor = await ajustes.leer(AJUSTE.gastoDelMes(mes));
  if (typeof valor !== 'string') return { ...GASTO_CERO };
  try {
    return esquemaGasto.parse(JSON.parse(valor));
  } catch {
    return { ...GASTO_CERO };
  }
}

export async function leerCambio(ajustes: AlmacenDeAjustes): Promise<OpcionesDeCambio> {
  const valor = await ajustes.leer(AJUSTE.eurPorUsd);
  const valido = typeof valor === 'number' && valor >= EUR_POR_USD_MIN && valor <= EUR_POR_USD_MAX;
  return {
    eurPorUsd: valido ? valor : EUR_POR_USD_POR_DEFECTO,
    geminiGratuito: (await ajustes.leer(AJUSTE.geminiGratuito)) === true,
  };
}

export async function leerTope(ajustes: AlmacenDeAjustes): Promise<number | undefined> {
  const valor = await ajustes.leer(AJUSTE.topeEur);
  return typeof valor === 'number' && valor > 0 && valor <= TOPE_MAXIMO_EUR ? valor : undefined;
}

export async function guardarTope(ajustes: AlmacenDeAjustes, eur: number): Promise<{ ok: boolean }> {
  if (!Number.isFinite(eur) || eur <= 0 || eur > TOPE_MAXIMO_EUR) return { ok: false };
  await ajustes.guardar(AJUSTE.topeEur, eur);
  return { ok: true };
}

export type AvisoDeGasto = 'ninguno' | 'cerca' | 'alcanzado' | 'sin-tope';

export interface EstadoDeGasto {
  mes: string;
  gastadoEur: number;
  topeEur: number | undefined;
  /** Parte del tope ya gastada, de 0 a 1 (o más). `undefined` si no hay tope. */
  fraccion: number | undefined;
  aviso: AvisoDeGasto;
  /** AAAA-MM-DD en que el contador vuelve a cero. */
  fechaDeReinicio: string;
  peticiones: number;
}

/** Margen para que los decimales del ordenador (0,7 + 0,1 = 0,7999…) no retrasen un aviso ni el corte. */
const MARGEN_EUR = 1e-9;

function avisoDe(gastadoEur: number, topeEur: number | undefined): AvisoDeGasto {
  if (topeEur === undefined) return 'sin-tope';
  if (gastadoEur >= topeEur - MARGEN_EUR) return 'alcanzado';
  return gastadoEur >= topeEur * FRACCION_DE_AVISO - MARGEN_EUR ? 'cerca' : 'ninguno';
}

/** `hoy` en formato AAAA-MM-DD: la capa de IA no lee el reloj por su cuenta. */
export async function estadoDeGasto(ajustes: AlmacenDeAjustes, hoy: string): Promise<EstadoDeGasto> {
  const mes = mesDe(hoy);
  const [gasto, topeEur] = await Promise.all([leerGastoDelMes(ajustes, mes), leerTope(ajustes)]);
  return {
    mes,
    gastadoEur: gasto.eur,
    topeEur,
    fraccion: topeEur === undefined ? undefined : gasto.eur / topeEur,
    aviso: avisoDe(gasto.eur, topeEur),
    fechaDeReinicio: fechaDeReinicio(hoy),
    peticiones: gasto.peticiones,
  };
}

export type Permiso =
  | { permitido: true }
  /** `no-cabe`: queda tope, pero esta petición podría pasarlo. */
  | { permitido: false; motivo: 'sin-tope' | 'tope-alcanzado' | 'no-cabe' };

/**
 * Decide si se puede llamar a la IA. Se compara el coste máximo de la petición con lo que
 * queda de tope, así que el tope no se rebasa aunque la respuesta salga larga.
 */
export async function comprobarTope(ajustes: AlmacenDeAjustes, hoy: string, maximoEur: number): Promise<Permiso> {
  const estado = await estadoDeGasto(ajustes, hoy);
  if (estado.topeEur === undefined) return { permitido: false, motivo: 'sin-tope' };
  if (estado.gastadoEur >= estado.topeEur - MARGEN_EUR) return { permitido: false, motivo: 'tope-alcanzado' };
  if (estado.gastadoEur + maximoEur > estado.topeEur + MARGEN_EUR) return { permitido: false, motivo: 'no-cabe' };
  return { permitido: true };
}

/**
 * Los apuntes en el contador van de uno en uno: si dos peticiones terminan a la vez (un
 * mensaje y el resumen de la memoria, por ejemplo), ninguna pisa lo que apuntó la otra.
 */
let cola: Promise<unknown> = Promise.resolve();

/** Suma al contador del mes lo que ha costado una petición. Devuelve su coste y el estado nuevo. */
export function registrarUso(
  ajustes: AlmacenDeAjustes,
  hoy: string,
  modelo: string,
  uso: UsoDeTokens,
): Promise<{ costeEur: number; estado: EstadoDeGasto }> {
  const turno = cola.then(() => apuntar(ajustes, hoy, modelo, uso));
  cola = turno.catch(() => undefined);
  return turno;
}

async function apuntar(ajustes: AlmacenDeAjustes, hoy: string, modelo: string, uso: UsoDeTokens): Promise<{ costeEur: number; estado: EstadoDeGasto }> {
  const mes = mesDe(hoy);
  const cambio = await leerCambio(ajustes);
  const costeEur = aEuros(modelo, costeEnUsd(modelo, uso), cambio);
  const anterior = await leerGastoDelMes(ajustes, mes);
  const nuevo: GastoDelMes = {
    eur: anterior.eur + costeEur,
    peticiones: anterior.peticiones + 1,
    tokensDeEntrada: anterior.tokensDeEntrada + uso.entrada + uso.escrituraDeCache + uso.lecturaDeCache,
    tokensDeSalida: anterior.tokensDeSalida + uso.salida,
  };
  await ajustes.guardar(AJUSTE.gastoDelMes(mes), JSON.stringify(nuevo));
  return { costeEur, estado: await estadoDeGasto(ajustes, hoy) };
}
