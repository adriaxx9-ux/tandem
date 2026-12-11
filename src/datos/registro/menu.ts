/**
 * Menú de un día con sus cambios: código puro, sin base de datos.
 *
 * Cada cambio guardado lleva el día entero tal como lo dejó el motor (`resultado`). Para
 * reconstruir el menú basta el último cambio del día que pertenezca al mismo plan: no hace falta
 * volver a ejecutar el motor, así que el menú sale igual aunque el motor cambie en una versión
 * futura. Las cifras se recalculan con la base de alimentos (campo `kcal` tal cual, nunca 4-4-9),
 * con las mismas funciones de suma que usa el motor.
 */
import type { AlimentoDelMotor, Comida, Componente, DiaDeDieta } from '../../motor/dieta';
// `aporte`, `sumar` y `totalesDe` no están en el punto de entrada del motor (src/motor/dieta/index.ts),
// pero se exportan desde su archivo. Se usan las mismas para que las cifras sean idénticas a las del motor.
import { aporte, sumar, totalesDe } from '../../motor/dieta/totales';
import type { DiaGuardado, FilaCambioDeDieta } from './esquemas';

/** Qué plan generado es: primer día del bloque de cuatro semanas y semilla. */
export interface IdentidadDePlan {
  inicio: string;
  semilla: number;
}

export type EstadoDelMenu =
  /** No hay cambios guardados para este día: es el menú del plan. */
  | 'sin-cambios'
  /** Se ha aplicado el último cambio guardado. */
  | 'con-cambios'
  /** Hay cambios, pero de otro plan (se regeneró el plan): se enseña el plan nuevo tal cual. */
  | 'cambios-de-otro-plan'
  /**
   * El cambio guardado no encaja con el día del plan (otras comidas, o un alimento que ya no está
   * en la base): se enseña el plan tal cual y el cambio se conserva sin aplicar.
   */
  | 'no-encaja';

export interface MenuDelDia {
  dia: DiaDeDieta;
  estado: EstadoDelMenu;
  /** Cambios de este día y de este plan que hay guardados (el menú refleja el último). */
  cambios: number;
}

/**
 * Lo que se guarda de un día del motor tras un cambio. Devuelve null si el día lleva algo
 * registrado como comido: eso es el registro de comidas, no un cambio del menú.
 */
export function diaGuardadoDe(dia: DiaDeDieta): DiaGuardado | null {
  if (dia.comidas.some((c) => c.componentes.some((x) => x.registrado))) return null;
  return {
    comidas: dia.comidas.map((c) => ({
      momento: c.momento,
      componentes: c.componentes.map((x) => ({
        alimentoId: x.alimentoId,
        papel: x.papel,
        contexto: x.contexto,
        gramos: x.gramos,
        ...(x.opcional ? { opcional: true as const } : {}),
      })),
    })),
  };
}

/**
 * El menú de un día: el del plan, con el último cambio guardado para esa fecha y ese plan.
 * `diaDelPlan` es el día tal como lo genera el motor; `cambios` puede traer cambios de otros días
 * o de otros planes (se ignoran).
 */
export function reconstruirDia(
  diaDelPlan: DiaDeDieta,
  fecha: string,
  plan: IdentidadDePlan,
  cambios: readonly FilaCambioDeDieta[],
  porId: (id: string) => AlimentoDelMotor | undefined,
): MenuDelDia {
  const delDia = cambios.filter((c) => c.fecha === fecha);
  const delPlan = delDia.filter((c) => c.planInicio === plan.inicio && c.planSemilla === plan.semilla);
  if (delPlan.length === 0) {
    return { dia: diaDelPlan, estado: delDia.length > 0 ? 'cambios-de-otro-plan' : 'sin-cambios', cambios: 0 };
  }
  const ultimo = delPlan.reduce((a, b) => (b.id > a.id ? b : a));
  const sinAplicar: MenuDelDia = { dia: diaDelPlan, estado: 'no-encaja', cambios: delPlan.length };

  const guardadas = ultimo.resultado.comidas;
  if (guardadas.length !== diaDelPlan.comidas.length) return sinAplicar;
  const comidas: Comida[] = [];
  for (const [m, original] of diaDelPlan.comidas.entries()) {
    const guardada = guardadas[m]!;
    if (guardada.momento !== original.momento) return sinAplicar;
    const componentes: Componente[] = [];
    for (const g of guardada.componentes) {
      const alimento = porId(g.alimentoId);
      if (alimento === undefined) return sinAplicar;
      componentes.push({
        alimentoId: g.alimentoId,
        nombre: alimento.nombre,
        papel: g.papel,
        contexto: g.contexto,
        gramos: g.gramos,
        aporte: aporte(alimento, g.gramos),
        ...(g.opcional ? { opcional: true } : {}),
      });
    }
    comidas.push({ ...original, componentes, totales: totalesDe(componentes) });
  }
  return {
    dia: { ...diaDelPlan, comidas, totales: sumar(comidas.map((c) => c.totales)) },
    estado: 'con-cambios',
    cambios: delPlan.length,
  };
}
