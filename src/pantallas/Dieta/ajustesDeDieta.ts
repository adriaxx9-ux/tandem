/**
 * Lo que la pantalla Dieta recuerda y no es un dato de salud: qué hay comprado en la lista de
 * la compra y qué se decidió sobre el reajuste del día. Va en la tabla de ajustes, con una sola
 * clave por cosa (la copia de seguridad admite como mucho 500 ajustes) y en JSON comprobado al
 * leer: un valor roto se trata como si no hubiera nada.
 */
import { bd, guardarAjuste, leerAjuste, type BaseTandem } from '../../datos/bd';

export const AJUSTE_DE_LA_COMPRA = 'dieta.compra';
export const AJUSTE_DEL_REAJUSTE = 'dieta.reajuste';

/* --- Lista de la compra --- */

/**
 * Lo comprado de cada semana del plan. Solo vale para el plan con el que se marcó: con otro
 * plan (bloque nuevo o perfil cambiado), la lista empieza vacía.
 */
export interface CompraMarcada {
  /** `inicio|semilla` del plan. */
  plan: string;
  /** Por semana del plan (0 a 3), los identificadores de los alimentos ya comprados. */
  semanas: Record<string, readonly string[]>;
}

export function identidadDelPlan(inicio: string, semilla: number): string {
  return `${inicio}|${semilla}`;
}

function esListaDeTextos(valor: unknown): valor is string[] {
  return Array.isArray(valor) && valor.every((v) => typeof v === 'string');
}

/** Lee lo guardado. Si no es de este plan o está roto, no hay nada comprado. */
export function leerCompraMarcada(guardado: unknown, plan: string): CompraMarcada {
  const vacia: CompraMarcada = { plan, semanas: {} };
  if (typeof guardado !== 'string') return vacia;
  let datos: unknown;
  try {
    datos = JSON.parse(guardado);
  } catch {
    return vacia;
  }
  if (typeof datos !== 'object' || datos === null) return vacia;
  const { plan: delPlan, semanas } = datos as { plan?: unknown; semanas?: unknown };
  if (delPlan !== plan || typeof semanas !== 'object' || semanas === null) return vacia;
  const limpias: Record<string, string[]> = {};
  for (const [semana, ids] of Object.entries(semanas)) {
    if (/^[0-3]$/.test(semana) && esListaDeTextos(ids)) limpias[semana] = [...new Set(ids)];
  }
  return { plan, semanas: limpias };
}

export function compradosDeLaSemana(compra: CompraMarcada, semana: number): ReadonlySet<string> {
  return new Set(compra.semanas[String(semana)] ?? []);
}

/** Marca o desmarca un alimento de una semana. */
export function marcarComprado(compra: CompraMarcada, semana: number, alimentoId: string, comprado: boolean): CompraMarcada {
  const actuales = new Set(compra.semanas[String(semana)] ?? []);
  if (comprado) actuales.add(alimentoId);
  else actuales.delete(alimentoId);
  return { plan: compra.plan, semanas: { ...compra.semanas, [String(semana)]: [...actuales] } };
}

export async function cargarCompraMarcada(plan: string, base: BaseTandem = bd): Promise<CompraMarcada> {
  return leerCompraMarcada(await leerAjuste(AJUSTE_DE_LA_COMPRA, base), plan);
}

export async function guardarCompraMarcada(compra: CompraMarcada, base: BaseTandem = bd): Promise<void> {
  await guardarAjuste(AJUSTE_DE_LA_COMPRA, JSON.stringify(compra), base);
}

/* --- Reajuste del día --- */

/**
 * Lo que se decidió ante «¿Reajusto lo que queda del día?». Se guarda con lo registrado en ese
 * momento (`huella`): si luego se registra algo más, la pregunta vuelve.
 */
export interface DecisionDeReajuste {
  fecha: string;
  huella: string;
  decision: 'reajustar' | 'dejarlo';
}

/** Resumen de lo registrado un día: cambia si se añade, corrige o borra algún registro. */
export function huellaDelRegistro(registros: readonly { id: number; estado: string; alimentos: readonly { alimentoId: string; gramos: number }[] }[]): string {
  return registros
    .map((r) => `${r.id}:${r.estado}:${r.alimentos.map((a) => `${a.alimentoId}=${a.gramos}`).join(',')}`)
    .sort()
    .join(';');
}

export function leerDecisionDeReajuste(guardado: unknown): DecisionDeReajuste | null {
  if (typeof guardado !== 'string') return null;
  let datos: unknown;
  try {
    datos = JSON.parse(guardado);
  } catch {
    return null;
  }
  if (typeof datos !== 'object' || datos === null) return null;
  const { fecha, huella, decision } = datos as Record<string, unknown>;
  if (typeof fecha !== 'string' || typeof huella !== 'string') return null;
  if (decision !== 'reajustar' && decision !== 'dejarlo') return null;
  return { fecha, huella, decision };
}

/** La decisión vale solo para ese día y con lo mismo registrado. */
export function decisionVigente(decision: DecisionDeReajuste | null, fecha: string, huella: string): DecisionDeReajuste['decision'] | null {
  return decision !== null && decision.fecha === fecha && decision.huella === huella ? decision.decision : null;
}

export async function cargarDecisionDeReajuste(base: BaseTandem = bd): Promise<DecisionDeReajuste | null> {
  return leerDecisionDeReajuste(await leerAjuste(AJUSTE_DEL_REAJUSTE, base));
}

export async function guardarDecisionDeReajuste(decision: DecisionDeReajuste, base: BaseTandem = bd): Promise<void> {
  await guardarAjuste(AJUSTE_DEL_REAJUSTE, JSON.stringify(decision), base);
}
