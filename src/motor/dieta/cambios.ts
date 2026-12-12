/**
 * Cambios sobre un día ya planificado:
 * - sustituir un alimento por otro equivalente;
 * - sustituir una comida entera;
 * - reajustar lo que queda del día cuando el usuario registra que ha comido otra cosa.
 *
 * Los dos primeros mantienen la comida dentro de TOLERANCIA_DE_COMIDA respecto a como
 * estaba, y el día dentro de TOLERANCIA_DEL_DIA. Si no se puede, devuelven `ok: false`
 * y el día no cambia.
 */
import { ajustarGramos, type RefuerzoDePeso, type TerminoDeAjuste, type VariableDeAjuste } from './ajuste';
import { crearAzar, mezclar } from './azar';
import type { Candidato } from './despensa';
import { problemasDeFrecuencia } from './frecuencias';
import {
  INTENTOS_POR_DIA,
  MINIMO_FRUTA_Y_VERDURA_G,
  PESOS_COMIDA,
  PESOS_DIA,
  componenteDe,
  componerComida,
  conFrutaYVerduraMinima,
  escalaDeComida,
  gramosDeFrutaYVerdura,
  miraDelDia,
  type ContextoDeDieta,
  type ResultadoDeDia,
  variableDe,
} from './generador';
import { CLAVES, fuera, intervalosDeComida, type Clave, type Intervalo } from './tolerancia';
import { aporte, CERO, restar, sumar, totalesDe } from './totales';
import type { Comida, Componente, DiaDeDieta, Papel, SinDieta, Totales } from './tipos';

/** Peso de "que la comida siga como estaba" al cambiar algo en ella: tan fuerte como el del día. */
export const PESOS_CAMBIO: Totales = { kcal: 100, proteinaG: 60, grasaG: 30, carbohidratosG: 30 };

/** Una comida pendiente nunca baja de esta parte de lo que tenía planificado al reajustar el día. */
export const FRACCION_MINIMA_PENDIENTE = 0.6;
/** Ni sube de esta, para no empujar a comer de más después de saltarse algo. */
export const FRACCION_MAXIMA_PENDIENTE = 1.4;
/** Gramos máximos de un alimento registrado como comido. */
export const GRAMOS_MAXIMOS_REGISTRO = 3000;

function sinDieta(motivo: SinDieta['motivo'], detalle?: string): SinDieta {
  return { ok: false, motivo, ...(detalle !== undefined ? { detalle } : {}) };
}

function rehacerDia(dia: DiaDeDieta, comidas: Comida[]): DiaDeDieta {
  return { ...dia, comidas, totales: sumar(comidas.map((c) => c.totales)) };
}

function conComponentes(comida: Comida, componentes: Componente[]): Comida {
  return { ...comida, componentes, totales: totalesDe(componentes) };
}

/** Candidato con el que se pueden reajustar los gramos de un componente, si lo hay. */
function candidatoDe(contexto: ContextoDeDieta, c: Componente): Candidato | undefined {
  if (c.registrado || c.papel === 'otro') return undefined;
  return contexto.despensa.ficha(c.alimentoId, c.papel, c.contexto);
}

interface Pieza {
  comida: number;
  componente: Componente;
  candidato: Candidato;
  opcional: boolean;
  inicial: number;
}

/**
 * Ajusta los gramos de las piezas indicadas dejando fijo todo lo demás. `objetivosComida`
 * da, para cada comida que se quiera vigilar, su objetivo y sus pesos.
 * Devuelve las comidas nuevas y los totales de cada término, o null si no cumple `vale`.
 */
function reajustar(
  contexto: ContextoDeDieta,
  dia: DiaDeDieta,
  piezas: readonly Pieza[],
  objetivosComida: ReadonlyMap<number, { objetivo: Totales; pesos: Totales }>,
  revisar: (totalesDia: Totales, totalesComida: ReadonlyMap<number, Totales>) => { dia: Clave[]; comidas: Map<number, Clave[]> },
  opciones: { frutaYVerdura?: boolean } = {},
): { comidas: Comida[]; totalesDia: Totales; totalesComida: Map<number, Totales> } {
  const ajustables = new Set(piezas.map((p) => p.componente));
  const fijos = dia.comidas.map((c) => totalesDe(c.componentes.filter((x) => !ajustables.has(x))));
  const indiceDeTermino = new Map<number, number>();
  const terminos: TerminoDeAjuste[] = [
    { objetivo: miraDelDia(contexto), escala: contexto.objetivo, pesos: PESOS_DIA, base: sumar(fijos) },
  ];
  for (const [m, o] of objetivosComida) {
    indiceDeTermino.set(m, terminos.length);
    terminos.push({ objetivo: o.objetivo, escala: escalaDeComida(o.objetivo), pesos: o.pesos, base: fijos[m] ?? CERO });
  }
  const sinMinimos: VariableDeAjuste[] = piezas.map((p) => {
    const t = indiceDeTermino.get(p.comida);
    return variableDe(p.candidato, p.opcional, p.inicial, t === undefined ? [0] : [0, t]);
  });
  // Fruta y verdura (D8): lo que no se ajusta cuenta ya; si ni así se llega, se ajusta igual
  // y quien llama lo rechaza al comprobar el día.
  const yaHay = gramosDeFrutaYVerdura(dia.comidas.flatMap((c) => c.componentes.filter((x) => !ajustables.has(x))));
  const variables = opciones.frutaYVerdura
    ? (conFrutaYVerduraMinima(sinMinimos, piezas.map((p) => p.componente.papel), yaHay) ?? sinMinimos)
    : sinMinimos;
  const aTotales = (totales: readonly Totales[]): Map<number, Totales> =>
    new Map([...indiceDeTermino].map(([m, t]) => [m, totales[t]!] as const));
  const { gramos, totales } = ajustarGramos(variables, terminos, {
    revisar: (lista) => {
      const fallos = revisar(lista[0]!, aTotales(lista));
      const refuerzos: RefuerzoDePeso[] = fallos.dia.map((clave) => ({ termino: 0, clave, factor: 4 }));
      for (const [m, claves] of fallos.comidas) {
        for (const clave of claves) refuerzos.push({ termino: indiceDeTermino.get(m)!, clave, factor: 4 });
      }
      return refuerzos;
    },
  });

  const nuevos = new Map(piezas.map((p, i) => [p.componente, { pieza: p, gramos: gramos[i]! }] as const));
  const comidas = dia.comidas.map((comida) => {
    const componentes = comida.componentes.flatMap((c) => {
      const n = nuevos.get(c);
      if (n === undefined) return [c];
      if (n.gramos <= 0) return [];
      return [componenteDe({ candidato: n.pieza.candidato, papel: c.papel, contexto: c.contexto, opcional: n.pieza.opcional }, n.gramos)];
    });
    return conComponentes(comida, componentes);
  });
  return { comidas, totalesDia: totales[0]!, totalesComida: aTotales(totales) };
}

function validarPosicion(dia: DiaDeDieta, comida: number, componente?: number): SinDieta | null {
  const c = dia.comidas[comida];
  if (!Number.isInteger(comida) || c === undefined) return sinDieta('posicion-no-valida', 'la comida no existe');
  if (componente !== undefined && (!Number.isInteger(componente) || c.componentes[componente] === undefined)) {
    return sinDieta('posicion-no-valida', 'el alimento no existe en esa comida');
  }
  return null;
}

function revisorDeCambio(intervalosDia: Record<Clave, Intervalo>, comida: number, intervalosComida: Record<Clave, Intervalo>) {
  return (totalesDia: Totales, totalesComida: ReadonlyMap<number, Totales>) => ({
    dia: fuera(totalesDia, intervalosDia),
    comidas: new Map([[comida, fuera(totalesComida.get(comida) ?? CERO, intervalosComida)]]),
  });
}

function cumple(r: ReturnType<ReturnType<typeof revisorDeCambio>>): boolean {
  return r.dia.length === 0 && [...r.comidas.values()].every((claves) => claves.length === 0);
}

/** Cómo de estricto es un cambio con los límites de frecuencia blandos (frecuencias.ts). */
export interface LimitesDelCambio {
  /**
   * Dejar que lo recomendado de los límites blandos ceda hasta su techo: un tercer plato de
   * huevo en 7 días, y hasta 7 (D10). Por defecto no cede: al generar solo lo hace si no queda
   * otra opción para el hueco, y en un cambio siempre queda una, que es no hacerlo. Así, quien
   * llame sin decir nada no puede dejar un plan con más huevo del recomendado.
   */
  blandosCeden?: boolean;
}

/**
 * Lo que un día cambiado debe seguir cumpliendo además de la tolerancia: al menos 400 g de
 * fruta y verdura (D8) y los límites de frecuencia en los tramos de 7 días que lo contienen
 * (D5, D6, atún y bonito, y el huevo como plato: 2 veces, o su techo de 7 si se pide con
 * `blandosCeden`, D10), contando los demás días del plan que se pasen en `entorno`. Sin
 * entorno, solo se mira el propio día.
 */
export function problemasDelCambio(
  nuevo: DiaDeDieta,
  entorno: readonly DiaDeDieta[] = [],
  limites: LimitesDelCambio = {},
): string[] {
  const problemas: string[] = [];
  const componentes = nuevo.comidas.flatMap((c) => c.componentes);
  if (!componentes.some((c) => c.registrado) && gramosDeFrutaYVerdura(componentes) < MINIMO_FRUTA_Y_VERDURA_G - 1e-9) {
    problemas.push('fruta y verdura por debajo del mínimo');
  }
  const otros = entorno.filter((d) => d.indice !== nuevo.indice);
  problemas.push(
    ...problemasDeFrecuencia([...otros, nuevo], { soloAlrededorDe: nuevo.indice, incluirBlandos: limites.blandosCeden !== true }),
  );
  return problemas;
}

/**
 * Criterio de equivalencia: mismo papel y mismo contexto (una proteína de plato por otra
 * proteína de plato, una fruta de postre por otra fruta…). En las grasas se exige además
 * la misma categoría del catálogo, para no cambiar unas nueces por aceite.
 */
export function esEquivalente(original: Componente, candidato: Candidato, categoriaOriginal: string | undefined): boolean {
  if (candidato.ficha.papel !== original.papel || !candidato.ficha.contextos.includes(original.contexto)) return false;
  if (original.papel === 'grasa' && categoriaOriginal !== undefined && candidato.alimento.categoria !== categoriaOriginal) return false;
  return true;
}

/**
 * Sustituye un alimento de una comida por otro equivalente y reajusta los gramos.
 * `entorno` son los demás días del plan (o al menos los 6 de antes y los 6 de después),
 * para que el cambio respete los límites de frecuencia; sin él, solo se mira el propio día.
 */
export function sustituirAlimento(
  contexto: ContextoDeDieta,
  dia: DiaDeDieta,
  cambio: { comida: number; componente: number; alimentoId: string },
  entorno: readonly DiaDeDieta[] = [],
  limites: LimitesDelCambio = {},
): ResultadoDeDia {
  const error = validarPosicion(dia, cambio.comida, cambio.componente);
  if (error) return error;
  const comida = dia.comidas[cambio.comida]!;
  const original = comida.componentes[cambio.componente]!;
  if (original.registrado) return sinDieta('posicion-no-valida', 'lo registrado como comido no se sustituye');
  if (original.alimentoId === cambio.alimentoId) return { ok: true, dia };

  const { despensa } = contexto;
  const alimento = despensa.porId.get(cambio.alimentoId);
  if (alimento === undefined) return sinDieta('alimento-desconocido');
  if (!despensa.permitido(alimento)) return sinDieta('alimento-no-permitido');
  const nuevo = despensa.ficha(cambio.alimentoId, original.papel, original.contexto);
  if (nuevo === undefined || !esEquivalente(original, nuevo, despensa.porId.get(original.alimentoId)?.categoria)) {
    return sinDieta('alimento-no-equivalente');
  }

  const intervalosComida = intervalosDeComida(comida.totales);
  const revisar = revisorDeCambio(contexto.intervalos, cambio.comida, intervalosComida);
  const piezaDe = (m: number, c: Componente): Pieza | null => {
    if (c === original) return { comida: m, componente: c, candidato: nuevo, opcional: false, inicial: nuevo.referencia };
    const candidato = candidatoDe(contexto, c);
    return candidato ? { comida: m, componente: c, candidato, opcional: c.opcional === true, inicial: c.gramos } : null;
  };

  // Primero solo dentro de la comida; si no basta, el día entero.
  const soloLaComida = comida.componentes.map((c) => piezaDe(cambio.comida, c)).filter((p): p is Pieza => p !== null);
  const objetivoComida = new Map([[cambio.comida, { objetivo: comida.totales, pesos: PESOS_CAMBIO }]]);
  const vale = (r: ReturnType<typeof reajustar>): boolean =>
    cumple(revisar(r.totalesDia, r.totalesComida)) && problemasDelCambio(rehacerDia(dia, r.comidas), entorno, limites).length === 0;
  let r = reajustar(contexto, dia, soloLaComida, objetivoComida, revisar, { frutaYVerdura: true });
  if (!vale(r)) {
    const todas = dia.comidas.flatMap((c, m) => c.componentes.map((x) => piezaDe(m, x))).filter((p): p is Pieza => p !== null);
    const objetivos = new Map(dia.comidas.map((c, m) => [m, { objetivo: c.totales, pesos: m === cambio.comida ? PESOS_CAMBIO : PESOS_COMIDA }] as const));
    r = reajustar(contexto, dia, todas, objetivos, revisar, { frutaYVerdura: true });
    if (!vale(r)) {
      return sinDieta(
        'cambio-no-cuadra',
        'con ese alimento la comida o el día se salen de la tolerancia, de la fruta y verdura mínima o de los límites de la semana',
      );
    }
  }
  return { ok: true, dia: rehacerDia(dia, r.comidas) };
}

/** Distancia entre el reparto de energía de dos alimentos (proteína, grasa e hidratos). */
function distanciaDePerfil(a: { proteinaG: number; grasaG: number; carbohidratosG: number }, b: typeof a): number {
  const perfil = (x: typeof a): [number, number, number] => {
    const total = x.proteinaG * 4 + x.grasaG * 9 + x.carbohidratosG * 4 || 1;
    return [(x.proteinaG * 4) / total, (x.grasaG * 9) / total, (x.carbohidratosG * 4) / total];
  };
  const [pa, ga, ca] = perfil(a);
  const [pb, gb, cb] = perfil(b);
  return Math.abs(pa - pb) + Math.abs(ga - gb) + Math.abs(ca - cb);
}

/**
 * Alimentos por los que se puede cambiar uno del plan sin salirse de la tolerancia,
 * del más parecido al menos parecido en el reparto de proteína, grasa e hidratos.
 */
export function equivalentes(
  contexto: ContextoDeDieta,
  dia: DiaDeDieta,
  posicion: { comida: number; componente: number },
  entorno: readonly DiaDeDieta[] = [],
  limites: LimitesDelCambio = {},
): { alimentoId: string; nombre: string }[] | SinDieta {
  const error = validarPosicion(dia, posicion.comida, posicion.componente);
  if (error) return error;
  const original = dia.comidas[posicion.comida]!.componentes[posicion.componente]!;
  if (original.registrado || original.papel === 'otro') return [];
  const base = contexto.despensa.porId.get(original.alimentoId);
  const enLaComida = new Set(dia.comidas[posicion.comida]!.componentes.map((c) => c.alimentoId));
  return contexto.despensa
    .candidatos(original.papel, { contexto: original.contexto })
    .filter((c) => !enLaComida.has(c.ficha.id) && esEquivalente(original, c, base?.categoria))
    .filter((c) => sustituirAlimento(contexto, dia, { ...posicion, alimentoId: c.ficha.id }, entorno, limites).ok)
    .map((c) => ({ c, d: base ? distanciaDePerfil(base, c.alimento) : 0 }))
    .sort((x, y) => x.d - y.d || x.c.ficha.id.localeCompare(y.c.ficha.id))
    .map(({ c }) => ({ alimentoId: c.ficha.id, nombre: c.alimento.nombre }));
}

/**
 * Sustituye una comida entera por otra distinta (otros alimentos siempre que haya
 * alternativa) con las mismas calorías y macros dentro de la tolerancia de comida.
 */
export function sustituirComida(
  contexto: ContextoDeDieta,
  dia: DiaDeDieta,
  opciones: {
    comida: number;
    semilla: number;
    /** Días anteriores, el más reciente al final: variedad y límites de frecuencia. */
    anteriores?: readonly DiaDeDieta[];
    /** Los demás días del plan, para comprobar los límites de frecuencia hacia delante. */
    entorno?: readonly DiaDeDieta[];
    /** Dejar que los límites blandos cedan hasta su techo (ver `LimitesDelCambio`). Por defecto, no. */
    blandosCeden?: boolean;
  },
): ResultadoDeDia {
  const error = validarPosicion(dia, opciones.comida);
  if (error) return error;
  const comida = dia.comidas[opciones.comida]!;
  if (comida.componentes.some((c) => c.registrado)) {
    return sinDieta('posicion-no-valida', 'una comida con algo registrado no se sustituye');
  }
  const plantilla = contexto.plantilla.find((p) => p.momento === comida.momento);
  if (plantilla === undefined) return sinDieta('posicion-no-valida', 'el plan no corresponde a las comidas del perfil');

  const hoy = dia.comidas
    .filter((_, m) => m !== opciones.comida)
    .flatMap((c) => c.componentes.map((x) => ({ alimentoId: x.alimentoId, papel: x.papel, contexto: x.contexto })));
  const evitar = new Set(comida.componentes.map((c) => c.alimentoId));
  const intervalosComida = intervalosDeComida(comida.totales);
  const revisar = revisorDeCambio(contexto.intervalos, opciones.comida, intervalosComida);

  for (let intento = 0; intento < INTENTOS_POR_DIA; intento++) {
    const azar = crearAzar(mezclar(opciones.semilla, dia.indice, opciones.comida, intento));
    const elecciones = componerComida(
      contexto.despensa,
      plantilla,
      opciones.comida,
      { hoy, dias: opciones.anteriores ?? [], evitar },
      azar,
    );
    if (elecciones === null) continue;
    // Se montan como componentes provisionales de la comida y se ajustan sus gramos.
    const provisionales = elecciones.map((e) => componenteDe(e, e.candidato.referencia));
    const borrador = rehacerDia(
      dia,
      dia.comidas.map((c, m) => (m === opciones.comida ? conComponentes(c, provisionales) : c)),
    );
    const piezas: Pieza[] = elecciones.map((e, i) => ({
      comida: opciones.comida,
      componente: borrador.comidas[opciones.comida]!.componentes[i]!,
      candidato: e.candidato,
      opcional: e.opcional,
      inicial: e.candidato.referencia,
    }));
    const r = reajustar(
      contexto,
      borrador,
      piezas,
      new Map([[opciones.comida, { objetivo: comida.totales, pesos: PESOS_CAMBIO }]]),
      revisar,
      { frutaYVerdura: true },
    );
    const nuevo = rehacerDia(dia, r.comidas);
    const entorno = opciones.entorno ?? opciones.anteriores ?? [];
    if (
      cumple(revisar(r.totalesDia, r.totalesComida)) &&
      problemasDelCambio(nuevo, entorno, { blandosCeden: opciones.blandosCeden === true }).length === 0
    ) {
      return { ok: true, dia: nuevo };
    }
  }
  return sinDieta('cambio-no-cuadra', 'no se encuentra otra comida que mantenga las cifras');
}

/* --- Reajuste del día con lo comido de verdad --- */

export interface AlimentoComido {
  alimentoId: string;
  gramos: number;
}

export interface RegistroDelDia {
  /** Comidas en las que se comió otra cosa, con lo que se comió de verdad. */
  comido: readonly { comida: number; alimentos: readonly AlimentoComido[] }[];
  /** Comidas ya hechas tal como estaban en el plan. */
  hechas?: readonly number[];
}

export type AvisoDeReajuste =
  /** No queda ninguna comida por hacer: solo se recalculan los totales. */
  | 'sin-comidas-pendientes'
  /** Con lo comido, el día acaba por encima de su margen aunque lo pendiente baje al mínimo. */
  | 'por-encima-del-objetivo'
  /** El día acaba por debajo de su margen aunque lo pendiente suba al máximo. */
  | 'por-debajo-del-objetivo'
  /** No se pudo reajustar respetando los límites por comida: lo pendiente queda como estaba. */
  | 'pendientes-sin-cambios';

export type ResultadoDeReajuste =
  | { ok: true; dia: DiaDeDieta; dentroDeTolerancia: boolean; avisos: AvisoDeReajuste[] }
  | SinDieta;

/** Papel con que se guarda lo registrado, según la categoría del catálogo. */
const PAPEL_POR_CATEGORIA: Readonly<Record<string, Papel>> = {
  carnes: 'proteina',
  pescados: 'proteina',
  huevos: 'proteina',
  legumbres: 'proteina',
  cereales: 'hidrato',
  patatas: 'hidrato',
  verduras: 'verdura',
  frutas: 'fruta',
  aceites: 'grasa',
  'frutos-secos': 'grasa',
  lacteos: 'lacteo',
};

function acotar(x: number, min: number, max: number): number {
  return Math.min(Math.max(x, min), max);
}

/**
 * Reajusta lo que queda del día con lo que se ha comido de verdad. Las comidas pendientes
 * conservan sus alimentos y cambian solo los gramos, repartiendo lo que falta (o sobra)
 * en proporción a lo planificado, sin bajar del 60 % ni subir del 140 % de cada comida.
 */
export function reajustarDia(contexto: ContextoDeDieta, dia: DiaDeDieta, registro: RegistroDelDia): ResultadoDeReajuste {
  const { despensa } = contexto;
  const comidasRegistradas = new Map<number, Componente[]>();
  for (const entrada of registro.comido) {
    const error = validarPosicion(dia, entrada.comida);
    if (error) return error;
    const componentes: Componente[] = [];
    for (const { alimentoId, gramos } of entrada.alimentos) {
      const alimento = despensa.porId.get(alimentoId);
      if (alimento === undefined) return sinDieta('alimento-desconocido', alimentoId);
      if (!Number.isFinite(gramos) || gramos <= 0 || gramos > GRAMOS_MAXIMOS_REGISTRO) {
        return sinDieta('registro-no-valido', `${alimentoId}: ${gramos} g`);
      }
      componentes.push({
        alimentoId,
        nombre: alimento.nombre,
        papel: PAPEL_POR_CATEGORIA[alimento.categoria] ?? 'otro',
        contexto: 'ligero',
        gramos,
        aporte: aporte(alimento, gramos),
        registrado: true,
      });
    }
    comidasRegistradas.set(entrada.comida, componentes);
  }
  for (const m of registro.hechas ?? []) {
    const error = validarPosicion(dia, m);
    if (error) return error;
  }

  const hechas = new Set(registro.hechas ?? []);
  const base = rehacerDia(
    dia,
    dia.comidas.map((c, m) => {
      const registrados = comidasRegistradas.get(m);
      return registrados ? conComponentes(c, registrados) : c;
    }),
  );
  const pendientes = base.comidas
    .map((_, m) => m)
    .filter((m) => !comidasRegistradas.has(m) && !hechas.has(m));

  const resultado = (d: DiaDeDieta, avisos: AvisoDeReajuste[]): ResultadoDeReajuste => {
    const fueraDia = fuera(d.totales, contexto.intervalos);
    if (fueraDia.includes('kcal')) {
      avisos.push(d.totales.kcal > contexto.intervalos.kcal.max ? 'por-encima-del-objetivo' : 'por-debajo-del-objetivo');
    }
    return { ok: true, dia: d, dentroDeTolerancia: fueraDia.length === 0, avisos };
  };
  if (pendientes.length === 0) return resultado(base, ['sin-comidas-pendientes']);

  // Lo que falta para el objetivo (dentro de su margen), repartido entre lo pendiente en proporción a lo planificado.
  const planificado = sumar(pendientes.map((m) => dia.comidas[m]!.totales));
  const yaComido = restar(base.totales, planificado);
  const falta = restar(miraDelDia(contexto), yaComido);
  const factor = {} as Record<Clave, number>;
  for (const k of CLAVES) {
    factor[k] = planificado[k] > 0 ? acotar(falta[k] / planificado[k], FRACCION_MINIMA_PENDIENTE, FRACCION_MAXIMA_PENDIENTE) : 1;
  }
  const objetivos = new Map(
    pendientes.map((m) => {
      const t = dia.comidas[m]!.totales;
      const objetivo = {
        kcal: t.kcal * factor.kcal,
        proteinaG: t.proteinaG * factor.proteinaG,
        grasaG: t.grasaG * factor.grasaG,
        carbohidratosG: t.carbohidratosG * factor.carbohidratosG,
      };
      return [m, { objetivo, pesos: PESOS_CAMBIO }] as const;
    }),
  );
  const piezas = pendientes.flatMap((m) =>
    base.comidas[m]!.componentes.flatMap((c) => {
      const candidato = candidatoDe(contexto, c);
      return candidato ? [{ comida: m, componente: c, candidato, opcional: c.opcional === true, inicial: c.gramos }] : [];
    }),
  );
  const limites = (m: number): Intervalo => ({
    min: dia.comidas[m]!.totales.kcal * FRACCION_MINIMA_PENDIENTE,
    max: dia.comidas[m]!.totales.kcal * FRACCION_MAXIMA_PENDIENTE,
  });
  const r = reajustar(contexto, base, piezas, objetivos, (totalesDia, totalesComida) => ({
    dia: factor.kcal === falta.kcal / planificado.kcal ? fuera(totalesDia, contexto.intervalos) : [],
    comidas: new Map(
      [...totalesComida].map(([m, t]) => {
        const l = limites(m);
        return [m, t.kcal < l.min || t.kcal > l.max ? (['kcal'] as Clave[]) : []] as const;
      }),
    ),
  }));
  const respetaLimites = [...r.totalesComida].every(([m, t]) => t.kcal >= limites(m).min - 1e-9 && t.kcal <= limites(m).max + 1e-9);
  if (!respetaLimites) return resultado(base, ['pendientes-sin-cambios']);
  return resultado(rehacerDia(base, r.comidas), []);
}
