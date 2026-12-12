/**
 * Constancia: prepara, día a día, lo que el motor de progreso necesita para el cumplimiento de
 * la semana y las rachas (`DiaRegistrado`). Solo junta lo guardado; los recuentos, medias y
 * rachas los calcula el motor (`resumenSemanal`, `rachaDeRegistro`, `rachaDeSemanas`).
 * Código puro (sin React ni base de datos).
 */
import type { ComidaDelDia, DiaRegistrado, MotivoDeDescanso, ObjetivoDelDia } from '../../motor/progreso';
import { sumarDias } from '../../ui/fecha';

const DIAS_DE_LA_SEMANA = ['lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom'] as const;
const DIAS_DEL_PLAN_DE_DIETA = 28;

/** Días entre dos fechas AAAA-MM-DD (puede ser negativo). */
function diasEntre(desde: string, hasta: string): number {
  return Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / 86_400_000);
}

/** Todas las fechas entre dos días, ambos incluidos. */
export function fechasEntre(desde: string, hasta: string): string[] {
  const fechas: string[] = [];
  for (let f = desde; f <= hasta; f = sumarDias(f, 1)) fechas.push(f);
  return fechas;
}

/** Lo que hace falta de un plan de dieta guardado. */
export interface PlanDeDietaParaConstancia {
  id: number;
  inicio: string;
  dias: readonly { objetivo: ObjetivoDelDia; comidas: readonly unknown[] }[];
}

/** El día del plan de dieta que cubría esa fecha: si varios la cubren, el guardado más tarde. */
export function diaDelPlanDeDieta(
  planes: readonly PlanDeDietaParaConstancia[],
  fecha: string,
): { objetivo: ObjetivoDelDia; comidas: number } | null {
  let elegido: PlanDeDietaParaConstancia | null = null;
  for (const p of planes) {
    const indice = diasEntre(p.inicio, fecha);
    if (indice < 0 || indice >= DIAS_DEL_PLAN_DE_DIETA) continue;
    if (elegido === null || p.id > elegido.id) elegido = p;
  }
  if (elegido === null) return null;
  const dia = elegido.dias[diasEntre(elegido.inicio, fecha)];
  return dia === undefined ? null : { objetivo: dia.objetivo, comidas: dia.comidas.length };
}

/** Lo que hace falta de una semana de entrenamiento guardada. */
export interface SemanaParaConstancia {
  fechaLunes: string;
  sesiones: readonly { dia: string; fecha?: string | undefined; tipo: string }[];
}

/** Días con una sesión prevista en las semanas guardadas (el descanso no es sesión). */
export function fechasConSesionPrevista(semanas: readonly SemanaParaConstancia[]): Set<string> {
  const fechas = new Set<string>();
  for (const s of semanas) {
    for (const sesion of s.sesiones) {
      if (sesion.tipo === 'descanso') continue;
      const posicion = DIAS_DE_LA_SEMANA.indexOf(sesion.dia as (typeof DIAS_DE_LA_SEMANA)[number]);
      const fecha = sesion.fecha ?? (posicion >= 0 ? sumarDias(s.fechaLunes, posicion) : undefined);
      if (fecha !== undefined) fechas.add(fecha);
    }
  }
  return fechas;
}

/** Una comida registrada con sus calorías ya sumadas por la capa de datos (`consumidoEn`). */
export interface ComidaParaConstancia extends ComidaDelDia {
  fecha: string;
}

/** Un tramo de vida real guardado. `hasta` en `null`: sigue abierto. */
export interface TramoDeVidaReal {
  tipo: 'dia-saltado' | 'viaje' | 'enfermedad';
  desde: string;
  hasta: string | null;
}

function cubre(tramo: TramoDeVidaReal, fecha: string): boolean {
  return tramo.desde <= fecha && (tramo.hasta === null || fecha <= tramo.hasta);
}

export interface EntradaDeConstancia {
  desde: string;
  hasta: string;
  comidas: readonly ComidaParaConstancia[];
  aguaPorDia: ReadonlyMap<string, number>;
  planesDeDieta: readonly PlanDeDietaParaConstancia[];
  sesionesPrevistas: ReadonlySet<string>;
  /** Días con alguna sesión hecha. */
  sesionesHechas: ReadonlySet<string>;
  vidaReal: readonly TramoDeVidaReal[];
  /** Objetivos de agua del plan que rige (`calcularPlanBase`). `null` si no hay plan. */
  agua: { descanso: number; conEntreno: number } | null;
}

/**
 * Un `DiaRegistrado` por cada día del periodo, también los vacíos (el motor lo pide así). Un
 * viaje o una enfermedad marcan el descanso como justificado: no rompen la racha de semanas (P8).
 * El descanso por dolor aún no tiene sitio propio en la base: no se marca (pendiente de datos).
 */
export function diasRegistrados(entrada: EntradaDeConstancia): DiaRegistrado[] {
  const porFecha = new Map<string, ComidaParaConstancia[]>();
  for (const c of entrada.comidas) porFecha.set(c.fecha, [...(porFecha.get(c.fecha) ?? []), c]);
  return fechasEntre(entrada.desde, entrada.hasta).map((fecha): DiaRegistrado => {
    const plan = diaDelPlanDeDieta(entrada.planesDeDieta, fecha);
    const prevista = entrada.sesionesPrevistas.has(fecha);
    const tramos = entrada.vidaReal.filter((t) => cubre(t, fecha));
    const descansoPor: MotivoDeDescanso | undefined = tramos.some((t) => t.tipo === 'enfermedad')
      ? 'enfermedad'
      : tramos.some((t) => t.tipo === 'viaje')
        ? 'viaje'
        : undefined;
    const comidas = (porFecha.get(fecha) ?? []).map(({ fecha: _fecha, ...comida }) => comida);
    return {
      fecha,
      objetivo: plan?.objetivo ?? null,
      comidasPrevistas: plan?.comidas ?? 0,
      comidas,
      aguaMl: entrada.aguaPorDia.get(fecha) ?? 0,
      aguaObjetivoMl: entrada.agua === null ? null : prevista ? entrada.agua.conEntreno : entrada.agua.descanso,
      sesion: { prevista, hecha: entrada.sesionesHechas.has(fecha), ...(descansoPor !== undefined ? { descansoPor } : {}) },
      ...(tramos.some((t) => t.tipo === 'dia-saltado') ? { saltado: true } : {}),
    };
  });
}
