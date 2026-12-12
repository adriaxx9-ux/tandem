/**
 * Salvaguardas del motor de progreso exigidas por el revisor científico (docs/referencias.md,
 * apartado 22): las paradas por IMC que no se deshacen solas (P6), la pérdida de peso no buscada
 * acumulada (P4) y lo que pasa cuando quien pierde peso deja de pesarse (P7).
 *
 * Todo pasa por `calcularPlanBase` (N2): aquí solo se decide con qué peso y con qué objetivo se le
 * pregunta. Detalle en docs/motor-progreso.md, apartado 14.
 */
import { calcularPlanBase, type EntradaDePlan, type MotivoSinPlan } from '../plan';
import type { Objetivo } from '../tipos';
import { diasEntre, exigirFecha, sumarDias } from './fechas';
import { pesosParaParadas, type Pesaje, type PesoParaParadas } from './peso';

/** Margen para que los decimales del ordenador no cambien un resultado exacto. */
const TOLERANCIA = 1e-9;

/** La misma entrada con otro peso. */
export function conPeso(entrada: EntradaDePlan, pesoKg: number): EntradaDePlan {
  return { ...entrada, fisicos: { ...entrada.fisicos, pesoKg } };
}

/** Entrada de mantenimiento con los mismos datos: sin peso deseado ni ritmo. */
export function entradaDeMantener(entrada: EntradaDePlan): EntradaDePlan {
  const e: EntradaDePlan = { ...entrada, objetivo: 'mantener' };
  delete e.pesoDeseadoKg;
  delete e.ritmoPctSemana;
  return e;
}

/* --------------------------------------------------------------------------
   Paradas por IMC que no se deshacen solas (P6)
   -------------------------------------------------------------------------- */

/** Las paradas de `calcularPlanBase` que dependen del peso: IMC por debajo de 18,5 al perder, y por debajo de 16. */
export type MotivoDeParadaPorImc = Extract<MotivoSinPlan, 'perder-con-peso-bajo' | 'peso-muy-bajo'>;

export function esParadaPorImc(motivo: MotivoSinPlan): motivo is MotivoDeParadaPorImc {
  return motivo === 'perder-con-peso-bajo' || motivo === 'peso-muy-bajo';
}

export interface ParadaPorImc {
  /** Primer día con pesaje en que saltó la parada. */
  fecha: string;
  motivo: MotivoDeParadaPorImc;
  /** Peso para las paradas de ese día (P1). */
  pesoKg: number;
}

/** Lo mismo que `primeraParadaPorImc`, con la serie ya calculada. */
export function primeraParadaPorImcEn(
  base: EntradaDePlan,
  serie: readonly PesoParaParadas[],
  inicioDelObjetivo: string | undefined,
): ParadaPorImc | null {
  if (base.objetivo !== 'perder-grasa') return null;
  if (inicioDelObjetivo !== undefined) exigirFecha(inicioDelObjetivo);
  for (const punto of serie) {
    if (inicioDelObjetivo !== undefined && punto.fecha < inicioDelObjetivo) continue;
    const r = calcularPlanBase(conPeso(base, punto.pesoKg));
    if (!r.ok && esParadaPorImc(r.motivo)) return { fecha: punto.fecha, motivo: r.motivo, pesoKg: punto.pesoKg };
  }
  return null;
}

/**
 * Con objetivo de perder grasa: el primer día, desde que se fijó el objetivo, en que el peso para
 * las paradas (P1) hizo saltar una parada por IMC en `calcularPlanBase`. Si la hubo, la app ya no
 * ofrece un plan de pérdida por sí sola aunque los pesajes siguientes queden por encima del corte:
 * hace falta repetir el cuestionario, que mueve la fecha de inicio (P6). Con un pesaje por semana
 * la parada podría saltar y deshacerse por el vaivén del peso.
 *
 * Sin fecha de inicio se mira todo el historial (lo prudente). Con otro objetivo, `null`.
 */
export function primeraParadaPorImc(
  base: EntradaDePlan,
  pesajes: readonly Pesaje[],
  hoy: string,
  inicioDelObjetivo?: string,
): ParadaPorImc | null {
  return primeraParadaPorImcEn(base, pesosParaParadas(pesajes, hoy), inicioDelObjetivo);
}

/* --------------------------------------------------------------------------
   Pérdida no buscada acumulada (P4)
   -------------------------------------------------------------------------- */

/** Pérdida, en % del peso, a partir de la cual se recomienda consultar al médico (Gaddey y Holder 2021; P4). */
export const PERDIDA_NO_BUSCADA_ACUMULADA_PCT = 5;
/** Periodo en el que se mide esa pérdida: unos 6 meses (P4). */
export const DIAS_DE_PERDIDA_ACUMULADA = 183;
/** Días de un mes medio, solo para decir la duración en meses. */
const DIAS_POR_MES = 30.4375;

export interface PerdidaAcumulada {
  /** Lo perdido, en % del peso de referencia. */
  pct: number;
  /** Peso más alto del periodo: tendencia de un día con pesaje o peso al fijar el objetivo. */
  pesoDeReferenciaKg: number;
  /** Día de ese peso de referencia. */
  desde: string;
  /** Tendencia en el último pesaje. */
  pesoActualKg: number;
  /** Días entre la referencia y el último pesaje. */
  dias: number;
  /** Lo mismo en meses, redondeado y como mínimo 1: para el texto («en {meses}»). */
  meses: number;
}

/** Lo mismo que `perdidaNoBuscadaAcumulada`, con la serie ya calculada. */
export function perdidaNoBuscadaAcumuladaEn(
  base: EntradaDePlan,
  serie: readonly PesoParaParadas[],
  hoy: string,
  inicioDelObjetivo: string | undefined,
): PerdidaAcumulada | null {
  if (base.objetivo === 'perder-grasa') return null;
  exigirFecha(hoy);
  if (inicioDelObjetivo !== undefined) exigirFecha(inicioDelObjetivo);
  const actual = serie[serie.length - 1];
  if (actual === undefined) return null;

  const hace6Meses = sumarDias(hoy, -DIAS_DE_PERDIDA_ACUMULADA);
  const objetivoReciente = inicioDelObjetivo !== undefined && inicioDelObjetivo > hace6Meses && inicioDelObjetivo <= hoy;
  const desde = objetivoReciente ? inicioDelObjetivo : hace6Meses;
  const candidatos = serie.filter((p) => p.fecha >= desde).map((p) => ({ fecha: p.fecha, kg: p.tendenciaKg }));
  // El peso al fijar el objetivo es el del cuestionario: el de la entrada del perfil.
  if (objetivoReciente) candidatos.unshift({ fecha: inicioDelObjetivo, kg: base.fisicos.pesoKg });

  let referencia = candidatos[0];
  for (const c of candidatos) if (referencia === undefined || c.kg > referencia.kg) referencia = c;
  if (referencia === undefined) return null;

  const pct = ((referencia.kg - actual.tendenciaKg) / referencia.kg) * 100;
  if (pct < PERDIDA_NO_BUSCADA_ACUMULADA_PCT - TOLERANCIA) return null;
  const dias = Math.max(0, diasEntre(referencia.fecha, actual.fecha));
  return {
    pct,
    pesoDeReferenciaKg: referencia.kg,
    desde: referencia.fecha,
    pesoActualKg: actual.tendenciaKg,
    dias,
    meses: Math.max(1, Math.round(dias / DIAS_POR_MES)),
  };
}

/**
 * Al mantener o al ganar músculo: si la tendencia está un 5 % o más por debajo del peso más alto
 * de los últimos 6 meses, o del peso al fijar el objetivo si se fijó hace menos (P4). Con el más
 * alto, y no solo con el de hace 6 meses justos, no se escapa una pérdida que empezó más tarde;
 * es lo prudente. La fuente define el 5 % para mayores de 65 años; se aplica a todos por
 * prudencia (apartado 22). Al perder grasa, `null`: la pérdida es buscada.
 */
export function perdidaNoBuscadaAcumulada(entrada: {
  base: EntradaDePlan;
  pesajes: readonly Pesaje[];
  hoy: string;
  inicioDelObjetivo?: string | undefined;
}): PerdidaAcumulada | null {
  const { base, pesajes, hoy, inicioDelObjetivo } = entrada;
  return perdidaNoBuscadaAcumuladaEn(base, pesosParaParadas(pesajes, hoy), hoy, inicioDelObjetivo);
}

/* --------------------------------------------------------------------------
   Sin pesarse (P7)
   -------------------------------------------------------------------------- */

/** Días sin pesaje tras los que, al perder, hay aviso fijo en Hoy y en el plan (P7). */
export const DIAS_SIN_PESAJE_PARA_AVISAR = 14;
/** Días sin pesaje tras los que, al perder, se enseña el plan de mantener hasta que haya un pesaje (P7). */
export const DIAS_SIN_PESAJE_PARA_MANTENER = 28;

export type AvisoDePesaje =
  /** 14 días o más sin pesaje, perdiendo: aviso fijo. */
  | 'falta-pesaje'
  /** 28 días o más (o sin ninguna fecha de referencia), perdiendo: se enseña el plan de mantener. */
  | 'plan-de-mantener-hasta-pesarse';

export interface EstadoDelPesaje {
  /** Días desde el último pesaje o, si es posterior, desde el día en que se fijó el objetivo. `null` sin ninguna de las dos fechas. */
  diasSinPesaje: number | null;
  /** Solo con objetivo de perder grasa. */
  aviso: AvisoDePesaje | null;
}

/**
 * Cuánto hace que no hay pesaje y qué toca (P7). Sin pesajes, las paradas por IMC no saltan: por
 * eso, al perder, a los 14 días hay aviso fijo y a los 28 se deja de enseñar el plan de pérdida.
 * El peso del cuestionario cuenta como pesaje del día en que se fijó el objetivo. Sin ninguna
 * fecha no se sabe cuánto hace: se trata como 28 días (lo prudente; basta con pesarse).
 * Las fechas posteriores a `hoy` no cuentan.
 */
export function estadoDelPesaje(entrada: {
  hoy: string;
  objetivo: Objetivo;
  ultimoPesaje?: string | undefined;
  inicioDelObjetivo?: string | undefined;
}): EstadoDelPesaje {
  const { hoy, objetivo } = entrada;
  exigirFecha(hoy);
  let referencia: string | undefined;
  for (const fecha of [entrada.ultimoPesaje, entrada.inicioDelObjetivo]) {
    if (fecha === undefined) continue;
    exigirFecha(fecha);
    if (fecha <= hoy && (referencia === undefined || fecha > referencia)) referencia = fecha;
  }
  const diasSinPesaje = referencia === undefined ? null : diasEntre(referencia, hoy);
  if (objetivo !== 'perder-grasa') return { diasSinPesaje, aviso: null };
  let aviso: AvisoDePesaje | null = null;
  if (diasSinPesaje === null || diasSinPesaje >= DIAS_SIN_PESAJE_PARA_MANTENER) aviso = 'plan-de-mantener-hasta-pesarse';
  else if (diasSinPesaje >= DIAS_SIN_PESAJE_PARA_AVISAR) aviso = 'falta-pesaje';
  return { diasSinPesaje, aviso };
}
