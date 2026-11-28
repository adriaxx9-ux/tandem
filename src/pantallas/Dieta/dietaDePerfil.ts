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
import { ALERGENOS, type Perfil } from '../../datos/perfil';
import {
  generarPlanMensual,
  objetivoDiarioDesdePlan,
  prepararDieta,
  problemasDelPlan,
  sustituirComida,
  type AlimentosQuitados,
  type CatalogoDelMotor,
  type ContextoDeDieta,
  type DiaDeDieta,
  type Momento,
  type MotivoSinDieta,
  type Papel,
  type PlanMensualDeDieta,
  type PreferenciasDeComida,
} from '../../motor/dieta';
// No está en el punto de entrada del motor, pero es la única forma de saber qué textos del
// usuario no coinciden con ningún alimento cuando el motor no llega a preparar la dieta.
import { crearDespensa } from '../../motor/dieta/despensa';
import { normalizar } from '../../motor/dieta/texto';
import type { MotivoSinPlan } from '../../motor/plan';
import { planDePerfil } from '../Plan/planDePerfil';

export const DIAS_POR_SEMANA = 7;
export const SEMANAS_DEL_PLAN = 4;
export const DIAS_DEL_PLAN = DIAS_POR_SEMANA * SEMANAS_DEL_PLAN;

/**
 * Lunes desde el que se cuentan los bloques de cuatro semanas cuando el perfil no guarda el
 * día en que se fijó el objetivo (perfiles anteriores a ese campo). Es una fecha fija para que
 * el plan no cambie cada día.
 */
export const LUNES_DE_REFERENCIA = '2026-01-05';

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

export type DietaDePerfil =
  | {
      ok: true;
      contexto: ContextoDeDieta;
      plan: PlanMensualDeDieta;
      /** Primer día del bloque de cuatro semanas (AAAA-MM-DD). */
      inicio: string;
      /** Posición de hoy dentro del plan, de 0 a 27. */
      indiceDeHoy: number;
      sinCoincidencia: TextosSinCoincidencia;
      alergias: AlergiasDelPlan;
      /** Dieta vegana: aviso de vitamina B12 (T3). */
      vegana: boolean;
    }
  /** Algún dato del perfil queda fuera de lo que admite el motor. */
  | { ok: false; causa: 'datos-fuera-de-rango' }
  /**
   * Alguna alergia escrita a mano no coincide con ningún alimento de la app. No se enseña el
   * plan hasta que el usuario la corrija o confirme que no es un alimento (D1).
   */
  | { ok: false; causa: 'alergias-sin-reconocer'; textos: string[] }
  /** El motor ha dado un plan que no pasa sus propias garantías: no se enseña (D3). */
  | { ok: false; causa: 'plan-no-valido'; problemas: string[] }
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
      /** Con `catalogo-insuficiente`, lo que lo provoca, si una sola restricción lo explica. */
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
 * El plan de dieta del perfil para el día indicado (AAAA-MM-DD). La misma entrada da siempre
 * el mismo plan, y cualquier día del mismo bloque de cuatro semanas también.
 *
 * `alergiasConfirmadas` son las claves (`claveDeAlergia`) de las alergias escritas a mano que
 * el usuario ha confirmado que no son un alimento. Cualquier otra que no se reconozca bloquea
 * el plan. Cada llamada genera el plan de cero y lo valida con las garantías del motor: al
 * cambiar las alergias, la dieta o los gustos, nunca queda un plan anterior.
 */
export function dietaDePerfil(
  perfil: Perfil,
  hoy: string,
  catalogo: CatalogoDelMotor,
  opciones: { alergiasConfirmadas?: ReadonlySet<string> } = {},
): DietaDePerfil {
  const confirmadas = opciones.alergiasConfirmadas ?? new Set<string>();
  const { inicio, indiceDeHoy } = bloqueDeHoy(perfil, hoy);
  let base: ReturnType<typeof planDePerfil>;
  try {
    // Con `objetivo.fechaInicio`, el objetivo diario es el mismo que enseña Hoy (solo cambia
    // con la edad, el día del cumpleaños). Los perfiles anteriores a ese campo cuentan el plazo
    // desde el día del cálculo y su objetivo cambiaría cada día, y con él todo el mes: para
    // ellos se calcula con el primer día del bloque, aunque pueda diferir unas kcal del de Hoy.
    base = planDePerfil(perfil, perfil.objetivo.fechaInicio !== undefined ? hoy : inicio);
  } catch {
    return { ok: false, causa: 'datos-fuera-de-rango' };
  }
  if (!base.ok) return { ok: false, causa: 'plan-base', motivo: base.motivo };

  const preferencias: PreferenciasDeComida = perfil.comida;
  const textos = sinCoincidenciaDe(catalogo, preferencias, confirmadas);
  // D1: una alergia escrita que no se reconoce no quita nada; mejor no enseñar menús.
  if (textos.alergias.length > 0) return { ok: false, causa: 'alergias-sin-reconocer', textos: textos.alergias };
  const sinCoincidencia: TextosSinCoincidencia = { alergias: [], noGustan: textos.noGustan };

  const entrada = { catalogo, preferencias, objetivo: objetivoDiarioDesdePlan(base.plan, perfil.sexo) };
  const preparada = prepararDieta(entrada);
  const sinDieta = (motivo: MotivoSinDieta, detalle: string | undefined): DietaDePerfil => {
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
  };
  if (!preparada.ok) return sinDieta(preparada.motivo, preparada.detalle);

  const generado = generarPlanMensual(preparada.contexto, { semilla: semillaDelBloque(inicio), fechaInicio: inicio });
  if (!generado.ok) return sinDieta(generado.motivo, generado.detalle);

  // D3: el plan solo se enseña si pasa las garantías del motor, día a día y semana a semana.
  const problemas = problemasDelPlan(preparada.contexto, diasDelPlan(generado.plan));
  if (problemas.length > 0) return { ok: false, causa: 'plan-no-valido', problemas };

  const { despensa } = preparada.contexto;
  const quitaDeLosMenus = (id: string): boolean =>
    despensa.quitadosPorAlergia.some((q) => q.enLosMenus.some((a) => a.id === id));
  return {
    ok: true,
    contexto: preparada.contexto,
    plan: generado.plan,
    inicio,
    indiceDeHoy,
    sinCoincidencia,
    alergias: {
      quitados: despensa.quitadosPorAlergia,
      confirmadas: textos.confirmadas,
      avisoCacahuete: quitaDeLosMenus(CACAHUETES) && !quitaDeLosMenus(FRUTO_SECO_DE_REFERENCIA),
    },
    vegana: preferencias.dieta === 'vegana',
  };
}

/** Los 28 días del plan, en orden. */
export function diasDelPlan(plan: PlanMensualDeDieta): DiaDeDieta[] {
  return plan.semanas.flatMap((s) => s.dias);
}

/**
 * Otra comida en lugar de la indicada, con el motor. `intento` cambia con cada petición para
 * que pedir otra vez dé otra propuesta; la variedad mira los 7 días anteriores del plan.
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
  });
}
