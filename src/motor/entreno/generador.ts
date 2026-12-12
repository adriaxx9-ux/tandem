/**
 * Generador del plan semanal de entrenamiento.
 *
 * 1. Días: se eligen los días de fuerza entre los disponibles, lo más separados posible; los
 *    demás disponibles son de cardio suave (dejando al menos un día de descanso).
 * 2. Sesiones: plantilla según el número de días de fuerza (plantillas.ts).
 * 3. Ejercicios: uno por hueco, con un azar reproducible entre los permitidos (material,
 *    limitaciones, nivel y riesgo), prefiriendo lo que le gusta y lo que ya tiene referencia.
 * 4. Series: se reparten para llevar cada grupo a su volumen objetivo sin pasar del máximo, sin
 *    pasar del tope por sesión y sin salirse de los minutos de cada sesión.
 * 5. Repeticiones, RIR, descanso y carga sugerida (progresion.ts). Semana 3: descarga.
 */
import { crearAzar, mezclar } from '../dieta/azar';
import type { ContextoDeEntreno } from './contexto';
import { diaDeLaSemana, fechaValida, sumarDias } from './fechas';
import { afectaA } from './limitaciones';
import { modoDeCarga } from './material';
import { DIVISIONES, HUECOS, chocan, type Hueco, type PlantillaDeSesion } from './plantillas';
import {
  DESCANSO_S,
  DIAS_DE_FUERZA_MAXIMOS,
  EJERCICIOS_DE_SESION_INCOMPLETA,
  EJERCICIOS_MAXIMOS_POR_SESION,
  FACTOR_SERIES_DESCARGA,
  ISOMETRICOS,
  REPETICIONES,
  REPETICIONES_PESO_CORPORAL,
  RIR_DESCARGA,
  RIR_POR_SEMANA,
  RIR_POR_SEMANA_COMPUESTO,
  SEGUNDOS_ISOMETRICO,
  SEMANA_DE_DESCARGA,
  SEMANAS_POR_BLOQUE,
  SERIES_DE_BASE,
  SERIES_MAXIMAS_POR_EJERCICIO,
  SERIES_MAXIMAS_POR_GRUPO_Y_SESION,
  SERIES_MINIMAS_POR_EJERCICIO,
  VOLUMEN_SEMANAL,
  rangosDeVolumen,
} from './prescripcion';
import { MINUTOS_CARDIO_SIN_PRUEBA } from './prueba';
import { sugerirCarga, type Prescripcion } from './progresion';
import { DESCANSO_APROXIMACION_S, SEGUNDOS_CAMBIO_DE_EJERCICIO, SEGUNDOS_POR_REPETICION, SEGUNDOS_PREPARAR_SERIE, minutosDeSesion, minutosFijos } from './tiempos';
import { aporteDe, volumenDe, volumenVacio } from './volumen';
import {
  DIAS,
  GRUPOS,
  GRUPOS_CON_OBJETIVO,
  MUSCULOS_DE_GRUPO,
  type AvisoDeEntreno,
  type Dia,
  type EjercicioDelMotor,
  type EjercicioPlanificado,
  type GrupoMuscular,
  type ItemDeCardio,
  type ItemDeMovilidad,
  type ModalidadDeCardio,
  type RangoDeVolumen,
  type RegistroDeEjercicio,
  type SemanaDeEntreno,
  type SesionDeEntreno,
  type SinPlan,
  type TipoDeSesion,
} from './tipos';

/* --- Preferencias al elegir ejercicios (criterio propio) --- */

/** Peso de un ejercicio que coincide con algo que le gusta. */
export const FACTOR_FAVORITO = 3;
/** Peso de un ejercicio con carga de referencia (prueba o registro): así la progresión tiene de dónde partir. */
export const FACTOR_CON_REFERENCIA = 4;
/** Peso de máquinas y poleas para principiantes y en modo prudente: guían el movimiento. */
export const FACTOR_GUIADO = 1.5;
/**
 * En el gimnasio se prefieren los ejercicios con kilos (la carga se ajusta y la progresión se
 * mide); los de peso corporal y los de bandas o fitball pesan menos, pero siguen siendo posibles.
 */
export const FACTOR_EN_GIMNASIO: Readonly<Record<ReturnType<typeof modoDeCarga>, number>> = {
  kg: 1,
  'peso-corporal': 0.5,
  'sin-kg': 0.2,
};
/** Series de aproximación: una en los primeros ejercicios compuestos con kilos de cada sesión. Criterio propio. */
export const EJERCICIOS_CON_APROXIMACION = 2;
/** Descanso entre series de un isométrico. */
export const DESCANSO_ISOMETRICO_S = 60;
/**
 * Segundos de cada ejercicio de movilidad del calentamiento y de cada estiramiento final.
 * Criterio propio. Garber y otros (2011), en su resumen, dan 60 s en total por ejercicio de
 * flexibilidad; los «10-30 s por estiramiento» no se han verificado.
 */
export const SEGUNDOS_MOVILIDAD = 45;
export const SEGUNDOS_ESTIRAMIENTO = 30;
/** Minutos de cardio que se suman por semana del bloque. Criterio propio. */
export const SUBIDA_CARDIO_POR_SEMANA_MIN = 5;
/** Tope de minutos de una sesión de cardio suave. */
export const MINUTOS_CARDIO_MAXIMOS = 60;
/** Siempre queda al menos este número de días sin ninguna sesión. Criterio propio. */
export const DIAS_DE_DESCANSO_MINIMOS = 1;

const EPSILON = 1e-9;

export interface OpcionesDeSemana {
  semilla: number;
  /** 0, 1 o 2: semanas de carga; 3: descarga. */
  semanaDelBloque: number;
  /** Lunes de la semana (AAAA-MM-DD). Si se da, cada sesión lleva su fecha. */
  fechaLunes?: string;
  /** Lo registrado hasta ahora, para la carga sugerida. */
  historial?: readonly RegistroDeEjercicio[];
  /** Semana anterior: se conservan sus ejercicios por hueco mientras sigan permitidos. */
  anterior?: SemanaDeEntreno;
}

export type ResultadoDeSemana = { ok: true; semana: SemanaDeEntreno } | SinPlan;

/* --- Días --- */

function combinaciones<T>(lista: readonly T[], k: number): T[][] {
  if (k === 0) return [[]];
  if (lista.length < k) return [];
  const [primero, ...resto] = lista as [T, ...T[]];
  return [...combinaciones(resto, k - 1).map((c) => [primero, ...c]), ...combinaciones(resto, k)];
}

/** Huecos (en días) entre días elegidos de la semana, contando el paso del domingo al lunes. */
function separaciones(indices: readonly number[]): number[] {
  if (indices.length < 2) return [7];
  return indices.map((d, i) => {
    const siguiente = indices[(i + 1) % indices.length]!;
    return (siguiente - d + 7) % 7 || 7;
  });
}

/** Los `n` días de fuerza más repartidos entre los disponibles. Desempate: el más temprano. */
export function elegirDiasDeFuerza(disponibles: readonly Dia[], n: number): Dia[] {
  const indices = DIAS.map((d, i) => (disponibles.includes(d) ? i : -1)).filter((i) => i >= 0);
  let mejor: number[] = indices.slice(0, n);
  let mejorClave: number[] | undefined;
  const menor = (a: readonly number[], b: readonly number[]): boolean => {
    const i = a.findIndex((v, k) => v !== b[k]);
    return i >= 0 && a[i]! < b[i]!;
  };
  for (const c of combinaciones(indices, n)) {
    const s = separaciones(c);
    // Más separación mínima, menos días seguidos, menos dispersión. Las combinaciones salen en orden, así que gana la más temprana.
    const clave = [-Math.min(...s), s.filter((x) => x === 1).length, s.reduce((a, x) => a + x * x, 0)];
    if (mejorClave === undefined || menor(clave, mejorClave)) {
      mejor = c;
      mejorClave = clave;
    }
  }
  return mejor.map((i) => DIAS[i]!);
}

/* --- Ejercicios --- */

export function esCompuesto(e: EjercicioDelMotor): boolean {
  return !['aislamiento', 'nucleo', 'movilidad', 'cardio'].includes(e.patron);
}

function candidatosDeHueco(ctx: ContextoDeEntreno, hueco: Hueco, conFamilia: boolean): EjercicioDelMotor[] {
  const musculos = MUSCULOS_DE_GRUPO[hueco.grupo];
  return ctx.permitidos.filter(
    (e) =>
      e.tipo === 'fuerza' &&
      hueco.patrones.includes(e.patron) &&
      e.musculosPrincipales.some((m) => musculos.includes(m)) &&
      (!conFamilia || hueco.familias.includes(e.familia)),
  );
}

/** Ejercicios que pueden ocupar un hueco: los de sus familias o, si no hay, cualquiera de su patrón y grupo. */
export function candidatosPara(ctx: ContextoDeEntreno, hueco: Hueco): EjercicioDelMotor[] {
  const conFamilia = candidatosDeHueco(ctx, hueco, true);
  return conFamilia.length > 0 ? conFamilia : candidatosDeHueco(ctx, hueco, false);
}

/**
 * RE11 del revisor: en modo prudente se prefieren las máquinas y las poleas a estos ejercicios
 * de peso libre sin apoyo, cuando hay alternativa. Criterio de prudencia, sin fuente (ACSM 2009
 * admite el peso libre en mayores). Siguen permitidos: el usuario puede elegirlos al cambiar.
 */
export const CON_ALTERNATIVA_GUIADA_EN_PRUDENTE: readonly string[] = ['zancadas-mancuernas', 'peso-muerto-piernas-rigidas-mancuernas'];

const esGuiado = (e: EjercicioDelMotor): boolean => e.material[0] === 'maquina' || e.material[0] === 'polea';

/**
 * Candidatos entre los que se elige el ejercicio de un hueco. En modo prudente (RE11), si entre
 * ellos hay alguno de `CON_ALTERNATIVA_GUIADA_EN_PRUDENTE` y queda libre algún ejercicio en
 * máquina o polea para el mismo grupo (primero con el patrón del hueco; si no, con cualquier
 * patrón), se elige entre esos. Solo cuentan los que no están ya en otro hueco (`usados`): un
 * repetido dejaría la sesión con un ejercicio menos. Sin alternativa guiada libre no cambia nada.
 */
function candidatosAlElegir(ctx: ContextoDeEntreno, hueco: Hueco, usados: ReadonlySet<string>): EjercicioDelMotor[] {
  const candidatos = candidatosPara(ctx, hueco);
  if (!ctx.prudente || !candidatos.some((e) => CON_ALTERNATIVA_GUIADA_EN_PRUDENTE.includes(e.id))) return candidatos;
  const musculos = MUSCULOS_DE_GRUPO[hueco.grupo];
  const guiados = ctx.permitidos.filter(
    (e) => e.tipo === 'fuerza' && esGuiado(e) && !usados.has(e.id) && e.musculosPrincipales.some((m) => musculos.includes(m)),
  );
  const delPatron = guiados.filter((e) => hueco.patrones.includes(e.patron));
  if (delPatron.length > 0) return delPatron;
  return guiados.length > 0 ? guiados : candidatos;
}

function tieneReferencia(ctx: ContextoDeEntreno, id: string, historial: readonly RegistroDeEjercicio[]): boolean {
  return historial.some((r) => r.ejercicioId === id) || (ctx.valoracion?.referencias.some((r) => r.ejercicioId === id) ?? false);
}

function pesoDe(ctx: ContextoDeEntreno, e: EjercicioDelMotor, historial: readonly RegistroDeEjercicio[]): number {
  let peso = 1;
  if (ctx.esFavorito(e)) peso *= FACTOR_FAVORITO;
  if (tieneReferencia(ctx, e.id, historial)) peso *= FACTOR_CON_REFERENCIA;
  if (esGuiado(e) && (ctx.perfil === 'principiante' || ctx.perfil === 'prudente')) peso *= FACTOR_GUIADO;
  if (ctx.preferencias.lugar === 'gimnasio') peso *= FACTOR_EN_GIMNASIO[modoDeCarga(e)];
  return peso;
}

/** Un ejercicio por hueco. Devuelve también los huecos sin ningún ejercicio posible. */
function elegirEjercicios(
  ctx: ContextoDeEntreno,
  plantillas: readonly PlantillaDeSesion[],
  opciones: OpcionesDeSemana,
): { porHueco: Map<string, EjercicioDelMotor>; vacios: string[] } {
  const historial = opciones.historial ?? [];
  const fijados = new Map<string, string>();
  for (const s of opciones.anterior?.sesiones ?? []) for (const e of s.ejercicios) if (!fijados.has(e.hueco)) fijados.set(e.hueco, e.ejercicioId);

  const orden: string[] = [];
  for (const p of plantillas) for (const h of p.huecos) if (!orden.includes(h)) orden.push(h);

  const porHueco = new Map<string, EjercicioDelMotor>();
  const usados = new Set<string>();
  const vacios: string[] = [];
  orden.forEach((id, i) => {
    const hueco = HUECOS[id];
    if (hueco === undefined) return;
    const candidatos = candidatosAlElegir(ctx, hueco, usados);
    const fijado = fijados.get(id);
    const anterior = fijado === undefined ? undefined : [...candidatos, ...candidatosDeHueco(ctx, hueco, false)].find((e) => e.id === fijado);
    if (anterior !== undefined) {
      porHueco.set(id, anterior);
      usados.add(anterior.id);
      return;
    }
    const libres = candidatos.filter((e) => !usados.has(e.id));
    const lista = libres.length > 0 ? libres : candidatos;
    if (lista.length === 0) {
      vacios.push(id);
      return;
    }
    const azar = crearAzar(mezclar(opciones.semilla, i, id.length));
    const elegido = lista[azar.elegirIndice(lista.map((e) => pesoDe(ctx, e, historial)))]!;
    porHueco.set(id, elegido);
    usados.add(elegido.id);
  });
  return { porHueco, vacios };
}

/* --- Prescripción --- */

/**
 * Materiales sin kilos que, como el propio cuerpo, no permiten ajustar la carga: llevan el rango
 * del peso corporal (RE9: la rueda abdominal no debe ir a 10-15 como un aislamiento).
 */
const CON_RANGO_DE_PESO_CORPORAL: readonly string[] = ['rueda-abdominal'];

export interface PrescripcionCompleta extends Prescripcion {
  compuesto: boolean;
  descansoS: number;
  seriesDeAproximacion: number;
}

export function prescribir(ctx: ContextoDeEntreno, e: EjercicioDelMotor, semanaDelBloque: number): PrescripcionCompleta {
  const perfil = ctx.perfil;
  const descarga = semanaDelBloque === SEMANA_DE_DESCARGA;
  const compuesto = esCompuesto(e);
  const modo = modoDeCarga(e);
  const medida = ISOMETRICOS.includes(e.id) ? 'segundos' : 'repeticiones';
  const rango =
    medida === 'segundos'
      ? SEGUNDOS_ISOMETRICO[perfil]
      : modo === 'peso-corporal' || CON_RANGO_DE_PESO_CORPORAL.includes(e.material[0] ?? 'peso-corporal')
        ? REPETICIONES_PESO_CORPORAL[perfil]
        : REPETICIONES[perfil][compuesto ? 'compuesto' : 'aislamiento'];
  const tabla = compuesto ? RIR_POR_SEMANA_COMPUESTO : RIR_POR_SEMANA;
  const rirSemana = tabla[perfil][Math.min(semanaDelBloque, 2) as 0 | 1 | 2];
  return {
    medida,
    minimo: rango.min,
    maximo: rango.max,
    rir: descarga ? Math.max(RIR_DESCARGA, rirSemana) : rirSemana,
    descarga,
    compuesto,
    descansoS: medida === 'segundos' ? DESCANSO_ISOMETRICO_S : DESCANSO_S[perfil][compuesto ? 'compuesto' : 'aislamiento'],
    seriesDeAproximacion: compuesto && modo === 'kg' ? 1 : 0,
  };
}

/* --- Reparto de series --- */

interface Plaza {
  sesion: number;
  orden: number;
  hueco: string;
  ejercicio: EjercicioDelMotor;
  pres: PrescripcionCompleta;
  aporte: Record<GrupoMuscular, number>;
  series: number;
}

function segundosPorSerie(p: PrescripcionCompleta): number {
  const trabajo = p.medida === 'segundos' ? p.maximo : p.maximo * SEGUNDOS_POR_REPETICION;
  return SEGUNDOS_PREPARAR_SERIE + trabajo + p.descansoS;
}

function segundosDeApertura(p: PrescripcionCompleta): number {
  const trabajo = p.medida === 'segundos' ? p.maximo : p.maximo * SEGUNDOS_POR_REPETICION;
  return SEGUNDOS_CAMBIO_DE_EJERCICIO + p.seriesDeAproximacion * (SEGUNDOS_PREPARAR_SERIE + trabajo + DESCANSO_APROXIMACION_S);
}

interface Reparto {
  plazas: Plaza[];
  volumen: Record<GrupoMuscular, number>;
}

/**
 * Reparte las series de la semana en dos pasos: primero la estructura (cada hueco, por orden de
 * prioridad, con sus series de base mientras su grupo necesite volumen y quepa) y después el
 * relleno (series sueltas por orden de prioridad, primero hasta el mínimo y luego hasta el
 * objetivo de cada grupo).
 * Nunca se pasa del máximo semanal de un grupo, del tope por sesión, del tope por ejercicio,
 * del número de ejercicios por sesión ni de los minutos disponibles.
 */
function repartirSeries(
  ctx: ContextoDeEntreno,
  plazas: Plaza[],
  presupuestoS: readonly number[],
  rangos: Record<GrupoMuscular, { min: number; objetivo: number; max: number }>,
): Reparto {
  const perfil = ctx.perfil;
  const volumen = volumenVacio();
  const porSesion = presupuestoS.map(() => volumenVacio());
  const usado = presupuestoS.map(() => 0);
  const abiertos = presupuestoS.map(() => 0);
  const maxEjercicio = SERIES_MAXIMAS_POR_EJERCICIO[perfil];
  const maxSesion = SERIES_MAXIMAS_POR_GRUPO_Y_SESION[perfil];

  const coste = (p: Plaza, n: number): number => (p.series === 0 ? segundosDeApertura(p.pres) : 0) + n * segundosPorSerie(p.pres);
  const cabe = (p: Plaza, n: number): boolean => {
    if (p.series + n > maxEjercicio) return false;
    if (p.series === 0 && abiertos[p.sesion]! >= EJERCICIOS_MAXIMOS_POR_SESION) return false;
    if (usado[p.sesion]! + coste(p, n) > presupuestoS[p.sesion]! + EPSILON) return false;
    return GRUPOS.every(
      (g) =>
        p.aporte[g] === 0 ||
        (volumen[g] + n * p.aporte[g] <= rangos[g].max + EPSILON && porSesion[p.sesion]![g] + n * p.aporte[g] <= maxSesion + EPSILON),
    );
  };
  const falta = (p: Plaza): boolean => GRUPOS.some((g) => p.aporte[g] === 1 && volumen[g] < rangos[g].objetivo - EPSILON);
  const anadir = (p: Plaza, n: number): void => {
    usado[p.sesion]! += coste(p, n);
    if (p.series === 0) abiertos[p.sesion]! += 1;
    p.series += n;
    for (const g of GRUPOS) {
      volumen[g] += n * p.aporte[g];
      porSesion[p.sesion]![g] += n * p.aporte[g];
    }
  };

  // 1. Estructura: se abren los huecos por orden de prioridad (alternando sesiones) con las series
  //    de base, o con el mínimo si no caben. Los que no caben se quedan fuera.
  const base = SERIES_DE_BASE[perfil];
  const maxOrden = Math.max(0, ...plazas.map((p) => p.orden));
  for (let orden = 0; orden <= maxOrden; orden++) {
    for (const p of plazas.filter((x) => x.orden === orden)) {
      if (!falta(p)) continue;
      if (cabe(p, base)) anadir(p, base);
      else if (cabe(p, SERIES_MINIMAS_POR_EJERCICIO)) anadir(p, SERIES_MINIMAS_POR_EJERCICIO);
    }
  }

  // 2. Relleno: series sueltas en los ejercicios ya abiertos cuyo grupo principal aún necesite
  //    volumen, por orden de prioridad del hueco y empezando por la sesión menos llena. Primero
  //    hasta el mínimo de cada grupo y después hasta el objetivo, para que lleguen al mínimo
  //    cuantos más grupos mejor.
  const llenado = (s: number): number => usado[s]! / presupuestoS[s]!;
  for (const meta of ['min', 'objetivo'] as const) {
    const necesita = (p: Plaza): boolean => GRUPOS.some((g) => p.aporte[g] === 1 && volumen[g] < rangos[g][meta] - EPSILON);
    for (;;) {
      let mejor: Plaza | undefined;
      for (const p of plazas) {
        if (p.series === 0 || !necesita(p) || !cabe(p, 1)) continue;
        if (
          mejor === undefined ||
          p.orden < mejor.orden ||
          (p.orden === mejor.orden && llenado(p.sesion) < llenado(mejor.sesion) - EPSILON)
        ) {
          mejor = p;
        }
      }
      if (mejor === undefined) break;
      anadir(mejor, 1);
    }
  }
  return { plazas, volumen };
}

/* --- Movilidad y cardio --- */

const CALENTAMIENTO_TORSO = ['circulos-brazos', 'estiramiento-gato', 'circulos-munecas'];
const CALENTAMIENTO_PIERNA = ['circulos-cadera', 'balanceos-laterales-pierna', 'circulos-tobillos', 'gusano'];
const CALMA_TORSO = ['estiramiento-hombro', 'estiramiento-espalda-alta', 'estiramiento-triceps', 'estiramiento-biceps', 'postura-nino'];
const CALMA_PIERNA = ['estiramiento-gluteo-figura-4', 'estiramiento-gemelos-pared', 'estiramiento-cuadriceps-lado', 'estiramiento-isquios-tumbado', 'estiramiento-rodilla-pecho', 'estiramiento-flexores-cadera'];

const trabajaTorso = (t: TipoDeSesion): boolean => t === 'completo' || t === 'torso' || t === 'empuje' || t === 'tiron';
const trabajaPierna = (t: TipoDeSesion): boolean => t === 'completo' || t === 'pierna' || t === 'cardio';

function itemsDe(ctx: ContextoDeEntreno, ids: readonly string[], cuantos: number, segundos: number, ya: Set<string>): ItemDeMovilidad[] {
  const items: ItemDeMovilidad[] = [];
  for (const id of ids) {
    if (items.length >= cuantos) break;
    const e = ctx.porId.get(id);
    if (e === undefined || ya.has(id) || !ctx.esPermitido(e)) continue;
    items.push({ ejercicioId: e.id, nombre: e.nombre, segundos });
    ya.add(id);
  }
  return items;
}

export function movilidadDeSesion(ctx: ContextoDeEntreno, tipo: TipoDeSesion, minutos: number): { calentamiento: ItemDeMovilidad[]; vueltaALaCalma: ItemDeMovilidad[] } {
  const corta = minutosFijos(minutos).calma < 2;
  const ya = new Set<string>();
  const calentamiento =
    tipo === 'completo'
      ? [...itemsDe(ctx, CALENTAMIENTO_TORSO, 1, SEGUNDOS_MOVILIDAD, ya), ...itemsDe(ctx, CALENTAMIENTO_PIERNA, 1, SEGUNDOS_MOVILIDAD, ya)]
      : tipo === 'cardio'
        ? []
        : itemsDe(ctx, trabajaTorso(tipo) ? CALENTAMIENTO_TORSO : CALENTAMIENTO_PIERNA, 2, SEGUNDOS_MOVILIDAD, ya);
  const aMejorar = ctx.valoracion?.movilidadAMejorar ?? [];
  const deMejora = ctx.permitidos
    .filter((e) => (e.tipo === 'estiramiento' || e.tipo === 'movilidad') && aMejorar.includes(e.familia))
    .map((e) => e.id);
  const propios = [...(trabajaTorso(tipo) ? CALMA_TORSO : []), ...(trabajaPierna(tipo) ? CALMA_PIERNA : [])];
  const vueltaALaCalma = itemsDe(ctx, [...deMejora, ...propios], corta ? 1 : 2, SEGUNDOS_ESTIRAMIENTO, ya);
  return { calentamiento, vueltaALaCalma };
}

/** Modalidades de cardio de impacto alto, que excluyen las limitaciones de piernas y espalda y el modo prudente. */
const IMPACTO_ALTO: readonly ModalidadDeCardio[] = ['correr'];
const ZONAS_SIN_IMPACTO = ['rodilla', 'tobillo', 'cadera', 'lumbar'];

const PALABRAS_DE_CARDIO: readonly (readonly [string, ModalidadDeCardio])[] = [
  ['correr', 'correr'],
  ['running', 'correr'],
  ['trotar', 'correr'],
  ['bici', 'bicicleta'],
  ['ciclismo', 'bicicleta'],
  ['spinning', 'bicicleta'],
  ['nadar', 'nadar'],
  ['natacion', 'nadar'],
  ['piscina', 'nadar'],
  ['caminar', 'andar'],
  ['andar', 'andar'],
  ['senderismo', 'andar'],
  ['eliptica', 'eliptica'],
  ['remo', 'remo'],
];

const EJERCICIO_DE_MODALIDAD: Partial<Record<ModalidadDeCardio, string>> = {
  correr: 'cinta-correr',
  bicicleta: 'bici-estatica',
  eliptica: 'eliptica',
  remo: 'remo-ergometro',
};

function normalizarCorto(t: string): string {
  return t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

/** Modalidad de cardio: la que le gusta si es segura con sus limitaciones; si no, bicicleta estática en el gimnasio o andar. */
export function modalidadDeCardio(ctx: ContextoDeEntreno): { modalidad: ModalidadDeCardio; ejercicioId?: string } {
  const sinImpacto = ctx.prudente || ctx.zonas.some((z) => ZONAS_SIN_IMPACTO.includes(z));
  const posible = (m: ModalidadDeCardio): { modalidad: ModalidadDeCardio; ejercicioId?: string } | undefined => {
    if (sinImpacto && IMPACTO_ALTO.includes(m)) return undefined;
    if (m === 'nadar' && ctx.zonas.includes('hombro')) return undefined;
    const id = EJERCICIO_DE_MODALIDAD[m];
    const e = id === undefined ? undefined : ctx.porId.get(id);
    // Si la máquina equivalente choca con una limitación, tampoco se propone fuera del gimnasio.
    if (e !== undefined && ctx.zonas.some((z) => afectaA(z, e))) return undefined;
    if (e !== undefined && ctx.esPermitido(e)) return { modalidad: m, ejercicioId: e.id };
    // Elíptica y remo solo existen como máquina; correr, bici, nadar y andar también fuera.
    if (m === 'eliptica' || m === 'remo') return undefined;
    return { modalidad: m };
  };
  for (const texto of ctx.preferencias.preferencias) {
    const t = normalizarCorto(texto);
    for (const [palabra, m] of PALABRAS_DE_CARDIO) {
      if (t.includes(palabra)) {
        const r = posible(m);
        if (r) return r;
      }
    }
  }
  if (ctx.preferencias.lugar === 'gimnasio') {
    for (const m of ['bicicleta', 'eliptica'] as const) {
      const id = EJERCICIO_DE_MODALIDAD[m]!;
      const e = ctx.porId.get(id);
      if (e !== undefined && ctx.esPermitido(e)) return { modalidad: m, ejercicioId: id };
    }
  }
  return { modalidad: 'andar' };
}

function minutosDeCardio(ctx: ContextoDeEntreno, semanaDelBloque: number, minutosSesion: number): number {
  const base = ctx.valoracion?.minutosDeCardio ?? (ctx.prudente ? MINUTOS_CARDIO_SIN_PRUEBA.prudente : MINUTOS_CARDIO_SIN_PRUEBA.normal);
  const subida = semanaDelBloque === SEMANA_DE_DESCARGA ? 0 : SUBIDA_CARDIO_POR_SEMANA_MIN * semanaDelBloque;
  const fijos = minutosFijos(minutosSesion);
  const hueco = minutosSesion - fijos.calentamiento - fijos.calma;
  return Math.max(0, Math.min(base + subida, hueco, MINUTOS_CARDIO_MAXIMOS));
}

/* --- Semana --- */

/** Avisos de sesiones de fuerza que cargan los mismos grupos en días seguidos (también de domingo a lunes). */
export function avisoDiasSeguidos(sesiones: readonly SesionDeEntreno[]): AvisoDeEntreno[] {
  const fuerza = sesiones.filter((s) => s.tipo !== 'cardio' && s.tipo !== 'descanso');
  const avisos: AvisoDeEntreno[] = [];
  if (fuerza.length < 2) return avisos;
  fuerza.forEach((s, i) => {
    const siguiente = fuerza[(i + 1) % fuerza.length]!;
    if (siguiente === s) return;
    const separacion = (DIAS.indexOf(siguiente.dia) - DIAS.indexOf(s.dia) + 7) % 7;
    if (separacion === 1 && chocan(s.tipo, siguiente.tipo)) avisos.push({ tipo: 'dias-seguidos', dias: [s.dia, siguiente.dia] });
  });
  return avisos;
}

/**
 * Rangos de volumen de la semana: los del perfil, sin mínimo para los grupos que no tienen
 * ningún ejercicio de fuerza permitido (por material o limitaciones).
 */
export function rangosDelContexto(ctx: ContextoDeEntreno): Record<GrupoMuscular, RangoDeVolumen> {
  const sinEjercicios = new Set<GrupoMuscular>(
    GRUPOS.filter((g) => !ctx.permitidos.some((e) => e.tipo === 'fuerza' && e.musculosPrincipales.some((m) => MUSCULOS_DE_GRUPO[g].includes(m)))),
  );
  return rangosDeVolumen(ctx.perfil, sinEjercicios);
}

/** Comprueba la semana del bloque y el lunes. */
export function validarOpciones(opciones: Pick<OpcionesDeSemana, 'semanaDelBloque' | 'fechaLunes'>): SinPlan | undefined {
  const s = opciones.semanaDelBloque;
  if (!Number.isInteger(s) || s < 0 || s >= SEMANAS_POR_BLOQUE) return { ok: false, motivo: 'semana-no-valida' };
  if (opciones.fechaLunes !== undefined && (!fechaValida(opciones.fechaLunes) || diaDeLaSemana(opciones.fechaLunes) !== 0)) {
    return { ok: false, motivo: 'fecha-no-valida', detalle: 'la fecha debe ser un lunes' };
  }
  return undefined;
}

/** Construye el ejercicio planificado con su carga. */
export function planificar(
  ctx: ContextoDeEntreno,
  e: EjercicioDelMotor,
  hueco: string,
  series: number,
  pres: PrescripcionCompleta,
  historial: readonly RegistroDeEjercicio[],
  fecha: string | undefined,
): EjercicioPlanificado {
  const referencia = ctx.valoracion?.referencias.find((r) => r.ejercicioId === e.id);
  const sugerida = sugerirCarga({
    ejercicio: e,
    prescripcion: pres,
    perfil: ctx.perfil,
    registros: historial.filter((r) => r.ejercicioId === e.id),
    ...(referencia !== undefined ? { referencia } : {}),
    ...(fecha !== undefined ? { fecha } : {}),
  });
  // Un solo margen por serie (E4): con carga por elegir, el RIR de la serie es el mayor de los dos.
  const rir = sugerida.carga.tipo === 'por-elegir' ? Math.max(pres.rir, sugerida.carga.rirMinimo) : pres.rir;
  const carga = sugerida.carga.tipo === 'por-elegir' ? { ...sugerida.carga, rirMinimo: rir } : sugerida.carga;
  return {
    ejercicioId: e.id,
    nombre: e.nombre,
    patron: e.patron,
    hueco,
    compuesto: pres.compuesto,
    series,
    seriesDeAproximacion: pres.seriesDeAproximacion,
    medida: pres.medida,
    minimo: pres.minimo,
    maximo: pres.maximo,
    objetivo: sugerida.objetivo,
    rir,
    descansoS: pres.descansoS,
    carga,
    ...(sugerida.subirDificultad ? { subirDificultad: true } : {}),
  };
}

/**
 * Plan de una semana. Misma entrada, mismo plan. Sin plan si la semana o la fecha no son
 * válidas. El contexto ya garantiza que la persona no requiere un profesional.
 */
export function generarSemana(ctx: ContextoDeEntreno, opciones: OpcionesDeSemana): ResultadoDeSemana {
  const invalida = validarOpciones(opciones);
  if (invalida) return invalida;
  const { semanaDelBloque, fechaLunes } = opciones;
  const historial = opciones.historial ?? [];
  const descarga = semanaDelBloque === SEMANA_DE_DESCARGA;
  const minutos = ctx.preferencias.minutosPorSesion;
  const avisos: AvisoDeEntreno[] = [...ctx.avisos];

  // 1. Días.
  const disponibles = DIAS.filter((d) => ctx.preferencias.dias.includes(d));
  const maxFuerza = DIAS_DE_FUERZA_MAXIMOS[ctx.perfil];
  const nFuerza = Math.min(disponibles.length, maxFuerza);
  if (disponibles.length > maxFuerza) avisos.push({ tipo: 'dias-de-fuerza-limitados', pedidos: disponibles.length, programados: nFuerza });
  const diasFuerza = elegirDiasDeFuerza(disponibles, nFuerza);
  const libres = disponibles.filter((d) => !diasFuerza.includes(d));
  const maxCardio = Math.max(0, 7 - DIAS_DE_DESCANSO_MINIMOS - nFuerza);
  const diasCardio = libres.slice(0, maxCardio);

  // 2 y 3. Plantillas y ejercicios.
  const plantillas = DIVISIONES[nFuerza] ?? [];
  const { porHueco, vacios } = elegirEjercicios(ctx, plantillas, opciones);
  for (const h of vacios) avisos.push({ tipo: 'hueco-sin-ejercicio', hueco: h });

  // 4. Series.
  const rangos = rangosDelContexto(ctx);
  const plazas: Plaza[] = [];
  plantillas.forEach((p, s) => {
    const vistos = new Set<string>();
    let conAproximacion = 0;
    p.huecos.forEach((h) => {
      const e = porHueco.get(h);
      if (e === undefined || vistos.has(e.id)) return;
      // El orden es el puesto entre los huecos que sí tienen ejercicio, no el de la plantilla:
      // si no, una sesión con muchos huecos vacíos llega siempre tarde al reparto y se queda
      // sin los ejercicios que sí podría hacer (punto 9 del apartado 21 de referencias.md).
      const orden = vistos.size;
      vistos.add(e.id);
      const pres = prescribir(ctx, e, 0);
      if (pres.seriesDeAproximacion > 0) {
        conAproximacion++;
        if (conAproximacion > EJERCICIOS_CON_APROXIMACION) pres.seriesDeAproximacion = 0;
      }
      plazas.push({ sesion: s, orden, hueco: h, ejercicio: e, pres, aporte: aporteDe(e), series: 0 });
    });
  });
  const presupuesto = plantillas.map(() => {
    const fijos = minutosFijos(minutos);
    return (minutos - fijos.calentamiento - fijos.calma) * 60;
  });
  // El reparto se hace siempre con la prescripción de una semana de carga, para que la descarga sea la misma semana con menos.
  repartirSeries(ctx, plazas, presupuesto, rangos);

  // 5. Sesiones.
  const fechaDe = (dia: Dia): string | undefined => (fechaLunes === undefined ? undefined : sumarDias(fechaLunes, DIAS.indexOf(dia)));
  const sesiones: SesionDeEntreno[] = [];
  plantillas.forEach((p, s) => {
    const dia = diasFuerza[s]!;
    const fecha = fechaDe(dia);
    const ejercicios = plazas
      .filter((x) => x.sesion === s && x.series > 0)
      .sort((a, b) => a.orden - b.orden)
      .map((x) => {
        const series = descarga ? Math.max(1, Math.round(x.series * FACTOR_SERIES_DESCARGA)) : x.series;
        const pres = { ...prescribir(ctx, x.ejercicio, semanaDelBloque), seriesDeAproximacion: x.pres.seriesDeAproximacion };
        return planificar(ctx, x.ejercicio, x.hueco, series, pres, historial, fecha);
      });
    const sesion: SesionDeEntreno = {
      dia,
      ...(fecha !== undefined ? { fecha } : {}),
      tipo: p.tipo,
      variante: p.variante,
      ejercicios,
      ...movilidadDeSesion(ctx, p.tipo, minutos),
      minutosDisponibles: minutos,
      minutosEstimados: 0,
      descarga,
    };
    sesion.minutosEstimados = minutosDeSesion(sesion);
    sesiones.push(sesion);
  });
  const modalidad = modalidadDeCardio(ctx);
  for (const dia of diasCardio) {
    const fecha = fechaDe(dia);
    const cardio: ItemDeCardio = { ...modalidad, minutos: minutosDeCardio(ctx, semanaDelBloque, minutos), intensidad: 'moderada' };
    const sesion: SesionDeEntreno = {
      dia,
      ...(fecha !== undefined ? { fecha } : {}),
      tipo: 'cardio',
      variante: '',
      ejercicios: [],
      ...movilidadDeSesion(ctx, 'cardio', minutos),
      cardio,
      minutosDisponibles: minutos,
      minutosEstimados: 0,
      descarga,
    };
    sesion.minutosEstimados = minutosDeSesion(sesion);
    sesiones.push(sesion);
  }
  sesiones.sort((a, b) => DIAS.indexOf(a.dia) - DIAS.indexOf(b.dia));

  // Volumen y avisos.
  const volumen = volumenDe(sesiones, ctx.porId);
  if (!descarga) {
    for (const g of GRUPOS_CON_OBJETIVO) {
      // Un grupo sin ningún ejercicio posible no tiene mínimo, pero se avisa con el mínimo del perfil.
      const minimo = rangos[g].min > 0 ? rangos[g].min : VOLUMEN_SEMANAL[ctx.perfil].min;
      if (volumen[g] < minimo - EPSILON) {
        const hayEjercicio = plazas.some((x) => x.aporte[g] === 1);
        avisos.push({ tipo: 'volumen-bajo', grupo: g, series: volumen[g], minimo, causa: hayEjercicio ? 'tiempo-o-topes' : 'sin-ejercicios' });
      }
    }
  }
  // E15: una sesión de fuerza con muy pocos ejercicios no es un entrenamiento completo. Se dice;
  // nunca se rellena con ejercicios que el material o las limitaciones excluyen. Los grupos sin
  // ningún ejercicio posible solo se nombran si explican las sesiones más cortas: es decir, si
  // esas sesiones llevan todos los ejercicios que tenían (no se ha quedado ninguno fuera por
  // los minutos o por los topes de series). Si no, la causa son los minutos y no se nombran.
  const porSesion = plantillas.map((_, s) => {
    const suyas = plazas.filter((x) => x.sesion === s);
    return { posibles: suyas.length, programados: suyas.filter((x) => x.series > 0).length };
  });
  const menos = Math.min(...porSesion.map((x) => x.programados));
  if (porSesion.length > 0 && menos <= EJERCICIOS_DE_SESION_INCOMPLETA) {
    const faltanEjercicios = porSesion.filter((x) => x.programados === menos).every((x) => x.programados === x.posibles);
    avisos.push({
      tipo: 'plan-incompleto',
      grupos: faltanEjercicios ? GRUPOS_CON_OBJETIVO.filter((g) => !plazas.some((x) => x.aporte[g] === 1)) : [],
      ejercicios: menos,
      sinBandasNiMancuernas: !ctx.material.includes('bandas') && !ctx.material.includes('mancuernas'),
    });
  }
  const provisionales = sesiones.reduce((n, s) => n + s.ejercicios.filter((e) => e.carga.tipo === 'por-elegir').length, 0);
  if (provisionales > 0) avisos.push({ tipo: 'cargas-provisionales', ejercicios: provisionales });
  avisos.push(...avisoDiasSeguidos(sesiones));

  return {
    ok: true,
    semana: {
      semilla: opciones.semilla,
      semanaDelBloque,
      descarga,
      ...(fechaLunes !== undefined ? { fechaLunes } : {}),
      sesiones,
      volumen,
      rangos,
      avisos,
    },
  };
}
