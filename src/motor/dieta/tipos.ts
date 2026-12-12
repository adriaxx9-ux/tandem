/**
 * Tipos del motor de dietas.
 *
 * El motor es código puro: el catálogo de alimentos, las preferencias, el objetivo, la
 * semilla y las fechas entran siempre como parámetros. No lee el reloj ni usa azar real.
 * Diseño y criterios en docs/motor-dieta.md.
 */

/**
 * Lo que el motor necesita de cada alimento. Es un subconjunto de `Alimento`
 * (src/datos/alimentos/tipos.ts): cualquier alimento de la base lo cumple, sin que el
 * motor dependa de la capa de datos.
 */
export interface AlimentoDelMotor {
  readonly id: string;
  readonly nombre: string;
  readonly categoria: string;
  /** Energía por 100 g, de la fuente. Se suma tal cual: no se recalcula con 4-4-9. */
  readonly kcal: number;
  readonly proteinaG: number;
  readonly grasaG: number;
  readonly carbohidratosG: number;
  readonly dietas: readonly string[];
  readonly alergenos: readonly string[];
  readonly raciones?: readonly { readonly nombre: string; readonly gramos: number }[];
}

export interface CatalogoDelMotor {
  readonly alimentos: readonly AlimentoDelMotor[];
}

/** Preferencias de comida del perfil (`perfil.comida` cumple esta forma). */
export interface PreferenciasDeComida {
  /** Identificadores de alérgenos o texto libre escrito por el usuario. */
  readonly alergias: readonly string[];
  readonly dieta: string;
  /** De 2 a 6. */
  readonly comidasAlDia: number;
  readonly gustan: readonly string[];
  readonly noGustan: readonly string[];
  readonly presupuesto: 'ajustado' | 'medio' | 'holgado';
  /** Minutos de cocina al día, de media. */
  readonly minutosDeCocina: number;
}

/** Objetivo de un día: lo que da `calcularPlanBase`. */
export interface ObjetivoDiario {
  kcal: number;
  proteinaG: number;
  grasaG: number;
  carbohidratosG: number;
  /**
   * Suelo calórico infranqueable (MINIMO_KCAL según sexo): ningún día planificado queda
   * por debajo, aunque la tolerancia lo permitiera. Obligatorio para que ningún llamador
   * se quede sin suelo por olvido (docs/referencias.md, 17, R5).
   */
  kcalMinimo: number;
  /**
   * Proteína que se intenta dar, como mínimo, en el desayuno, la comida y la cena: 0,25 g
   * por kilo de peso de referencia y nunca menos de 20 g (ISSN 2017; docs/referencias.md,
   * 17, R1). Es una preferencia del ajuste, no una garantía. Sin ella, cada comida recibe
   * solo su parte de la proteína del día.
   */
  proteinaMinimaPorComidaG?: number;
}

export interface Totales {
  kcal: number;
  proteinaG: number;
  grasaG: number;
  carbohidratosG: number;
}

/**
 * Papel de un alimento dentro de una comida. `otro` solo aparece en lo que registra el
 * usuario (una bebida, un dulce…): el generador nunca lo usa.
 */
export type Papel = 'proteina' | 'hidrato' | 'verdura' | 'fruta' | 'grasa' | 'lacteo' | 'otro';

/**
 * En qué tipo de comida se usa un alimento con ese papel.
 * - principal: comida y cena (plato con proteína, guarnición, verdura y aceite).
 * - ligero: desayuno, tentempiés y postres.
 * - acompanamiento: el pan que acompaña la comida o la cena (opcional).
 * - complemento: una segunda proteína pequeña en la comida o la cena (huevo duro o atún
 *   en la ensalada, tofu…), opcional.
 */
export type Contexto = 'principal' | 'ligero' | 'acompanamiento' | 'complemento';

export type Momento = 'desayuno' | 'media-manana' | 'comida' | 'merienda' | 'cena' | 'antes-de-dormir';

export interface Componente {
  alimentoId: string;
  nombre: string;
  papel: Papel;
  contexto: Contexto;
  /** Gramos de parte comestible en el estado del alimento (crudo, en seco, tal cual…). */
  gramos: number;
  /** Lo que aportan esos gramos. Calculado por el motor a partir de la base. */
  aporte: Totales;
  /** Componente opcional: el ajuste puede dejarlo a 0 g y entonces se quita. */
  opcional?: boolean;
  /**
   * Componente registrado por el usuario (lo que de verdad comió). No se reajusta ni
   * tiene por qué estar entre los alimentos del generador.
   */
  registrado?: boolean;
}

export interface Comida {
  momento: Momento;
  componentes: Componente[];
  totales: Totales;
  /** Lo que se pretendía para esta comida al repartir el día. */
  objetivo: Totales;
}

export interface DiaDeDieta {
  /** Posición en el plan, empezando en 0. */
  indice: number;
  /** AAAA-MM-DD, solo si se indicó la fecha de inicio. */
  fecha?: string;
  comidas: Comida[];
  totales: Totales;
  objetivo: ObjetivoDiario;
}

export interface SemanaDeDieta {
  dias: DiaDeDieta[];
  totales: Totales;
  mediaDiaria: Totales;
}

export interface PlanMensualDeDieta {
  semilla: number;
  fechaInicio?: string;
  semanas: SemanaDeDieta[];
}

export type MotivoSinDieta =
  /** El objetivo trae cifras no positivas o no numéricas. */
  | 'objetivo-no-valido'
  /** `comidasAlDia` fuera de 2 a 6. */
  | 'comidas-al-dia-no-validas'
  /** Tras las exclusiones no queda ningún alimento para un papel imprescindible. */
  | 'catalogo-insuficiente'
  /**
   * Hay alimentos para cada comida, pero no bastantes distintos: para llenar la semana, alguno
   * tendría que pasar de un límite de frecuencia que no cede (frecuencias.ts; por ejemplo,
   * más de 7 platos de huevo en 7 días, D10).
   */
  | 'variedad-insuficiente'
  /** Con los alimentos permitidos no se logra un día dentro de la tolerancia. */
  | 'objetivo-no-cuadra'
  /** Índice de comida o de componente que no existe. */
  | 'posicion-no-valida'
  /** El alimento pedido no existe en el catálogo. */
  | 'alimento-desconocido'
  /** El alimento pedido choca con una alergia, la dieta o lo que no gusta. */
  | 'alimento-no-permitido'
  /** El alimento pedido no puede hacer el mismo papel. */
  | 'alimento-no-equivalente'
  /** El cambio no se puede hacer sin salirse de la tolerancia. */
  | 'cambio-no-cuadra'
  /** Fecha que no tiene la forma AAAA-MM-DD o no existe. */
  | 'fecha-no-valida'
  /** Lo registrado como comido trae gramos imposibles. */
  | 'registro-no-valido';

export interface SinDieta {
  ok: false;
  motivo: MotivoSinDieta;
  /** Explicación para depurar o para el texto de la pantalla (papel, comida…). */
  detalle?: string;
}
