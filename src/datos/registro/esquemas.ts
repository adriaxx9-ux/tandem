/**
 * Registro diario (versión 2 de la base): esquemas de lo que se guarda.
 *
 * Todo lo que entra en estas tablas (desde las pantallas, desde una copia de seguridad o, más
 * adelante, desde la IA) pasa antes por estos esquemas. Diseño y motivos en docs/datos.md.
 *
 * Fechas en AAAA-MM-DD (fecha local del dispositivo, como el resto del proyecto) y horas en HH:MM.
 * Ninguna función de esta carpeta lee el reloj: la fecha y la hora llegan siempre como parámetro.
 */
import { z } from 'zod';
import type { Contexto, Momento, Papel } from '../../motor/dieta';
import { detalleDe, esquemaFecha, esquemaHora, identificador } from '../comun';

/* --- Listas cerradas, copiadas de los tipos del motor de dietas --- */

// El motor solo exporta los tipos, no las listas. Estas copias se comprueban contra los tipos al
// compilar (en las dos direcciones, ver más abajo): si el motor añade un momento, esto no compila.
export const MOMENTOS = ['desayuno', 'media-manana', 'comida', 'merienda', 'cena', 'antes-de-dormir'] as const satisfies readonly Momento[];
export const PAPELES = ['proteina', 'hidrato', 'verdura', 'fruta', 'grasa', 'lacteo', 'otro'] as const satisfies readonly Papel[];
export const CONTEXTOS = ['principal', 'ligero', 'acompanamiento', 'complemento'] as const satisfies readonly Contexto[];

type Falta<Todos, Lista> = Exclude<Todos, Lista>;
/** Si el motor tiene un valor que no está en la lista, este tipo deja de ser `true` y no compila. */
export type ListasCompletas = [Falta<Momento, (typeof MOMENTOS)[number]>, Falta<Papel, (typeof PAPELES)[number]>, Falta<Contexto, (typeof CONTEXTOS)[number]>] extends [never, never, never]
  ? true
  : false;
export const LISTAS_COMPLETAS: ListasCompletas = true;

/* --- Piezas comunes --- */

// Definidas en ../comun.ts (las usan también las tablas de la versión 3); se siguen exportando desde aquí.
export { detalleDe, esquemaFecha, esquemaHora };

/**
 * Gramos máximos de un alimento registrado como comido. Es el mismo tope que usa el motor de
 * dietas al reajustar el día (`GRAMOS_MAXIMOS_REGISTRO` en src/motor/dieta/cambios.ts); una prueba
 * comprueba que siguen iguales.
 */
export const GRAMOS_MAXIMOS = 3000;

/** Mililitros máximos de un solo registro de agua (una botella grande). */
export const ML_MAXIMOS_POR_REGISTRO = 3000;

const idDeAlimento = z.string().min(1).max(80);

/** Calorías máximas por 100 g: el mismo tope que el esquema de la base de alimentos (grasas puras). */
export const KCAL_MAXIMAS_POR_100G = 902;
/**
 * Suma máxima de los tres macros por 100 g. No es 100 justo porque la fuente redondea cada cifra
 * por separado (en la base incluida, el aceite de lino suma 100,11 g).
 */
export const MACROS_MAXIMOS_POR_100G = 101;

/**
 * Calorías y macros por 100 g, copiados de la fuente en el momento de registrar. Se guardan con
 * el registro para que lo ya comido no cambie si una versión futura de la base corrige las cifras
 * de un alimento. Los topes son los físicos, con el margen de redondeo de la fuente: todos los
 * alimentos de la base incluida los cumplen (hay una prueba que lo comprueba uno a uno).
 */
export const esquemaPor100g = z
  .object({
    kcal: z.number().min(0).max(KCAL_MAXIMAS_POR_100G),
    proteinaG: z.number().min(0).max(100),
    grasaG: z.number().min(0).max(100),
    carbohidratosG: z.number().min(0).max(100),
  })
  .refine((v) => v.proteinaG + v.grasaG + v.carbohidratosG <= MACROS_MAXIMOS_POR_100G, 'Los macros no pueden sumar más de 100 g por 100 g');

/**
 * De dónde sale un alimento propio (los que no están en la base incluida y guarda el usuario):
 * del escáner con Open Food Facts, de la foto del plato con IA o escrito a mano desde la etiqueta.
 */
export const ORIGENES_DE_ALIMENTO_PROPIO = ['open-food-facts', 'foto-ia', 'usuario'] as const;
export type OrigenDeAlimentoPropio = (typeof ORIGENES_DE_ALIMENTO_PROPIO)[number];

/** De dónde salen las cifras de un alimento comido: de la base incluida o de un alimento propio. */
export const ORIGENES_DE_ALIMENTO_COMIDO = ['base', ...ORIGENES_DE_ALIMENTO_PROPIO] as const;

/** Los alimentos propios se identifican así en un registro, para no confundirse con uno de la base. */
export const PREFIJO_DE_ALIMENTO_PROPIO = 'propio:';

/** Letras que caben en el nombre de un alimento comido. */
export const LARGO_MAXIMO_DEL_NOMBRE = 120;

/** Un alimento y los gramos que se comieron. */
export const esquemaAlimentoComido = z
  .object({
    /** De dónde salen las cifras: la base incluida o un alimento propio (con el origen de ese alimento). */
    origen: z.enum(ORIGENES_DE_ALIMENTO_COMIDO),
    /** Identificador en la base incluida, o `propio:` y el número del alimento propio. */
    alimentoId: idDeAlimento,
    /** Nombre tal como estaba en la base al registrar, para enseñarlo aunque el alimento cambie. */
    nombre: z.string().trim().min(1).max(LARGO_MAXIMO_DEL_NOMBRE),
    gramos: z.number().gt(0).max(GRAMOS_MAXIMOS),
    por100g: esquemaPor100g,
    /** Las cifras por 100 g son aproximadas (alimento propio marcado así). Obliga a marcar la comida como aproximada. */
    aproximado: z.literal(true).optional(),
  })
  .refine((a) => (a.origen === 'base') !== a.alimentoId.startsWith(PREFIJO_DE_ALIMENTO_PROPIO), 'El identificador no corresponde al origen del alimento')
  .refine((a) => a.origen !== 'foto-ia' || a.aproximado === true, 'Un alimento que sale de la foto del plato siempre es aproximado');

/**
 * Estimación a ojo de una comida (por ejemplo, una comida fuera de casa) cuando no se saben los
 * alimentos. Siempre aproximada. Las calorías son obligatorias; cada macro puede faltar si no se
 * sabe: los totales del día lo dicen en vez de contarlo como cero.
 */
export const esquemaEstimacion = z.object({
  kcal: z.number().min(0).max(5000),
  proteinaG: z.number().min(0).max(500).optional(),
  grasaG: z.number().min(0).max(500).optional(),
  carbohidratosG: z.number().min(0).max(800).optional(),
});

/* --- Comidas registradas --- */

/**
 * - `segun-plan`: hecha tal cual estaba en el plan (se guardan los alimentos y gramos del plan de ese momento).
 * - `con-cambios`: la comida del plan, pero con otros alimentos o cantidades.
 * - `fuera`: comida fuera de casa u otra cosa en lugar de esa comida del plan.
 * - `saltada`: no se hizo esa comida.
 * - `extra`: algo comido fuera de las comidas del plan (un picoteo). No ocupa ninguna comida del plan.
 */
export const ESTADOS_DE_COMIDA = ['segun-plan', 'con-cambios', 'fuera', 'saltada', 'extra'] as const;
export type EstadoDeComida = (typeof ESTADOS_DE_COMIDA)[number];

/** De dónde salen las cantidades: del plan, del usuario o de la foto del plato con IA (siempre aproximada). */
export const FUENTES_DE_COMIDA = ['plan', 'usuario', 'foto-ia'] as const;

const ALIMENTOS_MAXIMOS_POR_COMIDA = 40;

const camposDeComida = z.object({
  fecha: esquemaFecha,
  /** Posición de la comida en el plan del día (0 = la primera). `null` en los extras. */
  comida: z.number().int().min(0).max(9).nullable(),
  /** Momento de esa comida en el plan. Sirve para detectar que el plan ha cambiado de forma. `null` en los extras. */
  momento: z.enum(MOMENTOS).nullable(),
  estado: z.enum(ESTADOS_DE_COMIDA),
  alimentos: z.array(esquemaAlimentoComido).max(ALIMENTOS_MAXIMOS_POR_COMIDA),
  estimacion: esquemaEstimacion.nullable(),
  /** Las cantidades no se han pesado (estimación, foto del plato, «a ojo»). La pantalla debe decirlo. */
  aproximada: z.boolean(),
  fuente: z.enum(FUENTES_DE_COMIDA),
  nota: z.string().trim().max(200).optional(),
});

type CamposDeComida = z.infer<typeof camposDeComida>;

/** Reglas que unen unos campos con otros. Devuelve el primer problema, o null. */
function problemaDeComida(c: CamposDeComida): string | null {
  const esExtra = c.estado === 'extra';
  if (esExtra !== (c.comida === null)) return 'Solo los extras van sin comida del plan, y los extras nunca llevan una';
  if ((c.comida === null) !== (c.momento === null)) return 'La comida y el momento van juntos';
  const tieneAlgo = c.alimentos.length > 0 || c.estimacion !== null;
  switch (c.estado) {
    case 'saltada':
      if (tieneAlgo) return 'Una comida saltada no lleva alimentos ni estimación';
      if (c.aproximada) return 'Una comida saltada no es aproximada';
      break;
    case 'segun-plan':
      if (c.alimentos.length === 0) return 'Una comida según el plan guarda los alimentos del plan';
      if (c.estimacion !== null) return 'Una comida según el plan no lleva estimación';
      if (c.fuente !== 'plan') return 'Una comida según el plan tiene como fuente el plan';
      break;
    default:
      if (!tieneAlgo) return 'Falta lo comido: alimentos, una estimación o las dos cosas';
      if (c.fuente === 'plan') return 'Solo una comida según el plan tiene como fuente el plan';
  }
  if (c.estimacion !== null && !c.aproximada) return 'Una estimación siempre es aproximada';
  if (c.fuente === 'foto-ia' && !c.aproximada) return 'Lo que sale de la foto del plato siempre es aproximado';
  if (c.alimentos.some((a) => a.aproximado === true) && !c.aproximada) return 'Con un alimento de cifras aproximadas, la comida es aproximada';
  return null;
}

/** Lo que entra al registrar o corregir una comida (sin identificador). */
export const esquemaComidaRegistrada = camposDeComida.superRefine((c, ctx) => {
  const problema = problemaDeComida(c);
  if (problema) ctx.addIssue({ code: 'custom', message: problema });
});

/** Una fila de la tabla, con su identificador. */
export const esquemaFilaComidaRegistrada = camposDeComida.extend({ id: identificador }).superRefine((c, ctx) => {
  const problema = problemaDeComida(c);
  if (problema) ctx.addIssue({ code: 'custom', message: problema });
});

export type AlimentoComido = z.infer<typeof esquemaAlimentoComido>;
export type Estimacion = z.infer<typeof esquemaEstimacion>;
export type ComidaRegistrada = z.infer<typeof esquemaComidaRegistrada>;
export type FilaComidaRegistrada = z.infer<typeof esquemaFilaComidaRegistrada>;

/* --- Agua --- */

const camposDeAgua = z.object({
  fecha: esquemaFecha,
  hora: esquemaHora,
  ml: z.number().int().min(1).max(ML_MAXIMOS_POR_REGISTRO),
});

export const esquemaAgua = camposDeAgua;
export const esquemaFilaAgua = camposDeAgua.extend({ id: identificador });

export type RegistroDeAgua = z.infer<typeof esquemaAgua>;
export type FilaAgua = z.infer<typeof esquemaFilaAgua>;

/* --- Cambios del plan de dieta --- */

/** Un alimento de una comida tal como quedó tras el cambio. Las cifras no se guardan: salen de la base. */
export const esquemaComponenteGuardado = z.object({
  alimentoId: idDeAlimento,
  papel: z.enum(PAPELES),
  contexto: z.enum(CONTEXTOS),
  gramos: z.number().gt(0).max(GRAMOS_MAXIMOS),
  opcional: z.literal(true).optional(),
});

/**
 * El día entero tal como lo dejó el cambio. Se guarda el día y no solo la comida porque el motor,
 * al sustituir un alimento, puede reajustar también los gramos de otras comidas del día.
 */
export const esquemaDiaGuardado = z.object({
  comidas: z
    .array(
      z.object({
        momento: z.enum(MOMENTOS),
        componentes: z.array(esquemaComponenteGuardado).max(ALIMENTOS_MAXIMOS_POR_COMIDA),
      }),
    )
    .min(1)
    .max(10),
});

export const esquemaCambio = z.discriminatedUnion('tipo', [
  z.object({
    tipo: z.literal('alimento'),
    /** Posición del alimento dentro de la comida, antes del cambio. */
    componente: z.number().int().min(0).max(ALIMENTOS_MAXIMOS_POR_COMIDA - 1),
    alimentoAnterior: idDeAlimento,
    alimentoNuevo: idDeAlimento,
  }),
  z.object({
    tipo: z.literal('comida'),
    /** Semilla con la que el motor compuso la comida nueva (`sustituirComida`). */
    semilla: z.number().int().nonnegative(),
  }),
]);

const camposDeCambio = z.object({
  fecha: esquemaFecha,
  /** Primer día del bloque de cuatro semanas del plan al que pertenece el cambio. */
  planInicio: esquemaFecha,
  /** Semilla con la que se generó ese plan. Si el plan se genera con otra, el cambio ya no vale. */
  planSemilla: z.number().int().nonnegative(),
  /** Posición de la comida cambiada en el día, y su momento. */
  comida: z.number().int().min(0).max(9),
  momento: z.enum(MOMENTOS),
  cambio: esquemaCambio,
  /** El día completo después del cambio. */
  resultado: esquemaDiaGuardado,
});

function problemaDeCambio(c: z.infer<typeof camposDeCambio>): string | null {
  const comida = c.resultado.comidas[c.comida];
  if (comida === undefined) return 'La comida cambiada no está en el día guardado';
  if (comida.momento !== c.momento) return 'El momento de la comida no coincide con el del día guardado';
  if (c.cambio.tipo === 'alimento' && c.cambio.alimentoAnterior === c.cambio.alimentoNuevo) return 'El alimento nuevo es el mismo';
  return null;
}

export const esquemaCambioDeDieta = camposDeCambio.superRefine((c, ctx) => {
  const problema = problemaDeCambio(c);
  if (problema) ctx.addIssue({ code: 'custom', message: problema });
});

export const esquemaFilaCambioDeDieta = camposDeCambio.extend({ id: identificador }).superRefine((c, ctx) => {
  const problema = problemaDeCambio(c);
  if (problema) ctx.addIssue({ code: 'custom', message: problema });
});

export type DiaGuardado = z.infer<typeof esquemaDiaGuardado>;
export type CambioDeDieta = z.infer<typeof esquemaCambioDeDieta>;
export type FilaCambioDeDieta = z.infer<typeof esquemaFilaCambioDeDieta>;

/* --- Resultado común de las funciones del registro --- */

export type MotivoDeRegistro =
  /** Lo que se quería guardar no cumple el esquema. */
  | 'datos-no-validos'
  /** No hay ninguna fila con ese identificador. */
  | 'no-existe'
  /** Esa comida del plan ya tiene un registro ese día: se corrige el que hay, no se duplica. */
  | 'ya-registrada'
  /** Solo se puede deshacer el último cambio del día: los siguientes parten de él. */
  | 'no-es-el-ultimo';

export type ResultadoDeRegistro<T> = { ok: true; valor: T } | { ok: false; motivo: MotivoDeRegistro; detalle?: string };

export function fallo(motivo: MotivoDeRegistro, detalle?: string): { ok: false; motivo: MotivoDeRegistro; detalle?: string } {
  return { ok: false, motivo, ...(detalle !== undefined ? { detalle } : {}) };
}
