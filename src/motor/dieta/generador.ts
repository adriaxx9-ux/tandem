/**
 * Generador de menús: compone un día, una semana o un mes a partir del objetivo diario,
 * las preferencias del perfil y el catálogo de alimentos.
 *
 * Por cada día: se reparte el objetivo entre las comidas (plantillas.ts), se eligen los
 * alimentos de cada hueco con un azar reproducible que respeta las reglas de variedad, y
 * se ajustan los gramos (ajuste.ts) hasta que el día queda dentro de la tolerancia
 * (tolerancia.ts). Si no lo logra tras varios intentos con otros alimentos, no hay plan.
 */
import { ajustarGramos, type TerminoDeAjuste, type VariableDeAjuste } from './ajuste';
import { crearAzar, mezclar, type Azar } from './azar';
import { comprobarCobertura, crearDespensa, papelesPosibles, type Candidato, type Despensa } from './despensa';
import {
  DIAS_DE_LA_VENTANA,
  LIMITES_DE_FRECUENCIA,
  MINIMOS_SEMANALES,
  cuentaPara,
  usoEn,
  usoEnDias,
  vecesQueNoCeden,
} from './frecuencias';
import { plantillaDelDia, type Hueco, type PlantillaDeComida, type VarianteDeComida } from './plantillas';
import { CLAVES, fuera, intervalosDelDia, puntoDeMira, type Clave, type Intervalo } from './tolerancia';
import { aporte, escalar, sumar, totalesDe } from './totales';
import type {
  CatalogoDelMotor,
  Comida,
  Componente,
  Contexto,
  DiaDeDieta,
  ObjetivoDiario,
  Papel,
  PlanMensualDeDieta,
  PreferenciasDeComida,
  SemanaDeDieta,
  SinDieta,
  Totales,
} from './tipos';

/* --- Reglas de variedad (criterio propio, a revisar) --- */

/** Días hacia atrás que cuentan para la variedad. */
export const DIAS_DE_MEMORIA = 7;
/** Una misma familia de proteína (pollo, pescado azul, legumbre…) como máximo en tantas comidas o cenas en 7 días seguidos. */
export const MAXIMO_POR_GRUPO_EN_7_DIAS = 3;
/** El mismo alimento como proteína principal no se repite tantos días seguidos (se evita el siguiente). */
export const DIAS_SEGUIDOS_MAXIMOS_MISMA_PROTEINA = 2;
/** Cada vez que una proteína principal salió en los últimos 7 días, su peso se multiplica por esto. */
export const FACTOR_REPETICION_PROTEINA = 0.4;
/** Igual para hidratos y verduras de plato, contando los últimos 3 días. */
export const FACTOR_REPETICION_PLATO = 0.6;
export const DIAS_MEMORIA_PLATO = 3;
/** Igual para lo del desayuno, los tentempiés y los postres, contando los últimos 2 días. */
export const FACTOR_REPETICION_LIGERO = 0.7;
export const DIAS_MEMORIA_LIGERO = 2;
/** Un alimento ligero que ya sale hoy en otra comida pesa esto (no se prohíbe). */
export const FACTOR_YA_HOY = 0.2;

/** Intentos por día con alimentos distintos antes de declarar que no cuadra. */
export const INTENTOS_POR_DIA = 16;
/**
 * Los últimos intentos olvidan los días anteriores: la variedad es una preferencia y
 * cede antes que dejar al usuario sin plan.
 */
export const INTENTOS_SIN_MEMORIA = 4;

/* --- Pesos del ajuste --- */

/**
 * Peso de cada cifra del día en el error: las calorías mandan, luego la proteína. Son
 * mucho mayores que los de cada comida porque el margen del día es estrecho (3-10 %) y el
 * reparto entre comidas solo orienta.
 */
export const PESOS_DIA: Totales = { kcal: 100, proteinaG: 60, grasaG: 30, carbohidratosG: 30 };
/** Peso del reparto entre comidas: orienta, pero cede ante el total del día. */
export const PESOS_COMIDA: Totales = { kcal: 1, proteinaG: 0.3, grasaG: 0.1, carbohidratosG: 0.1 };
/** Escala mínima de una comida, para que una merienda pequeña no pese desproporcionadamente. */
export const ESCALA_MINIMA_COMIDA: Totales = { kcal: 50, proteinaG: 5, grasaG: 5, carbohidratosG: 10 };

export interface ContextoDeDieta {
  readonly despensa: Despensa;
  readonly objetivo: ObjetivoDiario;
  readonly plantilla: readonly PlantillaDeComida[];
  readonly intervalos: Record<Clave, Intervalo>;
}

export type ResultadoDeContexto = { ok: true; contexto: ContextoDeDieta } | SinDieta;
export type ResultadoDeDia = { ok: true; dia: DiaDeDieta } | SinDieta;
export type ResultadoDeSemana = { ok: true; semana: SemanaDeDieta } | SinDieta;
export type ResultadoDePlan = { ok: true; plan: PlanMensualDeDieta } | SinDieta;

function esPositivo(n: number): boolean {
  return Number.isFinite(n) && n > 0;
}

/**
 * Prepara todo lo que no cambia de un día a otro: restricciones aplicadas, plantilla y
 * márgenes. Devuelve `ok: false` si el objetivo no es válido o las exclusiones dejan
 * alguna comida sin alimentos.
 */
export function prepararDieta(entrada: {
  catalogo: CatalogoDelMotor;
  preferencias: PreferenciasDeComida;
  objetivo: ObjetivoDiario;
}): ResultadoDeContexto {
  const { objetivo, preferencias } = entrada;
  if (!CLAVES.every((k) => esPositivo(objetivo[k]))) return { ok: false, motivo: 'objetivo-no-valido' };
  if (!(objetivo.kcalMinimo >= 0)) return { ok: false, motivo: 'objetivo-no-valido' };
  if (objetivo.proteinaMinimaPorComidaG !== undefined && !(objetivo.proteinaMinimaPorComidaG >= 0)) {
    return { ok: false, motivo: 'objetivo-no-valido' };
  }
  const intervalos = intervalosDelDia(objetivo);
  if (intervalos.kcal.min > intervalos.kcal.max) {
    return { ok: false, motivo: 'objetivo-no-valido', detalle: 'el objetivo queda por debajo del mínimo calórico' };
  }
  const plantilla = plantillaDelDia(preferencias.comidasAlDia);
  if (plantilla === undefined) return { ok: false, motivo: 'comidas-al-dia-no-validas' };
  const despensa = crearDespensa(entrada.catalogo, preferencias);
  const falta = comprobarCobertura(despensa, plantilla);
  if (falta) return falta;
  return { ok: true, contexto: { despensa, objetivo, plantilla, intervalos } };
}

/* --- Fechas, sin leer el reloj --- */

const FORMA_FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;

export function fechaValida(fecha: string): boolean {
  const m = FORMA_FECHA.exec(fecha);
  if (!m) return false;
  const [a, mes, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const f = new Date(Date.UTC(a, mes - 1, d));
  return f.getUTCFullYear() === a && f.getUTCMonth() === mes - 1 && f.getUTCDate() === d;
}

/** Suma días a una fecha AAAA-MM-DD válida. */
export function sumarDias(fecha: string, dias: number): string {
  const m = FORMA_FECHA.exec(fecha)!;
  const f = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + dias));
  const dosCifras = (n: number): string => String(n).padStart(2, '0');
  return `${f.getUTCFullYear()}-${dosCifras(f.getUTCMonth() + 1)}-${dosCifras(f.getUTCDate())}`;
}

/* --- Elección de alimentos --- */

export interface Eleccion {
  candidato: Candidato;
  papel: Papel;
  contexto: Contexto;
  opcional: boolean;
  comida: number;
}

/** Lo ya elegido y lo de los días anteriores, para aplicar la variedad. */
export interface Memoria {
  hoy: readonly { alimentoId: string; papel: Papel; contexto: Contexto }[];
  /** Días anteriores para la variedad, el más reciente al final. Puede vaciarse para relajarla. */
  dias: readonly DiaDeDieta[];
  /**
   * Días anteriores para los límites de salud (frecuencias.ts), el más reciente al final.
   * Nunca se vacía al relajar la variedad. Si falta, se usan `dias`.
   */
  historial?: readonly DiaDeDieta[];
  /** Lo que lleva la semana del plan, para los mínimos de legumbre y pescado (R4). */
  semana?: SemanaEnCurso;
  /** Alimentos que se quieren evitar (al sustituir una comida, los que tenía). */
  evitar?: ReadonlySet<string>;
}

export interface SemanaEnCurso {
  /** Días ya planificados de esta semana del plan, en orden. */
  previos: readonly DiaDeDieta[];
  /** Días de la semana que quedan después de hoy. */
  diasDespues: number;
  /** Comidas del día con proteína de plato (comida y cena). */
  huecosPorDia: number;
}

/** Peso de un grupo que aún no llega a su mínimo semanal (legumbre, pescado), para no dejarlo todo al final. */
export const FACTOR_GRUPO_QUE_FALTA = 1.5;

/** Fruta más verdura, en gramos, como mínimo en cada día planificado (OMS; docs/referencias.md, 17, D8). */
export const MINIMO_FRUTA_Y_VERDURA_G = 400;

/** Comidas en las que se intenta llegar a la proteína mínima por toma (R1). */
const COMIDAS_CON_PROTEINA_MINIMA: ReadonlySet<string> = new Set(['desayuno', 'comida', 'cena']);

function conRespaldo<T>(lista: readonly T[], condicion: (x: T) => boolean): readonly T[] {
  const filtrada = lista.filter(condicion);
  return filtrada.length > 0 ? filtrada : lista;
}

function componentesDe(dia: DiaDeDieta): Componente[] {
  return dia.comidas.flatMap((c) => c.componentes);
}

function grupoDe(despensa: Despensa, alimentoId: string, papel: Papel, contexto: Contexto): string | undefined {
  return despensa.ficha(alimentoId, papel, contexto)?.ficha.grupo;
}

export function esFrutaOVerdura(papel: Papel): boolean {
  return papel === 'fruta' || papel === 'verdura';
}

/** Gramos de fruta y verdura de unos componentes (el aguacate es grasa y no cuenta; la patata, tampoco). */
export function gramosDeFrutaYVerdura(componentes: readonly Pick<Componente, 'papel' | 'gramos'>[]): number {
  return componentes.reduce((s, c) => s + (esFrutaOVerdura(c.papel) ? c.gramos : 0), 0);
}

/**
 * Indica si un candidato cabe en los límites de frecuencia (frecuencias.ts) contando los
 * últimos 6 días del historial y lo ya elegido hoy (con sus gramos mínimos, porque aún no
 * se han ajustado). `blandos` elige qué se mira: con `false`, lo que no cede nunca (los
 * límites duros y el techo de los blandos, D10); con `true`, lo recomendado de los blandos.
 */
export function cabeEnLimites(
  despensa: Despensa,
  historial: readonly DiaDeDieta[],
  hoy: Memoria['hoy'],
): (candidato: Candidato, contexto: Contexto, blandos: boolean) => boolean {
  const ventana = historial.slice(-(DIAS_DE_LA_VENTANA - 1));
  const elegidoHoy = hoy.map((h) => ({
    alimentoId: h.alimentoId,
    contexto: h.contexto,
    gramos: despensa.ficha(h.alimentoId, h.papel, h.contexto)?.ficha.min ?? 0,
  }));
  const usos = LIMITES_DE_FRECUENCIA.map((limite) => {
    const antes = usoEnDias(limite, ventana);
    const deHoy = usoEn(limite, elegidoHoy);
    return { limite, veces: antes.veces + deHoy.veces, gramos: antes.gramos + deHoy.gramos };
  });
  return (candidato, contexto, blandos) =>
    usos.every(({ limite, veces, gramos }) => {
      if (!cuentaPara(limite, { alimentoId: candidato.ficha.id, contexto })) return true;
      if (blandos) return limite.blando !== true || veces + 1 <= limite.maxVeces;
      if (veces + 1 > vecesQueNoCeden(limite)) return false;
      return limite.blando === true || limite.maxGramos === undefined || gramos + candidato.ficha.min <= limite.maxGramos;
    });
}

/**
 * Grupos de proteína que aún no llegan a su mínimo en la semana del plan (R4), con lo que
 * falta. Solo los que la dieta permite: sin pescado en la despensa, no se pide pescado.
 */
function gruposQueFaltan(despensa: Despensa, semana: SemanaEnCurso, hoy: Memoria['hoy']): Map<string, number> {
  const disponibles = new Set(despensa.candidatos('proteina', { contexto: 'principal' }).map((c) => c.ficha.grupo));
  const platos = [
    ...semana.previos.flatMap((d) =>
      componentesDe(d).filter((x) => x.papel === 'proteina' && x.contexto === 'principal'),
    ),
    ...hoy.filter((h) => h.papel === 'proteina' && h.contexto === 'principal'),
  ].map((x) => grupoDe(despensa, x.alimentoId, 'proteina', 'principal'));
  const faltan = new Map<string, number>();
  for (const minimo of MINIMOS_SEMANALES) {
    if (!minimo.grupos.some((g) => disponibles.has(g))) continue;
    const hechos = platos.filter((g) => g !== undefined && (minimo.grupos as readonly string[]).includes(g)).length;
    const falta = minimo.minPlatos - hechos;
    if (falta > 0) for (const g of minimo.grupos) faltan.set(g, falta);
  }
  return faltan;
}

/** Platos que faltan entre todos los mínimos semanales (cada mínimo cuenta una vez). */
function platosQueFaltan(faltan: ReadonlyMap<string, number>): number {
  return MINIMOS_SEMANALES.reduce((s, m) => s + Math.max(0, ...m.grupos.map((g) => faltan.get(g) ?? 0)), 0);
}

function vecesEn(dias: readonly DiaDeDieta[], cuantos: number, prueba: (c: Componente) => boolean): (id: string) => number {
  const recientes = dias.slice(-cuantos);
  return (id) => recientes.reduce((n, d) => n + componentesDe(d).filter((c) => c.alimentoId === id && prueba(c)).length, 0);
}

/**
 * Elige un alimento para un hueco. Reglas, de más a menos fuertes (las "duras" se
 * relajan solo si no queda ninguna alternativa):
 * - Proteína de comida o cena: no la misma familia que la otra comida principal del día;
 *   no el mismo alimento que en cada uno de los dos días anteriores; cada familia, como
 *   mucho 3 veces en 7 días. Peso ×0,4 por cada vez que salió en los últimos 7 días.
 * - Hidrato y verdura de plato: no el mismo que en la otra comida principal del día.
 *   Peso ×0,6 por cada vez en los últimos 3 días.
 * - Lo ligero (desayuno, tentempiés, postres): peso ×0,2 si ya sale hoy y ×0,7 por cada
 *   vez en los últimos 2 días.
 * - Lo que gusta pesa el triple (despensa.ts).
 */
export function elegirAlimento(
  despensa: Despensa,
  papel: Papel,
  hueco: Hueco,
  memoria: Memoria,
  azar: Azar,
): Candidato | undefined {
  const cabe = cabeEnLimites(despensa, memoria.historial ?? memoria.dias, memoria.hoy);
  // Límites de salud duros y techo de los blandos (como mucho 7 platos de huevo en 7 días,
  // D10): nunca se relajan. Si no queda nada, el hueco no se puede llenar.
  let lista: readonly Candidato[] = despensa.candidatos(papel, hueco).filter((c) => cabe(c, hueco.contexto, false));
  if (lista.length === 0) return undefined;
  // Límites blandos (huevo como plato, 2 veces en 7 días): ceden solo si no queda otra opción.
  lista = conRespaldo(lista, (c) => cabe(c, hueco.contexto, true));
  if (memoria.evitar) lista = conRespaldo(lista, (c) => !memoria.evitar!.has(c.ficha.id));
  const mismoPapelHoy = memoria.hoy.filter((h) => h.papel === papel && h.contexto === hueco.contexto);
  let factor: (c: Candidato) => number;

  if (hueco.contexto === 'principal' && papel === 'proteina') {
    // Mínimos de legumbre y pescado de la semana (R4): si los huecos que quedan solo dan para
    // cumplirlos, se eligen de esos grupos; mientras falten, pesan algo más.
    const faltan = memoria.semana ? gruposQueFaltan(despensa, memoria.semana, memoria.hoy) : new Map<string, number>();
    if (memoria.semana && faltan.size > 0) {
      const principalesHoy = memoria.hoy.filter((h) => h.papel === 'proteina' && h.contexto === 'principal');
      const huecos = memoria.semana.diasDespues * memoria.semana.huecosPorDia + (memoria.semana.huecosPorDia - principalesHoy.length);
      const gruposDeHoy = new Set(principalesHoy.map((h) => grupoDe(despensa, h.alimentoId, h.papel, h.contexto)));
      // Como la comida y la cena llevan familias distintas, cada grupo cabe una vez al día:
      // se fuerza un grupo cuando, si no se elige ahora, ya no le quedarían huecos, y todos
      // los que faltan cuando no quedan más huecos que platos por poner.
      const otroHuecoHoy = memoria.semana.huecosPorDia - principalesHoy.length - 1 > 0;
      const huecosDespues = (g: string): number =>
        memoria.semana!.diasDespues + (!gruposDeHoy.has(g) && otroHuecoHoy ? 1 : 0);
      const forzados = new Set(
        platosQueFaltan(faltan) >= huecos
          ? [...faltan.keys()]
          : [...faltan].filter(([g, n]) => n > huecosDespues(g)).map(([g]) => g),
      );
      if (forzados.size > 0) lista = conRespaldo(lista, (c) => forzados.has(c.ficha.grupo ?? ''));
    }
    const gruposHoy = new Set(mismoPapelHoy.map((h) => grupoDe(despensa, h.alimentoId, h.papel, h.contexto)));
    lista = conRespaldo(lista, (c) => !gruposHoy.has(c.ficha.grupo));
    const esProteinaPrincipal = (c: Componente): boolean => c.papel === 'proteina' && c.contexto === 'principal';
    const ultimos = memoria.dias.slice(-DIAS_SEGUIDOS_MAXIMOS_MISMA_PROTEINA);
    if (ultimos.length === DIAS_SEGUIDOS_MAXIMOS_MISMA_PROTEINA) {
      lista = conRespaldo(
        lista,
        (c) => !ultimos.every((d) => componentesDe(d).some((x) => esProteinaPrincipal(x) && x.alimentoId === c.ficha.id)),
      );
    }
    const gruposSemana = new Map<string, number>();
    const contar = (g: string | undefined): void => {
      if (g !== undefined) gruposSemana.set(g, (gruposSemana.get(g) ?? 0) + 1);
    };
    for (const d of memoria.dias.slice(-(DIAS_DE_MEMORIA - 1))) {
      for (const x of componentesDe(d)) if (esProteinaPrincipal(x)) contar(grupoDe(despensa, x.alimentoId, x.papel, x.contexto));
    }
    for (const h of mismoPapelHoy) contar(grupoDe(despensa, h.alimentoId, h.papel, h.contexto));
    lista = conRespaldo(lista, (c) => (gruposSemana.get(c.ficha.grupo ?? '') ?? 0) < MAXIMO_POR_GRUPO_EN_7_DIAS);
    const veces = vecesEn(memoria.dias, DIAS_DE_MEMORIA, esProteinaPrincipal);
    factor = (c) =>
      FACTOR_REPETICION_PROTEINA ** veces(c.ficha.id) * (faltan.has(c.ficha.grupo ?? '') ? FACTOR_GRUPO_QUE_FALTA : 1);
  } else if (hueco.contexto === 'complemento') {
    // No la misma familia que la proteína principal de hoy (nada de huevo con huevo duro).
    const gruposHoy = new Set(
      memoria.hoy.filter((h) => h.papel === 'proteina').map((h) => grupoDe(despensa, h.alimentoId, h.papel, h.contexto)),
    );
    lista = conRespaldo(lista, (c) => !gruposHoy.has(c.ficha.grupo));
    const hoy = new Set(memoria.hoy.map((h) => h.alimentoId));
    factor = (c) => (hoy.has(c.ficha.id) ? FACTOR_YA_HOY : 1);
  } else if (hueco.contexto === 'principal') {
    const hoy = new Set(mismoPapelHoy.map((h) => h.alimentoId));
    lista = conRespaldo(lista, (c) => !hoy.has(c.ficha.id));
    const veces = vecesEn(memoria.dias, DIAS_MEMORIA_PLATO, (x) => x.papel === papel && x.contexto === 'principal');
    factor = (c) => FACTOR_REPETICION_PLATO ** veces(c.ficha.id);
  } else {
    const hoy = new Set(memoria.hoy.map((h) => h.alimentoId));
    const veces = vecesEn(memoria.dias, DIAS_MEMORIA_LIGERO, (x) => x.papel === papel);
    factor = (c) => (hoy.has(c.ficha.id) ? FACTOR_YA_HOY : 1) * FACTOR_REPETICION_LIGERO ** veces(c.ficha.id);
  }

  return lista[azar.elegirIndice(lista.map((c) => c.peso * factor(c)))];
}

function variantesViables(despensa: Despensa, comida: PlantillaDeComida): VarianteDeComida[] {
  return comida.variantes.filter((v) =>
    v.huecos.every((hueco) => hueco.opcional || papelesPosibles(despensa, hueco).length > 0),
  );
}

/** Una lista en orden aleatorio reproducible, empezando por un elemento elegido al azar. */
function rotada<T>(lista: readonly T[], azar: Azar): T[] {
  const inicio = Math.floor(azar.siguiente() * lista.length);
  return [...lista.slice(inicio), ...lista.slice(0, inicio)];
}

/**
 * Elige los alimentos de una comida. Si un hueco imprescindible no se puede llenar (por
 * ejemplo, porque los límites de frecuencia dejan sin proteína el bocadillo), prueba otra
 * forma de la comida; si ninguna sirve, devuelve `null`.
 */
export function componerComida(
  despensa: Despensa,
  comida: PlantillaDeComida,
  indiceComida: number,
  memoria: Memoria,
  azar: Azar,
): Eleccion[] | null {
  const viables = variantesViables(despensa, comida);
  for (const variante of rotada(viables, azar)) {
    const elecciones: Eleccion[] = [];
    const hoy = [...memoria.hoy];
    let completa = true;
    for (const hueco of variante.huecos) {
      const papeles = papelesPosibles(despensa, hueco);
      if (papeles.length === 0) continue;
      let elegido: { candidato: Candidato; papel: Papel } | undefined;
      for (const papel of rotada(papeles, azar)) {
        const candidato = elegirAlimento(despensa, papel, hueco, { ...memoria, hoy }, azar);
        if (candidato !== undefined) {
          elegido = { candidato, papel };
          break;
        }
      }
      if (elegido === undefined) {
        if (hueco.opcional) continue;
        completa = false;
        break;
      }
      const { candidato, papel } = elegido;
      elecciones.push({ candidato, papel, contexto: hueco.contexto, opcional: hueco.opcional === true, comida: indiceComida });
      hoy.push({ alimentoId: candidato.ficha.id, papel, contexto: hueco.contexto });
    }
    if (completa) return elecciones;
  }
  return null;
}

/* --- Ajuste y montaje --- */

export function escalaDeComida(objetivo: Totales): Totales {
  return {
    kcal: Math.max(objetivo.kcal, ESCALA_MINIMA_COMIDA.kcal),
    proteinaG: Math.max(objetivo.proteinaG, ESCALA_MINIMA_COMIDA.proteinaG),
    grasaG: Math.max(objetivo.grasaG, ESCALA_MINIMA_COMIDA.grasaG),
    carbohidratosG: Math.max(objetivo.carbohidratosG, ESCALA_MINIMA_COMIDA.carbohidratosG),
  };
}

export function variableDe(candidato: Candidato, opcional: boolean, inicial: number, terminos: number[]): VariableDeAjuste {
  const { ficha } = candidato;
  return {
    porGramo: aporte(candidato.alimento, 1),
    min: ficha.min,
    max: ficha.max,
    paso: ficha.paso,
    opcional,
    inicial,
    referencia: candidato.referencia,
    terminos,
  };
}

export function componenteDe(e: Pick<Eleccion, 'candidato' | 'papel' | 'contexto' | 'opcional'>, gramos: number): Componente {
  return {
    alimentoId: e.candidato.ficha.id,
    nombre: e.candidato.alimento.nombre,
    papel: e.papel,
    contexto: e.contexto,
    gramos,
    aporte: aporte(e.candidato.alimento, gramos),
    ...(e.opcional ? { opcional: true } : {}),
  };
}

/** Punto al que apunta el ajuste del día: el objetivo dentro de su margen (R2). */
export function miraDelDia(contexto: Pick<ContextoDeDieta, 'objetivo' | 'intervalos'>): Totales {
  return puntoDeMira(contexto.objetivo, contexto.intervalos);
}

/**
 * Sube la proteína de las comidas principales hasta `minimo` quitándosela a las que tienen
 * más de la suya, sin cambiar la del día (R1). Si ni repartiéndolo todo se llega, no cambia nada.
 */
export function conProteinaMinima(objetivos: readonly Totales[], principales: readonly boolean[], minimo: number): Totales[] {
  const suelos = objetivos.map((_, i) => (principales[i] ? minimo : 0));
  const total = objetivos.reduce((s, o) => s + o.proteinaG, 0);
  if (suelos.reduce((s, x) => s + x, 0) >= total) return objetivos.slice();
  const falta = objetivos.reduce((s, o, i) => s + Math.max(0, suelos[i]! - o.proteinaG), 0);
  if (falta <= 0) return objetivos.slice();
  const sobra = objetivos.map((o, i) => Math.max(0, o.proteinaG - suelos[i]!));
  const totalSobra = sobra.reduce((s, x) => s + x, 0);
  return objetivos.map((o, i) => ({
    ...o,
    proteinaG: o.proteinaG < suelos[i]! ? suelos[i]! : o.proteinaG - (falta * sobra[i]!) / totalSobra,
  }));
}

/**
 * Reparto del objetivo del día entre las comidas según la plantilla, apuntando al objetivo
 * (R2) y, si el objetivo lo indica, con una proteína mínima en desayuno, comida y cena (R1).
 */
export function objetivosDeComidas(contexto: ContextoDeDieta): Totales[] {
  const mira = miraDelDia(contexto);
  const reparto = contexto.plantilla.map((c) => escalar(mira, c.pctKcal / 100));
  const minimo = contexto.objetivo.proteinaMinimaPorComidaG;
  if (minimo === undefined) return reparto;
  return conProteinaMinima(
    reparto,
    contexto.plantilla.map((c) => COMIDAS_CON_PROTEINA_MINIMA.has(c.momento)),
    minimo,
  );
}

/** Refuerza las cifras del día que se salen de su margen. */
export function revisarDia(intervalos: Record<Clave, Intervalo>, terminoDia = 0) {
  return (totales: readonly Totales[]) =>
    fuera(totales[terminoDia]!, intervalos).map((clave) => ({ termino: terminoDia, clave, factor: 4 }));
}

/**
 * Sube los mínimos de las frutas y verduras imprescindibles hasta que, entre todas y lo
 * que ya hay (`yaHay`), sumen al menos MINIMO_FRUTA_Y_VERDURA_G (D8). Sube primero la
 * verdura, que aporta menos calorías, de salto en salto y repartiendo entre los platos.
 * Devuelve las variables nuevas, o `null` si ni con todo al máximo se llega.
 */
export function conFrutaYVerduraMinima(
  variables: readonly VariableDeAjuste[],
  papeles: readonly Papel[],
  yaHay: number,
): VariableDeAjuste[] | null {
  const nuevas = variables.map((v) => ({ ...v }));
  const indices = nuevas.map((_, i) => i).filter((i) => esFrutaOVerdura(papeles[i]!) && !nuevas[i]!.opcional);
  let falta = MINIMO_FRUTA_Y_VERDURA_G - yaHay - indices.reduce((s, i) => s + nuevas[i]!.min, 0);
  while (falta > 1e-9) {
    const subibles = indices.filter((i) => nuevas[i]!.min + nuevas[i]!.paso <= nuevas[i]!.max + 1e-9);
    if (subibles.length === 0) return null;
    const holgura = (i: number): number => nuevas[i]!.max - nuevas[i]!.min;
    subibles.sort(
      (a, b) => Number(papeles[a] !== 'verdura') - Number(papeles[b] !== 'verdura') || holgura(b) - holgura(a) || a - b,
    );
    const i = subibles[0]!;
    nuevas[i]!.min += nuevas[i]!.paso;
    nuevas[i]!.inicial = Math.max(nuevas[i]!.inicial, nuevas[i]!.min);
    falta -= nuevas[i]!.paso;
  }
  return nuevas;
}

/**
 * Topes de gramos que dejan los límites de frecuencia con gramos (carne roja, D6) para cada
 * alimento elegido hoy: lo que queda en los últimos 6 días menos el mínimo de los demás
 * alimentos de ese límite elegidos hoy. `null` si alguno ya no cabe ni con su mínimo.
 */
function conTopesDeFrecuencia(
  variables: readonly VariableDeAjuste[],
  planas: readonly Eleccion[],
  historial: readonly DiaDeDieta[],
): VariableDeAjuste[] | null {
  const ventana = historial.slice(-(DIAS_DE_LA_VENTANA - 1));
  const nuevas = variables.map((v) => ({ ...v }));
  for (const limite of LIMITES_DE_FRECUENCIA) {
    if (limite.maxGramos === undefined) continue;
    const delLimite = planas
      .map((_, i) => i)
      .filter((i) => cuentaPara(limite, { alimentoId: planas[i]!.candidato.ficha.id, contexto: planas[i]!.contexto }));
    if (delLimite.length === 0) continue;
    const queda = limite.maxGramos - usoEnDias(limite, ventana).gramos;
    for (const i of delLimite) {
      const v = nuevas[i]!;
      const otros = delLimite.filter((j) => j !== i).reduce((s, j) => s + nuevas[j]!.min, 0);
      const tope = Math.min(v.max, queda - otros);
      if (tope < v.min - 1e-9) return null;
      v.max = v.min + Math.floor((tope - v.min) / v.paso + 1e-9) * v.paso;
      v.inicial = Math.min(v.inicial, v.max);
    }
  }
  return nuevas;
}

function intentarDia(contexto: ContextoDeDieta, elecciones: Eleccion[][], historial: readonly DiaDeDieta[]): Comida[] | null {
  const objetivos = objetivosDeComidas(contexto);
  const terminos: TerminoDeAjuste[] = [
    { objetivo: miraDelDia(contexto), escala: contexto.objetivo, pesos: PESOS_DIA, base: sumar([]) },
    ...objetivos.map((o) => ({ objetivo: o, escala: escalaDeComida(o), pesos: PESOS_COMIDA, base: sumar([]) })),
  ];
  const planas = elecciones.flat();
  const iniciales = planas.map((e) => variableDe(e.candidato, e.opcional, e.candidato.referencia, [0, 1 + e.comida]));
  const conTopes = conTopesDeFrecuencia(iniciales, planas, historial);
  const variables = conTopes && conFrutaYVerduraMinima(conTopes, planas.map((e) => e.papel), 0);
  if (variables === null) return null;
  const { gramos, totales } = ajustarGramos(variables, terminos, { revisar: revisarDia(contexto.intervalos) });
  if (fuera(totales[0]!, contexto.intervalos).length > 0) return null;
  // Comprobación final de los límites con los gramos ya ajustados (dos carnes rojas el mismo día).
  const deHoy = planas.map((e, i) => ({ alimentoId: e.candidato.ficha.id, contexto: e.contexto, gramos: gramos[i]! }));
  const ventana = historial.slice(-(DIAS_DE_LA_VENTANA - 1));
  for (const limite of LIMITES_DE_FRECUENCIA) {
    if (limite.maxGramos === undefined) continue;
    if (usoEnDias(limite, ventana).gramos + usoEn(limite, deHoy.filter((c) => c.gramos > 0)).gramos > limite.maxGramos + 1e-6) return null;
  }

  return contexto.plantilla.map((plantilla, m) => {
    const componentes = planas
      .map((e, i) => ({ e, g: gramos[i]! }))
      .filter(({ e, g }) => e.comida === m && g > 0)
      .map(({ e, g }) => componenteDe(e, g));
    return { momento: plantilla.momento, componentes, totales: totalesDe(componentes), objetivo: objetivos[m]! };
  });
}

/**
 * Genera un día. `indice` es su posición en el plan; `memoria` trae los días anteriores
 * para la variedad. Misma entrada y semilla, mismo día.
 */
export function generarDia(
  contexto: ContextoDeDieta,
  opciones: {
    semilla: number;
    indice?: number;
    fecha?: string;
    /** Días anteriores, el más reciente al final: cuentan para la variedad y para los límites de frecuencia. */
    anteriores?: readonly DiaDeDieta[];
    /** Lo que lleva la semana del plan, para los mínimos de legumbre y pescado. */
    semana?: SemanaEnCurso;
  },
): ResultadoDeDia {
  const indice = opciones.indice ?? 0;
  if (opciones.fecha !== undefined && !fechaValida(opciones.fecha)) return { ok: false, motivo: 'fecha-no-valida' };
  const anteriores = opciones.anteriores ?? [];
  // Intentos en los que se pudo llenar cada comida. Si no lo logra ninguno, el fallo no es
  // de cifras: los límites de frecuencia dejan alguna comida sin alimentos.
  let compuestos = 0;
  for (let intento = 0; intento < INTENTOS_POR_DIA; intento++) {
    const azar = crearAzar(mezclar(opciones.semilla, indice, intento));
    // Los últimos intentos olvidan la variedad, nunca los límites de salud.
    const dias = intento < INTENTOS_POR_DIA - INTENTOS_SIN_MEMORIA ? anteriores : [];
    const elecciones: Eleccion[][] = [];
    let hoy: Memoria['hoy'] = [];
    let completo = true;
    for (const [m, plantilla] of contexto.plantilla.entries()) {
      const memoria: Memoria = { hoy, dias, historial: anteriores, ...(opciones.semana ? { semana: opciones.semana } : {}) };
      const lista = componerComida(contexto.despensa, plantilla, m, memoria, azar);
      if (lista === null) {
        completo = false;
        break;
      }
      elecciones.push(lista);
      hoy = [...hoy, ...lista.map((e) => ({ alimentoId: e.candidato.ficha.id, papel: e.papel, contexto: e.contexto }))];
    }
    if (!completo) continue;
    compuestos++;
    const comidas = intentarDia(contexto, elecciones, anteriores);
    if (comidas) {
      const dia: DiaDeDieta = {
        indice,
        ...(opciones.fecha !== undefined ? { fecha: opciones.fecha } : {}),
        comidas,
        totales: sumar(comidas.map((c) => c.totales)),
        objetivo: contexto.objetivo,
      };
      return { ok: true, dia };
    }
  }
  if (compuestos === 0) {
    return {
      ok: false,
      motivo: 'variedad-insuficiente',
      detalle: `día ${indice + 1}: los límites de frecuencia de 7 días dejan alguna comida sin alimentos permitidos`,
    };
  }
  return {
    ok: false,
    motivo: 'objetivo-no-cuadra',
    detalle: `día ${indice + 1}: no se logra un día dentro de la tolerancia con los alimentos permitidos`,
  };
}

export function totalesDeSemana(dias: readonly DiaDeDieta[]): Pick<SemanaDeDieta, 'totales' | 'mediaDiaria'> {
  const totales = sumar(dias.map((d) => d.totales));
  return { totales, mediaDiaria: escalar(totales, dias.length > 0 ? 1 / dias.length : 0) };
}

export const DIAS_POR_SEMANA = 7;
export const SEMANAS_POR_MES = 4;

/** Comidas del día que llevan siempre proteína de plato (comida y cena). */
export function huecosDeProteinaDePlato(plantilla: readonly PlantillaDeComida[]): number {
  return plantilla.filter((p) =>
    p.variantes.every((v) => v.huecos.some((h) => !h.opcional && h.contexto === 'principal' && h.papeles.includes('proteina'))),
  ).length;
}

/**
 * Genera una semana de 7 días. `primerIndice` y `anteriores` permiten encadenarla con
 * las semanas previas para que la variedad cuente a lo largo del mes.
 */
export function generarSemana(
  contexto: ContextoDeDieta,
  opciones: { semilla: number; primerIndice?: number; fechaInicio?: string; anteriores?: readonly DiaDeDieta[] },
): ResultadoDeSemana {
  if (opciones.fechaInicio !== undefined && !fechaValida(opciones.fechaInicio)) return { ok: false, motivo: 'fecha-no-valida' };
  const primero = opciones.primerIndice ?? 0;
  const historia: DiaDeDieta[] = [...(opciones.anteriores ?? [])];
  const dias: DiaDeDieta[] = [];
  const huecosPorDia = huecosDeProteinaDePlato(contexto.plantilla);
  for (let d = 0; d < DIAS_POR_SEMANA; d++) {
    const r = generarDia(contexto, {
      semilla: opciones.semilla,
      indice: primero + d,
      ...(opciones.fechaInicio !== undefined ? { fecha: sumarDias(opciones.fechaInicio, d) } : {}),
      anteriores: historia.slice(-DIAS_DE_MEMORIA),
      semana: { previos: dias.slice(), diasDespues: DIAS_POR_SEMANA - 1 - d, huecosPorDia },
    });
    if (!r.ok) return r;
    dias.push(r.dia);
    historia.push(r.dia);
  }
  return { ok: true, semana: { dias, ...totalesDeSemana(dias) } };
}

/** Genera el plan mensual: 4 semanas seguidas, con la variedad encadenada entre ellas. */
export function generarPlanMensual(
  contexto: ContextoDeDieta,
  opciones: { semilla: number; fechaInicio?: string },
): ResultadoDePlan {
  if (opciones.fechaInicio !== undefined && !fechaValida(opciones.fechaInicio)) return { ok: false, motivo: 'fecha-no-valida' };
  const semanas: SemanaDeDieta[] = [];
  const historia: DiaDeDieta[] = [];
  for (let s = 0; s < SEMANAS_POR_MES; s++) {
    const r = generarSemana(contexto, {
      semilla: opciones.semilla,
      primerIndice: s * DIAS_POR_SEMANA,
      ...(opciones.fechaInicio !== undefined ? { fechaInicio: sumarDias(opciones.fechaInicio, s * DIAS_POR_SEMANA) } : {}),
      anteriores: historia,
    });
    if (!r.ok) return r;
    semanas.push(r.semana);
    historia.push(...r.semana.dias);
  }
  return {
    ok: true,
    plan: {
      semilla: opciones.semilla,
      ...(opciones.fechaInicio !== undefined ? { fechaInicio: opciones.fechaInicio } : {}),
      semanas,
    },
  };
}
