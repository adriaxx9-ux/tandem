/**
 * Intérprete del texto que entrega el atajo «Tandem leer Salud». Código puro: no lee el reloj
 * (el día de hoy entra como dato) ni el portapapeles (eso está en `entrega.ts`).
 *
 * Formato en `formato.ts`. Nada de lo que hay aquí es una recomendación de salud: los rangos
 * solo sirven para descartar datos imposibles (un peso de 7.240 kg, una noche de 30 horas).
 */
import { CABECERA_DE_SALUD, METRICAS, PALABRAS_CLAVE, SEPARADOR, VERSION_DEL_FORMATO } from './formato';
import type { Metrica } from './formato';
import { diaSiguiente, leerDuracionEnMinutos, leerMomento, relojDespues } from './fechas';
import type { Momento } from './fechas';
import { LIMITES } from '../motor/validacion';
import { deducirSeparadorDecimal, leerNumero } from './numeros';
import type { Rango, SeparadorDecimal } from './numeros';

/* --- Lo que devuelve --- */

export interface PesoDeSalud {
  fecha: string;
  /** `null` si el atajo solo dio el día. */
  hora: string | null;
  kg: number;
}

export interface PulsoDeSalud {
  fecha: string;
  /** Pulsaciones por minuto en reposo. Si Salud da varias el mismo día, la media. */
  lpm: number;
}

export interface CaloriasActivasDeSalud {
  fecha: string;
  /** Total del día. */
  kcal: number;
}

export interface PasosDeSalud {
  fecha: string;
  pasos: number;
}

export interface SuenoDeSalud {
  /** Día en que acaba la noche (el de despertarse). */
  fecha: string;
  /** Minutos dormido o, si Salud solo sabe cuánto se estuvo en la cama, minutos en la cama. */
  minutos: number;
  /**
   * `dormido`: Salud distingue el sueño (lo normal con reloj). `en-cama`: solo hay tiempo en la
   * cama (lo normal con el iPhone solo), que siempre es algo más que lo dormido.
   */
  precision: 'dormido' | 'en-cama';
}

export interface EntrenoDeSalud {
  fecha: string;
  hora: string | null;
  minutos: number;
  /** Tal como lo nombra Salud («Carrera al aire libre»). Vacío si el atajo no lo da. */
  tipo: string;
  kcal?: number;
}

export interface DatosDeSalud {
  peso: PesoDeSalud[];
  pulso: PulsoDeSalud[];
  activas: CaloriasActivasDeSalud[];
  pasos: PasosDeSalud[];
  sueno: SuenoDeSalud[];
  entrenos: EntrenoDeSalud[];
}

export type MotivoDeDescarte =
  | 'tipo-desconocido'
  | 'faltan-datos'
  | 'fecha-no-valida'
  | 'fecha-futura'
  | 'valor-no-valido'
  | 'fuera-de-rango'
  | 'duracion-no-valida';

export interface LineaDescartada {
  /** Número de línea en el texto recibido, empezando por 1. */
  linea: number;
  motivo: MotivoDeDescarte;
  /** Comienzo de la línea, para enseñarlo si hace falta. */
  texto: string;
}

export type ResultadoDeSalud =
  | {
      ok: true;
      datos: DatosDeSalud;
      /** Métricas de las que no ha llegado ningún dato válido. */
      sinDatos: Metrica[];
      /** Líneas que se han entendido (después de quitar las repetidas). */
      lineasValidas: number;
      /** Líneas idénticas a otra anterior. */
      repetidas: number;
      descartadas: LineaDescartada[];
    }
  | { ok: false; motivo: 'vacio' | 'no-reconocido' | 'version-no-compatible' | 'demasiado-largo' };

export interface OpcionesDeLectura {
  /** El día de hoy según el reloj del iPhone, AAAA-MM-DD. Los datos de días posteriores se descartan. */
  hoy: string;
}

/* --- Límites: solo para descartar datos imposibles --- */

/** El mismo margen de peso que admite el perfil. */
export const RANGO_PESO_KG: Rango = LIMITES.pesoKg;
export const RANGO_PULSO_LPM: Rango = { min: 20, max: 200 };
export const RANGO_ACTIVAS_KCAL: Rango = { min: 0, max: 15_000 };
export const RANGO_PASOS: Rango = { min: 0, max: 200_000 };
export const RANGO_KCAL_DE_ENTRENO: Rango = { min: 0, max: 10_000 };
const MINUTOS_DE_UN_DIA = 24 * 60;
/** A partir de esta hora, un tramo de sueño cuenta para la noche del día siguiente. */
const HORA_DE_CAMBIO_DE_NOCHE = 18;

const KG_POR_LIBRA = 0.45359237;
const KJ_POR_KCAL = 4.184;

const CARACTERES_MAXIMOS = 2_000_000;
const DESCARTES_MAXIMOS = 50;

/* --- Utilidades --- */

function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

function redondear(valor: number, decimales: number): number {
  const factor = 10 ** decimales;
  return Math.round(valor * factor) / factor;
}

function dentro(valor: number, rango: Rango): boolean {
  return valor >= rango.min && valor <= rango.max;
}

interface Tramo {
  inicio: number;
  fin: number;
}

/** Minutos cubiertos por una lista de tramos, sin contar dos veces lo que se solapa. */
function minutosCubiertos(tramos: Tramo[]): number {
  const ordenados = [...tramos].sort((a, b) => a.inicio - b.inicio);
  let total = 0;
  let finActual = -Infinity;
  for (const tramo of ordenados) {
    if (tramo.fin <= finActual) continue;
    total += tramo.fin - Math.max(tramo.inicio, finActual);
    finActual = tramo.fin;
  }
  return total;
}

type Fase = 'dormido' | 'en-cama' | 'despierto';

/** Clasifica la fase que escribe Salud, en español o en inglés. Lo que no se reconoce cuenta como sueño. */
function faseDe(texto: string): Fase {
  const fase = normalizar(texto);
  if (/\b(cama|bed)\b/.test(fase)) return 'en-cama';
  if (/despiert|awake/.test(fase)) return 'despierto';
  return 'dormido';
}

/* --- Intérprete --- */

interface Contexto {
  hoy: string;
  /** Signo decimal que usa el iPhone, si se ha podido deducir del propio texto. */
  decimal: SeparadorDecimal | null;
}

type Fallo = { fallo: MotivoDeDescarte };
type Lectura<T> = T | Fallo;

function esFallo<T extends object>(lectura: Lectura<T>): lectura is Fallo {
  return 'fallo' in lectura;
}

/** Lee «fecha; valor». Si están al revés (valor; fecha), también vale. */
function leerFechaYValor(campos: string[], rango: Rango, contexto: Contexto): Lectura<{ momento: Momento; valor: number; crudo: string }> {
  let [textoFecha, textoValor] = [campos[0] ?? '', campos[1] ?? ''];
  if (textoFecha === '' || textoValor === '') return { fallo: 'faltan-datos' };
  let momento = leerMomento(textoFecha);
  if (!momento && leerMomento(textoValor)) {
    [textoFecha, textoValor] = [textoValor, textoFecha];
    momento = leerMomento(textoFecha);
  }
  if (!momento) return { fallo: 'fecha-no-valida' };
  if (momento.fecha > contexto.hoy) return { fallo: 'fecha-futura' };
  const valor = leerNumero(textoValor, rango, contexto.decimal);
  if (valor === null) return { fallo: 'valor-no-valido' };
  return { momento, valor, crudo: textoValor };
}

function leerTramo(campos: string[], hoy: string): Lectura<{ inicio: Momento; fin: Momento | null; minutos: number }> {
  const [textoInicio, textoFin] = [campos[0] ?? '', campos[1] ?? ''];
  if (textoInicio === '' || textoFin === '') return { fallo: 'faltan-datos' };
  const inicio = leerMomento(textoInicio);
  if (!inicio) return { fallo: 'fecha-no-valida' };
  if (inicio.fecha > hoy) return { fallo: 'fecha-futura' };

  const fin = leerMomento(textoFin);
  if (fin) {
    if (fin.fecha > hoy) return { fallo: 'fecha-futura' };
    const minutos = fin.minutosAbsolutos - inicio.minutosAbsolutos;
    if (minutos <= 0 || minutos > MINUTOS_DE_UN_DIA) return { fallo: 'duracion-no-valida' };
    return { inicio, fin, minutos };
  }
  const duracion = leerDuracionEnMinutos(textoFin);
  if (duracion === null) return { fallo: 'fecha-no-valida' };
  if (duracion <= 0 || duracion > MINUTOS_DE_UN_DIA) return { fallo: 'duracion-no-valida' };
  return { inicio, fin: null, minutos: duracion };
}

interface Acumulado {
  /** Clave: momento exacto. El último valor de un mismo momento sustituye al anterior. */
  peso: Map<string, PesoDeSalud>;
  /** Clave: día. Dentro, clave: momento exacto → valor. */
  pulso: Map<string, Map<number, number>>;
  activas: Map<string, Map<number, number>>;
  pasos: Map<string, Map<number, number>>;
  /** Clave: noche (día de despertarse). */
  sueno: Map<string, { dormido: Tramo[]; enCama: Tramo[] }>;
  /** Clave: comienzo y duración. */
  entrenos: Map<string, EntrenoDeSalud & { orden: number }>;
}

function anotarDelDia(mapa: Map<string, Map<number, number>>, momento: Momento, valor: number): void {
  const delDia = mapa.get(momento.fecha) ?? new Map<number, number>();
  delDia.set(momento.minutosAbsolutos, valor);
  mapa.set(momento.fecha, delDia);
}

function procesar(metrica: Metrica, campos: string[], contexto: Contexto, acumulado: Acumulado): MotivoDeDescarte | null {
  const { hoy } = contexto;
  switch (metrica) {
    case 'peso': {
      const lectura = leerFechaYValor(campos, RANGO_PESO_KG, contexto);
      if (esFallo(lectura)) return lectura.fallo;
      const enLibras = /\blbs?\b|libras?/i.test(lectura.crudo);
      const kg = redondear(enLibras ? lectura.valor * KG_POR_LIBRA : lectura.valor, 2);
      if (!dentro(kg, RANGO_PESO_KG)) return 'fuera-de-rango';
      const { fecha, hora, minutosAbsolutos } = lectura.momento;
      acumulado.peso.set(String(minutosAbsolutos), { fecha, hora, kg });
      return null;
    }
    case 'pulso': {
      const lectura = leerFechaYValor(campos, RANGO_PULSO_LPM, contexto);
      if (esFallo(lectura)) return lectura.fallo;
      if (!dentro(lectura.valor, RANGO_PULSO_LPM)) return 'fuera-de-rango';
      anotarDelDia(acumulado.pulso, lectura.momento, lectura.valor);
      return null;
    }
    case 'activas': {
      const lectura = leerFechaYValor(campos, RANGO_ACTIVAS_KCAL, contexto);
      if (esFallo(lectura)) return lectura.fallo;
      const enKilojulios = /\bkj\b/i.test(lectura.crudo);
      const kcal = enKilojulios ? lectura.valor / KJ_POR_KCAL : lectura.valor;
      if (!dentro(kcal, RANGO_ACTIVAS_KCAL)) return 'fuera-de-rango';
      anotarDelDia(acumulado.activas, lectura.momento, kcal);
      return null;
    }
    case 'pasos': {
      const lectura = leerFechaYValor(campos, RANGO_PASOS, contexto);
      if (esFallo(lectura)) return lectura.fallo;
      if (!dentro(lectura.valor, RANGO_PASOS)) return 'fuera-de-rango';
      anotarDelDia(acumulado.pasos, lectura.momento, lectura.valor);
      return null;
    }
    case 'sueno': {
      const lectura = leerTramo(campos, hoy);
      if (esFallo(lectura)) return lectura.fallo;
      const fase = faseDe(campos[2] ?? '');
      if (fase === 'despierto') return null;
      // La noche es la del día en que acaba el tramo; lo que acaba por la tarde-noche es ya de la siguiente.
      const final = lectura.fin
        ? { fecha: lectura.fin.fecha, hora: Number((lectura.fin.hora ?? '00:00').slice(0, 2)) }
        : relojDespues(lectura.inicio, lectura.minutos);
      const noche = final.hora >= HORA_DE_CAMBIO_DE_NOCHE ? diaSiguiente(final.fecha) : final.fecha;
      // Una noche que aún no ha terminado llegaría a medias: se deja para la próxima sincronización.
      if (noche > hoy) return null;
      const finAbsoluto = lectura.inicio.minutosAbsolutos + lectura.minutos;
      const deLaNoche = acumulado.sueno.get(noche) ?? { dormido: [], enCama: [] };
      (fase === 'dormido' ? deLaNoche.dormido : deLaNoche.enCama).push({ inicio: lectura.inicio.minutosAbsolutos, fin: finAbsoluto });
      acumulado.sueno.set(noche, deLaNoche);
      return null;
    }
    case 'entrenos': {
      const lectura = leerTramo(campos, hoy);
      if (esFallo(lectura)) return lectura.fallo;
      const minutos = Math.round(lectura.minutos);
      if (minutos < 1) return 'duracion-no-valida';
      const entreno: EntrenoDeSalud & { orden: number } = {
        fecha: lectura.inicio.fecha,
        hora: lectura.inicio.hora,
        minutos,
        tipo: (campos[2] ?? '').replace(/\s+/g, ' ').trim().slice(0, 80),
        orden: lectura.inicio.minutosAbsolutos,
      };
      const textoKcal = campos[3] ?? '';
      if (textoKcal !== '') {
        const kcal = leerNumero(textoKcal, RANGO_KCAL_DE_ENTRENO, contexto.decimal);
        if (kcal !== null && dentro(kcal, RANGO_KCAL_DE_ENTRENO)) entreno.kcal = Math.round(kcal);
      }
      const clave = `${lectura.inicio.minutosAbsolutos}/${minutos}`;
      if (!acumulado.entrenos.has(clave)) acumulado.entrenos.set(clave, entreno);
      return null;
    }
  }
}

function porFecha<T extends { fecha: string }>(a: T, b: T): number {
  return a.fecha.localeCompare(b.fecha);
}

/** Interpreta el texto del atajo. Nunca lanza errores: lo que no se entiende se descarta y se cuenta. */
export function interpretarSalud(texto: string, opciones: OpcionesDeLectura): ResultadoDeSalud {
  if (texto.length > CARACTERES_MAXIMOS) return { ok: false, motivo: 'demasiado-largo' };
  const lineas = texto.replace(/^﻿/, '').split(/\r\n|\r|\n/);
  if (lineas.every((linea) => linea.trim() === '')) return { ok: false, motivo: 'vacio' };

  const acumulado: Acumulado = {
    peso: new Map(),
    pulso: new Map(),
    activas: new Map(),
    pasos: new Map(),
    sueno: new Map(),
    entrenos: new Map(),
  };
  // Primera pasada: con qué signo escribe los decimales este iPhone (lo dicen sus propios números).
  const valores = lineas.flatMap((linea) => {
    const campos = linea.split(SEPARADOR).map((campo) => campo.trim());
    const metrica = PALABRAS_CLAVE[normalizar(campos[0] ?? '')];
    if (metrica === undefined || metrica === 'sueno') return [];
    const valor = metrica === 'entrenos' ? campos[4] : leerMomento(campos[1] ?? '') ? campos[2] : campos[1];
    return valor ? [valor] : [];
  });
  const contexto: Contexto = { hoy: opciones.hoy, decimal: deducirSeparadorDecimal(valores) };

  const descartadas: LineaDescartada[] = [];
  const vistas = new Set<string>();
  let conCabecera = false;
  let validas = 0;
  let repetidas = 0;

  for (const [indice, cruda] of lineas.entries()) {
    const linea = cruda.trim();
    if (linea === '' || linea.startsWith('#')) continue;

    const campos = linea.split(SEPARADOR).map((campo) => campo.trim());
    const palabra = normalizar(campos[0] ?? '');

    if (palabra === CABECERA_DE_SALUD.toLowerCase()) {
      const version = Number(campos[1] ?? VERSION_DEL_FORMATO);
      if (!Number.isInteger(version) || version < 1 || version > VERSION_DEL_FORMATO) {
        return { ok: false, motivo: 'version-no-compatible' };
      }
      conCabecera = true;
      continue;
    }

    const clave = campos.map(normalizar).join(SEPARADOR);
    if (vistas.has(clave)) {
      repetidas += 1;
      continue;
    }
    vistas.add(clave);

    const metrica = PALABRAS_CLAVE[palabra];
    const motivo = metrica === undefined ? 'tipo-desconocido' : procesar(metrica, campos.slice(1), contexto, acumulado);
    if (motivo === null) validas += 1;
    else if (descartadas.length < DESCARTES_MAXIMOS) descartadas.push({ linea: indice + 1, motivo, texto: linea.slice(0, 80) });
  }

  if (validas === 0 && !conCabecera) return { ok: false, motivo: 'no-reconocido' };

  const totalDelDia = (mapa: Map<string, Map<number, number>>): [string, number][] =>
    [...mapa].map(([fecha, valores]) => [fecha, [...valores.values()].reduce((suma, valor) => suma + valor, 0)]);
  const mediaDelDia = (mapa: Map<string, Map<number, number>>): [string, number][] =>
    [...mapa].map(([fecha, valores]) => [fecha, [...valores.values()].reduce((suma, valor) => suma + valor, 0) / valores.size]);

  const datos: DatosDeSalud = {
    peso: [...acumulado.peso.entries()]
      .sort(([a], [b]) => Number(a) - Number(b))
      .map(([, peso]) => peso),
    pulso: mediaDelDia(acumulado.pulso)
      .map(([fecha, lpm]) => ({ fecha, lpm: Math.round(lpm) }))
      .sort(porFecha),
    activas: totalDelDia(acumulado.activas)
      .filter(([, kcal]) => dentro(kcal, RANGO_ACTIVAS_KCAL))
      .map(([fecha, kcal]) => ({ fecha, kcal: Math.round(kcal) }))
      .sort(porFecha),
    pasos: totalDelDia(acumulado.pasos)
      .filter(([, pasos]) => dentro(pasos, RANGO_PASOS))
      .map(([fecha, pasos]) => ({ fecha, pasos: Math.round(pasos) }))
      .sort(porFecha),
    sueno: [...acumulado.sueno]
      .map(([fecha, tramos]): SuenoDeSalud => {
        const hayFases = tramos.dormido.length > 0;
        const minutos = Math.round(minutosCubiertos(hayFases ? tramos.dormido : tramos.enCama));
        return { fecha, minutos, precision: hayFases ? 'dormido' : 'en-cama' };
      })
      .filter((noche) => noche.minutos > 0 && noche.minutos <= MINUTOS_DE_UN_DIA)
      .sort(porFecha),
    entrenos: [...acumulado.entrenos.values()]
      .sort((a, b) => a.orden - b.orden)
      .map(({ orden: _orden, ...entreno }) => entreno),
  };

  return {
    ok: true,
    datos,
    sinDatos: METRICAS.filter((metrica) => datos[metrica].length === 0),
    lineasValidas: validas,
    repetidas,
    descartadas,
  };
}
