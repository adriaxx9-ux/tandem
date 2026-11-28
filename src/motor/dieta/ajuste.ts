/**
 * Ajuste de gramos: dados los alimentos de un día (o de una comida) y lo que se quiere
 * conseguir, busca cantidades cocinables (en saltos de `paso`, entre `min` y `max`) que
 * dejen las calorías y los macros lo más cerca posible del objetivo.
 *
 * Método, en tres pasos:
 * 1. Mínimos cuadrados con límites, por descenso coordenada a coordenada (cada paso es
 *    exacto porque el error es cuadrático en cada cantidad).
 * 2. Redondeo de cada cantidad a su rejilla.
 * 3. Búsqueda local sobre la rejilla: subir o bajar un alimento uno o dos saltos, o subir
 *    uno y bajar otro a la vez, mientras el error baje.
 * Si quien llama ve que alguna cifra sigue fuera de su margen, puede pedir más peso para
 * esa cifra y se repite el paso 3.
 *
 * Determinista: sin azar ni reloj. El orden de las variables decide los empates.
 */
import type { Totales } from './tipos';
import { CLAVES, type Clave } from './tolerancia';

export interface VariableDeAjuste {
  /** Lo que aporta un gramo. */
  porGramo: Totales;
  min: number;
  max: number;
  paso: number;
  /** Puede quedarse en 0 g (el componente desaparece). */
  opcional: boolean;
  /** Cantidad de la que se parte. */
  inicial: number;
  /** Cantidad "natural" (una ración): se prefiere no alejarse mucho de ella. */
  referencia: number;
  /** Términos del error en los que cuenta esta variable (el del día y el de su comida). */
  terminos: readonly number[];
}

/** Un término del error: unos totales que deben acercarse a un objetivo. */
export interface TerminoDeAjuste {
  objetivo: Totales;
  /** Divisor de cada cifra, para comparar calorías con gramos. Suele ser el propio objetivo. */
  escala: Totales;
  pesos: Totales;
  /** Lo que ya suman las partes fijas (lo comido, las comidas que no se tocan). */
  base: Totales;
}

export interface RefuerzoDePeso {
  termino: number;
  clave: Clave;
  factor: number;
}

export interface OpcionesDeAjuste {
  /** Peso del término que prefiere cantidades cercanas a la ración habitual. */
  regularizacion?: number;
  /** Devuelve qué pesos reforzar si el resultado aún no vale; vacío o nada si vale. */
  revisar?: (totales: readonly Totales[]) => readonly RefuerzoDePeso[];
  /** Veces que se puede reforzar y repetir la búsqueda local. */
  rondas?: number;
}

export interface ResultadoDeAjuste {
  gramos: number[];
  /** Totales de cada término (incluida su base). */
  totales: Totales[];
}

/** Peso por defecto de la preferencia por raciones habituales. */
export const REGULARIZACION = 0.01;
const BARRIDOS_CONTINUOS = 40;
const ITERACIONES_LOCALES = 400;
const RONDAS_DE_REFUERZO = 4;
const MEJORA_MINIMA = 1e-12;

const NK = 4;

function vector(t: Totales): number[] {
  return CLAVES.map((k) => t[k]);
}

function totalesDe(v: readonly number[], desde: number): Totales {
  return { kcal: v[desde]!, proteinaG: v[desde + 1]!, grasaG: v[desde + 2]!, carbohidratosG: v[desde + 3]! };
}

/** Valor de la rejilla más cercano. Si es opcional y queda por debajo de la mitad del mínimo, 0. */
export function aRejilla(valor: number, v: Pick<VariableDeAjuste, 'min' | 'max' | 'paso' | 'opcional'>): number {
  if (v.opcional && valor < v.min / 2) return 0;
  const dentro = Math.min(Math.max(valor, v.min), v.max);
  const pasos = Math.round((dentro - v.min) / v.paso);
  return Math.min(v.min + pasos * v.paso, v.max);
}

function siguiente(valor: number, v: VariableDeAjuste, saltos: number): number | null {
  let x = valor;
  for (let s = 0; s < Math.abs(saltos); s++) {
    if (saltos > 0) {
      if (x === 0 && v.opcional) x = v.min;
      else if (x + v.paso <= v.max + 1e-9) x += v.paso;
      else return null;
    } else {
      if (x === 0) return null;
      if (x - v.paso >= v.min - 1e-9) x -= v.paso;
      else if (v.opcional) x = 0;
      else return null;
    }
  }
  return x;
}

export function ajustarGramos(
  variables: readonly VariableDeAjuste[],
  terminos: readonly TerminoDeAjuste[],
  opciones: OpcionesDeAjuste = {},
): ResultadoDeAjuste {
  const n = variables.length;
  const nt = terminos.length;
  const mu = opciones.regularizacion ?? REGULARIZACION;

  const a = variables.map((v) => vector(v.porGramo));
  const objetivo = terminos.flatMap((t) => vector(t.objetivo));
  const escala = terminos.flatMap((t) => vector(t.escala).map((s) => (s > 0 ? s : 1)));
  const pesos = terminos.flatMap((t) => vector(t.pesos));
  const totales = terminos.flatMap((t) => vector(t.base));
  const referencia = variables.map((v) => Math.max(v.referencia, v.min, 1));

  const x = variables.map((v) => Math.min(Math.max(v.inicial, v.opcional ? 0 : v.min), v.max));
  const anadir = (i: number, delta: number): void => {
    for (const t of variables[i]!.terminos) {
      for (let k = 0; k < NK; k++) totales[t * NK + k]! += a[i]![k]! * delta;
    }
  };
  for (let i = 0; i < n; i++) anadir(i, x[i]!);

  const coste = (): number => {
    let j = 0;
    for (let q = 0; q < nt * NK; q++) {
      const d = (totales[q]! - objetivo[q]!) / escala[q]!;
      j += pesos[q]! * d * d;
    }
    for (let i = 0; i < n; i++) {
      const d = (x[i]! - referencia[i]!) / referencia[i]!;
      j += mu * d * d;
    }
    return j;
  };

  // 1. Descenso coordenada continuo.
  for (let barrido = 0; barrido < BARRIDOS_CONTINUOS; barrido++) {
    let cambio = 0;
    for (let i = 0; i < n; i++) {
      const v = variables[i]!;
      const r = referencia[i]!;
      let A = mu / (r * r);
      let B = -mu / r;
      for (const t of v.terminos) {
        for (let k = 0; k < NK; k++) {
          const q = t * NK + k;
          const ai = a[i]![k]!;
          const s2 = escala[q]! * escala[q]!;
          const sinI = totales[q]! - ai * x[i]!;
          A += (pesos[q]! * ai * ai) / s2;
          B += (pesos[q]! * ai * (sinI - objetivo[q]!)) / s2;
        }
      }
      const optimo = Math.min(Math.max(-B / A, v.opcional ? 0 : v.min), v.max);
      cambio += Math.abs(optimo - x[i]!);
      anadir(i, optimo - x[i]!);
      x[i] = optimo;
    }
    if (cambio < 0.01) break;
  }

  // 2. Redondeo a la rejilla.
  for (let i = 0; i < n; i++) {
    const redondo = aRejilla(x[i]!, variables[i]!);
    anadir(i, redondo - x[i]!);
    x[i] = redondo;
  }

  // 3. Búsqueda local, con refuerzos si quien llama lo pide.
  const mover = (i: number, nuevo: number): void => {
    anadir(i, nuevo - x[i]!);
    x[i] = nuevo;
  };
  const busquedaLocal = (): void => {
    let actual = coste();
    for (let iter = 0; iter < ITERACIONES_LOCALES; iter++) {
      let mejor = actual;
      let movimiento: [number, number, number, number] | null = null;
      for (let i = 0; i < n; i++) {
        const viejoI = x[i]!;
        for (const saltos of [1, -1, 2, -2]) {
          const nuevo = siguiente(viejoI, variables[i]!, saltos);
          if (nuevo === null) continue;
          mover(i, nuevo);
          const c = coste();
          if (c < mejor - MEJORA_MINIMA) {
            mejor = c;
            movimiento = [i, nuevo, -1, 0];
          }
          mover(i, viejoI);
        }
        const arriba = siguiente(viejoI, variables[i]!, 1);
        if (arriba === null) continue;
        mover(i, arriba);
        for (let j = 0; j < n; j++) {
          if (j === i) continue;
          const viejoJ = x[j]!;
          const abajo = siguiente(viejoJ, variables[j]!, -1);
          if (abajo === null) continue;
          mover(j, abajo);
          const c = coste();
          if (c < mejor - MEJORA_MINIMA) {
            mejor = c;
            movimiento = [i, arriba, j, abajo];
          }
          mover(j, viejoJ);
        }
        mover(i, viejoI);
      }
      if (movimiento === null) break;
      mover(movimiento[0], movimiento[1]);
      if (movimiento[2] >= 0) mover(movimiento[2], movimiento[3]);
      actual = mejor;
    }
  };

  const listaDeTotales = (): Totales[] => Array.from({ length: nt }, (_, t) => totalesDe(totales, t * NK));

  busquedaLocal();
  const rondas = opciones.rondas ?? RONDAS_DE_REFUERZO;
  for (let ronda = 0; ronda < rondas && opciones.revisar; ronda++) {
    const refuerzos = opciones.revisar(listaDeTotales());
    if (refuerzos.length === 0) break;
    for (const r of refuerzos) {
      const q = r.termino * NK + CLAVES.indexOf(r.clave);
      pesos[q] = Math.max(pesos[q]!, 0.5) * r.factor;
    }
    busquedaLocal();
  }

  // Se recalculan los totales desde cero para no arrastrar decimales de las sumas parciales.
  const finales = terminos.flatMap((t) => vector(t.base));
  for (let i = 0; i < n; i++) {
    for (const t of variables[i]!.terminos) {
      for (let k = 0; k < NK; k++) finales[t * NK + k]! += a[i]![k]! * x[i]!;
    }
  }
  return { gramos: x.slice(), totales: Array.from({ length: nt }, (_, t) => totalesDe(finales, t * NK)) };
}
