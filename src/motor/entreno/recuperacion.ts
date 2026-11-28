/**
 * Recuperación: el sueño de la noche y la energía del día ajustan la sesión a la baja. Nunca al
 * alza: con buen sueño y buena energía la sesión queda igual. Umbrales y factores en
 * docs/motor-entreno.md, apartado 10.
 */
import type { ContextoDeEntreno } from './contexto';
import { redondearAbajo } from './material';
import { RIR_CARGA_PROVISIONAL } from './prescripcion';
import { minutosDeSesion } from './tiempos';
import type { Carga, EjercicioPlanificado, SesionDeEntreno } from './tipos';

/**
 * Energía del día, en una escala de 1 a 5 que responde el usuario:
 * 1 muy baja (agotado), 2 baja, 3 normal, 4 buena, 5 muy buena.
 */
export const ESCALA_DE_ENERGIA = { min: 1, max: 5 } as const;

/**
 * Con `reducir` horas de sueño o menos se reduce la sesión (RE3: Craven y otros, 2022, definen
 * la falta de sueño como 6 horas o menos); por debajo de `suave`, sesión suave (criterio
 * propio). El «7 horas o más» de Watson y otros (2015) no se ha verificado en la fuente.
 */
export const HORAS_DE_SUENO = { reducir: 6, suave: 5 } as const;
/** Energía igual o menor que estos valores reduce la sesión. */
export const ENERGIA = { reducir: 2, suave: 1 } as const;

export type Semaforo = 'normal' | 'reducir' | 'suave';

/** Cómo se ajusta cada nivel. Criterio propio, en línea con la descarga. */
export const AJUSTE: Readonly<Record<Exclude<Semaforo, 'normal'>, { seriesMenos: number; factorSeries: number; factorCarga: number; rirMas: number; factorCardio: number }>> = {
  /** Una serie menos por ejercicio, un 10 % menos de carga y una repetición más en reserva. */
  reducir: { seriesMenos: 1, factorSeries: 1, factorCarga: 0.9, rirMas: 1, factorCardio: 0.75 },
  /** La mitad de las series, un 20 % menos de carga y dos repeticiones más en reserva. */
  suave: { seriesMenos: 0, factorSeries: 0.5, factorCarga: 0.8, rirMas: 2, factorCardio: 0.5 },
};

export interface EstadoDelDia {
  /** Horas dormidas anoche (de Salud o a mano). */
  horasDeSueno?: number;
  /** De 1 a 5. */
  energia?: number;
}

export function semaforoDe(estado: EstadoDelDia): { semaforo: Semaforo; motivos: ('sueno' | 'energia')[] } {
  const motivos: ('sueno' | 'energia')[] = [];
  let semaforo: Semaforo = 'normal';
  const empeorar = (s: Semaforo): void => {
    if (s === 'suave' || (s === 'reducir' && semaforo === 'normal')) semaforo = s;
  };
  const h = estado.horasDeSueno;
  if (h !== undefined && Number.isFinite(h) && h >= 0) {
    if (h < HORAS_DE_SUENO.suave) empeorar('suave');
    else if (h <= HORAS_DE_SUENO.reducir) empeorar('reducir');
    if (h <= HORAS_DE_SUENO.reducir) motivos.push('sueno');
  }
  const en = estado.energia;
  if (en !== undefined && Number.isFinite(en) && en >= ESCALA_DE_ENERGIA.min && en <= ESCALA_DE_ENERGIA.max) {
    if (en <= ENERGIA.suave) empeorar('suave');
    else if (en <= ENERGIA.reducir) empeorar('reducir');
    if (en <= ENERGIA.reducir) motivos.push('energia');
  }
  return { semaforo, motivos };
}

function bajarCarga(carga: Carga, material: Parameters<typeof redondearAbajo>[0] | undefined, factor: number, rirMas: number): Carga {
  if (carga.tipo === 'kg') {
    const kg = material === undefined ? undefined : redondearAbajo(material, carga.kg * factor);
    // Si ni el peso más ligero cabe, se deja elegir con más reserva.
    return kg === undefined ? { tipo: 'por-elegir', rirMinimo: RIR_CARGA_PROVISIONAL + rirMas } : { tipo: 'kg', kg: Math.min(kg, carga.kg), motivo: carga.motivo };
  }
  if (carga.tipo === 'por-elegir') return { ...carga, rirMinimo: carga.rirMinimo + rirMas };
  return carga;
}

/**
 * Ajusta una sesión al estado del día. Con semáforo normal devuelve la misma sesión.
 * Garantías: ninguna serie, carga, repetición objetivo ni minuto de cardio sube; el RIR no baja.
 */
export function ajustarPorRecuperacion(
  ctx: ContextoDeEntreno,
  sesion: SesionDeEntreno,
  estado: EstadoDelDia,
): { sesion: SesionDeEntreno; semaforo: Semaforo; motivos: ('sueno' | 'energia')[] } {
  const { semaforo, motivos } = semaforoDe(estado);
  if (semaforo === 'normal') return { sesion, semaforo, motivos };
  const a = AJUSTE[semaforo];
  const ejercicios = sesion.ejercicios.map((e): EjercicioPlanificado => {
    const series = Math.max(1, Math.min(e.series, Math.round(e.series * a.factorSeries) - a.seriesMenos));
    const material = ctx.porId.get(e.ejercicioId)?.material[0];
    const objetivo = semaforo === 'suave' ? e.minimo : Math.max(e.minimo, Math.min(e.objetivo, e.objetivo - 1));
    const carga = bajarCarga(e.carga, material, a.factorCarga, a.rirMas);
    // Un solo margen por serie (E4): con carga por elegir, RIR y margen de la carga coinciden.
    const rir = carga.tipo === 'por-elegir' ? Math.max(e.rir + a.rirMas, carga.rirMinimo) : e.rir + a.rirMas;
    return {
      ...e,
      series,
      rir,
      objetivo: Math.min(objetivo, e.objetivo),
      carga: carga.tipo === 'por-elegir' ? { ...carga, rirMinimo: rir } : carga,
    };
  });
  const cardio = sesion.cardio === undefined ? undefined : { ...sesion.cardio, minutos: Math.floor(sesion.cardio.minutos * a.factorCardio) };
  const ajustada: SesionDeEntreno = { ...sesion, ejercicios, ...(cardio !== undefined ? { cardio } : {}) };
  ajustada.minutosEstimados = minutosDeSesion(ajustada);
  return { sesion: ajustada, semaforo, motivos };
}
