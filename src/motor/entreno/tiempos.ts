/**
 * Modelo de tiempos de una sesión. Criterio propio, a propósito holgado: se cuentan las
 * repeticiones del máximo del rango y el descanso tras cada serie, también la última (sirve
 * para cambiar de ejercicio). Detalle en docs/motor-entreno.md, apartado 9.
 */
import type { EjercicioPlanificado, SesionDeEntreno } from './tipos';

/** Segundos por repetición: unos 1 s de subida y 2 s de bajada. */
export const SEGUNDOS_POR_REPETICION = 3;
/** Preparar cada serie: coger el peso, colocarse. */
export const SEGUNDOS_PREPARAR_SERIE = 10;
/** Cambiar de ejercicio: ir al sitio, ajustar la máquina o los discos. */
export const SEGUNDOS_CAMBIO_DE_EJERCICIO = 60;
/** Descanso tras una serie de aproximación. */
export const DESCANSO_APROXIMACION_S = 60;

/** Calentamiento general y vuelta a la calma, en minutos. Más cortos en sesiones de menos de 30 minutos. */
export const MINUTOS_SESION_CORTA = 30;
export const CALENTAMIENTO_MIN = { normal: 5, corta: 4 } as const;
export const VUELTA_A_LA_CALMA_MIN = { normal: 3, corta: 1 } as const;

export function minutosFijos(minutosDisponibles: number): { calentamiento: number; calma: number } {
  const corta = minutosDisponibles < MINUTOS_SESION_CORTA;
  return {
    calentamiento: corta ? CALENTAMIENTO_MIN.corta : CALENTAMIENTO_MIN.normal,
    calma: corta ? VUELTA_A_LA_CALMA_MIN.corta : VUELTA_A_LA_CALMA_MIN.normal,
  };
}

type Medible = Pick<EjercicioPlanificado, 'series' | 'seriesDeAproximacion' | 'medida' | 'maximo' | 'descansoS'>;

/** Segundos de trabajo de una serie. */
function segundosDeSerie(e: Medible): number {
  const trabajo = e.medida === 'segundos' ? e.maximo : e.maximo * SEGUNDOS_POR_REPETICION;
  return SEGUNDOS_PREPARAR_SERIE + trabajo;
}

/** Segundos que ocupa un ejercicio con sus series. 0 si no tiene series. */
export function segundosDeEjercicio(e: Medible): number {
  if (e.series <= 0) return 0;
  const efectivas = e.series * (segundosDeSerie(e) + e.descansoS);
  const aproximacion = e.seriesDeAproximacion * (segundosDeSerie(e) + DESCANSO_APROXIMACION_S);
  return SEGUNDOS_CAMBIO_DE_EJERCICIO + efectivas + aproximacion;
}

/** Minutos estimados de una sesión, sin redondear. */
export function minutosDeSesion(sesion: Pick<SesionDeEntreno, 'ejercicios' | 'cardio' | 'minutosDisponibles' | 'tipo'>): number {
  if (sesion.tipo === 'descanso') return 0;
  const fijos = minutosFijos(sesion.minutosDisponibles);
  const fuerza = sesion.ejercicios.reduce((s, e) => s + segundosDeEjercicio(e), 0) / 60;
  return fijos.calentamiento + fijos.calma + fuerza + (sesion.cardio?.minutos ?? 0);
}
