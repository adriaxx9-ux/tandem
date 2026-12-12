/**
 * Puente entre el perfil guardado y el motor de dietas (docs/motor-dieta.md).
 *
 * Obtiene el plan base con `planDePerfil` y, si lo hay, prepara y genera el plan mensual con
 * el motor. No calcula ninguna cifra por su cuenta: solo decide qué cuatro semanas tocan hoy
 * y con qué semilla, y traduce los «sin plan» del motor a algo que la pantalla pueda explicar.
 * Código puro (sin React).
 *
 * PANTALLA OCULTA: solo se monta en el servidor de desarrollo hasta que el revisor científico
 * apruebe el motor de dietas (ver Armazon.tsx y docs/estado.md).
 */
import { ALERGENOS, DIAS as DIAS_DE_LA_SEMANA, type Dia, type Perfil } from '../../datos/perfil';
import {
  generarPlanMensual,
  objetivoDiarioDesdePlan,
  prepararDieta,
  problemasDeFrecuencia,
  problemasDelPlan,
  sustituirComida,
  type AlimentosQuitados,
  type CatalogoDelMotor,
  type ContextoDeDieta,
  type DiaDeDieta,
  type LimitesDelCambio,
  type Momento,
  type MotivoSinDieta,
  type ObjetivoDiario,
  type Papel,
  type PlanMensualDeDieta,
  type PreferenciasDeComida,
} from '../../motor/dieta';
// No está en el punto de entrada del motor, pero es la única forma de saber qué textos del
// usuario no coinciden con ningún alimento cuando el motor no llega a preparar la dieta.
import { crearDespensa } from '../../motor/dieta/despensa';
import { normalizar } from '../../motor/dieta/texto';
import type { MotivoSinPlan } from '../../motor/plan';
import type { AjusteDeRevision, Pesaje } from '../../motor/progreso';
import { planDePerfil } from '../Plan/planDePerfil';
import { planQueRigeDePerfil } from '../Progreso/planQueRigeDePerfil';

export const DIAS_POR_SEMANA = 7;
export const SEMANAS_DEL_PLAN = 4;
export const DIAS_DEL_PLAN = DIAS_POR_SEMANA * SEMANAS_DEL_PLAN;

/**
 * Lunes desde el que se cuentan los bloques de cuatro semanas cuando el perfil no guarda el
 * día en que se fijó el objetivo (perfiles anteriores a ese campo). Es una fecha fija para que
 * el plan no cambie cada día.
 */
export const LUNES_DE_REFERENCIA = '2026-01-05';

/**
 * Condición del visto bueno del revisor científico (docs/referencias.md, apartado 20, D10):
 * mientras la pantalla no supiera avisar de que el huevo sale más de lo recomendado, no se
 * enseñaba ningún plan con más de 2 platos de huevo en 7 días.
 *
 * El aviso ya existe (`limitesBlandosCedidos` y `TEXTO_HUEVO_POR_ENCIMA` en textosDeDieta.ts,
 * que PlanDeDieta.tsx enseña junto al plan): por eso vale `true` y se admiten de 3 a 7 platos,
 * siempre con el aviso a la vista. El techo de 7 lo pone el motor y no depende de esto.
 * PENDIENTE de que el revisor científico vea el aviso en pantalla.
 */
export const SE_ENSENAN_LIMITES_BLANDOS_CEDIDOS = true;
/** Para `problemasDeFrecuencia`: qué límites debe cumplir un plan para enseñarse. */
export const LIMITES_DEL_PLAN_ENSENADO = { incluirBlandos: !SE_ENSENAN_LIMITES_BLANDOS_CEDIDOS } as const;
/** Para los cambios del motor (`sustituirAlimento`, `sustituirComida`, `equivalentes`, `problemasDelCambio`). */
export const LIMITES_DE_LOS_CAMBIOS: Required<LimitesDelCambio> = { blandosCeden: SE_ENSENAN_LIMITES_BLANDOS_CEDIDOS };

const MS_POR_DIA = 86_400_000;

/** Días desde el 1 de enero de 1970 de una fecha AAAA-MM-DD (sin hora, en UTC). */
function numeroDeDia(fecha: string): number {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  return Math.round(Date.UTC(anio ?? 0, (mes ?? 1) - 1, dia ?? 1) / MS_POR_DIA);
}

function fechaDeNumero(numero: number): string {
  const f = new Date(numero * MS_POR_DIA);
  const dos = (n: number): string => String(n).padStart(2, '0');
  return `${f.getUTCFullYear()}-${dos(f.getUTCMonth() + 1)}-${dos(f.getUTCDate())}`;
}

/** Número del lunes de la semana de esa fecha (la semana empieza en lunes). */
function lunesDe(numero: number): number {
  const diaDeLaSemana = (new Date(numero * MS_POR_DIA).getUTCDay() + 6) % 7;
  return numero - diaDeLaSemana;
}

/**
 * Las cuatro semanas que tocan hoy. Los bloques empiezan el lunes de la semana en que se fijó
 * el objetivo y se suceden cada 28 días: dentro de un bloque el plan es siempre el mismo y,
 * al acabar, empieza otro con otra semilla. Devuelve el primer día del bloque y la posición de hoy.
 */
export function bloqueDeHoy(perfil: Perfil, hoy: string): { inicio: string; indiceDeHoy: number } {
  const ancla = lunesDe(numeroDeDia(perfil.objetivo.fechaInicio ?? LUNES_DE_REFERENCIA));
  const diaDeHoy = numeroDeDia(hoy);
  const bloques = Math.floor((diaDeHoy - ancla) / DIAS_DEL_PLAN);
  const inicio = ancla + bloques * DIAS_DEL_PLAN;
  return { inicio: fechaDeNumero(inicio), indiceDeHoy: diaDeHoy - inicio };
}

/** Semilla estable: el primer día del bloque escrito como número (2026-11-23 → 20261123). */
export function semillaDelBloque(inicio: string): number {
  return Number(inicio.split('-').join(''));
}

/** Textos del usuario que no coinciden con ningún alimento: la pantalla debe avisar. */
export interface TextosSinCoincidencia {
  /** Solo lo escrito a mano: un alérgeno elegido de la lista no se «reconoce» por su nombre. */
  alergias: string[];
  noGustan: string[];
}

/** Lo que deja una comida sin alimentos, según el motor. */
export interface Hueco {
  momento: Momento;
  papeles: Papel[];
}

/** Restricción del perfil que, quitada ella sola, permitiría preparar la dieta. */
export interface Culpable {
  tipo: 'alergia' | 'no-gusta' | 'dieta';
  /** Lo que escribió o eligió el usuario (en `dieta`, la dieta del perfil). */
  texto: string;
}

/** Lo que hay que enseñar sobre las alergias junto al plan (docs/referencias.md, 17, D3 y T2). */
export interface AlergiasDelPlan {
  /** Por cada alergia del perfil, los alimentos de los menús que quita. */
  quitados: readonly AlimentosQuitados[];
  /** Textos que el usuario ha confirmado que no son un alimento (no quitan nada). */
  confirmadas: string[];
  /** La alergia al cacahuete quita los cacahuetes pero no los frutos secos: hay que decirlo (T2). */
  avisoCacahuete: boolean;
}

/** Objetivo de agua del plan base (motor de la Fase 1): sin sesión y con sesión. */
export interface AguaDelPerfil {
  descansoMl: number;
  conEntrenoMl: number;
  /** Días de la semana en que el perfil entrena: esos días toca el objetivo con sesión. */
  diasDeEntreno: readonly Dia[];
}

/** Lo que hace falta para enseñar un plan, salvo el plan mismo: se prepara sin generar nada. */
export interface DietaPreparada {
  ok: true;
  contexto: ContextoDeDieta;
  /** Objetivo diario que el motor usa para todos los días del plan. */
  objetivo: ObjetivoDiario;
  /** Primer día del bloque de cuatro semanas (AAAA-MM-DD). */
  inicio: string;
  /** Posición de hoy dentro del plan, de 0 a 27. */
  indiceDeHoy: number;
  sinCoincidencia: TextosSinCoincidencia;
  alergias: AlergiasDelPlan;
  /** Dieta vegana: aviso de vitamina B12 (T3). */
  vegana: boolean;
  agua: AguaDelPerfil;
  /** Lo que se pasó a `prepararDieta`, para explicar un «sin plan» del generador. */
  entradaDelMotor: Parameters<typeof prepararDieta>[0];
}

export type DietaDePerfil =
  | (DietaPreparada & { plan: PlanMensualDeDieta })
  /** Algún dato del perfil queda fuera de lo que admite el motor. */
  | { ok: false; causa: 'datos-fuera-de-rango' }
  /**
   * Alguna alergia escrita a mano no coincide con ningún alimento de la app. No se enseña el
   * plan hasta que el usuario la corrija o confirme que no es un alimento (D1).
   */
  | { ok: false; causa: 'alergias-sin-reconocer'; textos: string[] }
  /**
   * El motor ha dado un plan que no se enseña. Con `fallo: 'garantias'`, no pasa las garantías
   * del propio motor (D3): es un fallo de la app. Con `fallo: 'poca-variedad'`, las pasa pero
   * solo sale repitiendo un alimento más de lo recomendado (más de 2 platos de huevo en 7
   * días): faltan alimentos para un menú variado (ver `LIMITES_DEL_PLAN_ENSENADO`).
   */
  | { ok: false; causa: 'plan-no-valido'; fallo: 'garantias' | 'poca-variedad'; problemas: string[] }
  /** El motor de la Fase 1 no da plan base (por ejemplo, requiere un profesional). */
  | { ok: false; causa: 'plan-base'; motivo: MotivoSinPlan }
  /** Hay plan base, pero el motor de dietas no logra preparar menús. */
  | {
      ok: false;
      causa: 'dieta';
      motivo: MotivoSinDieta;
      detalle?: string;
      /** Con `catalogo-insuficiente`, la comida y el papel que se quedan sin alimentos, si se pueden leer. */
      hueco?: Hueco;
      /**
       * Con `catalogo-insuficiente`, lo que lo provoca, si una sola restricción lo explica. Con
       * `variedad-insuficiente` no se busca (habría que generar un plan por cada restricción).
       */
      culpables: Culpable[];
      sinCoincidencia: TextosSinCoincidencia;
    };

const MOMENTOS: readonly Momento[] = ['desayuno', 'media-manana', 'comida', 'merienda', 'cena', 'antes-de-dormir'];
const PAPELES: readonly Papel[] = ['proteina', 'hidrato', 'verdura', 'fruta', 'grasa', 'lacteo', 'otro'];
const ES_ALERGENO_DE_LA_LISTA = new Set<string>(ALERGENOS);

/**
 * Lee el detalle de `catalogo-insuficiente` («merienda: sin alimentos permitidos para fruta o
 * lacteo (ligero)»). El motor no lo da estructurado: si cambia la redacción, se devuelve
 * `undefined` y la pantalla da una explicación general.
 */
export function leerHueco(detalle: string | undefined): Hueco | undefined {
  const partes = /^([a-z-]+): sin alimentos permitidos para (.+) \([a-z]+\)$/.exec(detalle ?? '');
  if (!partes) return undefined;
  const momento = MOMENTOS.find((m) => m === partes[1]);
  const papeles = (partes[2] ?? '').split(' o ').map((p) => PAPELES.find((x) => x === p));
  if (momento === undefined || papeles.some((p) => p === undefined)) return undefined;
  return { momento, papeles: papeles.filter((p): p is Papel => p !== undefined) };
}

/** Clave con la que se recuerda que el usuario ha confirmado una alergia escrita a mano. */
export function claveDeAlergia(texto: string): string {
  return normalizar(texto);
}

function sinCoincidenciaDe(
  catalogo: CatalogoDelMotor,
  preferencias: PreferenciasDeComida,
  confirmadas: ReadonlySet<string>,
): TextosSinCoincidencia & { confirmadas: string[] } {
  const { alergias, noGustan } = crearDespensa(catalogo, preferencias).sinCoincidencia;
  const escritas = alergias.filter((t) => !ES_ALERGENO_DE_LA_LISTA.has(t));
  return {
    alergias: escritas.filter((t) => !confirmadas.has(claveDeAlergia(t))),
    confirmadas: escritas.filter((t) => confirmadas.has(claveDeAlergia(t))),
    noGustan,
  };
}

/** Alimentos de los menús que dejaría fuera una alergia al cacahuete y una a los frutos secos. */
const CACAHUETES = 'cacahuetes-tostados';
const FRUTO_SECO_DE_REFERENCIA = 'nueces';

/**
 * Busca qué restricción deja la dieta sin alimentos: se prueba a quitar cada alergia, cada «no
 * me gusta» y la dieta, de una en una, y se pregunta al motor si así podría prepararla. Sirve
 * solo para explicarlo: nunca se genera un plan sin una restricción del perfil.
 */
function buscarCulpables(entrada: Parameters<typeof prepararDieta>[0]): Culpable[] {
  const { preferencias } = entrada;
  const preparable = (cambio: Partial<PreferenciasDeComida>): boolean =>
    prepararDieta({ ...entrada, preferencias: { ...preferencias, ...cambio } }).ok;
  const sinUno = (lista: readonly string[], i: number): string[] => lista.filter((_, j) => j !== i);

  const culpables: Culpable[] = [];
  preferencias.alergias.forEach((texto, i) => {
    if (preparable({ alergias: sinUno(preferencias.alergias, i) })) culpables.push({ tipo: 'alergia', texto });
  });
  preferencias.noGustan.forEach((texto, i) => {
    if (preparable({ noGustan: sinUno(preferencias.noGustan, i) })) culpables.push({ tipo: 'no-gusta', texto });
  });
  if (culpables.length === 0 && preferencias.dieta !== 'omnivora' && preparable({ dieta: 'omnivora' })) {
    culpables.push({ tipo: 'dieta', texto: preferencias.dieta });
  }
  return culpables;
}

/**
 * Lo que el plan que rige necesita además del perfil (`planQueRigeDePerfil`): la última revisión
 * aceptada que sigue valiendo y los pesos (a mano y de Salud). Lo lee de la base `planGuardado.ts`.
 */
export interface ProgresoDeLaDieta {
  ajuste?: AjusteDeRevision | undefined;
  pesajes: readonly Pesaje[];
}

/** Lo que puede salir al preparar la dieta: todo lo necesario salvo el plan, o por qué no hay. */
export type PreparacionDeDieta = DietaPreparada | Exclude<DietaDePerfil, { ok: true } | { causa: 'plan-no-valido' }>;

type SinPlanDelGenerador = Extract<DietaDePerfil, { causa: 'dieta' }>;

function sinDietaDe(
  entrada: Parameters<typeof prepararDieta>[0],
  sinCoincidencia: TextosSinCoincidencia,
  motivo: MotivoSinDieta,
  detalle: string | undefined,
): SinPlanDelGenerador {
  const insuficiente = motivo === 'catalogo-insuficiente';
  const hueco = insuficiente ? leerHueco(detalle) : undefined;
  return {
    ok: false,
    causa: 'dieta',
    motivo,
    ...(detalle !== undefined ? { detalle } : {}),
    ...(hueco ? { hueco } : {}),
    culpables: insuficiente ? buscarCulpables(entrada) : [],
    sinCoincidencia,
  };
}

/**
 * Todo lo que el plan necesita del perfil para el día indicado (AAAA-MM-DD), sin generar el
 * plan: el contexto del motor (alergias, dieta, gustos y objetivo ya aplicados), el bloque de
 * cuatro semanas y lo que hay que enseñar junto al plan. Con esto se puede validar un plan ya
 * guardado o generar uno nuevo.
 *
 * `alergiasConfirmadas` son las claves (`claveDeAlergia`) de las alergias escritas a mano que
 * el usuario ha confirmado que no son un alimento. Cualquier otra que no se reconozca bloquea
 * el plan (D1).
 */
export function prepararDietaDePerfil(
  perfil: Perfil,
  hoy: string,
  catalogo: CatalogoDelMotor,
  opciones: { alergiasConfirmadas?: ReadonlySet<string>; progreso?: ProgresoDeLaDieta | undefined } = {},
): PreparacionDeDieta {
  const confirmadas = opciones.alergiasConfirmadas ?? new Set<string>();
  const { inicio, indiceDeHoy } = bloqueDeHoy(perfil, hoy);
  let base: ReturnType<typeof planDePerfil>;
  try {
    // Con `objetivo.fechaInicio`, el objetivo diario es el mismo que enseña Hoy (solo cambia
    // con la edad, el día del cumpleaños). Los perfiles anteriores a ese campo cuentan el plazo
    // desde el día del cálculo y su objetivo cambiaría cada día, y con él todo el mes: para
    // ellos se calcula con el primer día del bloque, aunque pueda diferir unas kcal del de Hoy.
    const fecha = perfil.objetivo.fechaInicio !== undefined ? hoy : inicio;
    // El plan que rige en toda la app (`planQueRige`): el del perfil con la última revisión
    // semanal aceptada y las salvaguardas del revisor (P1, P6, P7). Sin datos de progreso (las
    // pruebas, `dietaDePerfil`) es el plan del perfil.
    const { progreso } = opciones;
    base =
      progreso === undefined
        ? planDePerfil(perfil, fecha)
        : planQueRigeDePerfil({ perfil, hoy: fecha, ajuste: progreso.ajuste, pesajes: progreso.pesajes }).resumen;
  } catch {
    return { ok: false, causa: 'datos-fuera-de-rango' };
  }
  if (!base.ok) return { ok: false, causa: 'plan-base', motivo: base.motivo };

  const preferencias: PreferenciasDeComida = perfil.comida;
  const textos = sinCoincidenciaDe(catalogo, preferencias, confirmadas);
  // D1: una alergia escrita que no se reconoce no quita nada; mejor no enseñar menús.
  if (textos.alergias.length > 0) return { ok: false, causa: 'alergias-sin-reconocer', textos: textos.alergias };
  const sinCoincidencia: TextosSinCoincidencia = { alergias: [], noGustan: textos.noGustan };

  const objetivo = objetivoDiarioDesdePlan(base.plan, perfil.sexo);
  const entrada = { catalogo, preferencias, objetivo };
  const preparada = prepararDieta(entrada);
  if (!preparada.ok) return sinDietaDe(entrada, sinCoincidencia, preparada.motivo, preparada.detalle);

  const { despensa } = preparada.contexto;
  const quitaDeLosMenus = (id: string): boolean =>
    despensa.quitadosPorAlergia.some((q) => q.enLosMenus.some((a) => a.id === id));
  return {
    ok: true,
    contexto: preparada.contexto,
    objetivo,
    inicio,
    indiceDeHoy,
    sinCoincidencia,
    alergias: {
      quitados: despensa.quitadosPorAlergia,
      confirmadas: textos.confirmadas,
      avisoCacahuete: quitaDeLosMenus(CACAHUETES) && !quitaDeLosMenus(FRUTO_SECO_DE_REFERENCIA),
    },
    vegana: preferencias.dieta === 'vegana',
    agua: { descansoMl: base.plan.aguaMl, conEntrenoMl: base.aguaConEntrenoMl, diasDeEntreno: perfil.entreno.dias },
    entradaDelMotor: entrada,
  };
}

/**
 * Un plan ya hecho (recién generado o leído de la base) junto a lo preparado, si se puede
 * enseñar: pasa las garantías del motor y la condición del revisor (`reparosDelPlan`).
 */
export function dietaConPlan(preparada: DietaPreparada, plan: PlanMensualDeDieta): DietaDePerfil {
  // Cada día con su objetivo: en un plan rehecho tras una revisión, los días pasados llevan el de entonces.
  const reparos = reparosDelPlan(contextosDelPlan(preparada), diasDelPlan(plan));
  if (reparos) return { ok: false, causa: 'plan-no-valido', ...reparos };
  return { ...preparada, plan };
}

/** Genera el plan del bloque con esa semilla y lo valida como cualquier otro (`dietaConPlan`). */
export function generarDietaDePerfil(preparada: DietaPreparada, semilla: number): DietaDePerfil {
  const generado = generarPlanMensual(preparada.contexto, { semilla, fechaInicio: preparada.inicio });
  if (!generado.ok) return sinDietaDe(preparada.entradaDelMotor, preparada.sinCoincidencia, generado.motivo, generado.detalle);
  return dietaConPlan(preparada, generado.plan);
}

/**
 * El plan de dieta del perfil para el día indicado (AAAA-MM-DD), generado de cero con la
 * semilla del bloque. La misma entrada da siempre el mismo plan, y cualquier día del mismo
 * bloque de cuatro semanas también. La pantalla no lo usa tal cual: primero mira si hay un
 * plan guardado (planGuardado.ts).
 */
export function dietaDePerfil(
  perfil: Perfil,
  hoy: string,
  catalogo: CatalogoDelMotor,
  opciones: { alergiasConfirmadas?: ReadonlySet<string> } = {},
): DietaDePerfil {
  const preparada = prepararDietaDePerfil(perfil, hoy, catalogo, opciones);
  if (!preparada.ok) return preparada;
  return generarDietaDePerfil(preparada, semillaDelBloque(preparada.inicio));
}

/**
 * Límites blandos que el plan enseñado ha tenido que ceder (hoy solo el huevo como plato: más
 * de 2 veces en 7 días, sin pasar del techo de 7). Lista vacía si ninguno. Con
 * `SE_ENSENAN_LIMITES_BLANDOS_CEDIDOS`, la pantalla enseña entonces el aviso D10.
 */
export function limitesBlandosCedidos(dias: readonly DiaDeDieta[]): string[] {
  const duros = new Set(problemasDeFrecuencia(dias));
  return problemasDeFrecuencia(dias, { incluirBlandos: true }).filter((p) => !duros.has(p));
}

/** Agua de un día: el objetivo con sesión si ese día de la semana el perfil entrena. */
export function aguaDelDia(agua: AguaDelPerfil, fecha: string): number {
  const diaDeLaSemana = DIAS_DE_LA_SEMANA[(new Date(numeroDeDia(fecha) * MS_POR_DIA).getUTCDay() + 6) % 7];
  return diaDeLaSemana !== undefined && agua.diasDeEntreno.includes(diaDeLaSemana) ? agua.conEntrenoMl : agua.descansoMl;
}

/** Mismo objetivo diario, cifra a cifra (IndexedDB guarda los números tal cual). */
export function mismoObjetivo(a: ObjetivoDiario, b: ObjetivoDiario): boolean {
  return (
    a.kcal === b.kcal &&
    a.proteinaG === b.proteinaG &&
    a.grasaG === b.grasaG &&
    a.carbohidratosG === b.carbohidratosG &&
    a.kcalMinimo === b.kcalMinimo &&
    a.proteinaMinimaPorComidaG === b.proteinaMinimaPorComidaG
  );
}

/**
 * El contexto del motor con el que se comprueba y se cambia cada día. Un plan rehecho tras una
 * revisión semanal guarda los días ya pasados con el objetivo de entonces: esos días se miden
 * con su propio objetivo (mismas preferencias), nunca con el nuevo. `null` si el motor no
 * puede preparar la despensa con ese objetivo.
 */
export type ContextoDelDia = (dia: Pick<DiaDeDieta, 'objetivo'>) => ContextoDeDieta | null;

export function contextosDelPlan(preparada: Pick<DietaPreparada, 'contexto' | 'objetivo' | 'entradaDelMotor'>): ContextoDelDia {
  const hechos = new Map<string, ContextoDeDieta | null>();
  return (dia) => {
    if (mismoObjetivo(dia.objetivo, preparada.objetivo)) return preparada.contexto;
    const o = dia.objetivo;
    const clave = [o.kcal, o.proteinaG, o.grasaG, o.carbohidratosG, o.kcalMinimo, o.proteinaMinimaPorComidaG].join('|');
    if (!hechos.has(clave)) {
      const r = prepararDieta({ ...preparada.entradaDelMotor, objetivo: { ...o } });
      hechos.set(clave, r.ok ? r.contexto : null);
    }
    return hechos.get(clave) ?? null;
  };
}

/**
 * `problemasDelPlan` con el contexto de cada día: cada tramo de días con el mismo objetivo se
 * comprueba como un plan, y los límites de frecuencia, sobre todos los días seguidos.
 */
function problemasConSuObjetivo(contextoDe: ContextoDelDia, dias: readonly DiaDeDieta[]): string[] {
  const grupos = new Map<ContextoDeDieta, DiaDeDieta[]>();
  const problemas: string[] = [];
  for (const d of dias) {
    const c = contextoDe(d);
    if (c === null) {
      problemas.push(`día ${d.indice + 1}: el motor no puede preparar la despensa con su objetivo`);
      continue;
    }
    grupos.set(c, [...(grupos.get(c) ?? []), d]);
  }
  for (const [c, delGrupo] of grupos) problemas.push(...problemasDelPlan(c, delGrupo));
  if (grupos.size > 1) problemas.push(...problemasDeFrecuencia(dias));
  return problemas;
}

/**
 * Por qué un plan no se puede enseñar, o `null` si se puede.
 * - `garantias`: no pasa las garantías del motor, día a día y tramo a tramo de 7 días (D3).
 *   Con `ContextoDelDia`, cada día se mide con su propio objetivo (plan rehecho tras una revisión).
 * - `poca-variedad`: las pasa, pero algún límite blando ha tenido que ceder (más de 2 platos
 *   de huevo en 7 días; ver `LIMITES_DEL_PLAN_ENSENADO`). Es la condición del visto bueno del
 *   revisor (apartado 20, D10): con la base de alimentos de hoy el generador no llega a dar un
 *   plan así, pero si algún día lo diera, tampoco se enseñaría.
 */
export function reparosDelPlan(
  contexto: ContextoDeDieta | ContextoDelDia,
  dias: readonly DiaDeDieta[],
): { fallo: 'garantias' | 'poca-variedad'; problemas: string[] } | null {
  const problemas = typeof contexto === 'function' ? problemasConSuObjetivo(contexto, dias) : problemasDelPlan(contexto, dias);
  if (problemas.length > 0) return { fallo: 'garantias', problemas };
  const repetidos = problemasDeFrecuencia(dias, LIMITES_DEL_PLAN_ENSENADO);
  if (repetidos.length > 0) return { fallo: 'poca-variedad', problemas: repetidos };
  return null;
}

/** Los 28 días del plan, en orden. */
export function diasDelPlan(plan: PlanMensualDeDieta): DiaDeDieta[] {
  return plan.semanas.flatMap((s) => s.dias);
}

/**
 * Otra comida en lugar de la indicada, con el motor. `intento` cambia con cada petición para
 * que pedir otra vez dé otra propuesta; la variedad mira los 7 días anteriores del plan. La
 * comida nueva tampoco puede dejar más de 2 platos de huevo en 7 días (`LIMITES_DE_LOS_CAMBIOS`).
 */
export function otraComida(
  contexto: ContextoDeDieta,
  dias: readonly DiaDeDieta[],
  posicion: { dia: number; comida: number },
  semillaDelPlan: number,
  intento: number,
): ReturnType<typeof sustituirComida> {
  const dia = dias[posicion.dia];
  if (dia === undefined) return { ok: false, motivo: 'posicion-no-valida', detalle: 'el día no existe' };
  return sustituirComida(contexto, dia, {
    comida: posicion.comida,
    semilla: semillaDelPlan + intento,
    anteriores: dias.slice(Math.max(0, posicion.dia - DIAS_POR_SEMANA), posicion.dia),
    // Los demás días del plan, para que el cambio respete los límites de cada 7 días.
    entorno: dias,
    ...LIMITES_DE_LOS_CAMBIOS,
  });
}
