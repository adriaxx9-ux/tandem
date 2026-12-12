/**
 * Tipos compartidos del motor de progreso.
 *
 * El motor es código puro: sin React, sin red, sin reloj y sin azar. Las fechas (AAAA-MM-DD)
 * y todo lo registrado entran como parámetros, con tipos propios: no importa nada de
 * `src/datos/`. Diseño y criterios en docs/motor-progreso.md.
 */

/** Calorías y macros. Misma forma que `Totales` del motor de dietas, para que encajen sin convertir. */
export interface Cantidades {
  kcal: number;
  proteinaG: number;
  grasaG: number;
  carbohidratosG: number;
}

export type Clave = keyof Cantidades;
export type Macro = Exclude<Clave, 'kcal'>;

export const CLAVES: readonly Clave[] = ['kcal', 'proteinaG', 'grasaG', 'carbohidratosG'];
export const MACROS: readonly Macro[] = ['proteinaG', 'grasaG', 'carbohidratosG'];

export const CERO: Cantidades = Object.freeze({ kcal: 0, proteinaG: 0, grasaG: 0, carbohidratosG: 0 });

/**
 * Objetivo de un día: las cifras del plan y el suelo calórico (`MINIMO_KCAL` según sexo).
 * `ObjetivoDiario` del motor de dietas cumple esta forma.
 */
export interface ObjetivoDelDia extends Cantidades {
  kcalMinimo: number;
}

/** Los estados de `comidasRegistradas` (docs/datos-registro.md). */
export type EstadoDeComida = 'segun-plan' | 'con-cambios' | 'fuera' | 'saltada' | 'extra';

/** Una comida registrada, con sus calorías y macros ya calculados por quien llama. */
export interface ComidaDelDia {
  estado: EstadoDeComida;
  /**
   * Posición de la comida en el plan del día (0 = la primera); `null` en los extras. Es opcional,
   * pero conviene darla: así dos registros de la misma comida cuentan una vez, y un registro de
   * una comida que el plan ya no tiene suma calorías sin tachar ninguna.
   */
  comida?: number | null;
  consumido: Cantidades;
  /** Macros que no se saben (una estimación a ojo sin ese dato). Cuentan 0 y se avisa. */
  macrosDesconocidos?: readonly Macro[];
  /** Cantidades sin pesar: estimación, foto del plato… */
  aproximada?: boolean;
}

/** Motivos de un descanso que no cuenta en contra (docs/referencias.md, apartado 22, P8). */
export type MotivoDeDescanso = 'enfermedad' | 'dolor' | 'viaje';

/** Si la sesión de ese día cuenta como prevista: prevista y sin descanso justificado, o hecha. */
export function sesionPrevista(sesion: DiaRegistrado['sesion']): boolean {
  return sesion.hecha || (sesion.prevista && sesion.descansoPor === undefined);
}

/** Lo que pasó un día. Quien llama prepara uno por día, también de los días sin nada. */
export interface DiaRegistrado {
  fecha: string;
  /** Objetivo de ese día según el plan. `null` si no hay plan de dieta. */
  objetivo: ObjetivoDelDia | null;
  /** Comidas que tenía el plan ese día. */
  comidasPrevistas: number;
  comidas: readonly ComidaDelDia[];
  aguaMl: number;
  /** Objetivo de agua de ese día (con o sin sesión). `null` si no hay plan. */
  aguaObjetivoMl: number | null;
  /**
   * Sesión de entrenamiento: prevista tras los cambios de la vida real (un descanso por enfermedad
   * no es prevista). `descansoPor`: el usuario descansó ese día por enfermedad, dolor o viaje; la
   * sesión deja de contar como prevista, así que no rompe la racha de semanas (P8).
   */
  sesion: { prevista: boolean; hecha: boolean; descansoPor?: MotivoDeDescanso };
  /** El usuario ha dicho que ese día no sigue el plan. No se juzga ni entra en las medias. */
  saltado?: boolean;
}

/** Cuánto se lleva de un objetivo. `pct` no se recorta: puede pasar de 100. */
export interface Avance {
  objetivo: number;
  real: number;
  pct: number;
}

export function avance(real: number, objetivo: number): Avance {
  return { objetivo, real, pct: objetivo > 0 ? (real / objetivo) * 100 : 0 };
}

export function sumar(lista: readonly Cantidades[]): Cantidades {
  const total = { ...CERO };
  for (const c of lista) for (const k of CLAVES) total[k] += c[k];
  return total;
}

/** Comprueba que las cuatro cifras son números finitos y no negativos. */
export function cantidadesValidas(c: Cantidades): boolean {
  return CLAVES.every((k) => Number.isFinite(c[k]) && c[k] >= 0);
}
