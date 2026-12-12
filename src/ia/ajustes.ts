/**
 * Ajustes de la IA guardados en el dispositivo: proveedor elegido, clave, tope de gasto.
 *
 * La lógica no importa la base de datos: recibe un `AlmacenDeAjustes`. La versión real
 * (`ajustesDelDispositivo`, en `ajustesDelDispositivo.ts`) usa `leerAjuste` y `guardarAjuste`
 * de `src/datos/bd.ts`; las pruebas usan `ajustesEnMemoria`.
 */
import { PROVEEDORES, type Proveedor } from './tipos';

export type ValorDeAjuste = string | number | boolean;

export interface AlmacenDeAjustes {
  leer(clave: string): Promise<ValorDeAjuste | undefined>;
  guardar(clave: string, valor: ValorDeAjuste): Promise<void>;
}

/**
 * Todo lo que empiece por este prefijo es secreto: la copia de seguridad lo excluye y no
 * debe aparecer en registros, errores ni textos.
 */
export const PREFIJO_SECRETO = 'secreto.';

export const AJUSTE = {
  proveedor: 'ia.proveedor',
  /** Tope mensual en euros que fija el usuario. Sin tope no se llama a la IA. */
  topeEur: 'ia.topeEur',
  /** Euros que se cuentan por cada dólar de la tarifa. */
  eurPorUsd: 'ia.eurPorUsd',
  /** `true` solo si el usuario declara que su clave de Gemini es del nivel gratuito. */
  geminiGratuito: 'ia.gemini.gratuito',
  /** Contador del mes: `ia.gasto.AAAA-MM`. */
  gastoDelMes: (mes: string): string => `ia.gasto.${mes}`,
  clave: (proveedor: Proveedor): string => `${PREFIJO_SECRETO}ia.clave.${proveedor}`,
} as const;

export function ajustesEnMemoria(iniciales: Record<string, ValorDeAjuste> = {}): AlmacenDeAjustes & { datos: Map<string, ValorDeAjuste> } {
  const datos = new Map<string, ValorDeAjuste>(Object.entries(iniciales));
  return {
    datos,
    leer: async (clave) => datos.get(clave),
    guardar: async (clave, valor) => {
      datos.set(clave, valor);
    },
  };
}

export async function leerProveedor(ajustes: AlmacenDeAjustes): Promise<Proveedor | undefined> {
  const valor = await ajustes.leer(AJUSTE.proveedor);
  return PROVEEDORES.find((p) => p === valor);
}

export async function guardarProveedor(ajustes: AlmacenDeAjustes, proveedor: Proveedor): Promise<void> {
  await ajustes.guardar(AJUSTE.proveedor, proveedor);
}

/* --- Clave --- */

const LONGITUD_MINIMA_DE_CLAVE = 20;
const LONGITUD_MAXIMA_DE_CLAVE = 400;

/**
 * Comprobación mínima antes de guardar: entera, sin espacios y de una longitud razonable.
 * No se comprueba el prefijo: los proveedores no lo documentan como estable. Si la clave no
 * sirve, lo dirá el proveedor en la primera llamada (`clave-no-valida`).
 */
export function claveConFormatoPlausible(clave: string): boolean {
  return (
    clave.length >= LONGITUD_MINIMA_DE_CLAVE &&
    clave.length <= LONGITUD_MAXIMA_DE_CLAVE &&
    /^[\x21-\x7e]+$/.test(clave)
  );
}

/** Guarda la clave tal cual, quitando solo los espacios de los extremos (pasa al copiar y pegar). */
export async function guardarClave(ajustes: AlmacenDeAjustes, proveedor: Proveedor, clave: string): Promise<{ ok: boolean }> {
  const limpia = clave.trim();
  if (!claveConFormatoPlausible(limpia)) return { ok: false };
  await ajustes.guardar(AJUSTE.clave(proveedor), limpia);
  return { ok: true };
}

export async function leerClave(ajustes: AlmacenDeAjustes, proveedor: Proveedor): Promise<string | undefined> {
  const valor = await ajustes.leer(AJUSTE.clave(proveedor));
  return typeof valor === 'string' && valor !== '' ? valor : undefined;
}

export async function hayClave(ajustes: AlmacenDeAjustes, proveedor: Proveedor): Promise<boolean> {
  return (await leerClave(ajustes, proveedor)) !== undefined;
}

/** Borra la clave (se guarda una cadena vacía: el almacén no tiene operación de borrado). */
export async function borrarClave(ajustes: AlmacenDeAjustes, proveedor: Proveedor): Promise<void> {
  await ajustes.guardar(AJUSTE.clave(proveedor), '');
}

/** Para enseñar en Ajustes que hay una clave guardada sin mostrarla: solo los cuatro últimos caracteres. */
export function claveEnmascarada(clave: string): string {
  return `••••${clave.slice(-4)}`;
}

/** La clave guardada, lista para enseñar («••••» y sus cuatro últimos caracteres). Las pantallas no necesitan la clave entera. */
export async function leerClaveEnmascarada(ajustes: AlmacenDeAjustes, proveedor: Proveedor): Promise<string | undefined> {
  const clave = await leerClave(ajustes, proveedor);
  return clave === undefined ? undefined : claveEnmascarada(clave);
}
