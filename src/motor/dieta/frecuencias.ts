/**
 * Frecuencias de salud: cuántas veces puede salir un grupo de alimentos en 7 días seguidos
 * y cuántos platos de legumbre y de pescado conviene que haya en cada semana del plan.
 *
 * A diferencia de las reglas de variedad de generador.ts (criterio propio, que ceden antes
 * que dejar al usuario sin plan), los límites «duros» de aquí no se relajan nunca: si no
 * caben, ese alimento no se propone. Fuentes y cifras en docs/referencias.md, apartado 17.
 */
import type { GrupoDeProteina } from './fichas';
import type { Componente, Contexto, DiaDeDieta } from './tipos';

/** Días seguidos que cuentan para un límite: cualquier tramo de 7 días del plan. */
export const DIAS_DE_LA_VENTANA = 7;

export type ClaveDeLimite = 'carne-roja' | 'fiambre-y-ahumado' | 'atun-y-bonito' | 'huevo-de-plato';

export interface LimiteDeFrecuencia {
  clave: ClaveDeLimite;
  /** Comienzos de identificador de los alimentos que cuentan («cerdo-» cubre el lomo y el solomillo). */
  prefijos: readonly string[];
  /** Solo cuentan en estos contextos (el huevo como plato, no el huevo duro de la ensalada). */
  contextos?: readonly Contexto[];
  /** Veces (componentes del plan) como mucho en 7 días seguidos. */
  maxVeces: number;
  /** Gramos, en el estado del plan (en crudo), como mucho en 7 días seguidos. */
  maxGramos?: number;
  /**
   * Blando: es una recomendación prudente sin límite de salud demostrado. Se respeta siempre
   * que quede otra opción para ese hueco, pero cede antes que dejar al usuario sin plan.
   */
  blando?: boolean;
}

export const LIMITES_DE_FRECUENCIA: readonly LimiteDeFrecuencia[] = [
  // D6. WCRF: unas tres raciones de carne roja por semana, 350-500 g cocinados (700-750 g en crudo).
  { clave: 'carne-roja', prefijos: ['ternera-', 'cerdo-', 'cordero-'], maxVeces: 3, maxGramos: 700 },
  // D5. IARC 2015 y WCRF: carne procesada, muy poca o ninguna. Una vez cada 7 días es criterio del revisor.
  { clave: 'fiambre-y-ahumado', prefijos: ['pavo-fiambre', 'jamon-cocido', 'salmon-ahumado'], maxVeces: 1 },
  // R4. Atún y bonito (mercurio), entre plato y complemento: cifra de prudencia del revisor, sin fuente leída.
  { clave: 'atun-y-bonito', prefijos: ['atun-', 'bonito-'], maxVeces: 3 },
  // R3. Huevo como plato: la AESAN admite hasta 4 huevos por semana; no es un límite de salud demostrado.
  { clave: 'huevo-de-plato', prefijos: ['huevo-crudo'], contextos: ['principal'], maxVeces: 2, blando: true },
];

export function cuentaPara(limite: LimiteDeFrecuencia, c: Pick<Componente, 'alimentoId' | 'contexto'>): boolean {
  return (
    limite.prefijos.some((p) => c.alimentoId.startsWith(p)) &&
    (limite.contextos === undefined || limite.contextos.includes(c.contexto))
  );
}

export interface Uso {
  veces: number;
  gramos: number;
}

/** Veces y gramos de un límite en unos componentes. */
export function usoEn(limite: LimiteDeFrecuencia, componentes: readonly Pick<Componente, 'alimentoId' | 'contexto' | 'gramos'>[]): Uso {
  let veces = 0;
  let gramos = 0;
  for (const c of componentes) {
    if (!cuentaPara(limite, c)) continue;
    veces++;
    gramos += c.gramos;
  }
  return { veces, gramos };
}

function componentesDe(dias: readonly DiaDeDieta[]): Componente[] {
  return dias.flatMap((d) => d.comidas.flatMap((c) => c.componentes));
}

export function usoEnDias(limite: LimiteDeFrecuencia, dias: readonly DiaDeDieta[]): Uso {
  return usoEn(limite, componentesDe(dias));
}

/** Margen de los decimales al comparar gramos. */
const EPSILON = 1e-6;

/**
 * Tramos de 7 días seguidos que se salen de algún límite, en una lista de días con índices
 * consecutivos o no (se agrupan por su `indice`). Con `soloAlrededorDe`, solo los tramos
 * que contienen ese día. Los blandos solo se miran si se pide.
 */
export function problemasDeFrecuencia(
  dias: readonly DiaDeDieta[],
  opciones: { incluirBlandos?: boolean; soloAlrededorDe?: number } = {},
): string[] {
  if (dias.length === 0) return [];
  const porIndice = new Map<number, DiaDeDieta[]>();
  for (const d of dias) porIndice.set(d.indice, [...(porIndice.get(d.indice) ?? []), d]);
  const indices = [...porIndice.keys()];
  const primero = Math.min(...indices);
  const ultimo = Math.max(...indices);
  const alrededor = opciones.soloAlrededorDe;
  const desde = alrededor === undefined ? primero : Math.max(primero, alrededor - DIAS_DE_LA_VENTANA + 1);
  const hasta = alrededor === undefined ? ultimo - DIAS_DE_LA_VENTANA + 1 : Math.min(alrededor, ultimo);
  const problemas: string[] = [];
  // Si hay menos de 7 días, el único tramo es el que hay.
  for (let inicio = desde; inicio <= Math.max(desde, hasta); inicio++) {
    const tramo: DiaDeDieta[] = [];
    for (let i = inicio; i < inicio + DIAS_DE_LA_VENTANA; i++) tramo.push(...(porIndice.get(i) ?? []));
    for (const limite of LIMITES_DE_FRECUENCIA) {
      if (limite.blando && !opciones.incluirBlandos) continue;
      const uso = usoEnDias(limite, tramo);
      if (uso.veces > limite.maxVeces) {
        problemas.push(`días ${inicio + 1}-${inicio + DIAS_DE_LA_VENTANA}: ${limite.clave} ${uso.veces} veces (máximo ${limite.maxVeces})`);
      }
      if (limite.maxGramos !== undefined && uso.gramos > limite.maxGramos + EPSILON) {
        problemas.push(`días ${inicio + 1}-${inicio + DIAS_DE_LA_VENTANA}: ${limite.clave} ${uso.gramos} g (máximo ${limite.maxGramos} g)`);
      }
    }
  }
  return problemas;
}

/* --- Mínimos por semana del plan (R4) --- */

export interface MinimoSemanal {
  clave: 'legumbre' | 'pescado';
  /** Familias de proteína que cuentan como plato de este grupo. */
  grupos: readonly GrupoDeProteina[];
  /** Platos (proteína de comida o cena) como mínimo en cada semana del plan, si la dieta lo permite. */
  minPlatos: number;
}

/**
 * Al menos 2 platos de legumbre y 2 de pescado en cada semana del plan cuando la dieta lo
 * permita (AESAN 2022 recomienda 4 y 3 raciones; el revisor pide como mínimo 2 y 2, R4).
 * El marisco no cuenta como pescado.
 */
export const MINIMOS_SEMANALES: readonly MinimoSemanal[] = [
  { clave: 'legumbre', grupos: ['legumbre'], minPlatos: 2 },
  { clave: 'pescado', grupos: ['pescado-blanco', 'pescado-azul'], minPlatos: 2 },
];
