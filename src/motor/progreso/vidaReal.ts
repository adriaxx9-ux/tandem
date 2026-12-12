/**
 * Vida real en la dieta: una comida fuera de casa, un picoteo o una comida saltada. Dice cómo
 * queda el día y cuánto conviene que sume lo que falta por comer hoy.
 *
 * Regla central (docs/referencias.md, apartado 17, T4): lo que sobra o falta se queda en ese día.
 * Nada pasa al día siguiente ni se «recupera» después, y no se quita una comida para compensar.
 * Por eso esta función no recibe nada de la víspera ni devuelve nada para mañana.
 *
 * Aquí solo hay cuentas con calorías y macros. Cambiar los gramos de los alimentos de las
 * comidas pendientes es cosa de `reajustarDia` (src/motor/dieta/cambios.ts), con los mismos
 * límites.
 */
import { dentroDelMargen } from './cumplimiento';
import { cantidadesValidas, CLAVES, type Cantidades, type Clave, type Macro, type ObjetivoDelDia } from './tipos';

/**
 * Lo pendiente no baja de esta parte de lo planificado ni sube de la otra. Son los mismos
 * límites que usa el motor de dietas al reajustar el día (`FRACCION_MINIMA_PENDIENTE` y
 * `FRACCION_MAXIMA_PENDIENTE` en cambios.ts; una prueba comprueba que siguen iguales).
 * Criterio de prudencia, sin fuente leída (docs/referencias.md, apartado 17).
 */
export const PARTE_MINIMA_DE_LO_PENDIENTE = 0.6;
export const PARTE_MAXIMA_DE_LO_PENDIENTE = 1.4;

export interface EntradaDeImprevisto {
  objetivo: ObjetivoDelDia;
  /** Todo lo registrado hoy, incluida la comida de fuera o el picoteo. */
  consumido: Cantidades;
  /** Macros que no se saben de lo consumido (estimación a ojo): en esos, lo pendiente se deja como estaba. */
  macrosDesconocidos?: readonly Macro[];
  /** Lo que suman en el plan las comidas de hoy que aún no tienen registro. */
  pendiente: Cantidades;
}

export type EstadoDelDiaPrevisto = 'dentro' | 'por-encima' | 'por-debajo' | 'bajo-el-minimo';

export interface DiaTrasImprevisto {
  /** Por cuánto se multiplica lo pendiente del plan, cifra a cifra. Siempre entre 0,6 y 1,4. */
  factor: Cantidades;
  /** Lo que conviene que sumen las comidas que quedan hoy. */
  paraLoPendiente: Cantidades;
  /** Cómo acabará el día si lo pendiente se hace así. */
  previsto: Cantidades;
  estado: EstadoDelDiaPrevisto;
  /** Calorías previstas menos objetivo. Se queda en este día. */
  diferenciaKcal: number;
  /** Calorías que faltan para el mínimo del día. Mayor que 0 solo con `bajo-el-minimo`: conviene comer algo más hoy. */
  faltanParaElMinimoKcal: number;
  /** Los días siguientes siguen con su plan, tal cual. Es un valor fijo: está aquí para que nadie lo dé por supuesto al revés. */
  diasSiguientes: 'sin-cambios';
}

export type ResultadoDeImprevisto = { ok: true; dia: DiaTrasImprevisto } | { ok: false; motivo: 'datos-no-validos' };

function acotar(x: number, min: number, max: number): number {
  return Math.min(Math.max(x, min), max);
}

/** Cómo queda el día tras un imprevisto y qué hacer con las comidas que faltan. */
export function diaTrasImprevisto(entrada: EntradaDeImprevisto): ResultadoDeImprevisto {
  const { objetivo, consumido, pendiente } = entrada;
  if (!cantidadesValidas(objetivo) || !cantidadesValidas(consumido) || !cantidadesValidas(pendiente)) return { ok: false, motivo: 'datos-no-validos' };
  if (!(objetivo.kcal > 0) || !Number.isFinite(objetivo.kcalMinimo) || objetivo.kcalMinimo < 0) return { ok: false, motivo: 'datos-no-validos' };

  const desconocidos = new Set<Clave>(entrada.macrosDesconocidos ?? []);
  const factor = {} as Cantidades;
  for (const k of CLAVES) {
    const sinDato = desconocidos.has(k) || !(pendiente[k] > 0);
    factor[k] = sinDato ? 1 : acotar((objetivo[k] - consumido[k]) / pendiente[k], PARTE_MINIMA_DE_LO_PENDIENTE, PARTE_MAXIMA_DE_LO_PENDIENTE);
  }
  // Lo pendiente solo se recorta cuando ya se ha comido de más, así que recortar nunca deja el día por debajo del objetivo.

  const paraLoPendiente = {} as Cantidades;
  const previsto = {} as Cantidades;
  for (const k of CLAVES) {
    paraLoPendiente[k] = pendiente[k] * factor[k];
    previsto[k] = consumido[k] + paraLoPendiente[k];
  }

  const estado: EstadoDelDiaPrevisto =
    previsto.kcal < objetivo.kcalMinimo - 1e-9 ? 'bajo-el-minimo' : dentroDelMargen((previsto.kcal / objetivo.kcal) * 100);

  return {
    ok: true,
    dia: {
      factor,
      paraLoPendiente,
      previsto,
      estado,
      diferenciaKcal: previsto.kcal - objetivo.kcal,
      faltanParaElMinimoKcal: estado === 'bajo-el-minimo' ? objetivo.kcalMinimo - previsto.kcal : 0,
      diasSiguientes: 'sin-cambios',
    },
  };
}
