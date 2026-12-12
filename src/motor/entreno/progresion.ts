/**
 * Progresión: carga sugerida a partir de lo registrado en la sesión anterior (doble
 * progresión: primero repeticiones, después carga), retomar tras un parón, descarga y qué hacer
 * cuando no se completa lo previsto. Detalle en docs/motor-entreno.md, apartado 8.
 */
import { diasEntre, fechaValida } from './fechas';
import { modoDeCarga, redondearAbajo, siguientePeso } from './material';
import {
  CUMPLIMIENTO_MINIMO_PARA_AVANZAR,
  DIAS_PARA_RETOMAR,
  DIAS_SIN_CIFRA,
  SESIONES_EN_TOPE_PARA_SUBIR,
  FACTOR_BAJADA,
  FACTOR_CARGA_DESCARGA,
  RIR_CARGA_PROVISIONAL,
  SEMANA_DE_DESCARGA,
  SEMANAS_POR_BLOQUE,
  SEMANAS_SIN_SESION_PARA_REINICIAR,
  SUBIDA_SEGUNDOS,
  TOPE_DE_SUBIDA,
  type PerfilDeCarga,
} from './prescripcion';
import type { ReferenciaDePrueba } from './prueba';
import { cargaPara } from './rm';
import type { Carga, EjercicioDelMotor, MotivoDeCarga, RegistroDeEjercicio } from './tipos';

const EPSILON = 1e-9;

/** Lo previsto para un ejercicio, sin la carga. */
export interface Prescripcion {
  medida: 'repeticiones' | 'segundos';
  minimo: number;
  maximo: number;
  rir: number;
  descarga: boolean;
}

export interface CargaSugerida {
  carga: Carga;
  /** Repeticiones (o segundos) que se buscan hoy. */
  objetivo: number;
  subirDificultad?: boolean;
}

/** Evaluación de una sesión registrada frente a lo que tenía previsto. */
export interface Evaluacion {
  /** Se hicieron menos series de las previstas (o ninguna). */
  incompleta: boolean;
  /** Todas las series llegaron al máximo del rango sin quedar por debajo del RIR previsto. */
  enTope: boolean;
  /** La mitad o más de las series quedaron por debajo del mínimo del rango. */
  pocas: boolean;
  /** Menos repeticiones (o segundos) hechas en una serie. */
  peor: number;
  /** Menor carga usada, si se registraron kilos. */
  kg?: number;
}

export function evaluarRegistro(registro: RegistroDeEjercicio): Evaluacion {
  const hechas = registro.series.filter((s) => s.repeticiones > 0);
  const incompleta = hechas.length < registro.seriesPrevistas || hechas.length === 0;
  const enTope =
    !incompleta && hechas.every((s) => s.repeticiones >= registro.maximo && (s.rir === undefined || s.rir >= registro.rirObjetivo));
  const debajo = hechas.filter((s) => s.repeticiones < registro.minimo).length;
  const pocas = hechas.length > 0 && debajo >= Math.ceil(hechas.length / 2);
  const kilos = hechas.map((s) => s.kg).filter((kg): kg is number => kg !== null && kg > 0);
  return {
    incompleta,
    enTope,
    pocas,
    peor: hechas.length > 0 ? Math.min(...hechas.map((s) => s.repeticiones)) : 0,
    ...(kilos.length > 0 ? { kg: Math.min(...kilos) } : {}),
  };
}

/** Factor de carga para retomar un ejercicio tras `dias` sin hacerlo (1 si no hace falta). */
export function factorParaRetomar(dias: number): number {
  return DIAS_PARA_RETOMAR.find((r) => dias >= r.dias)?.factor ?? 1;
}

const acotar = (n: number, min: number, max: number): number => Math.min(max, Math.max(min, n));

/**
 * Carga y objetivo de hoy para un ejercicio.
 * - Sin registros: desde la prueba de nivel (1RM estimado, carga para el mínimo del rango con
 *   el RIR previsto) o, sin prueba, carga provisional a elegir con al menos 3 RIR.
 * - Con registros: se evalúa la última sesión que no fue de descarga.
 * Garantía: la carga nunca pasa de la última registrada por más del tope del perfil.
 */
export function sugerirCarga(entrada: {
  ejercicio: EjercicioDelMotor;
  prescripcion: Prescripcion;
  perfil: PerfilDeCarga;
  /** Registros de este ejercicio (en cualquier orden). */
  registros?: readonly RegistroDeEjercicio[];
  referencia?: ReferenciaDePrueba;
  /** Día para el que se sugiere (AAAA-MM-DD), para saber si hay que retomar. */
  fecha?: string;
}): CargaSugerida {
  const { ejercicio, prescripcion: p, perfil } = entrada;
  const modo = modoDeCarga(ejercicio);
  const material = ejercicio.material[0] ?? 'peso-corporal';
  const registros = [...(entrada.registros ?? [])]
    .filter((r) => r.ejercicioId === ejercicio.id && fechaValida(r.fecha))
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  const ultimo = registros[registros.length - 1];
  const deCarga = registros.filter((r) => !r.descarga);
  const base = deCarga[deCarga.length - 1] ?? ultimo;
  const previa = deCarga.length >= 2 ? deCarga[deCarga.length - 2] : undefined;
  const fechaUltima = ultimo?.fecha ?? entrada.referencia?.fecha;
  const dias = entrada.fecha !== undefined && fechaUltima !== undefined && fechaValida(entrada.fecha) && fechaValida(fechaUltima)
    ? diasEntre(fechaUltima, entrada.fecha)
    : 0;
  const retomar = factorParaRetomar(dias);
  const sinKg: Carga = modo === 'peso-corporal' ? { tipo: 'peso-corporal' } : { tipo: 'sin-kg' };
  const provisional: Carga = { tipo: 'por-elegir', rirMinimo: Math.max(p.rir, RIR_CARGA_PROVISIONAL) };
  const kg = (valor: number | undefined, motivo: MotivoDeCarga): Carga =>
    valor === undefined ? provisional : { tipo: 'kg', kg: valor, motivo };

  /* Parón largo (E8): ni el último registro ni la prueba sirven para dar una cifra. */
  if (modo === 'kg' && dias >= DIAS_SIN_CIFRA) {
    return { carga: { tipo: 'por-elegir', rirMinimo: Math.max(p.rir, RIR_CARGA_PROVISIONAL), paron: true }, objetivo: p.minimo };
  }

  /* Sin registros */
  if (base === undefined) {
    const ref = entrada.referencia;
    if (modo === 'kg') {
      if (ref?.e1rmKg === undefined) return { carga: provisional, objetivo: p.minimo };
      const factor = retomar * (p.descarga ? FACTOR_CARGA_DESCARGA : 1);
      return { carga: kg(redondearAbajo(material, cargaPara(ref.e1rmKg, p.minimo, p.rir) * factor), 'desde-prueba'), objetivo: p.minimo };
    }
    const capacidad = p.medida === 'segundos' ? ref?.segundos : ref?.repeticiones;
    if (capacidad === undefined || retomar < 1 || p.descarga) return { carga: sinKg, objetivo: p.minimo };
    const margen = p.medida === 'segundos' ? SUBIDA_SEGUNDOS * p.rir : p.rir;
    const objetivo = acotar(capacidad - margen, p.minimo, p.maximo);
    return { carga: sinKg, objetivo, ...(capacidad - margen > p.maximo ? { subirDificultad: true } : {}) };
  }

  /* Con registros */
  const ev = evaluarRegistro(base);
  const paso = p.medida === 'segundos' ? SUBIDA_SEGUNDOS : 1;

  if (modo !== 'kg') {
    if (retomar < 1 || p.descarga || ev.pocas) return { carga: sinKg, objetivo: p.minimo };
    if (ev.incompleta) return { carga: sinKg, objetivo: acotar(ev.peor, p.minimo, p.maximo) };
    if (ev.enTope) return { carga: sinKg, objetivo: p.maximo, subirDificultad: true };
    return { carga: sinKg, objetivo: acotar(ev.peor + paso, p.minimo, p.maximo) };
  }

  if (ev.kg === undefined) return { carga: provisional, objetivo: p.minimo };
  const ultimoKg = ev.kg;
  if (retomar < 1) return { carga: kg(redondearAbajo(material, ultimoKg * retomar), 'retomar'), objetivo: p.minimo };
  if (p.descarga) return { carga: kg(redondearAbajo(material, ultimoKg * FACTOR_CARGA_DESCARGA), 'descarga'), objetivo: p.minimo };
  if (ev.incompleta) return { carga: kg(ultimoKg, 'repetir'), objetivo: acotar(ev.peor, p.minimo, p.maximo) };
  if (ev.pocas) return { carga: kg(redondearAbajo(material, ultimoKg * FACTOR_BAJADA), 'bajar'), objetivo: p.minimo };
  if (ev.enTope) {
    // E11: en principiante y prudente, dos sesiones seguidas en lo alto del rango con la misma carga.
    if (SESIONES_EN_TOPE_PARA_SUBIR[perfil] >= 2) {
      const antes = previa === undefined ? undefined : evaluarRegistro(previa);
      if (antes === undefined || !antes.enTope || antes.kg === undefined || Math.abs(antes.kg - ultimoKg) > EPSILON) {
        return { carga: kg(ultimoKg, 'confirmar-subida'), objetivo: p.maximo };
      }
    }
    const siguiente = siguientePeso(material, ultimoKg);
    if (siguiente <= ultimoKg * (1 + TOPE_DE_SUBIDA[perfil]) + EPSILON) {
      return { carga: kg(siguiente, 'subir'), objetivo: p.minimo };
    }
    return { carga: kg(ultimoKg, 'tope-de-subida'), objetivo: p.maximo };
  }
  return { carga: kg(ultimoKg, 'mantener'), objetivo: acotar(ev.peor + 1, p.minimo, p.maximo) };
}

/* --- Semanas del bloque --- */

export interface SiguienteSemana {
  semanaDelBloque: number;
  /** Empieza un bloque nuevo: conviene otra semilla (otros ejercicios) y repetir la prueba de nivel. */
  nuevoBloque: boolean;
  /** Se repite la semana porque se hizo menos de la mitad de lo previsto. */
  repetida: boolean;
}

/**
 * Semana del bloque que toca después de `actual`. Sin ninguna sesión registrada, nunca avanza
 * (E6: tampoco desde la descarga). Si se hizo menos de la mitad de las sesiones previstas, se
 * repite la semana (sin reproches: el plan no se acumula ni se recupera lo perdido); la
 * descarga con alguna sesión hecha no se repite.
 */
export function siguienteSemanaDelBloque(actual: number, cumplimiento: { previstas: number; hechas: number }): SiguienteSemana {
  const semana = acotar(Math.floor(actual), 0, SEMANAS_POR_BLOQUE - 1);
  const hechas = Number.isFinite(cumplimiento.hechas) ? Math.max(0, cumplimiento.hechas) : 0;
  if (hechas === 0) return { semanaDelBloque: semana, nuevoBloque: false, repetida: true };
  const fraccion = cumplimiento.previstas > 0 ? hechas / cumplimiento.previstas : 1;
  if (semana !== SEMANA_DE_DESCARGA && fraccion < CUMPLIMIENTO_MINIMO_PARA_AVANZAR) {
    return { semanaDelBloque: semana, nuevoBloque: false, repetida: true };
  }
  const siguiente = (semana + 1) % SEMANAS_POR_BLOQUE;
  return { semanaDelBloque: siguiente, nuevoBloque: siguiente === 0, repetida: false };
}

/**
 * Semana del bloque que toca hoy a partir de lo hecho en cada semana pasada, de la más antigua
 * a la más reciente. Sin semanas (la primera vez que se enseña el plan) o sin sesiones
 * registradas, es la semana 0 (E6). `bloques` cuenta los bloques terminados (para cambiar de
 * semilla al empezar uno nuevo).
 *
 * RE16: tras `SEMANAS_SIN_SESION_PARA_REINICIAR` semanas seguidas sin ninguna sesión, el bloque
 * vuelve a la semana 0 (con los mismos ejercicios: `bloques` no cambia). Para que cuente, quien
 * llama debe pasar también las semanas en que no se abrió la app, con `hechas: 0`.
 */
export function semanaDelBloqueSegunLoHecho(semanas: readonly { previstas: number; hechas: number }[]): { semanaDelBloque: number; bloques: number } {
  let semana = 0;
  let bloques = 0;
  let sinSesion = 0;
  for (const s of semanas) {
    sinSesion = Number.isFinite(s.hechas) && s.hechas > 0 ? 0 : sinSesion + 1;
    if (sinSesion >= SEMANAS_SIN_SESION_PARA_REINICIAR) {
      semana = 0;
      continue;
    }
    const r = siguienteSemanaDelBloque(semana, s);
    if (r.nuevoBloque) bloques++;
    semana = r.semanaDelBloque;
  }
  return { semanaDelBloque: semana, bloques };
}
