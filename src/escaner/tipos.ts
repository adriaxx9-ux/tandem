/**
 * Tipos del escáner: lo que sale de un producto de Open Food Facts una vez convertido a los
 * tipos de alimento de la app.
 */
import type { Alergeno, Racion } from '../datos/alimentos/tipos';

/** Cifras por 100 g (o por 100 ml en bebidas), copiadas de la etiqueta. */
export interface CifrasPor100 {
  kcal: number;
  proteinaG: number;
  grasaG: number;
  /**
   * Tal como viene en la etiqueta. En la Unión Europea la etiqueta NO incluye la fibra en los
   * carbohidratos; la base incluida en la app (USDA) sí. Las calorías no dependen de esto
   * porque se copian de la etiqueta, no se recalculan.
   */
  carbohidratosG: number;
}

/**
 * Alimento listo para guardar como alimento propio (mismos campos que `AlimentoPropio` de
 * `src/datos/dieta/`, salvo `obtenido`, que es la fecha de hoy y la pone quien lo guarda).
 */
export interface AlimentoEscaneado {
  origen: 'open-food-facts';
  /** Hasta 80 caracteres. */
  nombre: string;
  marca?: string;
  /** Código normalizado (EAN-13, EAN-8 o GTIN-14). */
  codigoDeBarras: string;
  por100g: CifrasPor100;
  fibraG?: number;
  /** Una o dos: siempre «100 g» (o «100 ml») y, si el producto la declara, su ración. */
  raciones: Racion[];
  /**
   * Alérgenos que el producto declara, incluidas las trazas («puede contener»), de los catorce
   * de la app. Sin el campo: el producto no trae datos y no se sabe.
   */
  alergenos?: Alergeno[];
  /** Las cifras no son exactas (bebidas por 100 ml, o valores que la fuente marca como aproximados). */
  aproximado: boolean;
}

/**
 * `declarados`: el producto dice qué alérgenos lleva o puede llevar.
 * `ninguno-declarado`: tiene lista de ingredientes y no declara ninguno. No es una garantía.
 * `sin-datos`: no hay ni alérgenos ni ingredientes; no se sabe nada.
 */
export type EstadoDeAlergenos = 'declarados' | 'ninguno-declarado' | 'sin-datos';

/** Lo que se enseña SIEMPRE al usuario sobre alérgenos, sea cual sea el estado del producto. */
export interface InformacionDeAlergenos {
  estado: EstadoDeAlergenos;
  /** Los lleva. */
  contiene: Alergeno[];
  /** Puede llevar trazas. Sin repetir los de `contiene`. */
  trazas: Alergeno[];
  /** Declarados por el producto que no están entre los catorce de la app (por ejemplo, «kiwi»). */
  otros: string[];
}

export type DatoQueFalta = 'nombre' | 'kcal' | 'proteina' | 'grasa' | 'carbohidratos';

export type AvisoDeProducto =
  /** Las cifras son por 100 ml: la app cuenta los mililitros como gramos. */
  | 'por-100-ml'
  /** La etiqueta solo daba kilojulios: las kcal salen de dividir entre 4,184. */
  | 'kcal-de-kilojulios'
  /** La fuente marca alguna cifra como aproximada («~», «<»). */
  | 'cifras-aproximadas';

export type ProductoEscaneado =
  | {
      estado: 'completo';
      alimento: AlimentoEscaneado;
      /** Unidad de las cifras: por 100 g o por 100 ml. */
      base: 'g' | 'ml';
      alergenos: InformacionDeAlergenos;
      avisos: AvisoDeProducto[];
      /** Página del producto en Open Food Facts, para citar la fuente. */
      ficha: string;
    }
  | {
      /** El producto existe, pero no se puede usar tal cual: faltan cifras o son imposibles. */
      estado: 'incompleto';
      codigoDeBarras: string;
      nombre?: string;
      marca?: string;
      faltan: DatoQueFalta[];
      /** Alguna cifra no puede ser (más de 100 g por 100 g, calorías desmesuradas…). */
      cifrasImposibles: boolean;
      alergenos: InformacionDeAlergenos;
      ficha: string;
    }
  | { estado: 'no-encontrado' }
  | { estado: 'respuesta-no-valida' };

/** Lo que aporta una cantidad concreta. Lo calcula `aporteDeRacion`, nunca la IA ni la fuente. */
export interface AporteDeRacion {
  gramos: number;
  kcal: number;
  proteinaG: number;
  grasaG: number;
  carbohidratosG: number;
  fibraG?: number;
}
