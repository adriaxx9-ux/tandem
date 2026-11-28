/**
 * Plantillas de comida: cómo se estructura el día según el número de comidas y qué papeles
 * lleva cada una. Pensadas para hábitos españoles (desayuno, comida fuerte a mediodía,
 * merienda y cena algo más ligera).
 *
 * CRITERIO PROPIO, SIN FUENTE PUBLICADA: el reparto de calorías entre comidas y la forma
 * de cada plato debe juzgarlos el revisor científico (docs/motor-dieta.md).
 */
import type { Contexto, Momento, Papel } from './tipos';

/** Un hueco del plato: se llena con un alimento de uno de estos papeles. */
export interface Hueco {
  /** Si hay más de uno, se elige uno al azar entre los que tengan alimentos (postre: fruta o lácteo). */
  papeles: readonly Papel[];
  contexto: Contexto;
  /**
   * Opcional: si no hay alimentos permitidos se omite, y el ajuste de gramos puede dejarlo
   * a 0 g (por ejemplo, el pan que acompaña la comida).
   */
  opcional?: boolean;
  /** Solo alimentos de estas categorías del catálogo. */
  categorias?: readonly string[];
  /** Solo estos alimentos. */
  ids?: readonly string[];
}

export interface VarianteDeComida {
  nombre: string;
  huecos: readonly Hueco[];
}

export interface PlantillaDeComida {
  momento: Momento;
  /** Parte de las calorías del día que se asigna a esta comida, en %. */
  pctKcal: number;
  variantes: readonly VarianteDeComida[];
}

const PANES = ['pan-de-barra', 'pan-integral-de-barra', 'pan-de-molde-integral'];

const DESAYUNO: readonly VarianteDeComida[] = [
  {
    nombre: 'desayuno',
    huecos: [
      { papeles: ['lacteo'], contexto: 'ligero', opcional: true },
      // Opcional para que una alergia al gluten no deje el día sin desayuno.
      { papeles: ['hidrato'], contexto: 'ligero', opcional: true },
      { papeles: ['grasa'], contexto: 'ligero', opcional: true },
      { papeles: ['fruta'], contexto: 'ligero' },
      { papeles: ['proteina'], contexto: 'ligero', opcional: true },
    ],
  },
];

/** Media mañana y merienda: tres formas habituales de tentempié. */
const TENTEMPIE: readonly VarianteDeComida[] = [
  {
    nombre: 'lácteo y fruta',
    huecos: [
      { papeles: ['lacteo'], contexto: 'ligero' },
      { papeles: ['fruta'], contexto: 'ligero' },
    ],
  },
  {
    nombre: 'fruta y frutos secos',
    huecos: [
      { papeles: ['fruta'], contexto: 'ligero' },
      { papeles: ['grasa'], contexto: 'ligero', categorias: ['frutos-secos'] },
    ],
  },
  {
    nombre: 'bocadillo',
    huecos: [
      { papeles: ['hidrato'], contexto: 'ligero', ids: PANES },
      { papeles: ['proteina'], contexto: 'ligero' },
    ],
  },
];

const COMIDA: readonly VarianteDeComida[] = [
  {
    nombre: 'plato completo',
    huecos: [
      { papeles: ['proteina'], contexto: 'principal' },
      { papeles: ['hidrato'], contexto: 'principal' },
      { papeles: ['verdura'], contexto: 'principal' },
      { papeles: ['grasa'], contexto: 'principal' },
      { papeles: ['proteina'], contexto: 'complemento', opcional: true },
      { papeles: ['hidrato'], contexto: 'acompanamiento', opcional: true },
      { papeles: ['fruta'], contexto: 'ligero' },
    ],
  },
];

const CENA: readonly VarianteDeComida[] = [
  {
    nombre: 'cena',
    huecos: [
      { papeles: ['proteina'], contexto: 'principal' },
      { papeles: ['verdura'], contexto: 'principal' },
      { papeles: ['hidrato'], contexto: 'principal', opcional: true },
      { papeles: ['grasa'], contexto: 'principal' },
      { papeles: ['proteina'], contexto: 'complemento', opcional: true },
      { papeles: ['hidrato'], contexto: 'acompanamiento', opcional: true },
      { papeles: ['fruta', 'lacteo'], contexto: 'ligero' },
    ],
  },
];

const ANTES_DE_DORMIR: readonly VarianteDeComida[] = [
  { nombre: 'antes de dormir', huecos: [{ papeles: ['lacteo', 'fruta'], contexto: 'ligero' }] },
];

const comida = (momento: Momento, pctKcal: number, variantes: readonly VarianteDeComida[]): PlantillaDeComida => ({
  momento,
  pctKcal,
  variantes,
});

/**
 * Reparto del día según `comidasAlDia`. Los porcentajes suman 100 en cada caso.
 * - 2 comidas: comida y cena (quien hace dos suele saltarse el desayuno).
 * - 3: desayuno, comida y cena.
 * - 4: se añade la merienda.
 * - 5: se añade la media mañana.
 * - 6: se añade un lácteo o una fruta antes de dormir.
 */
export const PLANTILLAS_DEL_DIA: Readonly<Record<number, readonly PlantillaDeComida[]>> = {
  2: [comida('comida', 55, COMIDA), comida('cena', 45, CENA)],
  3: [comida('desayuno', 25, DESAYUNO), comida('comida', 40, COMIDA), comida('cena', 35, CENA)],
  4: [
    comida('desayuno', 20, DESAYUNO),
    comida('comida', 35, COMIDA),
    comida('merienda', 15, TENTEMPIE),
    comida('cena', 30, CENA),
  ],
  5: [
    comida('desayuno', 20, DESAYUNO),
    comida('media-manana', 10, TENTEMPIE),
    comida('comida', 30, COMIDA),
    comida('merienda', 10, TENTEMPIE),
    comida('cena', 30, CENA),
  ],
  6: [
    comida('desayuno', 20, DESAYUNO),
    comida('media-manana', 10, TENTEMPIE),
    comida('comida', 30, COMIDA),
    comida('merienda', 10, TENTEMPIE),
    comida('cena', 25, CENA),
    comida('antes-de-dormir', 5, ANTES_DE_DORMIR),
  ],
};

export function plantillaDelDia(comidasAlDia: number): readonly PlantillaDeComida[] | undefined {
  return Number.isInteger(comidasAlDia) ? PLANTILLAS_DEL_DIA[comidasAlDia] : undefined;
}
