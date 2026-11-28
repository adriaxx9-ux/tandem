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
import { plantillaDelDia, type Hueco, type PlantillaDeComida, type VarianteDeComida } from './plantillas';
import {
  CLAVES,
  centros,
  fuera,
  intervalosDelDia,
  type Clave,
  type Intervalo,
} from './tolerancia';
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
  if (objetivo.kcalMinimo !== undefined && !(objetivo.kcalMinimo >= 0)) return { ok: false, motivo: 'objetivo-no-valido' };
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
  /** Días anteriores, el más reciente al final. */
  dias: readonly DiaDeDieta[];
  /** Alimentos que se quieren evitar (al sustituir una comida, los que tenía). */
  evitar?: ReadonlySet<string>;
}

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
  let lista: readonly Candidato[] = despensa.candidatos(papel, hueco);
  if (lista.length === 0) return undefined;
  if (memoria.evitar) lista = conRespaldo(lista, (c) => !memoria.evitar!.has(c.ficha.id));
  const mismoPapelHoy = memoria.hoy.filter((h) => h.papel === papel && h.contexto === hueco.contexto);
  let factor: (c: Candidato) => number;

  if (hueco.contexto === 'principal' && papel === 'proteina') {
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
    factor = (c) => FACTOR_REPETICION_PROTEINA ** veces(c.ficha.id);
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

/** Elige los alimentos de una comida. */
export function componerComida(
  despensa: Despensa,
  comida: PlantillaDeComida,
  indiceComida: number,
  memoria: Memoria,
  azar: Azar,
): Eleccion[] {
  const viables = variantesViables(despensa, comida);
  const variante = viables[Math.floor(azar.siguiente() * viables.length)] ?? comida.variantes[0]!;
  const elecciones: Eleccion[] = [];
  const hoy = [...memoria.hoy];
  for (const hueco of variante.huecos) {
    const papeles = papelesPosibles(despensa, hueco);
    if (papeles.length === 0) continue;
    const papel = papeles[Math.floor(azar.siguiente() * papeles.length)]!;
    const candidato = elegirAlimento(despensa, papel, hueco, { ...memoria, hoy }, azar);
    if (candidato === undefined) continue;
    elecciones.push({ candidato, papel, contexto: hueco.contexto, opcional: hueco.opcional === true, comida: indiceComida });
    hoy.push({ alimentoId: candidato.ficha.id, papel, contexto: hueco.contexto });
  }
  return elecciones;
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

/** Reparto del objetivo del día entre las comidas, apuntando al centro de los márgenes. */
export function objetivosDeComidas(contexto: ContextoDeDieta): Totales[] {
  const centro = centros(contexto.intervalos);
  return contexto.plantilla.map((c) => escalar(centro, c.pctKcal / 100));
}

/** Refuerza las cifras del día que se salen de su margen. */
export function revisarDia(intervalos: Record<Clave, Intervalo>, terminoDia = 0) {
  return (totales: readonly Totales[]) =>
    fuera(totales[terminoDia]!, intervalos).map((clave) => ({ termino: terminoDia, clave, factor: 4 }));
}

function intentarDia(contexto: ContextoDeDieta, elecciones: Eleccion[][]): Comida[] | null {
  const objetivos = objetivosDeComidas(contexto);
  const terminos: TerminoDeAjuste[] = [
    { objetivo: centros(contexto.intervalos), escala: contexto.objetivo, pesos: PESOS_DIA, base: sumar([]) },
    ...objetivos.map((o) => ({ objetivo: o, escala: escalaDeComida(o), pesos: PESOS_COMIDA, base: sumar([]) })),
  ];
  const planas = elecciones.flat();
  const variables = planas.map((e) => variableDe(e.candidato, e.opcional, e.candidato.referencia, [0, 1 + e.comida]));
  const { gramos, totales } = ajustarGramos(variables, terminos, { revisar: revisarDia(contexto.intervalos) });
  if (fuera(totales[0]!, contexto.intervalos).length > 0) return null;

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
  opciones: { semilla: number; indice?: number; fecha?: string; anteriores?: readonly DiaDeDieta[] },
): ResultadoDeDia {
  const indice = opciones.indice ?? 0;
  if (opciones.fecha !== undefined && !fechaValida(opciones.fecha)) return { ok: false, motivo: 'fecha-no-valida' };
  const anteriores = opciones.anteriores ?? [];
  for (let intento = 0; intento < INTENTOS_POR_DIA; intento++) {
    const azar = crearAzar(mezclar(opciones.semilla, indice, intento));
    const dias = intento < INTENTOS_POR_DIA - INTENTOS_SIN_MEMORIA ? anteriores : [];
    const elecciones: Eleccion[][] = [];
    let hoy: Memoria['hoy'] = [];
    contexto.plantilla.forEach((plantilla, m) => {
      const lista = componerComida(contexto.despensa, plantilla, m, { hoy, dias }, azar);
      elecciones.push(lista);
      hoy = [...hoy, ...lista.map((e) => ({ alimentoId: e.candidato.ficha.id, papel: e.papel, contexto: e.contexto }))];
    });
    const comidas = intentarDia(contexto, elecciones);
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
  for (let d = 0; d < DIAS_POR_SEMANA; d++) {
    const r = generarDia(contexto, {
      semilla: opciones.semilla,
      indice: primero + d,
      ...(opciones.fechaInicio !== undefined ? { fecha: sumarDias(opciones.fechaInicio, d) } : {}),
      anteriores: historia.slice(-DIAS_DE_MEMORIA),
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
