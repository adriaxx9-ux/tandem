/**
 * Alimentos con los que el generador compone menús, con su papel, sus cantidades
 * cocinables y una clasificación aproximada de coste y tiempo de cocina.
 *
 * TODO ESTO ES CRITERIO PROPIO, SIN REVISAR: no hay una fuente publicada detrás de los
 * mínimos, máximos y pasos, ni del coste o el tiempo. Debe juzgarlo el revisor científico
 * (docs/motor-dieta.md, lista de revisión). Las cifras nutricionales no están aquí: salen
 * siempre del catálogo.
 *
 * Solo se usan alimentos en el estado en que se pesan y se compran (crudo, en seco, en
 * conserva o tal cual), para que los gramos del plan sirvan también para la lista de la
 * compra. Se cocinan sin grasa añadida: el aceite va como componente aparte.
 * Los alimentos del catálogo que no figuran aquí no los propone el generador, pero el
 * usuario puede registrarlos como comidos.
 */
import type { Contexto, Papel } from './tipos';

/** Coste relativo dentro de la compra habitual en España. Orden, no precio. */
export type Coste = 'bajo' | 'medio' | 'alto';

/**
 * Tiempo de cocina aproximado del alimento en su forma habitual.
 * rápida: hasta unos 10 min (conservas, plancha, huevos, ensalada, pan).
 * media: de 10 a 30 min (arroz, pasta, patata cocida, verdura al horno o al vapor).
 * larga: más de 30 min o remojo previo (legumbre seca, guisos, asados).
 */
export type Cocina = 'rapida' | 'media' | 'larga';

/** Familias de proteína, para no repetir la misma en la comida y la cena ni abusar de una en la semana. */
export type GrupoDeProteina =
  | 'pollo'
  | 'pavo'
  | 'cerdo'
  | 'ternera'
  | 'cordero'
  | 'conejo'
  | 'pescado-blanco'
  | 'pescado-azul'
  | 'marisco'
  | 'huevo'
  | 'legumbre'
  | 'soja'
  | 'lacteo'
  | 'fiambre';

export interface Rango {
  /** Gramos mínimos cuando el alimento está en el plato. */
  min: number;
  /** Gramos máximos. */
  max: number;
  /** Los gramos van de `min` a `max` en saltos de `paso`. */
  paso: number;
}

export interface Ficha extends Rango {
  id: string;
  papel: Papel;
  contextos: readonly Contexto[];
  grupo?: GrupoDeProteina;
  coste: Coste;
  cocina: Cocina;
  /** Preferencia de partida frente a otros del mismo papel. 1 si no se indica. */
  peso?: number;
}

/* Rangos de cantidad, en gramos de parte comestible. Criterio propio, a revisar. */

/** Carne o pescado en crudo para un plato principal: de una ración pequeña a una grande. */
export const RANGO_CARNE_PESCADO: Rango = { min: 80, max: 250, paso: 10 };
/** Pescado en conserva, escurrido: de una lata pequeña a dos latas. */
export const RANGO_CONSERVA_PESCADO: Rango = { min: 50, max: 160, paso: 10 };
/** Huevos como plato principal: de 2 a 4 huevos medianos (50 g de parte comestible cada uno). */
export const RANGO_HUEVOS_PLATO: Rango = { min: 100, max: 200, paso: 50 };
/** Claras de huevo (unos 33 g cada una): de 2 a 6 claras, en tortilla o revueltas. */
export const RANGO_CLARAS: Rango = { min: 66, max: 198, paso: 33 };
/** Huevo en el desayuno o un tentempié: 1 o 2 huevos. */
export const RANGO_HUEVOS_LIGERO: Rango = { min: 50, max: 100, paso: 50 };
/** Legumbre en seco por plato. */
export const RANGO_LEGUMBRE_SECA: Rango = { min: 50, max: 120, paso: 10 };
/** Legumbre en conserva, escurrida. */
export const RANGO_LEGUMBRE_CONSERVA: Rango = { min: 120, max: 300, paso: 10 };
/** Tofu o tempeh. */
export const RANGO_TOFU: Rango = { min: 80, max: 250, paso: 10 };
/** Arroz, pasta y otros granos en seco. */
export const RANGO_CEREAL_SECO: Rango = { min: 40, max: 150, paso: 10 };
/** Patata o boniato en crudo, pelados. */
export const RANGO_PATATA: Rango = { min: 100, max: 400, paso: 10 };
/** Verdura de plato, en crudo. */
export const RANGO_VERDURA: Rango = { min: 100, max: 300, paso: 10 };
/** Hojas de ensalada. */
export const RANGO_ENSALADA: Rango = { min: 50, max: 200, paso: 10 };
/** Aceite de oliva en comida y cena: de una cucharadita a tres cucharadas. */
export const RANGO_ACEITE_PLATO: Rango = { min: 5, max: 30, paso: 5 };
/** Aceite en el desayuno (tostada): de una cucharadita a una cucharada y media. */
export const RANGO_ACEITE_DESAYUNO: Rango = { min: 5, max: 15, paso: 5 };
export const RANGO_AGUACATE: Rango = { min: 30, max: 140, paso: 10 };
/** Fruta de pieza. */
export const RANGO_FRUTA: Rango = { min: 80, max: 250, paso: 10 };
/** Melón, sandía y piña, que se comen en tajadas grandes. */
export const RANGO_FRUTA_GRANDE: Rango = { min: 150, max: 400, paso: 10 };
/** Leche o bebida vegetal: de una taza pequeña a un vaso grande. */
export const RANGO_LECHE: Rango = { min: 150, max: 300, paso: 25 };
/** Yogures: uno o dos envases de 125 g. */
export const RANGO_YOGUR: Rango = { min: 125, max: 250, paso: 125 };
export const RANGO_QUESO_FRESCO: Rango = { min: 50, max: 200, paso: 25 };
/** Pan: de una rebanada a un cuarto de barra largo. */
export const RANGO_PAN: Rango = { min: 30, max: 120, paso: 10 };
export const RANGO_AVENA: Rango = { min: 30, max: 90, paso: 10 };
/** Tortitas de arroz o de maíz, de unos 9 g cada una: de 2 a 6. */
export const RANGO_TORTITAS: Rango = { min: 18, max: 54, paso: 9 };
/** Frutos secos: de un puñado pequeño a uno generoso. */
export const RANGO_FRUTOS_SECOS: Rango = { min: 15, max: 40, paso: 5 };
/** Cremas de frutos secos: de una cucharadita a dos cucharadas. */
export const RANGO_CREMA_FRUTOS_SECOS: Rango = { min: 10, max: 30, paso: 5 };
/** Fiambre o ahumado en lonchas de unos 20 g: de 1 a 4 lonchas. */
export const RANGO_LONCHAS: Rango = { min: 20, max: 80, paso: 20 };
export const RANGO_HUMMUS: Rango = { min: 30, max: 100, paso: 10 };
/** Segunda proteína pequeña del plato: media lata o una lata de atún. */
export const RANGO_COMPLEMENTO_CONSERVA: Rango = { min: 40, max: 80, paso: 20 };
/** Segunda proteína pequeña del plato: tofu o edamame. */
export const RANGO_COMPLEMENTO_TOFU: Rango = { min: 50, max: 150, paso: 25 };

/** Peso de preferencia máximo de fiambres y ahumados (docs/referencias.md, 17, D5). */
export const PESO_MAXIMO_FIAMBRE = 0.5;

const PRINCIPAL: readonly Contexto[] = ['principal'];
const LIGERO: readonly Contexto[] = ['ligero'];

function proteina(id: string, grupo: GrupoDeProteina, rango: Rango, coste: Coste, cocina: Cocina, peso?: number): Ficha {
  return { id, papel: 'proteina', contextos: PRINCIPAL, grupo, ...rango, coste, cocina, ...(peso !== undefined ? { peso } : {}) };
}

function de(
  papel: Papel,
  contextos: readonly Contexto[],
  rango: Rango,
  coste: Coste,
  cocina: Cocina,
): (id: string, extra?: Partial<Pick<Ficha, 'peso' | 'coste' | 'cocina' | 'grupo'>>) => Ficha {
  return (id, extra = {}) => ({ id, papel, contextos, ...rango, coste, cocina, ...extra });
}

const verdura = de('verdura', PRINCIPAL, RANGO_VERDURA, 'bajo', 'media');
const ensalada = de('verdura', PRINCIPAL, RANGO_ENSALADA, 'bajo', 'rapida');
const fruta = de('fruta', LIGERO, RANGO_FRUTA, 'bajo', 'rapida');
const frutaGrande = de('fruta', LIGERO, RANGO_FRUTA_GRANDE, 'bajo', 'rapida');
const cereal = de('hidrato', PRINCIPAL, RANGO_CEREAL_SECO, 'bajo', 'media');
const leche = de('lacteo', LIGERO, RANGO_LECHE, 'bajo', 'rapida');
const yogur = de('lacteo', LIGERO, RANGO_YOGUR, 'bajo', 'rapida');
const frutoSeco = de('grasa', LIGERO, RANGO_FRUTOS_SECOS, 'medio', 'rapida');
const lonchas = de('proteina', LIGERO, RANGO_LONCHAS, 'medio', 'rapida');

export const FICHAS: readonly Ficha[] = [
  /* --- Proteína de comida y cena --- */
  proteina('pollo-pechuga-cruda', 'pollo', RANGO_CARNE_PESCADO, 'bajo', 'rapida', 2),
  proteina('pollo-contramuslo-crudo', 'pollo', RANGO_CARNE_PESCADO, 'bajo', 'media'),
  proteina('pavo-pechuga-cruda', 'pavo', RANGO_CARNE_PESCADO, 'medio', 'rapida', 1.5),
  proteina('pavo-picado-crudo', 'pavo', RANGO_CARNE_PESCADO, 'medio', 'rapida'),
  proteina('conejo-crudo', 'conejo', RANGO_CARNE_PESCADO, 'medio', 'larga', 0.5),
  proteina('cerdo-lomo-crudo', 'cerdo', RANGO_CARNE_PESCADO, 'bajo', 'rapida'),
  proteina('cerdo-solomillo-crudo', 'cerdo', RANGO_CARNE_PESCADO, 'medio', 'media'),
  proteina('cerdo-magro-pierna-crudo', 'cerdo', RANGO_CARNE_PESCADO, 'bajo', 'larga', 0.5),
  proteina('ternera-filete-crudo', 'ternera', RANGO_CARNE_PESCADO, 'medio', 'rapida'),
  proteina('ternera-picada-5-cruda', 'ternera', RANGO_CARNE_PESCADO, 'medio', 'rapida'),
  proteina('ternera-para-guisar-cruda', 'ternera', RANGO_CARNE_PESCADO, 'medio', 'larga', 0.5),
  proteina('ternera-solomillo-crudo', 'ternera', RANGO_CARNE_PESCADO, 'alto', 'rapida', 0.5),
  proteina('cordero-pierna-cruda', 'cordero', RANGO_CARNE_PESCADO, 'alto', 'larga', 0.3),
  proteina('bacalao-fresco-crudo', 'pescado-blanco', RANGO_CARNE_PESCADO, 'medio', 'rapida', 1.5),
  proteina('abadejo-de-alaska-crudo', 'pescado-blanco', RANGO_CARNE_PESCADO, 'bajo', 'rapida'),
  proteina('lenguado-crudo', 'pescado-blanco', RANGO_CARNE_PESCADO, 'medio', 'rapida'),
  proteina('rape-crudo', 'pescado-blanco', RANGO_CARNE_PESCADO, 'alto', 'media', 0.5),
  proteina('rodaballo-crudo', 'pescado-blanco', RANGO_CARNE_PESCADO, 'alto', 'media', 0.5),
  proteina('salmon-crudo', 'pescado-azul', RANGO_CARNE_PESCADO, 'medio', 'rapida', 1.5),
  proteina('caballa-cruda', 'pescado-azul', RANGO_CARNE_PESCADO, 'bajo', 'rapida'),
  proteina('trucha-cruda', 'pescado-azul', RANGO_CARNE_PESCADO, 'bajo', 'rapida'),
  proteina('boquerones-crudos', 'pescado-azul', RANGO_CARNE_PESCADO, 'bajo', 'rapida'),
  // Sin pez espada: es de las cuatro especies con más mercurio (AESAN; EFSA 2012). El usuario
  // puede registrarlo, pero el generador no lo propone (docs/referencias.md, 17, D4).
  proteina('atun-al-natural', 'pescado-azul', RANGO_CONSERVA_PESCADO, 'bajo', 'rapida'),
  proteina('bonito-al-natural', 'pescado-azul', RANGO_CONSERVA_PESCADO, 'medio', 'rapida'),
  proteina('sardinas-en-aceite', 'pescado-azul', RANGO_CONSERVA_PESCADO, 'bajo', 'rapida', 0.5),
  proteina('gambas-crudas', 'marisco', RANGO_CARNE_PESCADO, 'alto', 'rapida', 0.5),
  proteina('calamar-crudo', 'marisco', RANGO_CARNE_PESCADO, 'medio', 'rapida', 0.5),
  proteina('sepia-cruda', 'marisco', RANGO_CARNE_PESCADO, 'medio', 'rapida', 0.5),
  proteina('mejillones-crudos', 'marisco', RANGO_CARNE_PESCADO, 'bajo', 'rapida', 0.5),
  proteina('huevo-crudo', 'huevo', RANGO_HUEVOS_PLATO, 'bajo', 'rapida', 1.5),
  proteina('lentejas-secas', 'legumbre', RANGO_LEGUMBRE_SECA, 'bajo', 'larga'),
  proteina('garbanzos-secos', 'legumbre', RANGO_LEGUMBRE_SECA, 'bajo', 'larga'),
  proteina('alubias-blancas-secas', 'legumbre', RANGO_LEGUMBRE_SECA, 'bajo', 'larga', 0.5),
  proteina('garbanzos-conserva', 'legumbre', RANGO_LEGUMBRE_CONSERVA, 'bajo', 'rapida'),
  proteina('alubias-blancas-conserva', 'legumbre', RANGO_LEGUMBRE_CONSERVA, 'bajo', 'rapida'),
  proteina('alubias-rojas-conserva', 'legumbre', RANGO_LEGUMBRE_CONSERVA, 'bajo', 'rapida', 0.5),
  proteina('alubias-pintas-conserva', 'legumbre', RANGO_LEGUMBRE_CONSERVA, 'bajo', 'rapida', 0.5),
  proteina('tofu-firme', 'soja', RANGO_TOFU, 'medio', 'rapida'),
  {
    id: 'clara-de-huevo',
    papel: 'proteina',
    contextos: ['ligero', 'complemento'],
    grupo: 'huevo',
    ...RANGO_CLARAS,
    coste: 'bajo',
    cocina: 'rapida',
    peso: 0.5,
  },
  { id: 'queso-cottage-desnatado', papel: 'proteina', contextos: LIGERO, grupo: 'lacteo', ...RANGO_QUESO_FRESCO, coste: 'medio', cocina: 'rapida', peso: 0.5 },
  proteina('tempeh', 'soja', RANGO_TOFU, 'medio', 'rapida', 0.7),

  /* --- Proteína del desayuno y los tentempiés --- */
  // Fiambres y ahumados son carne o pescado procesados (IARC 2015; WCRF): peso de
  // preferencia de 0,5 como mucho y, entre los tres, una vez cada 7 días (frecuencias.ts).
  lonchas('pavo-fiambre', { grupo: 'fiambre', peso: PESO_MAXIMO_FIAMBRE }),
  lonchas('jamon-cocido', { grupo: 'fiambre', peso: PESO_MAXIMO_FIAMBRE }),
  lonchas('salmon-ahumado', { grupo: 'pescado-azul', coste: 'alto', peso: PESO_MAXIMO_FIAMBRE }),
  { id: 'huevo-cocido', papel: 'proteina', contextos: ['ligero', 'complemento'], grupo: 'huevo', ...RANGO_HUEVOS_LIGERO, coste: 'bajo', cocina: 'media' },

  /* --- Complemento de proteína en comida y cena (opcional) --- */
  { id: 'atun-al-natural', papel: 'proteina', contextos: ['complemento'], grupo: 'pescado-azul', ...RANGO_COMPLEMENTO_CONSERVA, coste: 'bajo', cocina: 'rapida' },
  { id: 'tofu-firme', papel: 'proteina', contextos: ['complemento'], grupo: 'soja', ...RANGO_COMPLEMENTO_TOFU, coste: 'medio', cocina: 'rapida' },
  { id: 'edamame-cocido', papel: 'proteina', contextos: ['complemento'], grupo: 'soja', ...RANGO_COMPLEMENTO_TOFU, coste: 'medio', cocina: 'rapida' },  { id: 'queso-cottage', papel: 'proteina', contextos: LIGERO, grupo: 'lacteo', ...RANGO_QUESO_FRESCO, coste: 'medio', cocina: 'rapida', peso: 0.7 },
  /** Tofu revuelto en el desayuno: poco habitual en España, con poco peso salvo que guste. */
  { id: 'tofu-firme', papel: 'proteina', contextos: LIGERO, grupo: 'soja', ...RANGO_TOFU, coste: 'medio', cocina: 'rapida', peso: 0.3 },
  { id: 'hummus', papel: 'proteina', contextos: LIGERO, grupo: 'legumbre', ...RANGO_HUMMUS, coste: 'medio', cocina: 'rapida', peso: 0.3 },

  /* --- Hidratos de comida y cena --- */
  cereal('arroz-blanco-redondo-seco', { peso: 1.5 }),
  cereal('arroz-blanco-largo-seco'),
  cereal('arroz-integral-seco', { cocina: 'larga' }),
  cereal('pasta-seca', { peso: 1.5 }),
  cereal('pasta-integral-seca'),
  cereal('cuscus-seco', { cocina: 'rapida' }),
  cereal('quinoa-seca', { coste: 'medio', peso: 0.7 }),
  cereal('bulgur-seco', { coste: 'medio', peso: 0.5 }),
  { id: 'patata-cruda', papel: 'hidrato', contextos: PRINCIPAL, ...RANGO_PATATA, coste: 'bajo', cocina: 'media', peso: 1.5 },
  { id: 'boniato-crudo', papel: 'hidrato', contextos: PRINCIPAL, ...RANGO_PATATA, coste: 'bajo', cocina: 'larga', peso: 0.7 },

  /* --- Pan: desayuno, tentempié y acompañamiento de comida y cena --- */
  { id: 'pan-de-barra', papel: 'hidrato', contextos: ['ligero', 'acompanamiento'], ...RANGO_PAN, coste: 'bajo', cocina: 'rapida', peso: 1.5 },
  { id: 'pan-integral-de-barra', papel: 'hidrato', contextos: ['ligero', 'acompanamiento'], ...RANGO_PAN, coste: 'bajo', cocina: 'rapida', peso: 1.5 },
  { id: 'pan-de-molde-integral', papel: 'hidrato', contextos: LIGERO, ...RANGO_PAN, coste: 'bajo', cocina: 'rapida', peso: 0.7 },
  { id: 'copos-de-avena', papel: 'hidrato', contextos: LIGERO, ...RANGO_AVENA, coste: 'bajo', cocina: 'rapida' },
  { id: 'tortitas-de-arroz', papel: 'hidrato', contextos: LIGERO, ...RANGO_TORTITAS, coste: 'medio', cocina: 'rapida', peso: 0.5 },
  { id: 'tortitas-de-maiz', papel: 'hidrato', contextos: LIGERO, ...RANGO_TORTITAS, coste: 'medio', cocina: 'rapida', peso: 0.5 },

  /* --- Verduras y hortalizas --- */
  verdura('brocoli-crudo'),
  verdura('coliflor-cruda'),
  verdura('judias-verdes-crudas'),
  verdura('calabacin-crudo'),
  verdura('berenjena-cruda'),
  verdura('espinacas-crudas', { cocina: 'rapida' }),
  verdura('acelgas-crudas'),
  verdura('pimiento-rojo-crudo'),
  verdura('pimiento-verde-crudo'),
  verdura('champinones-crudos', { cocina: 'rapida' }),
  verdura('alcachofa-cruda', { coste: 'medio', peso: 0.5 }),
  verdura('esparragos-verdes-crudos', { coste: 'medio', cocina: 'rapida' }),
  verdura('coles-de-bruselas-crudas', { peso: 0.5 }),
  verdura('zanahoria-cruda', { cocina: 'rapida' }),
  verdura('calabaza-cruda', { peso: 0.7 }),
  verdura('puerro-crudo', { peso: 0.5 }),
  verdura('col-repollo-cruda', { peso: 0.5 }),
  verdura('tomate', { cocina: 'rapida' }),
  verdura('pepino-con-piel', { cocina: 'rapida', peso: 0.5 }),
  ensalada('lechuga-romana'),
  ensalada('canonigos', { coste: 'medio', peso: 0.5 }),

  /* --- Fruta: desayuno, tentempiés y postre --- */
  fruta('manzana-con-piel', { peso: 1.5 }),
  fruta('pera'),
  fruta('platano', { peso: 1.5 }),
  fruta('naranja', { peso: 1.5 }),
  fruta('mandarina'),
  fruta('kiwi'),
  fruta('fresas', { coste: 'medio' }),
  fruta('melocoton'),
  fruta('nectarina', { peso: 0.5 }),
  fruta('uvas', { peso: 0.7 }),
  fruta('cerezas', { coste: 'medio', peso: 0.5 }),
  fruta('ciruela', { peso: 0.5 }),
  fruta('caqui', { peso: 0.5 }),
  fruta('mango', { coste: 'medio', peso: 0.5 }),
  fruta('arandanos', { coste: 'alto', peso: 0.3 }),
  fruta('frambuesas', { coste: 'alto', peso: 0.3 }),
  frutaGrande('melon'),
  frutaGrande('sandia', { peso: 0.7 }),
  frutaGrande('pina', { coste: 'medio', peso: 0.7 }),

  /* --- Grasas --- */
  { id: 'aceite-de-oliva', papel: 'grasa', contextos: PRINCIPAL, ...RANGO_ACEITE_PLATO, coste: 'medio', cocina: 'rapida', peso: 6 },
  { id: 'aguacate', papel: 'grasa', contextos: ['principal', 'ligero'], ...RANGO_AGUACATE, coste: 'medio', cocina: 'rapida', peso: 0.7 },
  frutoSeco('nueces', { peso: 1.5 }),
  frutoSeco('almendras', { peso: 1.5 }),
  frutoSeco('avellanas'),
  frutoSeco('anacardos', { peso: 0.5 }),
  frutoSeco('pistachos', { coste: 'alto', peso: 0.5 }),
  frutoSeco('cacahuetes-tostados', { coste: 'bajo' }),
  frutoSeco('pipas-de-calabaza', { peso: 0.5 }),
  { id: 'crema-de-cacahuete', papel: 'grasa', contextos: LIGERO, ...RANGO_CREMA_FRUTOS_SECOS, coste: 'medio', cocina: 'rapida', peso: 0.5 },

  /* --- Lácteos y bebidas vegetales --- */
  leche('leche-semidesnatada', { peso: 2 }),
  leche('leche-desnatada'),
  leche('leche-entera', { peso: 0.5 }),
  leche('bebida-de-soja', { coste: 'medio' }),
  leche('bebida-de-avena', { coste: 'medio', peso: 0.5 }),
  leche('bebida-de-almendra', { coste: 'medio', peso: 0.3 }),
  leche('bebida-de-arroz', { coste: 'medio', peso: 0.3 }),
  yogur('yogur-natural', { peso: 1.5 }),
  yogur('yogur-natural-desnatado'),
  yogur('yogur-griego-desnatado', { coste: 'medio' }),
  yogur('yogur-griego-2', { coste: 'medio' }),
];

/**
 * Aceite para el desayuno: la misma ficha que en los platos no sirve porque el rango
 * es otro. Se trata como un alimento más del contexto ligero.
 */
export const FICHA_ACEITE_DESAYUNO: Ficha = {
  id: 'aceite-de-oliva',
  papel: 'grasa',
  contextos: LIGERO,
  ...RANGO_ACEITE_DESAYUNO,
  coste: 'medio',
  cocina: 'rapida',
  peso: 3,
};

/** Todas las fichas, con la del aceite del desayuno incluida. */
export const TODAS_LAS_FICHAS: readonly Ficha[] = [...FICHAS, FICHA_ACEITE_DESAYUNO];
