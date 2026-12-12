/**
 * Dieta (versión 3 de la base): el plan mensual guardado y los alimentos propios.
 *
 * Las comidas hechas, el agua y los cambios del menú siguen en ../registro (versión 2).
 * Diseño y motivos en docs/datos.md.
 */
import { z } from 'zod';
import type { ObjetivoDiario, Totales } from '../../motor/dieta';
import { esquemaFecha, esquemaInstante, identificador } from '../comun';
import { ALERGENOS, esquemaPerfil } from '../perfil';
import { MOMENTOS, ORIGENES_DE_ALIMENTO_PROPIO, esquemaComponenteGuardado, esquemaPor100g } from '../registro/esquemas';

/* --- Plan mensual --- */

/** Un plan son cuatro semanas seguidas. */
export const DIAS_DEL_PLAN_DE_DIETA = 28;

const cifra = (maximo: number) => z.number().min(0).max(maximo);

/** Calorías y macros de una comida o de un día (lo que el motor llama `Totales`). */
export const esquemaTotales = z.object({
  kcal: cifra(20_000),
  proteinaG: cifra(2000),
  grasaG: cifra(2000),
  carbohidratosG: cifra(3000),
});

/** Objetivo de un día, tal como lo calculó el motor (`ObjetivoDiario`). Se copia, no se recalcula. */
export const esquemaObjetivoDiario = z.object({
  kcal: z.number().gt(0).max(10_000),
  proteinaG: cifra(1000),
  grasaG: cifra(1000),
  carbohidratosG: cifra(2000),
  kcalMinimo: cifra(10_000),
  proteinaMinimaPorComidaG: cifra(300).optional(),
});

/** Comprobación al compilar: lo que se lee de la base se puede entregar al motor tal cual. */
export const TOTALES_COMO_EL_MOTOR: z.infer<typeof esquemaTotales> extends Totales ? true : false = true;
export const OBJETIVO_COMO_EL_MOTOR: z.infer<typeof esquemaObjetivoDiario> extends ObjetivoDiario ? true : false = true;

/** Una comida del plan: alimentos, papel y gramos. Las cifras no se guardan: salen de la base. */
const esquemaComidaDelPlan = z.object({
  momento: z.enum(MOMENTOS),
  /** Lo que el motor pretendía para esta comida al repartir el día. */
  objetivo: esquemaTotales,
  componentes: z.array(esquemaComponenteGuardado).max(40),
});

const esquemaDiaDelPlan = z.object({
  objetivo: esquemaObjetivoDiario,
  comidas: z.array(esquemaComidaDelPlan).min(1).max(10),
});

const camposDePlanDeDieta = z.object({
  /** Primer día del plan. */
  inicio: esquemaFecha,
  /** Semilla con la que el motor lo generó. Junto con `inicio` identifica el plan (los cambios del menú apuntan a los dos). */
  semilla: z.number().int().nonnegative(),
  /** Versión del generador de menús con la que se hizo. La da quien llama: el motor aún no la exporta. */
  generador: z.number().int().min(1).max(1_000_000),
  /** Preferencias de comida del perfil en el momento de generar: con ellas y el objetivo se podría regenerar igual. */
  preferencias: esquemaPerfil.shape.comida,
  /** Los 28 días tal como salieron del motor. */
  dias: z.array(esquemaDiaDelPlan).length(DIAS_DEL_PLAN_DE_DIETA),
  /** Cuándo se generó. */
  creado: esquemaInstante,
});

export const esquemaPlanDeDieta = camposDePlanDeDieta;
export const esquemaFilaPlanDeDieta = camposDePlanDeDieta.extend({ id: identificador });

export type DiaDelPlanGuardado = z.infer<typeof esquemaDiaDelPlan>;
export type PlanDeDieta = z.infer<typeof esquemaPlanDeDieta>;
export type FilaPlanDeDieta = z.infer<typeof esquemaFilaPlanDeDieta>;

/* --- Alimentos propios --- */

/** Código de barras de un producto (EAN-8, UPC-A, EAN-13 o ITF-14): solo cifras. */
export const esquemaCodigoDeBarras = z.string().regex(/^\d{8,14}$/, 'El código de barras son de 8 a 14 cifras');

const camposDeAlimentoPropio = z.object({
  /** De dónde salen las cifras. */
  origen: z.enum(ORIGENES_DE_ALIMENTO_PROPIO),
  nombre: z.string().trim().min(1).max(120),
  marca: z.string().trim().min(1).max(80).optional(),
  /** Obligatorio si viene de Open Food Facts: con él se puede volver a la ficha de origen. */
  codigoDeBarras: esquemaCodigoDeBarras.optional(),
  /** Calorías y macros por 100 g, copiados de la fuente. */
  por100g: esquemaPor100g,
  fibraG: cifra(100).optional(),
  raciones: z.array(z.object({ nombre: z.string().trim().min(1).max(60), gramos: z.number().gt(0).max(3000) })).max(4),
  /** Alérgenos declarados en la fuente, de los catorce del perfil. Sin el campo: no se sabe. */
  alergenos: z.array(z.enum(ALERGENOS)).max(ALERGENOS.length).optional(),
  /** Las cifras no son exactas. La pantalla debe decirlo, y cualquier comida que lo use queda como aproximada. */
  aproximado: z.boolean(),
  /** Día en que se obtuvo de la fuente o se escribió. */
  obtenido: esquemaFecha,
});

type CamposDeAlimentoPropio = z.infer<typeof camposDeAlimentoPropio>;

function problemaDeAlimentoPropio(a: CamposDeAlimentoPropio): string | null {
  if (a.origen === 'open-food-facts' && a.codigoDeBarras === undefined) return 'Un alimento de Open Food Facts lleva su código de barras';
  if (a.origen === 'foto-ia' && !a.aproximado) return 'Lo que sale de la foto del plato siempre es aproximado';
  if (a.origen === 'foto-ia' && a.codigoDeBarras !== undefined) return 'Un alimento de la foto del plato no tiene código de barras';
  return null;
}

export const esquemaAlimentoPropio = camposDeAlimentoPropio.superRefine((a, ctx) => {
  const problema = problemaDeAlimentoPropio(a);
  if (problema) ctx.addIssue({ code: 'custom', message: problema });
});

export const esquemaFilaAlimentoPropio = camposDeAlimentoPropio.extend({ id: identificador }).superRefine((a, ctx) => {
  const problema = problemaDeAlimentoPropio(a);
  if (problema) ctx.addIssue({ code: 'custom', message: problema });
});

export type AlimentoPropio = z.infer<typeof esquemaAlimentoPropio>;
export type FilaAlimentoPropio = z.infer<typeof esquemaFilaAlimentoPropio>;
