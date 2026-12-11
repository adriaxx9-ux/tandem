/**
 * Totales del día: lo consumido y lo que queda frente al objetivo. Código puro, sin base de datos.
 *
 * Lo consumido se suma de lo registrado: gramos × cifras por 100 g copiadas de la base (campo
 * `kcal` tal cual, nunca 4-4-9; ver docs/motor-dieta.md), más las estimaciones a ojo. Una comida
 * «según el plan» cuenta con los alimentos y gramos que se guardaron al marcarla, no con los que
 * tenga el plan ahora. No se redondea nada: el redondeo para enseñar es cosa de la pantalla.
 */
import type { DiaDeDieta, Totales } from '../../motor/dieta';
// `sumar` y `restar` no están en el punto de entrada del motor, pero se exportan desde su archivo.
import { restar, sumar } from '../../motor/dieta/totales';
import type { AlimentoComido, ComidaRegistrada } from './esquemas';

export type Macro = 'proteinaG' | 'grasaG' | 'carbohidratosG';
const MACROS: readonly Macro[] = ['proteinaG', 'grasaG', 'carbohidratosG'];

/** Lo que necesita esta función de cada registro (con o sin identificador). */
export type RegistroParaTotales = ComidaRegistrada & { id?: number };

export interface TotalesDelDia {
  /** El objetivo del día del plan. */
  objetivo: Totales;
  consumido: Totales;
  /** Objetivo menos consumido. Un número negativo indica que ya se ha pasado del objetivo. */
  queda: Totales;
  /** Lo que suman las comidas del plan que aún no tienen registro. */
  pendienteDelPlan: Totales;
  /** Posiciones de las comidas del plan sin registro, en orden. */
  comidasPendientes: number[];
  /** Algo de lo consumido es aproximado (estimación, foto del plato…): la pantalla debe decirlo. */
  aproximado: boolean;
  /** Macros que faltan en alguna estimación: en esos, lo consumido se queda corto y no se sabe cuánto. */
  macrosIncompletos: Macro[];
  /**
   * Registros que dicen ser de una comida del plan que no existe en este día, o que tiene otro
   * momento (el plan cambió de forma). Cuentan como consumidos, pero no tachan ninguna comida.
   */
  sinCorrespondencia: RegistroParaTotales[];
}

/** Lo que aportan unos gramos de un alimento registrado. Misma cuenta que `aporte` del motor. */
export function aporteDe(a: AlimentoComido): Totales {
  const f = a.gramos / 100;
  return {
    kcal: a.por100g.kcal * f,
    proteinaG: a.por100g.proteinaG * f,
    grasaG: a.por100g.grasaG * f,
    carbohidratosG: a.por100g.carbohidratosG * f,
  };
}

/** Lo consumido en un registro: sus alimentos más su estimación (los macros que falten cuentan 0). */
export function consumidoEn(registro: ComidaRegistrada): Totales {
  const partes = registro.alimentos.map(aporteDe);
  const e = registro.estimacion;
  if (e !== null) {
    partes.push({ kcal: e.kcal, proteinaG: e.proteinaG ?? 0, grasaG: e.grasaG ?? 0, carbohidratosG: e.carbohidratosG ?? 0 });
  }
  return sumar(partes);
}

/**
 * Totales de `fecha` con el plan de ese día (ya con sus cambios, ver `reconstruirDia`) y lo
 * registrado. Los registros de otras fechas se ignoran.
 */
export function totalesDelDia(fecha: string, dia: DiaDeDieta, registros: readonly RegistroParaTotales[]): TotalesDelDia {
  const delDia = registros.filter((r) => r.fecha === fecha);
  const objetivo: Totales = {
    kcal: dia.objetivo.kcal,
    proteinaG: dia.objetivo.proteinaG,
    grasaG: dia.objetivo.grasaG,
    carbohidratosG: dia.objetivo.carbohidratosG,
  };

  const hechas = new Set<number>();
  const sinCorrespondencia: RegistroParaTotales[] = [];
  for (const r of delDia) {
    if (r.comida === null) continue;
    const comida = dia.comidas[r.comida];
    if (comida !== undefined && comida.momento === r.momento) hechas.add(r.comida);
    else sinCorrespondencia.push(r);
  }

  // `sumar` de una lista vacía da cero.
  const consumido = sumar(delDia.map(consumidoEn));
  const comidasPendientes = dia.comidas.map((_, m) => m).filter((m) => !hechas.has(m));
  const pendienteDelPlan = sumar(comidasPendientes.map((m) => dia.comidas[m]!.totales));
  const macrosIncompletos = MACROS.filter((k) => delDia.some((r) => r.estimacion !== null && r.estimacion[k] === undefined));

  return {
    objetivo,
    consumido,
    queda: restar(objetivo, consumido),
    pendienteDelPlan,
    comidasPendientes,
    aproximado: delDia.some((r) => r.aproximada),
    macrosIncompletos,
    sinCorrespondencia,
  };
}
