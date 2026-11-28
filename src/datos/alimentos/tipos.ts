/**
 * Base de alimentos incluida en la app: tipos y esquema.
 *
 * El archivo `alimentos.json` lo genera `herramientas/alimentos/generar.mjs` a partir de
 * USDA FoodData Central. Las cifras (kcal y macros por 100 g) se copian de la fuente;
 * categoría, estado, raciones, dietas y alérgenos son clasificación de este proyecto.
 * Detalle en `docs/datos-alimentos.md`.
 */
import { z } from 'zod';
import { ALERGENOS, DIETAS } from '../perfil';

export const CATEGORIAS = [
  'verduras',
  'patatas',
  'frutas',
  'legumbres',
  'cereales',
  'carnes',
  'pescados',
  'huevos',
  'lacteos',
  'frutos-secos',
  'aceites',
  'despensa',
  'bebidas',
] as const;

/**
 * Estado en que está el alimento al que corresponden las cifras. Cambia mucho el resultado:
 * 100 g de arroz en seco no son 100 g de arroz cocido.
 */
export const ESTADOS = [
  'crudo',
  'seco',
  'cocido',
  'asado',
  'plancha',
  'frito',
  'tostado',
  'conserva',
  'congelado',
  'curado',
  'ahumado',
  'desecado',
  'listo',
] as const;

/** Conjuntos de datos de USDA FoodData Central de los que salen las cifras. */
export const CONJUNTOS = ['sr-legacy', 'foundation'] as const;

export type Categoria = (typeof CATEGORIAS)[number];
export type Estado = (typeof ESTADOS)[number];
export type Conjunto = (typeof CONJUNTOS)[number];
export type Dieta = (typeof DIETAS)[number];
export type Alergeno = (typeof ALERGENOS)[number];

export const ETIQUETA_CATEGORIA: Record<Categoria, string> = {
  verduras: 'Verduras y hortalizas',
  patatas: 'Patatas y tubérculos',
  frutas: 'Frutas',
  legumbres: 'Legumbres',
  cereales: 'Cereales, pasta y pan',
  carnes: 'Carnes',
  pescados: 'Pescados y mariscos',
  huevos: 'Huevos',
  lacteos: 'Lácteos',
  'frutos-secos': 'Frutos secos y semillas',
  aceites: 'Aceites y grasas',
  despensa: 'Despensa',
  bebidas: 'Bebidas',
};

export const ETIQUETA_ESTADO: Record<Estado, string> = {
  crudo: 'crudo',
  seco: 'en seco, sin cocer',
  cocido: 'cocido',
  asado: 'asado o al horno',
  plancha: 'a la plancha',
  frito: 'frito',
  tostado: 'tostado',
  conserva: 'en conserva',
  congelado: 'congelado',
  curado: 'curado o en salazón',
  ahumado: 'ahumado',
  desecado: 'desecado',
  listo: 'tal cual se compra',
};

/** Gramos de un nutriente en 100 g de alimento. */
const gramosPor100g = z.number().min(0).max(100);

const esquemaRacion = z.strictObject({
  /** Cómo se dice la ración: "1 rebanada", "1 plato"… */
  nombre: z.string().trim().min(1).max(60),
  /** Peso de la parte comestible, en el estado indicado por el alimento. */
  gramos: z.number().positive().max(1000),
});

export const esquemaAlimento = z.strictObject({
  /** Identificador estable, en minúsculas y con guiones. No cambia entre versiones. */
  id: z
    .string()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    .max(60),
  /** Nombre en español de España, como se dice en la compra. */
  nombre: z.string().trim().min(1).max(80),
  categoria: z.enum(CATEGORIAS),
  estado: z.enum(ESTADOS),
  /**
   * Energía por 100 g, copiada de la fuente. No siempre coincide con 4·proteína +
   * 4·carbohidratos + 9·grasa (fibra, alcohol, ácidos orgánicos): al sumar un menú se usa
   * este valor, no el recalculado. 902 es el máximo de la fuente (grasas puras).
   */
  kcal: z.number().min(0).max(902),
  proteinaG: gramosPor100g,
  grasaG: gramosPor100g,
  /** Carbohidratos "por diferencia": incluyen la fibra. */
  carbohidratosG: gramosPor100g,
  /** Solo cuando la fuente la da. */
  fibraG: gramosPor100g.optional(),
  raciones: z.array(esquemaRacion).min(1).max(2),
  /** Dietas con las que es compatible. Clasificación de este proyecto, no dato de la fuente. */
  dietas: z.array(z.enum(DIETAS)).min(1).max(DIETAS.length),
  /** Alérgenos que lleva o puede llevar. Clasificación prudente de este proyecto. */
  alergenos: z.array(z.enum(ALERGENOS)).max(ALERGENOS.length),
  origen: z.strictObject({
    /** Número del alimento en USDA FoodData Central. */
    fdcId: z.number().int().positive(),
    conjunto: z.enum(CONJUNTOS),
  }),
});

const esquemaFuente = z.strictObject({
  nombre: z.string().min(1),
  /** Fecha de publicación del conjunto de datos usado. */
  publicacion: z.string().min(1),
});

export const ESQUEMA_ALIMENTOS = 1;

export const esquemaBaseDeAlimentos = z.strictObject({
  esquema: z.literal(ESQUEMA_ALIMENTOS),
  fuentes: z.strictObject({
    'sr-legacy': esquemaFuente,
    foundation: esquemaFuente,
  }),
  alimentos: z.array(esquemaAlimento).min(1),
});

export type Racion = z.infer<typeof esquemaRacion>;
export type Alimento = z.infer<typeof esquemaAlimento>;
export type BaseDeAlimentos = z.infer<typeof esquemaBaseDeAlimentos>;
