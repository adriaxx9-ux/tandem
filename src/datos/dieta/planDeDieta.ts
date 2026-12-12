/**
 * Plan mensual de dieta guardado.
 *
 * Se guarda el plan generado entero (alimentos, papel y gramos de cada comida de los 28 días),
 * además de la semilla, la fecha de inicio y la versión del generador. Motivo: un menú que el
 * usuario ya ha visto (y quizá comprado) no debe cambiar porque una actualización de la app
 * toque el generador. Las cifras no se guardan: se recalculan con la base de alimentos, con las
 * mismas funciones de suma del motor, igual que los cambios del menú (../registro/menu.ts).
 *
 * Los cambios del menú (../registro/cambios.ts) apuntan al plan por `inicio` y `semilla`. Por
 * eso no puede haber dos planes guardados con los mismos: regenerar el plan dentro del mismo
 * bloque pide otra semilla, y los cambios del plan anterior dejan de aplicarse sin borrarse.
 */
import type { AlimentoDelMotor, Comida, Componente, DiaDeDieta, PlanMensualDeDieta, SemanaDeDieta } from '../../motor/dieta';
// Las mismas funciones de suma que usa el motor (no están en su punto de entrada).
import { aporte, escalar, sumar, totalesDe } from '../../motor/dieta/totales';
import { bd, type BaseTandem } from '../bd';
import { comprobarFecha, detalleDe, fallo, type Resultado } from '../comun';
import type { Perfil } from '../perfil';
import { sumarDias } from '../registro/fechas';
import { DIAS_DEL_PLAN_DE_DIETA, esquemaPlanDeDieta, type DiaDelPlanGuardado, type FilaPlanDeDieta, type PlanDeDieta } from './esquemas';

const DIAS_POR_SEMANA = 7;

/**
 * Lo que se guarda de un plan del motor. Devuelve null si el plan no lleva fecha de inicio, no
 * tiene 28 días o lleva algo registrado como comido (eso es el registro de comidas, no el plan).
 */
export function planDeDietaGuardadoDe(
  plan: PlanMensualDeDieta,
  extra: { generador: number; preferencias: Perfil['comida']; creado: string },
): PlanDeDieta | null {
  if (plan.fechaInicio === undefined) return null;
  const dias = plan.semanas.flatMap((s) => s.dias);
  if (dias.length !== DIAS_DEL_PLAN_DE_DIETA) return null;
  if (dias.some((d) => d.comidas.some((c) => c.componentes.some((x) => x.registrado)))) return null;
  return {
    inicio: plan.fechaInicio,
    semilla: plan.semilla,
    generador: extra.generador,
    preferencias: extra.preferencias,
    creado: extra.creado,
    dias: dias.map(
      (d): DiaDelPlanGuardado => ({
        objetivo: { ...d.objetivo },
        comidas: d.comidas.map((c) => ({
          momento: c.momento,
          objetivo: { ...c.objetivo },
          componentes: c.componentes.map((x) => ({
            alimentoId: x.alimentoId,
            papel: x.papel,
            contexto: x.contexto,
            gramos: x.gramos,
            ...(x.opcional ? { opcional: true as const } : {}),
          })),
        })),
      }),
    ),
  };
}

export type PlanReconstruido =
  | { ok: true; plan: PlanMensualDeDieta }
  /** Algún alimento del plan guardado ya no está en la base: no se inventan sus cifras. */
  | { ok: false; faltan: string[] };

/**
 * El plan guardado, en la forma que da el motor (`PlanMensualDeDieta`), sin volver a ejecutarlo.
 * Las cifras se calculan con la base de alimentos actual (campo `kcal` tal cual, nunca 4-4-9).
 */
export function reconstruirPlanDeDieta(
  guardado: Pick<PlanDeDieta, 'inicio' | 'semilla' | 'dias'>,
  porId: (id: string) => AlimentoDelMotor | undefined,
): PlanReconstruido {
  const faltan = new Set<string>();
  const dias = guardado.dias.map((d, indice): DiaDeDieta => {
    const comidas = d.comidas.map((c): Comida => {
      const componentes: Componente[] = [];
      for (const g of c.componentes) {
        const alimento = porId(g.alimentoId);
        if (alimento === undefined) {
          faltan.add(g.alimentoId);
          continue;
        }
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
      return { momento: c.momento, componentes, totales: totalesDe(componentes), objetivo: { ...c.objetivo } };
    });
    return {
      indice,
      fecha: sumarDias(guardado.inicio, indice),
      comidas,
      totales: sumar(comidas.map((c) => c.totales)),
      objetivo: { ...d.objetivo },
    };
  });
  if (faltan.size > 0) return { ok: false, faltan: [...faltan].sort() };
  const semanas: SemanaDeDieta[] = [];
  for (let s = 0; s < dias.length; s += DIAS_POR_SEMANA) {
    const deLaSemana = dias.slice(s, s + DIAS_POR_SEMANA);
    const totales = sumar(deLaSemana.map((d) => d.totales));
    semanas.push({ dias: deLaSemana, totales, mediaDiaria: escalar(totales, 1 / deLaSemana.length) });
  }
  return { ok: true, plan: { semilla: guardado.semilla, fechaInicio: guardado.inicio, semanas } };
}

/** Último día (incluido) de un plan que empieza en `inicio`. */
export function finDelPlanDeDieta(inicio: string): string {
  return sumarDias(inicio, DIAS_DEL_PLAN_DE_DIETA - 1);
}

/**
 * Guarda un plan recién generado. Si ya hay uno con el mismo inicio y la misma semilla devuelve
 * `ya-existe` y no lo pisa: un plan ya visto no cambia solo.
 */
export async function guardarPlanDeDieta(entrada: unknown, base: BaseTandem = bd): Promise<Resultado<FilaPlanDeDieta>> {
  const validada = esquemaPlanDeDieta.safeParse(entrada);
  if (!validada.success) return fallo('datos-no-validos', detalleDe(validada.error));
  const datos = validada.data;
  return base.transaction('rw', base.planesDeDieta, async () => {
    const mismos = await base.planesDeDieta.where('inicio').equals(datos.inicio).toArray();
    if (mismos.some((p) => p.semilla === datos.semilla)) return fallo('ya-existe');
    const id = await base.planesDeDieta.add(datos);
    return { ok: true as const, valor: { ...datos, id } };
  });
}

/**
 * El plan vigente un día: el que cubre esa fecha (sus 28 días). Si hay varios (se regeneró el
 * plan dentro del bloque), el guardado más tarde. `null` si ninguno la cubre.
 */
export async function leerPlanDeDietaVigente(hoy: string, base: BaseTandem = bd): Promise<FilaPlanDeDieta | null> {
  comprobarFecha(hoy);
  const candidatos = await base.planesDeDieta
    .where('inicio')
    .between(sumarDias(hoy, -(DIAS_DEL_PLAN_DE_DIETA - 1)), hoy, true, true)
    .toArray();
  return candidatos.reduce<FilaPlanDeDieta | null>((mejor, p) => (mejor === null || p.id > mejor.id ? p : mejor), null);
}

/** Todos los planes guardados, del más antiguo al más reciente. */
export async function leerPlanesDeDieta(base: BaseTandem = bd): Promise<FilaPlanDeDieta[]> {
  return (await base.planesDeDieta.toArray()).sort((a, b) => a.inicio.localeCompare(b.inicio) || a.id - b.id);
}

export async function borrarPlanDeDieta(id: number, base: BaseTandem = bd): Promise<Resultado<FilaPlanDeDieta>> {
  return base.transaction('rw', base.planesDeDieta, async () => {
    const fila = await base.planesDeDieta.get(id);
    if (fila === undefined) return fallo('no-existe');
    await base.planesDeDieta.delete(id);
    return { ok: true as const, valor: fila };
  });
}
