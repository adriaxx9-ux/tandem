/**
 * Plan de dieta guardado en el dispositivo (docs/datos.md, «Dieta: plan mensual»).
 *
 * Al abrir Dieta: si hay un plan que cubre hoy, es del mismo bloque y se hizo con las mismas
 * preferencias de comida y el mismo objetivo, se lee de la base y NO se regenera. Si no lo
 * hay, o el perfil ha cambiado, se genera, se valida igual que siempre (`dietaConPlan`) y se
 * guarda. Al pasar al bloque siguiente (cada 28 días), el plan vigente deja de cubrir hoy y se
 * genera otro. Encima del plan se ponen los cambios de alimento o de comida guardados.
 *
 * El objetivo diario es el del plan que rige en toda la app (`planQueRige`: perfil más la última
 * revisión semanal aceptada y las salvaguardas). Si cambia sin que cambie el perfil (una revisión
 * aceptada), el menú se rehace solo desde hoy: los días pasados se quedan como estaban, con sus
 * cambios, y el motivo es «plan revisado», nunca «perfil cambiado».
 *
 * Aquí no se calcula ninguna cifra: las sumas las hacen el motor y la capa de datos.
 * Código sin React; la base es un parámetro para poder probarlo con una base de prueba.
 */
import type { CatalogoDeAlimentos } from '../../datos/alimentos/base';
import { bd, type BaseTandem } from '../../datos/bd';
import type { FilaPlanDeDieta } from '../../datos/dieta/esquemas';
import {
  finDelPlanDeDieta,
  guardarPlanDeDieta,
  leerPlanDeDietaVigente,
  leerPlanesDeDieta,
  planDeDietaGuardadoDe,
  reconstruirPlanDeDieta,
} from '../../datos/dieta/planDeDieta';
import type { Perfil } from '../../datos/perfil';
import { leerPesajes, pesosParaElMotor } from '../../datos/progreso/pesajes';
import { leerAjusteDePlanVigente } from '../../datos/progreso/revisiones';
import { deshacerUltimoCambio, leerCambiosEntre, registrarCambio } from '../../datos/registro/cambios';
import type { CambioDeDieta, FilaCambioDeDieta } from '../../datos/registro/esquemas';
import { sumarDias } from '../../datos/registro/fechas';
import { diaGuardadoDe, reconstruirDia, type IdentidadDePlan } from '../../datos/registro/menu';
import { leerSaludEntre } from '../../datos/salud/salud';
import {
  generarDia,
  problemasDelCambio,
  problemasDelDia,
  type ContextoDeDieta,
  type DiaDeDieta,
  type PlanMensualDeDieta,
  type SemanaDeDieta,
} from '../../motor/dieta';
// No están en el punto de entrada del motor: las mismas piezas con las que `generarSemana` encadena
// los días (memoria de 7 días y platos con proteína por día) y las mismas sumas que usa la capa de datos.
import { DIAS_DE_MEMORIA, huecosDeProteinaDePlato } from '../../motor/dieta/generador';
import { escalar, sumar } from '../../motor/dieta/totales';
import { ajusteVigente } from '../Progreso/planQueRigeDePerfil';
import {
  DIAS_DEL_PLAN,
  DIAS_POR_SEMANA,
  LIMITES_DE_LOS_CAMBIOS,
  contextosDelPlan,
  diasDelPlan,
  dietaConPlan,
  generarDietaDePerfil,
  mismoObjetivo,
  prepararDietaDePerfil,
  semillaDelBloque,
  type ContextoDelDia,
  type DietaDePerfil,
  type DietaPreparada,
  type ProgresoDeLaDieta,
} from './dietaDePerfil';

export { mismoObjetivo };

/**
 * Versión del generador de menús con la que se guarda cada plan. El motor aún no exporta una
 * (docs/datos.md, «Avisos para otras capas»): se sube a mano si el generador cambia lo que da.
 * No se usa para decidir si se regenera: un plan ya visto no cambia por una actualización.
 */
export const VERSION_DEL_GENERADOR = 1;

/** Semillas que se prueban dentro de un mismo bloque antes de rendirse (cada cambio de perfil gasta una). */
const SEMILLAS_MAXIMAS_POR_BLOQUE = 500;

/** Semillas que se prueban para rehacer el menú desde hoy antes de rehacer el plan entero. */
const SEMILLAS_PARA_REHACER_DESDE_HOY = 5;

/** Desde cuándo se leen los pesos para el plan que rige (todos: las salvaguardas miran la serie entera). */
const DESDE_SIEMPRE = '2000-01-01';

/** Por qué se ha generado un plan nuevo en lugar de leer el guardado. */
export type MotivoDePlanNuevo =
  /** No había plan para este bloque (primera vez o bloque nuevo). */
  | 'sin-plan'
  /** Las preferencias de comida o el objetivo del perfil han cambiado. */
  | 'perfil-cambiado'
  /**
   * El objetivo diario ha cambiado sin tocar el perfil (una revisión semanal aceptada o una
   * salvaguarda del plan que rige). El menú se rehace desde hoy; si no se puede, entero.
   */
  | 'plan-revisado'
  /** El guardado ya no se puede enseñar: le falta un alimento de la base o no pasa las comprobaciones. */
  | 'guardado-no-valido';

type DietaConPlan = Extract<DietaDePerfil, { ok: true }>;

export type PlanAbierto =
  | (DietaConPlan & {
      /**
       * El contexto del motor de cada día (para cambiar comidas y comprobarlas): el de hoy en
       * adelante es `contexto`; un día pasado de un plan rehecho lleva el de su objetivo.
       */
      contextoDelDia: (dia: Pick<DiaDeDieta, 'objetivo'>) => ContextoDeDieta;
      /** Los 28 días con los cambios guardados ya aplicados. */
      dias: DiaDeDieta[];
      /** Comidas cambiadas, como `claveDeComida(dia, comida)`. */
      cambiadas: ReadonlySet<string>;
      /** Cambios guardados que no se han aplicado porque ya no encajan o no pasan las comprobaciones. */
      cambiosSinAplicar: number;
      /** `guardado`: leído de la base. `nuevo`: recién generado (y guardado si `enLaBase`). */
      origen: 'guardado' | 'nuevo';
      motivoDeNuevo: MotivoDePlanNuevo | null;
      /** El plan está en la base. Si no se pudo guardar, se enseña igual, y la próxima vez saldrá el mismo. */
      enLaBase: boolean;
    })
  | Exclude<DietaDePerfil, { ok: true }>;

export function claveDeComida(dia: number, comida: number): string {
  return `${dia}-${comida}`;
}

/** JSON con las claves de los objetos ordenadas: dos objetos iguales dan el mismo texto. */
function textoCanonico(valor: unknown): string {
  return JSON.stringify(valor, (_clave, v: unknown) => {
    if (v === null || typeof v !== 'object' || Array.isArray(v)) return v;
    return Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)));
  });
}

/** Mismas preferencias de comida (alergias, dieta, gustos, comidas al día, presupuesto y tiempo). */
export function mismasPreferencias(a: Perfil['comida'], b: Perfil['comida']): boolean {
  return textoCanonico(a) === textoCanonico(b);
}

/**
 * ¿El plan guardado se hizo para este bloque, con estas preferencias y este objetivo? El
 * objetivo se mira de hoy en adelante: los días pasados de un plan rehecho tras una revisión
 * llevan el de entonces.
 */
export function planGuardadoEncaja(fila: FilaPlanDeDieta, preparada: DietaPreparada, comida: Perfil['comida']): boolean {
  const desdeHoy = fila.dias.slice(preparada.indiceDeHoy);
  return (
    fila.inicio === preparada.inicio &&
    desdeHoy.length > 0 &&
    mismasPreferencias(fila.preferencias, comida) &&
    desdeHoy.every((d) => mismoObjetivo(d.objetivo, preparada.objetivo))
  );
}

/**
 * Un plan guardado que ya no encaja, ¿es por el objetivo del plan que rige (revisión semanal o
 * salvaguarda) y no por el perfil? Mismo bloque, mismas preferencias y el perfil no se ha
 * guardado después del plan. Si no se sabe cuándo se guardó el perfil, se toma como cambio de perfil.
 */
export function cambioPorRevision(
  fila: FilaPlanDeDieta,
  preparada: DietaPreparada,
  comida: Perfil['comida'],
  perfilActualizado: string | undefined,
): boolean {
  return (
    fila.inicio === preparada.inicio &&
    mismasPreferencias(fila.preferencias, comida) &&
    perfilActualizado !== undefined &&
    perfilActualizado <= fila.creado
  );
}

/**
 * Los días del plan con sus cambios guardados. Un cambio solo se aplica si encaja con el día
 * (`reconstruirDia`) y el día resultante pasa las mismas comprobaciones que al hacerlo
 * (`problemasDelDia` y los límites de cada 7 días). Si no, se enseña el día del plan y el
 * cambio se cuenta en `sinAplicar` (no se borra).
 */
export function aplicarCambios(
  contexto: ContextoDeDieta | ContextoDelDia,
  delPlan: readonly DiaDeDieta[],
  plan: IdentidadDePlan,
  cambios: readonly FilaCambioDeDieta[],
  porId: CatalogoDeAlimentos['porId'],
): { dias: DiaDeDieta[]; cambiadas: Set<string>; sinAplicar: number } {
  const contextoDe: ContextoDelDia = typeof contexto === 'function' ? contexto : () => contexto;
  const fallaElDia = (dia: DiaDeDieta): boolean => {
    const c = contextoDe(dia);
    return c === null || problemasDelDia(c, dia).length > 0;
  };
  const dias = [...delPlan];
  const conCambios = new Set<number>();
  let sinAplicar = 0;
  for (const [i, dia] of delPlan.entries()) {
    const fecha = dia.fecha;
    if (fecha === undefined) continue;
    const menu = reconstruirDia(dia, fecha, plan, cambios, porId);
    if (menu.estado === 'con-cambios') {
      dias[i] = menu.dia;
      conCambios.add(i);
    } else if (menu.estado === 'no-encaja') {
      sinAplicar += 1;
    }
  }
  // Se quitan, de uno en uno, los días cambiados que no pasan las comprobaciones con el resto.
  let quitado = true;
  while (quitado) {
    quitado = false;
    for (const i of conCambios) {
      const dia = dias[i]!;
      if (fallaElDia(dia) || problemasDelCambio(dia, dias, LIMITES_DE_LOS_CAMBIOS).length > 0) {
        dias[i] = delPlan[i]!;
        conCambios.delete(i);
        sinAplicar += 1;
        quitado = true;
        break;
      }
    }
  }
  const cambiadas = new Set<string>();
  for (const c of cambios) {
    if (c.planInicio !== plan.inicio || c.planSemilla !== plan.semilla) continue;
    const i = delPlan.findIndex((d) => d.fecha === c.fecha);
    if (i >= 0 && conCambios.has(i)) cambiadas.add(claveDeComida(i, c.comida));
  }
  return { dias, cambiadas, sinAplicar };
}

/** La primera semilla del bloque que no tiene ya un plan guardado. */
function semillaLibre(inicio: string, planes: readonly FilaPlanDeDieta[], desde: number): number {
  const usadas = new Set(planes.filter((p) => p.inicio === inicio).map((p) => p.semilla));
  let semilla = Math.max(desde, semillaDelBloque(inicio));
  while (usadas.has(semilla)) semilla += 1;
  return semilla;
}

/**
 * Genera el plan del bloque y lo guarda. La primera vez se usa la semilla del bloque (el mismo
 * plan que daba la versión sin guardar); si el perfil cambia dentro del bloque, la siguiente
 * libre, porque la base no admite dos planes con el mismo inicio y la misma semilla.
 */
async function generarYGuardar(
  preparada: DietaPreparada,
  perfil: Perfil,
  ahora: Date,
  base: BaseTandem,
): Promise<{ dieta: DietaDePerfil; enLaBase: boolean }> {
  const planes = await leerPlanesDeDieta(base);
  let semilla = semillaLibre(preparada.inicio, planes, semillaDelBloque(preparada.inicio));
  for (let intento = 0; intento < SEMILLAS_MAXIMAS_POR_BLOQUE; intento++) {
    const dieta = generarDietaDePerfil(preparada, semilla);
    if (!dieta.ok) return { dieta, enLaBase: false };
    const guardable = planDeDietaGuardadoDe(dieta.plan, {
      generador: VERSION_DEL_GENERADOR,
      preferencias: perfil.comida,
      creado: ahora.toISOString(),
    });
    if (guardable === null) return { dieta, enLaBase: false };
    const guardado = await guardarPlanDeDieta(guardable, base);
    if (guardado.ok) return { dieta, enLaBase: true };
    if (guardado.motivo !== 'ya-existe') return { dieta, enLaBase: false };
    // Otra apertura (otra pestaña, o React al montar dos veces en desarrollo) se ha adelantado con
    // esta semilla. Si lo guardado es para este perfil, es el mismo plan (el generador es
    // determinista): se usa ese y no se guarda otro. Si es de otro perfil, se prueba la siguiente.
    const yaGuardados = await leerPlanesDeDieta(base);
    const mismo = yaGuardados.find((p) => p.inicio === preparada.inicio && p.semilla === semilla);
    if (mismo !== undefined && planGuardadoEncaja(mismo, preparada, perfil.comida)) return { dieta, enLaBase: true };
    semilla = semillaLibre(preparada.inicio, yaGuardados, semilla + 1);
  }
  return { dieta: generarDietaDePerfil(preparada, semilla), enLaBase: false };
}

/** Un plan del motor hecho con estos 28 días (semanas y sumas como las da el motor). */
function planConDias(semilla: number, inicio: string, dias: readonly DiaDeDieta[]): PlanMensualDeDieta {
  const semanas: SemanaDeDieta[] = [];
  for (let s = 0; s < dias.length; s += DIAS_POR_SEMANA) {
    const deLaSemana = dias.slice(s, s + DIAS_POR_SEMANA);
    const totales = sumar(deLaSemana.map((d) => d.totales));
    semanas.push({ dias: deLaSemana, totales, mediaDiaria: escalar(totales, 1 / deLaSemana.length) });
  }
  return { semilla, fechaInicio: inicio, semanas };
}

/**
 * Los días del plan desde `desde` hasta el final, generados por el motor con el contexto nuevo,
 * a continuación de `pasados` (los días 0 a `desde - 1`). Igual que `generarSemana`: cada día
 * mira los 7 anteriores (variedad y límites de frecuencia) y lo que lleva su semana del plan
 * (mínimos de legumbre y pescado). `null` si el motor no puede hacer algún día.
 */
function diasDesde(contexto: ContextoDeDieta, semilla: number, inicio: string, desde: number, pasados: readonly DiaDeDieta[]): DiaDeDieta[] | null {
  const dias: DiaDeDieta[] = [...pasados];
  const huecosPorDia = huecosDeProteinaDePlato(contexto.plantilla);
  for (let i = desde; i < DIAS_DEL_PLAN; i++) {
    const enLaSemana = i % DIAS_POR_SEMANA;
    const r = generarDia(contexto, {
      semilla,
      indice: i,
      fecha: sumarDias(inicio, i),
      anteriores: dias.slice(-DIAS_DE_MEMORIA),
      semana: { previos: dias.slice(i - enLaSemana, i), diasDespues: DIAS_POR_SEMANA - 1 - enLaSemana, huecosPorDia },
    });
    if (!r.ok) return null;
    dias.push(r.dia);
  }
  return dias;
}

/**
 * Rehace el menú desde hoy con el objetivo nuevo: los días pasados se quedan como se vieron,
 * con sus cambios ya puestos, y de hoy en adelante el motor genera días nuevos. El plan
 * resultante pasa las mismas comprobaciones que cualquier otro (cada día con su objetivo y los
 * límites de frecuencia sobre los 28 días seguidos) y se guarda con otra semilla. `null` si hoy
 * es el primer día del bloque, si el plan anterior no se puede leer o si ninguna semilla da un
 * plan válido: entonces se rehace entero.
 *
 * Los cambios de los días pasados quedan dentro del plan nuevo (ya no se marcan como cambios).
 * Los de hoy en adelante se pierden: estaban hechos para el objetivo anterior.
 */
async function rehacerDesdeHoy(
  preparada: DietaPreparada,
  perfil: Perfil,
  anterior: FilaPlanDeDieta,
  catalogo: CatalogoDeAlimentos,
  ahora: Date,
  base: BaseTandem,
): Promise<{ dieta: DietaDePerfil; enLaBase: boolean } | null> {
  const desde = preparada.indiceDeHoy;
  if (desde === 0 || anterior.inicio !== preparada.inicio) return null;
  const porId = (id: string) => catalogo.porId(id);
  const reconstruido = reconstruirPlanDeDieta(anterior, porId);
  if (!reconstruido.ok) return null;
  const cambios = await leerCambiosEntre(anterior.inicio, finDelPlanDeDieta(anterior.inicio), base);
  const identidad: IdentidadDePlan = { inicio: anterior.inicio, semilla: anterior.semilla };
  const pasados = aplicarCambios(contextosDelPlan(preparada), diasDelPlan(reconstruido.plan), identidad, cambios, porId).dias.slice(0, desde);

  let planes = await leerPlanesDeDieta(base);
  let semilla = semillaLibre(preparada.inicio, planes, semillaDelBloque(preparada.inicio));
  for (let intento = 0; intento < SEMILLAS_PARA_REHACER_DESDE_HOY; intento++) {
    const dias = diasDesde(preparada.contexto, semilla, preparada.inicio, desde, pasados);
    const dieta = dias === null ? null : dietaConPlan(preparada, planConDias(semilla, preparada.inicio, dias));
    if (dieta?.ok) {
      const guardable = planDeDietaGuardadoDe(dieta.plan, { generador: VERSION_DEL_GENERADOR, preferencias: perfil.comida, creado: ahora.toISOString() });
      if (guardable === null) return { dieta, enLaBase: false };
      const guardado = await guardarPlanDeDieta(guardable, base);
      if (guardado.ok) return { dieta, enLaBase: true };
      if (guardado.motivo !== 'ya-existe') return { dieta, enLaBase: false };
      // Otra apertura a la vez ha rehecho el mismo plan (mismos días pasados, misma semilla).
      planes = await leerPlanesDeDieta(base);
      const mismo = planes.find((p) => p.inicio === preparada.inicio && p.semilla === semilla);
      if (mismo !== undefined && planGuardadoEncaja(mismo, preparada, perfil.comida)) return { dieta, enLaBase: true };
    }
    semilla = semillaLibre(preparada.inicio, planes, semilla + 1);
  }
  return null;
}

/** Lo que el plan que rige necesita de la base, y cuándo se guardó el perfil por última vez. */
export interface ProgresoLeido {
  progreso: ProgresoDeLaDieta;
  perfilActualizado?: string | undefined;
}

/**
 * Lee de la base lo que pide `planQueRigeDePerfil`: la última revisión aceptada que cambió el
 * plan (solo si es posterior al último cambio del perfil, `ajusteVigente`) y los pesos, a mano
 * y de Salud (`pesosParaElMotor`).
 */
export async function leerProgresoDeLaDieta(hoy: string, base: BaseTandem = bd): Promise<ProgresoLeido> {
  const [leido, filaPerfil, pesajes, salud] = await Promise.all([
    leerAjusteDePlanVigente(base),
    // La capa de datos no tiene aún una función que devuelva el instante del perfil (solo `leerPerfil`).
    base.perfil.get('yo'),
    leerPesajes(base),
    leerSaludEntre(DESDE_SIEMPRE, hoy, base),
  ]);
  const perfilActualizado = filaPerfil?.actualizado;
  return {
    progreso: { ajuste: ajusteVigente(leido, perfilActualizado), pesajes: pesosParaElMotor(pesajes, salud) },
    perfilActualizado,
  };
}

/**
 * El plan de dieta para hoy: el guardado si sigue valiendo, o uno nuevo guardado al momento.
 * `ahora` es el instante en que se guarda (la función no lee el reloj). `progreso` se lee de la
 * base si no se da (`leerProgresoDeLaDieta`).
 */
export async function abrirPlanDeDieta(
  perfil: Perfil,
  hoy: string,
  catalogo: CatalogoDeAlimentos,
  opciones: { alergiasConfirmadas?: ReadonlySet<string> | undefined; ahora: Date; progreso?: ProgresoLeido | undefined },
  base: BaseTandem = bd,
): Promise<PlanAbierto> {
  const leido = opciones.progreso ?? (await leerProgresoDeLaDieta(hoy, base));
  const preparada = prepararDietaDePerfil(perfil, hoy, catalogo, {
    ...(opciones.alergiasConfirmadas !== undefined ? { alergiasConfirmadas: opciones.alergiasConfirmadas } : {}),
    progreso: leido.progreso,
  });
  if (!preparada.ok) return preparada;

  let dieta: DietaDePerfil | null = null;
  let motivoDeNuevo: MotivoDePlanNuevo | null = 'sin-plan';
  let enLaBase = true;
  const vigente = await leerPlanDeDietaVigente(hoy, base);
  if (vigente !== null) {
    // Un plan que cubre hoy pero empieza otro día es de antes de cambiar el objetivo (el bloque
    // se cuenta desde el día en que se fijó): también es «perfil cambiado».
    if (planGuardadoEncaja(vigente, preparada, perfil.comida)) {
      const reconstruido = reconstruirPlanDeDieta(vigente, (id) => catalogo.porId(id));
      const leida = reconstruido.ok ? dietaConPlan(preparada, reconstruido.plan) : null;
      if (leida?.ok) {
        dieta = leida;
        motivoDeNuevo = null;
      } else {
        motivoDeNuevo = 'guardado-no-valido';
      }
    } else if (cambioPorRevision(vigente, preparada, perfil.comida, leido.perfilActualizado)) {
      motivoDeNuevo = 'plan-revisado';
      const rehecho = await rehacerDesdeHoy(preparada, perfil, vigente, catalogo, opciones.ahora, base);
      if (rehecho !== null) {
        dieta = rehecho.dieta;
        enLaBase = rehecho.enLaBase;
      }
    } else {
      motivoDeNuevo = 'perfil-cambiado';
    }
  }
  if (dieta === null) {
    const generada = await generarYGuardar(preparada, perfil, opciones.ahora, base);
    dieta = generada.dieta;
    enLaBase = generada.enLaBase;
  }
  if (!dieta.ok) return dieta;

  const contextoDe = contextosDelPlan(dieta);
  const contexto = dieta.contexto;
  const plan: IdentidadDePlan = { inicio: dieta.inicio, semilla: dieta.plan.semilla };
  const cambios = await leerCambiosEntre(dieta.inicio, finDelPlanDeDieta(dieta.inicio), base);
  const conCambios = aplicarCambios(contextoDe, diasDelPlan(dieta.plan), plan, cambios, (id) => catalogo.porId(id));
  return {
    ...dieta,
    contextoDelDia: (dia) => contextoDe(dia) ?? contexto,
    dias: conCambios.dias,
    cambiadas: conCambios.cambiadas,
    cambiosSinAplicar: conCambios.sinAplicar,
    origen: motivoDeNuevo === null ? 'guardado' : 'nuevo',
    motivoDeNuevo,
    enLaBase,
  };
}

/** Lo que hace falta para guardar un cambio del menú. */
export interface CambioAGuardar {
  fecha: string;
  plan: IdentidadDePlan;
  comida: number;
  cambio: CambioDeDieta['cambio'];
  /** El día entero tal como lo ha dejado el motor. */
  dia: DiaDeDieta;
}

/** Guarda un cambio de alimento o de comida (con el día entero, docs/datos.md). */
export async function guardarCambio(entrada: CambioAGuardar, base: BaseTandem = bd): Promise<boolean> {
  const resultado = diaGuardadoDe(entrada.dia);
  const momento = entrada.dia.comidas[entrada.comida]?.momento;
  if (resultado === null || momento === undefined) return false;
  const guardado = await registrarCambio(
    {
      fecha: entrada.fecha,
      planInicio: entrada.plan.inicio,
      planSemilla: entrada.plan.semilla,
      comida: entrada.comida,
      momento,
      cambio: entrada.cambio,
      resultado,
    },
    base,
  );
  return guardado.ok;
}

/** Deshace el último cambio guardado de ese día. */
export async function deshacerCambio(fecha: string, base: BaseTandem = bd): Promise<boolean> {
  return (await deshacerUltimoCambio(fecha, base)).ok;
}
