/**
 * Avance del modo sesión: qué toca después de cada serie y cómo queda lo hecho para guardarlo
 * (`AvanceDeSesion` de src/datos/entreno). Código puro (sin React ni base de datos): la pantalla
 * guarda el resultado con `guardarAvanceDeSesion` tras cada serie. Ninguna cifra de
 * entrenamiento se calcula aquí: las cargas y sus saltos son del motor.
 */
import type { Material, SesionDeEntreno } from '../../motor/entreno';
import { redondearAbajo, siguientePeso } from '../../motor/entreno/material';
import { SUBIDA_SEGUNDOS } from '../../motor/entreno/prescripcion';
import type { AvanceDeSesion, CierreDeSesion, Molestia } from '../../datos/entreno/esquemas';

/** Posición en la sesión: índice del ejercicio y de la serie (los dos desde 0). */
export interface Posicion {
  ejercicio: number;
  serie: number;
}

/** La serie siguiente, o `null` si era la última de la sesión. */
export function siguientePosicion(sesion: SesionDeEntreno, pos: Posicion): Posicion | null {
  const actual = sesion.ejercicios[pos.ejercicio];
  if (actual === undefined) return null;
  if (pos.serie + 1 < actual.series) return { ejercicio: pos.ejercicio, serie: pos.serie + 1 };
  // Se salta cualquier ejercicio sin series (no debería haberlos).
  for (let i = pos.ejercicio + 1; i < sesion.ejercicios.length; i++) {
    if ((sesion.ejercicios[i]?.series ?? 0) > 0) return { ejercicio: i, serie: 0 };
  }
  return null;
}

/** Series efectivas de toda la sesión. */
export function seriesDeLaSesion(sesion: SesionDeEntreno): number {
  return sesion.ejercicios.reduce((n, e) => n + e.series, 0);
}

/** Series que quedan por hacer, contando la actual. */
export function seriesQueQuedan(sesion: SesionDeEntreno, pos: Posicion): number {
  return sesion.ejercicios.reduce((n, e, i) => {
    if (i < pos.ejercicio) return n;
    if (i === pos.ejercicio) return n + Math.max(0, e.series - pos.serie);
    return n + e.series;
  }, 0);
}

/* --- Sesión guardada (AvanceDeSesion) --- */

/** Lo que se apunta de una serie. */
export interface SerieApuntada {
  /** `null` en ejercicios sin kilos o si no se indicó la carga. */
  kg: number | null;
  repeticiones: number;
  rir?: number;
}

/** Límites del esquema de datos (posición y series por ejercicio). */
const SERIE_MAXIMA = 29;
const SERIES_MAXIMAS_GUARDADAS = 30;

function quedanEn(avance: AvanceDeSesion, i: number): boolean {
  const e = avance.sesion.ejercicios[i];
  const h = avance.hechos[i];
  return e !== undefined && h !== undefined && h.saltado !== true && h.series.length < e.series;
}

/** El primer ejercicio con series pendientes a partir de `desde` (dando la vuelta), o `null` si no queda ninguno. */
export function siguientePendiente(avance: AvanceDeSesion, desde: number): number | null {
  const n = avance.sesion.ejercicios.length;
  for (let k = 0; k < n; k++) {
    const i = (((desde + k) % n) + n) % n;
    if (quedanEn(avance, i)) return i;
  }
  return null;
}

/** No queda ninguna serie prevista sin hacer (las de los ejercicios saltados no cuentan). */
export function todoHecho(avance: AvanceDeSesion): boolean {
  return siguientePendiente(avance, 0) === null;
}

export function seriesApuntadas(avance: AvanceDeSesion): number {
  return avance.hechos.reduce((n, h) => n + h.series.length, 0);
}

/** Series previstas que faltan, sin contar los ejercicios saltados. */
export function seriesPendientes(avance: AvanceDeSesion): number {
  return avance.sesion.ejercicios.reduce((n, e, i) => {
    const h = avance.hechos[i];
    if (h === undefined || h.saltado === true) return n;
    return n + Math.max(0, e.series - h.series.length);
  }, 0);
}

function posicionEn(avance: AvanceDeSesion, i: number): AvanceDeSesion['posicion'] {
  return { ejercicio: i, serie: Math.min(avance.hechos[i]?.series.length ?? 0, SERIE_MAXIMA) };
}

function sinDescanso(avance: AvanceDeSesion): AvanceDeSesion {
  const { finDelDescanso: _fin, ...resto } = avance;
  return resto;
}

/** Instante para `actualizada`: nunca antes de `empezada`, aunque el reloj del teléfono retroceda. */
function instante(avance: AvanceDeSesion, ahora: Date): string {
  return ahora.getTime() < Date.parse(avance.empezada) ? avance.empezada : ahora.toISOString();
}

/**
 * Apunta una serie del ejercicio actual. Si queda alguna, pasa al descanso con la hora real a la
 * que acaba (el descanso es el del ejercicio recién hecho, del motor) y la posición en la serie
 * siguiente. `terminado`: era la última serie prevista.
 */
export function apuntarSerie(avance: AvanceDeSesion, serie: SerieApuntada, ahora: Date): { avance: AvanceDeSesion; terminado: boolean } {
  const i = avance.posicion.ejercicio;
  const e = avance.sesion.ejercicios[i];
  const h = avance.hechos[i];
  if (e === undefined || h === undefined || h.series.length >= SERIES_MAXIMAS_GUARDADAS) return { avance, terminado: todoHecho(avance) };
  const limpia = { kg: serie.kg, repeticiones: serie.repeticiones, ...(serie.rir !== undefined ? { rir: serie.rir } : {}) };
  const { saltado: _saltado, ...sinSaltar } = h;
  const hechos = avance.hechos.map((x, k) => (k === i ? { ...sinSaltar, series: [...h.series, limpia] } : x));
  const conSerie: AvanceDeSesion = { ...avance, hechos, actualizada: instante(avance, ahora) };
  const siguiente = siguientePendiente(conSerie, i);
  if (siguiente === null) return { avance: { ...sinDescanso(conSerie), fase: 'serie', posicion: posicionEn(conSerie, i) }, terminado: true };
  return {
    avance: {
      ...conSerie,
      fase: 'descanso',
      posicion: posicionEn(conSerie, siguiente),
      finDelDescanso: new Date(Math.max(ahora.getTime(), Date.parse(conSerie.actualizada)) + e.descansoS * 1000).toISOString(),
    },
    terminado: false,
  };
}

/** Margen de la última serie apuntada de un ejercicio («¿Cuántas más habrías podido hacer?»). */
export function apuntarMargen(avance: AvanceDeSesion, ejercicio: number, rir: number, ahora: Date): AvanceDeSesion {
  const h = avance.hechos[ejercicio];
  const ultima = h?.series.at(-1);
  if (h === undefined || ultima === undefined) return avance;
  const series = [...h.series.slice(0, -1), { ...ultima, rir }];
  return { ...avance, hechos: avance.hechos.map((x, k) => (k === ejercicio ? { ...h, series } : x)), actualizada: instante(avance, ahora) };
}

/** Fin del descanso (o descanso saltado): vuelve la pantalla de serie. */
export function acabarDescanso(avance: AvanceDeSesion, ahora: Date): AvanceDeSesion {
  return { ...sinDescanso(avance), fase: 'serie', actualizada: instante(avance, ahora) };
}

/** Fin del calentamiento. */
export function empezarEjercicios(avance: AvanceDeSesion, ahora: Date): AvanceDeSesion {
  const primero = siguientePendiente(avance, 0) ?? 0;
  return { ...sinDescanso(avance), fase: 'serie', posicion: posicionEn(avance, primero), actualizada: instante(avance, ahora) };
}

/** Ir a un ejercicio desde la lista. Si estaba saltado, deja de estarlo. */
export function irAEjercicio(avance: AvanceDeSesion, i: number, ahora: Date): AvanceDeSesion {
  const h = avance.hechos[i];
  if (h === undefined) return avance;
  const { saltado: _saltado, ...sinSaltar } = h;
  const hechos = avance.hechos.map((x, k) => (k === i ? sinSaltar : x));
  const nuevo: AvanceDeSesion = { ...sinDescanso(avance), hechos, fase: 'serie', actualizada: instante(avance, ahora) };
  return { ...nuevo, posicion: posicionEn(nuevo, i) };
}

/**
 * Salta el ejercicio actual (máquina ocupada, molestia…). No cuenta como referencia para la
 * carga siguiente, aunque tuviera alguna serie hecha. `terminado`: no queda nada pendiente.
 */
export function saltarEjercicio(avance: AvanceDeSesion, ahora: Date): { avance: AvanceDeSesion; terminado: boolean } {
  const i = avance.posicion.ejercicio;
  const h = avance.hechos[i];
  if (h === undefined) return { avance, terminado: todoHecho(avance) };
  const hechos = avance.hechos.map((x, k) => (k === i ? { ...h, saltado: true as const } : x));
  const saltado: AvanceDeSesion = { ...sinDescanso(avance), hechos, fase: 'serie', actualizada: instante(avance, ahora) };
  const siguiente = siguientePendiente(saltado, i + 1);
  if (siguiente === null) return { avance: saltado, terminado: true };
  return { avance: { ...saltado, posicion: posicionEn(saltado, siguiente) }, terminado: false };
}

/** Molestia en un ejercicio. Se guarda con él. */
export function apuntarMolestia(avance: AvanceDeSesion, ejercicio: number, molestia: Molestia, ahora: Date): AvanceDeSesion {
  const h = avance.hechos[ejercicio];
  if (h === undefined) return avance;
  return { ...avance, hechos: avance.hechos.map((x, k) => (k === ejercicio ? { ...h, molestia } : x)), actualizada: instante(avance, ahora) };
}

/** Segundos de descanso que quedan según la hora real (0 si no hay descanso en marcha). */
export function segundosDeDescanso(avance: AvanceDeSesion, ahora: Date): number {
  if (avance.fase !== 'descanso' || avance.finDelDescanso === undefined) return 0;
  return Math.max(0, Math.ceil((Date.parse(avance.finDelDescanso) - ahora.getTime()) / 1000));
}

/** Lo que se guarda al terminar. `completa`: no queda ninguna serie prevista ni ejercicio saltado. */
export function cierreDe(avance: AvanceDeSesion, ahora: Date, valoracion?: number): CierreDeSesion {
  const saltados = avance.hechos.some((h) => h.saltado === true);
  return {
    terminada: instante(avance, ahora),
    completa: !saltados && seriesPendientes(avance) === 0,
    ...(valoracion !== undefined ? { valoracion } : {}),
    molestias: [],
  };
}

/** Minutos enteros entre el comienzo y el final de la sesión. */
export function minutosEntre(empezada: string, terminada: string): number {
  return Math.max(0, Math.floor((Date.parse(terminada) - Date.parse(empezada)) / 60_000));
}

/**
 * Carga y repeticiones con que empieza la serie actual: las de la última serie hecha de ese
 * ejercicio (lo que de verdad se usó) o, en la primera, las que propone el motor.
 */
export function valoresDeLaSerie(avance: AvanceDeSesion, i: number = avance.posicion.ejercicio): SerieApuntada | null {
  const e = avance.sesion.ejercicios[i];
  if (e === undefined) return null;
  const ultima = avance.hechos[i]?.series.at(-1);
  if (ultima !== undefined) return { kg: ultima.kg, repeticiones: ultima.repeticiones };
  return { kg: e.carga.tipo === 'kg' ? e.carga.kg : null, repeticiones: e.objetivo };
}

/* --- Botones − y + --- */

/** Tope de los botones de repeticiones y de segundos (el esquema admite más; nadie hace más en una serie). */
export const REPETICIONES_MAXIMAS = 99;
export const SEGUNDOS_MAXIMOS = 600;

/** Carga siguiente con ese material, con la rejilla de pesos del motor. Sin carga, la más ligera. */
export function subirCarga(material: Material, kg: number | null): number {
  return siguientePeso(material, kg ?? 0);
}

/** Carga anterior con ese material, con la rejilla del motor. Por debajo de la más ligera, sin carga. */
export function bajarCarga(material: Material, kg: number | null): number | null {
  if (kg === null) return null;
  return redondearAbajo(material, kg - 1e-6) ?? null;
}

/** Paso de los botones de repeticiones: 1, o el paso de segundos del motor en los isométricos. */
export function pasoDeCantidad(medida: 'repeticiones' | 'segundos'): number {
  return medida === 'segundos' ? SUBIDA_SEGUNDOS : 1;
}

export function cambiarCantidad(medida: 'repeticiones' | 'segundos', valor: number, sentido: 1 | -1): number {
  const tope = medida === 'segundos' ? SEGUNDOS_MAXIMOS : REPETICIONES_MAXIMAS;
  return Math.min(tope, Math.max(0, valor + sentido * pasoDeCantidad(medida)));
}

/** Tope del botón + de minutos de cardio hechos (el esquema de datos admite hasta 600). */
export const MINUTOS_DE_CARDIO_MAXIMOS = 300;
