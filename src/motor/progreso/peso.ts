/**
 * Peso: tendencia a partir de pesajes sueltos, ritmo real y comparación con el ritmo previsto.
 *
 * El peso de un día sube y baja por el agua, la sal, la hora y lo que haya en el intestino, así
 * que un pesaje suelto no dice nada. La tendencia se saca con una recta robusta (Theil-Sen)
 * sobre las últimas cuatro semanas: un día raro apenas la mueve. Las ventanas y los mínimos de
 * datos los aprobó el revisor con cambios (docs/referencias.md, apartado 22; P1 y P3 están aquí).
 * Detalle en docs/motor-progreso.md, apartados 2 y 14.
 */
import { diasEntre, fechaValida } from '../entreno/fechas';
import { ritmoMaximoAdmitidoPct } from '../plazo';
import type { Objetivo } from '../tipos';
import { LIMITES } from '../validacion';
import { mediana, rectaRobusta } from './estadistica';

/** Días hacia atrás que entran en la tendencia y en el ritmo. Cuatro semanas enteras, para que el vaivén de la semana no la sesgue. */
export const VENTANA_DE_TENDENCIA_DIAS = 28;
/** Días distintos con pesaje que hacen falta en la ventana para opinar sobre el ritmo. */
export const PESAJES_MINIMOS_PARA_OPINAR = 5;
/**
 * Días que deben separar el primer pesaje del último para opinar sobre el ritmo. Son las dos
 * semanas seguidas del aviso N3 (docs/referencias.md, apartado 15; `SEMANAS_SEGUIDAS_PARA_AVISAR`).
 */
export const DIAS_MINIMOS_PARA_OPINAR = 14;
/** Un pesaje de hace más días ya no vale como peso de hoy. */
export const DIAS_DE_PESAJE_RECIENTE = 7;
/** Sin datos para la recta, la tendencia es la mediana de los pesajes de estos últimos días. */
export const VENTANA_CORTA_DIAS = 7;

/** Margen para que los decimales del ordenador no cambien un resultado exacto. */
const TOLERANCIA = 1e-9;

export interface Pesaje {
  fecha: string;
  pesoKg: number;
}

export type MotivoDeDescarte = 'fecha-no-valida' | 'fecha-futura' | 'peso-fuera-de-rango';

export interface PesajeDescartado {
  pesaje: Pesaje;
  motivo: MotivoDeDescarte;
}

export interface PesoDelDia {
  fecha: string;
  /** Media de los pesajes de ese día. */
  pesoKg: number;
  pesajes: number;
}

/**
 * Ordena los pesajes y deja uno por día (la media, si hay varios). Los que no se pueden usar
 * (fecha que no existe, fecha posterior a `hoy`, peso fuera de los límites del motor) se
 * apartan y se devuelven para poder avisar: el motor nunca calcula con datos imposibles.
 */
export function pesosPorDia(pesajes: readonly Pesaje[], hoy: string): { dias: PesoDelDia[]; descartados: PesajeDescartado[] } {
  if (!fechaValida(hoy)) throw new RangeError(`Fecha no válida: ${hoy}`);
  const descartados: PesajeDescartado[] = [];
  const porFecha = new Map<string, number[]>();
  for (const pesaje of pesajes) {
    const { fecha, pesoKg } = pesaje;
    if (!fechaValida(fecha)) descartados.push({ pesaje, motivo: 'fecha-no-valida' });
    else if (diasEntre(fecha, hoy) < 0) descartados.push({ pesaje, motivo: 'fecha-futura' });
    else if (!Number.isFinite(pesoKg) || pesoKg < LIMITES.pesoKg.min || pesoKg > LIMITES.pesoKg.max) {
      descartados.push({ pesaje, motivo: 'peso-fuera-de-rango' });
    } else porFecha.set(fecha, [...(porFecha.get(fecha) ?? []), pesoKg]);
  }
  const dias = [...porFecha.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([fecha, kilos]) => ({ fecha, pesoKg: kilos.reduce((s, k) => s + k, 0) / kilos.length, pesajes: kilos.length }));
  return { dias, descartados };
}

/* --------------------------------------------------------------------------
   Tendencia
   -------------------------------------------------------------------------- */

export type MetodoDeTendencia =
  /** Recta robusta sobre las últimas cuatro semanas. */
  | 'recta'
  /** Pocos datos todavía: mediana de los pesajes de la última semana. */
  | 'mediana';

export interface PuntoDeTendencia {
  fecha: string;
  /** Peso medido ese día. */
  pesoKg: number;
  /** Peso de tendencia ese día, calculado solo con lo que se sabía hasta entonces. */
  tendenciaKg: number;
  metodo: MetodoDeTendencia;
}

export interface TendenciaDePeso {
  /** Un punto por día con pesaje, del más antiguo al más reciente. */
  puntos: PuntoDeTendencia[];
  /** La tendencia en el último día con pesaje. No se alarga hasta hoy. */
  actual: { fecha: string; pesoKg: number; metodo: MetodoDeTendencia; diasDesdeElUltimoPesaje: number };
  descartados: PesajeDescartado[];
}

export type ResultadoDeTendencia =
  | { ok: true; tendencia: TendenciaDePeso }
  | { ok: false; motivo: 'sin-pesajes'; descartados: PesajeDescartado[] };

/** Los días de `dias[0..i]` que caen dentro de `ventana` días hasta `dias[i]`, con `x` en días (0 = `dias[i]`). */
function ventanaHasta(dias: readonly PesoDelDia[], i: number, ventana: number): { x: number; y: number }[] {
  const fin = dias[i]!.fecha;
  const puntos: { x: number; y: number }[] = [];
  for (let k = i; k >= 0; k--) {
    const atras = diasEntre(dias[k]!.fecha, fin);
    if (atras > ventana) break;
    puntos.push({ x: -atras, y: dias[k]!.pesoKg });
  }
  return puntos.reverse();
}

function hayDatosParaLaRecta(puntos: readonly { x: number }[]): boolean {
  const primero = puntos[0];
  return puntos.length >= PESAJES_MINIMOS_PARA_OPINAR && primero !== undefined && -primero.x >= DIAS_MINIMOS_PARA_OPINAR;
}

/** La recta puede quedar unos gramos fuera de los límites de peso del motor aunque todos los pesajes estén dentro. */
function dentroDeLosLimites(kg: number): number {
  return Math.min(Math.max(kg, LIMITES.pesoKg.min), LIMITES.pesoKg.max);
}

/** Mediana de los pesajes de los 7 días que acaban en `dias[i]` (ese día incluido). */
function medianaCortaEn(dias: readonly PesoDelDia[], i: number): number {
  const recientes = ventanaHasta(dias, i, VENTANA_CORTA_DIAS).filter((p) => -p.x < VENTANA_CORTA_DIAS);
  return mediana(recientes.map((p) => p.y));
}

function tendenciaEn(dias: readonly PesoDelDia[], i: number): { kg: number; metodo: MetodoDeTendencia } {
  const puntos = ventanaHasta(dias, i, VENTANA_DE_TENDENCIA_DIAS);
  // La recta se lee en x = 0, que es el propio día: no se extrapola.
  if (hayDatosParaLaRecta(puntos)) return { kg: dentroDeLosLimites(rectaRobusta(puntos).origen), metodo: 'recta' };
  return { kg: medianaCortaEn(dias, i), metodo: 'mediana' };
}

/**
 * Tendencia del peso. Con cinco días de pesaje repartidos en al menos dos semanas, es el valor
 * de la recta robusta en ese día; con menos, la mediana de la última semana (con un solo
 * pesaje, ese pesaje). Sirve para el gráfico y como «peso de hoy» de la revisión semanal.
 */
export function tendenciaDePeso(pesajes: readonly Pesaje[], hoy: string): ResultadoDeTendencia {
  const { dias, descartados } = pesosPorDia(pesajes, hoy);
  const ultimo = dias[dias.length - 1];
  if (ultimo === undefined) return { ok: false, motivo: 'sin-pesajes', descartados };
  const puntos = dias.map((d, i) => {
    const { kg, metodo } = tendenciaEn(dias, i);
    return { fecha: d.fecha, pesoKg: d.pesoKg, tendenciaKg: kg, metodo };
  });
  const final = puntos[puntos.length - 1]!;
  return {
    ok: true,
    tendencia: {
      puntos,
      actual: { fecha: final.fecha, pesoKg: final.tendenciaKg, metodo: final.metodo, diasDesdeElUltimoPesaje: diasEntre(ultimo.fecha, hoy) },
      descartados,
    },
  };
}

/* --------------------------------------------------------------------------
   Peso para las paradas (docs/referencias.md, apartado 22, P1)
   -------------------------------------------------------------------------- */

export interface PesoParaParadas {
  fecha: string;
  /** Tendencia de ese día (la de `tendenciaDePeso`). */
  tendenciaKg: number;
  /** Mediana de los pesajes de los 7 días que acaban ese día. */
  medianaKg: number;
  /** El menor de los dos: el peso con el que se comprueban las paradas por IMC. */
  pesoKg: number;
}

/**
 * Un punto por día con pesaje, del más antiguo al más reciente, con el peso que se usa para las
 * paradas por IMC (18,5 y 16): **el menor** entre la tendencia y la mediana de los pesajes de los
 * últimos 7 días (P1). La recta robusta no ve una caída reciente que afecte a menos de un tercio
 * de los pesajes (medido por el revisor: 52,0 kg de tendencia con el peso real en 50,0); la
 * mediana corta sí. Ante la duda, el lado seguro. El plan se sigue calculando con la tendencia.
 */
export function pesosParaParadas(pesajes: readonly Pesaje[], hoy: string): PesoParaParadas[] {
  const { dias } = pesosPorDia(pesajes, hoy);
  return dias.map((d, i) => {
    const tendenciaKg = tendenciaEn(dias, i).kg;
    const medianaKg = medianaCortaEn(dias, i);
    return { fecha: d.fecha, tendenciaKg, medianaKg, pesoKg: Math.min(tendenciaKg, medianaKg) };
  });
}

/* --------------------------------------------------------------------------
   Ritmo real
   -------------------------------------------------------------------------- */

export interface RitmoDePeso {
  /** Kilos por semana: negativo si se baja, positivo si se sube. */
  kgPorSemana: number;
  /** Lo mismo en % del peso de tendencia por semana, con su signo. */
  pctPorSemana: number;
  /** Peso de tendencia en el último pesaje usado. */
  pesoDeTendenciaKg: number;
  /** Primer y último día con pesaje usados. */
  desde: string;
  hasta: string;
  /** Días distintos con pesaje usados. */
  pesajes: number;
  /** Días entre el primero y el último. */
  dias: number;
}

export type ResultadoDeRitmo =
  | { ok: true; ritmo: RitmoDePeso }
  /** Aún no se puede opinar: `faltan` dice cuántos pesajes y cuántos días más hacen falta. */
  | { ok: false; motivo: 'faltan-datos'; hay: { pesajes: number; dias: number }; faltan: { pesajes: number; dias: number } }
  /** El último pesaje es de hace más de una semana (o no hay ninguno). */
  | { ok: false; motivo: 'sin-pesaje-reciente'; ultimoPesaje: string | null };

/**
 * Ritmo real de cambio de peso: la pendiente de la recta robusta sobre los pesajes de las
 * últimas cuatro semanas. Solo opina con cinco días de pesaje, catorce días entre el primero y
 * el último y un pesaje de esta semana.
 *
 * `desde` (opcional) es el día desde el que rige el ritmo del plan actual: el del objetivo o el
 * de la última revisión que lo cambió. Los pesajes anteriores no cuentan, porque son de otro plan.
 */
export function ritmoDePeso(pesajes: readonly Pesaje[], hoy: string, opciones: { desde?: string | undefined } = {}): ResultadoDeRitmo {
  const { desde } = opciones;
  if (desde !== undefined && !fechaValida(desde)) throw new RangeError(`Fecha no válida: ${desde}`);
  const { dias } = pesosPorDia(pesajes, hoy);
  const ultimo = dias[dias.length - 1];
  if (ultimo === undefined) return { ok: false, motivo: 'sin-pesaje-reciente', ultimoPesaje: null };
  if (diasEntre(ultimo.fecha, hoy) > DIAS_DE_PESAJE_RECIENTE) return { ok: false, motivo: 'sin-pesaje-reciente', ultimoPesaje: ultimo.fecha };

  const usados = dias.filter(
    (d) => diasEntre(d.fecha, hoy) <= VENTANA_DE_TENDENCIA_DIAS && (desde === undefined || diasEntre(desde, d.fecha) >= 0),
  );
  const primero = usados[0];
  const separacion = primero === undefined ? 0 : diasEntre(primero.fecha, ultimo.fecha);
  if (primero === undefined || usados.length < PESAJES_MINIMOS_PARA_OPINAR || separacion < DIAS_MINIMOS_PARA_OPINAR) {
    return {
      ok: false,
      motivo: 'faltan-datos',
      hay: { pesajes: usados.length, dias: separacion },
      faltan: {
        pesajes: Math.max(0, PESAJES_MINIMOS_PARA_OPINAR - usados.length),
        dias: Math.max(0, DIAS_MINIMOS_PARA_OPINAR - separacion),
      },
    };
  }

  const recta = rectaRobusta(usados.map((d) => ({ x: -diasEntre(d.fecha, ultimo.fecha), y: d.pesoKg })));
  const kgPorSemana = recta.pendiente * 7;
  return {
    ok: true,
    ritmo: {
      kgPorSemana,
      pctPorSemana: (kgPorSemana / recta.origen) * 100,
      pesoDeTendenciaKg: recta.origen,
      desde: primero.fecha,
      hasta: ultimo.fecha,
      pesajes: usados.length,
      dias: separacion,
    },
  };
}

/* --------------------------------------------------------------------------
   Comparación con el ritmo previsto
   -------------------------------------------------------------------------- */

/** Por debajo de este ritmo (en % del peso por semana, en cualquier sentido) se considera que no hay avance. */
export const RITMO_SIN_AVANCE_PCT = 0.1;
/** Al mantener, hasta este ritmo (en cualquier sentido) el peso se da por estable. */
export const RITMO_ESTABLE_PCT = 0.25;
/** «Según lo previsto» es entre la mitad y una vez y media del ritmo previsto. */
export const MARGEN_DEL_RITMO_PREVISTO = 0.5;

export type EstadoDeRitmo =
  /** Más rápido que el máximo que la app admite: hay que aflojar (N3). */
  | 'por-encima-del-maximo'
  | 'mas-rapido-de-lo-previsto'
  | 'segun-lo-previsto'
  | 'mas-lento-de-lo-previsto'
  | 'sin-avance'
  /** El peso va hacia el lado contrario al objetivo. */
  | 'en-sentido-contrario'
  /** Solo al mantener. */
  | 'estable'
  | 'bajando'
  | 'subiendo';

export interface ComparacionDeRitmo {
  estado: EstadoDeRitmo;
  /**
   * Ritmo real en el sentido del objetivo, en % del peso por semana: positivo si se avanza
   * (se pierde al perder, se gana al ganar). Al mantener, el real con su signo.
   */
  realPctSemana: number;
  /** Ritmo previsto, en el mismo sentido. 0 al mantener. */
  previstoPctSemana: number;
  /**
   * Ritmo medido a partir del cual se está «por encima del máximo» (el de
   * `umbralDeRitmoExcesivoPct`; con ritmo prudente, 1,5 veces el recomendado). `null` al mantener.
   */
  maximoPctSemana: number | null;
}

/**
 * El criterio del plan y del plazo vive en plazo.ts (RP5); se reexporta aquí para quien ya lo
 * importaba de este archivo.
 */
export { ritmoMaximoAdmitidoPct };

/**
 * Con ritmo prudente, el ritmo medido solo se da por excesivo a partir de este múltiplo del
 * recomendado (P3, criterio del revisor): el recomendado no es un límite de salud, y sin margen
 * la mitad de las revisiones avisaban a quien perdía justo lo previsto.
 */
export const MARGEN_DEL_RITMO_PRUDENTE = 1.5;

/**
 * Ritmo medido, en % del peso por semana, por encima del cual la revisión avisa y afloja: el
 * máximo general (`ritmoMaximoAdmitidoPct` sin prudencia) y, con ritmo prudente, una vez y media
 * el recomendado (0,75 % al perder, 0,375 % al ganar) sin pasar de ese máximo general (P3).
 * El plan sigue sin pedir nunca más que el recomendado a quien va con ritmo prudente (N4).
 */
export function umbralDeRitmoExcesivoPct(objetivo: Exclude<Objetivo, 'mantener'>, pesoKg: number, prudente: boolean): number {
  const general = ritmoMaximoAdmitidoPct(objetivo, pesoKg, false);
  if (!prudente) return general;
  return Math.min(MARGEN_DEL_RITMO_PRUDENTE * ritmoMaximoAdmitidoPct(objetivo, pesoKg, true), general);
}

export type PeticionDeComparacion =
  | { objetivo: 'mantener'; /** Ritmo real con su signo (negativo = se baja). */ realPctSemana: number }
  | {
      objetivo: Exclude<Objetivo, 'mantener'>;
      realPctSemana: number;
      /** Ritmo previsto por el plan, positivo. */
      previstoPctSemana: number;
      /** De `umbralDeRitmoExcesivoPct`. */
      maximoPctSemana: number;
    };

/** Compara el ritmo real con el previsto. No juzga a la persona: solo clasifica las cifras. */
export function compararRitmo(peticion: PeticionDeComparacion): ComparacionDeRitmo {
  if (peticion.objetivo === 'mantener') {
    const real = peticion.realPctSemana;
    const estado: EstadoDeRitmo = Math.abs(real) <= RITMO_ESTABLE_PCT + TOLERANCIA ? 'estable' : real < 0 ? 'bajando' : 'subiendo';
    return { estado, realPctSemana: real, previstoPctSemana: 0, maximoPctSemana: null };
  }
  const { previstoPctSemana: previsto, maximoPctSemana: maximo } = peticion;
  const real = peticion.objetivo === 'perder-grasa' ? -peticion.realPctSemana : peticion.realPctSemana;
  let estado: EstadoDeRitmo;
  if (real > maximo + TOLERANCIA) estado = 'por-encima-del-maximo';
  else if (real < -RITMO_SIN_AVANCE_PCT - TOLERANCIA) estado = 'en-sentido-contrario';
  else if (previsto > 0 && real >= previsto * (1 - MARGEN_DEL_RITMO_PREVISTO) - TOLERANCIA && real <= previsto * (1 + MARGEN_DEL_RITMO_PREVISTO) + TOLERANCIA) {
    estado = 'segun-lo-previsto';
  } else if (previsto > 0 && real > previsto) estado = 'mas-rapido-de-lo-previsto';
  else if (real <= RITMO_SIN_AVANCE_PCT + TOLERANCIA) estado = 'sin-avance';
  else estado = previsto > 0 ? 'mas-lento-de-lo-previsto' : 'mas-rapido-de-lo-previsto';
  return { estado, realPctSemana: real, previstoPctSemana: previsto, maximoPctSemana: maximo };
}
