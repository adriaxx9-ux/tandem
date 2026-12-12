/**
 * Entrenamiento (versión 3 de la base): esquemas de lo que se guarda.
 *
 * - Prueba de nivel: lo que respondió el usuario y la valoración que dio el motor.
 * - Plan: una fila por semana, con la semana tal como la generó el motor (y como quedó tras los
 *   cambios de la vida real), más lo necesario para regenerarla.
 * - Sesiones hechas, con sus series; la sesión en curso; y el chequeo de recuperación del día.
 *
 * Los esquemas del plan copian los tipos del motor (src/motor/entreno/tipos.ts). Al compilar se
 * comprueba que casan campo a campo: si el motor añade o cambia algo, esto deja de compilar y
 * hay que actualizarlo. Diseño y motivos en docs/datos.md.
 */
import { z } from 'zod';
import { ZONAS } from '../../motor/entreno/limitaciones';
import { PRUEBAS_DE_MOVILIDAD, type MotivoDeNivel, type ReferenciaDePrueba, type ResultadoDeFuerza, type ResultadosDePrueba, type ValoracionDePrueba } from '../../motor/entreno/prueba';
import { ESCALA_DE_ENERGIA, type Semaforo } from '../../motor/entreno/recuperacion';
import {
  DIAS,
  GRUPOS,
  NIVELES,
  PATRONES,
  type AvisoDeEntreno,
  type Carga,
  type EjercicioPlanificado,
  type ItemDeCardio,
  type ItemDeMovilidad,
  type ModalidadDeCardio,
  type MotivoDeCarga,
  type RangoDeVolumen,
  type SemanaDeEntreno,
  type SerieRegistrada,
  type SesionDeEntreno,
  type TipoDeSesion,
} from '../../motor/entreno/tipos';
import { esquemaFecha, esquemaInstante, esquemaLunes, identificador } from '../comun';
import { LIMITES } from '../../motor/validacion';

/* --- Comprobaciones al compilar --- */

type Claves<T> = T extends unknown ? keyof T : never;
/**
 * `true` solo si lo que valida el esquema se puede entregar al motor y los dos tienen
 * exactamente los mismos campos (así nada de lo que da el motor se pierde al guardarlo).
 */
type Casa<DelEsquema, DelMotor> = [DelEsquema] extends [DelMotor]
  ? [Claves<DelMotor>] extends [Claves<DelEsquema>]
    ? [Claves<DelEsquema>] extends [Claves<DelMotor>]
      ? true
      : false
    : false
  : false;
/** `true` solo si la lista tiene todos los valores del tipo. */
type Completa<Tipo, Lista> = [Exclude<Tipo, Lista>] extends [never] ? true : false;

/* --- Listas cerradas que el motor solo tiene como tipos --- */

export const MOTIVOS_DE_CARGA = [
  'desde-prueba',
  'subir',
  'mantener',
  'repetir',
  'bajar',
  'retomar',
  'tope-de-subida',
  'confirmar-subida',
  'descarga',
] as const satisfies readonly MotivoDeCarga[];
export const TIPOS_DE_SESION = ['completo', 'torso', 'pierna', 'empuje', 'tiron', 'cardio', 'descanso'] as const satisfies readonly TipoDeSesion[];
export const MODALIDADES_DE_CARDIO = ['andar', 'correr', 'bicicleta', 'nadar', 'eliptica', 'remo'] as const satisfies readonly ModalidadDeCardio[];
export const SEMAFOROS = ['normal', 'reducir', 'suave'] as const satisfies readonly Semaforo[];
export const MOTIVOS_DE_NIVEL = ['molestia-en-la-prueba', 'prueba-no-completada'] as const satisfies readonly MotivoDeNivel[];

export const LISTAS_DE_ENTRENO_COMPLETAS: [
  Completa<MotivoDeCarga, (typeof MOTIVOS_DE_CARGA)[number]>,
  Completa<TipoDeSesion, (typeof TIPOS_DE_SESION)[number]>,
  Completa<ModalidadDeCardio, (typeof MODALIDADES_DE_CARDIO)[number]>,
  Completa<Semaforo, (typeof SEMAFOROS)[number]>,
  Completa<MotivoDeNivel, (typeof MOTIVOS_DE_NIVEL)[number]>,
] = [true, true, true, true, true];

/* --- Piezas comunes --- */

const idDeEjercicio = z.string().min(1).max(80);
const nombreDeEjercicio = z.string().min(1).max(120);
const kilos = z.number().min(0).max(1000);
/** Repeticiones o segundos de una serie. */
const cantidad = z.number().min(0).max(7200);
const rir = z.number().min(0).max(20);
const nota = z.string().trim().min(1).max(300);

/* --- El plan, como lo da el motor --- */

export const esquemaCarga = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('kg'), kg: kilos, motivo: z.enum(MOTIVOS_DE_CARGA) }),
  z.object({ tipo: z.literal('por-elegir'), rirMinimo: rir, paron: z.literal(true).optional() }),
  z.object({ tipo: z.literal('peso-corporal') }),
  z.object({ tipo: z.literal('sin-kg') }),
]);

export const esquemaEjercicioPlanificado = z.object({
  ejercicioId: idDeEjercicio,
  nombre: nombreDeEjercicio,
  patron: z.enum(PATRONES),
  hueco: z.string().min(1).max(80),
  compuesto: z.boolean(),
  series: z.number().int().min(0).max(20),
  seriesDeAproximacion: z.number().int().min(0).max(10),
  medida: z.enum(['repeticiones', 'segundos']),
  minimo: cantidad,
  maximo: cantidad,
  objetivo: cantidad,
  rir,
  descansoS: z.number().min(0).max(1800),
  carga: esquemaCarga,
  subirDificultad: z.boolean().optional(),
});

export const esquemaItemDeMovilidad = z.object({
  ejercicioId: idDeEjercicio,
  nombre: nombreDeEjercicio,
  segundos: z.number().min(0).max(3600),
});

export const esquemaItemDeCardio = z.object({
  modalidad: z.enum(MODALIDADES_DE_CARDIO),
  ejercicioId: idDeEjercicio.optional(),
  minutos: z.number().min(0).max(600),
  intensidad: z.literal('moderada'),
});

export const esquemaSesionDeEntreno = z.object({
  dia: z.enum(DIAS),
  fecha: esquemaFecha.optional(),
  tipo: z.enum(TIPOS_DE_SESION),
  variante: z.string().max(20),
  ejercicios: z.array(esquemaEjercicioPlanificado).max(40),
  calentamiento: z.array(esquemaItemDeMovilidad).max(30),
  vueltaALaCalma: z.array(esquemaItemDeMovilidad).max(30),
  cardio: esquemaItemDeCardio.optional(),
  minutosDisponibles: z.number().min(0).max(600),
  minutosEstimados: z.number().min(0).max(1000),
  descarga: z.boolean(),
});

const textoDelUsuario = z.string().max(200);

export const esquemaAvisoDeEntreno = z.discriminatedUnion('tipo', [
  z.object({
    tipo: z.literal('modo-prudente'),
    motivo: z.enum(['salud-delicada', 'edad', 'limitacion-no-reconocida', 'condicion-de-salud', 'limitacion', 'molestia-en-la-prueba']),
  }),
  z.object({ tipo: z.literal('consultar-profesional'), zona: textoDelUsuario }),
  z.object({ tipo: z.literal('texto-no-reconocido'), campo: z.enum(['material', 'limitaciones']), texto: textoDelUsuario }),
  z.object({ tipo: z.literal('dias-de-fuerza-limitados'), pedidos: z.number().min(0).max(7), programados: z.number().min(0).max(7) }),
  z.object({
    tipo: z.literal('volumen-bajo'),
    grupo: z.enum(GRUPOS),
    series: z.number().min(0).max(200),
    minimo: z.number().min(0).max(200),
    causa: z.enum(['tiempo-o-topes', 'sin-ejercicios']),
  }),
  z.object({ tipo: z.literal('hueco-sin-ejercicio'), hueco: z.string().max(80) }),
  z.object({
    tipo: z.literal('plan-incompleto'),
    grupos: z.array(z.enum(GRUPOS)).max(GRUPOS.length),
    ejercicios: z.number().int().min(0).max(300),
    sinBandasNiMancuernas: z.boolean(),
  }),
  z.object({ tipo: z.literal('cargas-provisionales'), ejercicios: z.number().int().min(0).max(300) }),
  z.object({ tipo: z.literal('dias-seguidos'), dias: z.tuple([z.enum(DIAS), z.enum(DIAS)]) }),
]);

const esquemaRangoDeVolumen = z.object({
  min: z.number().min(0).max(200),
  objetivo: z.number().min(0).max(200),
  max: z.number().min(0).max(200),
});

export const esquemaSemanaDeEntreno = z.object({
  semilla: z.number().int().nonnegative(),
  semanaDelBloque: z.number().int().min(0).max(3),
  descarga: z.boolean(),
  fechaLunes: esquemaFecha.optional(),
  sesiones: z.array(esquemaSesionDeEntreno).max(7),
  /** Series efectivas por grupo. Deben estar todos los grupos, como en el motor. */
  volumen: z.record(z.enum(GRUPOS), z.number().min(0).max(500)),
  rangos: z.record(z.enum(GRUPOS), esquemaRangoDeVolumen),
  avisos: z.array(esquemaAvisoDeEntreno).max(100),
});

type CargaGuardada = z.infer<typeof esquemaCarga>;
type AvisoGuardado = z.infer<typeof esquemaAvisoDeEntreno>;
type VarianteDe<Union, Tipo> = Extract<Union, { tipo: Tipo }>;
/** `true` solo si las dos uniones tienen las mismas variantes y cada una casa con la suya. */
type CadaVarianteCasa<DelEsquema extends { tipo: string }, DelMotor extends { tipo: string }> = [
  { [T in DelMotor['tipo'] | DelEsquema['tipo']]: Casa<VarianteDe<DelEsquema, T>, VarianteDe<DelMotor, T>> }[DelMotor['tipo'] | DelEsquema['tipo']],
] extends [true]
  ? true
  : false;

/** Si el motor cambia un tipo del plan, alguna de estas deja de ser `true` y no compila. */
export const PLAN_COMO_EL_MOTOR: [
  Casa<z.infer<typeof esquemaEjercicioPlanificado>, EjercicioPlanificado>,
  Casa<z.infer<typeof esquemaItemDeMovilidad>, ItemDeMovilidad>,
  Casa<z.infer<typeof esquemaItemDeCardio>, ItemDeCardio>,
  Casa<z.infer<typeof esquemaSesionDeEntreno>, SesionDeEntreno>,
  Casa<z.infer<typeof esquemaSemanaDeEntreno>, SemanaDeEntreno>,
  Casa<z.infer<typeof esquemaRangoDeVolumen>, RangoDeVolumen>,
  CadaVarianteCasa<CargaGuardada, Carga>,
  CadaVarianteCasa<AvisoGuardado, AvisoDeEntreno>,
] = [true, true, true, true, true, true, true, true];

/* --- Plan vigente: una fila por semana --- */

const camposDeSemanaDeEntreno = z.object({
  /** Lunes de la semana. Es la clave: una semana, un plan (el último guardado). */
  fechaLunes: esquemaLunes,
  /** Lunes desde el que se cuenta el plan (el de la semana en que se fijó el objetivo). */
  inicio: esquemaLunes,
  /** Semilla con la que se generó la semana. */
  semilla: z.number().int().nonnegative(),
  /** Bloques de cuatro semanas ya terminados cuando se generó. */
  bloques: z.number().int().min(0).max(10_000),
  /** 0, 1 y 2: carga; 3: descarga. */
  semanaDelBloque: z.number().int().min(0).max(3),
  /** Versión del generador con la que se hizo. La da quien llama: el motor aún no la exporta. */
  generador: z.number().int().min(1).max(1_000_000),
  /** Prueba de nivel de la que salieron las cargas de partida, si había. */
  pruebaId: identificador.optional(),
  /** La semana tal como está ahora: la del motor, con los cambios hechos después (otro ejercicio, otro día). */
  semana: esquemaSemanaDeEntreno,
  creada: esquemaInstante,
  actualizada: esquemaInstante,
});

function problemaDeSemana(s: z.infer<typeof camposDeSemanaDeEntreno>): string | null {
  if (s.semana.fechaLunes !== s.fechaLunes) return 'La semana guardada debe llevar el mismo lunes que la fila';
  if (s.semana.semilla !== s.semilla) return 'La semilla de la semana no coincide con la de la fila';
  if (s.semana.semanaDelBloque !== s.semanaDelBloque) return 'La semana del bloque no coincide con la de la fila';
  if (s.inicio > s.fechaLunes) return 'El plan no puede empezar después de la semana';
  return null;
}

export const esquemaFilaSemanaDeEntreno = camposDeSemanaDeEntreno.superRefine((s, ctx) => {
  const problema = problemaDeSemana(s);
  if (problema) ctx.addIssue({ code: 'custom', message: problema });
});

/** Lo que entra al guardar una semana: `creada` y `actualizada` las pone la función con la hora que recibe. */
export const esquemaSemanaDeEntrenoAGuardar = camposDeSemanaDeEntreno.omit({ creada: true, actualizada: true }).superRefine((s, ctx) => {
  const problema = problemaDeSemana({ ...s, creada: '', actualizada: '' });
  if (problema) ctx.addIssue({ code: 'custom', message: problema });
});

export type SemanaDeEntrenoAGuardar = z.infer<typeof esquemaSemanaDeEntrenoAGuardar>;
export type FilaSemanaDeEntreno = z.infer<typeof esquemaFilaSemanaDeEntreno>;

/* --- Prueba de nivel --- */

const esquemaResultadoDeFuerza = z.object({
  ejercicioId: idDeEjercicio,
  kg: kilos.optional(),
  repeticiones: cantidad.optional(),
  rir: rir.optional(),
  segundos: cantidad.optional(),
  molestia: z.boolean().optional(),
  noPudo: z.boolean().optional(),
});

export const esquemaResultadosDePrueba = z.object({
  fecha: esquemaFecha,
  fuerza: z.array(esquemaResultadoDeFuerza).max(20),
  resistencia: z.object({ minutos: z.number().min(0).max(600), molestia: z.boolean().optional() }).optional(),
  movilidad: z.array(z.object({ id: z.enum(PRUEBAS_DE_MOVILIDAD), resultado: z.enum(['bien', 'limitada', 'molestia']) })).max(20),
});

const esquemaReferenciaDePrueba = z.object({
  ejercicioId: idDeEjercicio,
  fecha: esquemaFecha,
  e1rmKg: kilos.optional(),
  subestimada: z.boolean().optional(),
  fuerzaRelativa: z.number().min(0).max(20).optional(),
  repeticiones: cantidad.optional(),
  segundos: cantidad.optional(),
});

export const esquemaValoracionDePrueba = z.object({
  fecha: esquemaFecha,
  nivel: z.enum(NIVELES),
  motivosDeNivel: z.array(z.enum(MOTIVOS_DE_NIVEL)).max(MOTIVOS_DE_NIVEL.length),
  referencias: z.array(esquemaReferenciaDePrueba).max(20),
  minutosDeCardio: z.number().min(0).max(600),
  zonasConMolestia: z.array(z.enum(ZONAS)).max(ZONAS.length),
  movilidadAMejorar: z.array(z.string().min(1).max(80)).max(40),
});

/** `ResultadosDePrueba` del motor usa listas de solo lectura: se comprueba que lo guardado se le puede entregar y que los campos son los mismos. */
export const PRUEBA_COMO_EL_MOTOR: [
  Casa<z.infer<typeof esquemaResultadoDeFuerza>, ResultadoDeFuerza>,
  Casa<z.infer<typeof esquemaResultadosDePrueba>, ResultadosDePrueba>,
  Casa<z.infer<typeof esquemaReferenciaDePrueba>, ReferenciaDePrueba>,
  Casa<z.infer<typeof esquemaValoracionDePrueba>, ValoracionDePrueba>,
] = [true, true, true, true];

const camposDePruebaDeNivel = z.object({
  /** Día en que se hizo. */
  fecha: esquemaFecha,
  /** Nivel que tenía declarado el perfil al valorarla. */
  nivelDeclarado: z.enum(NIVELES),
  /** Peso con el que se valoró (para la fuerza relativa). */
  pesoKg: z.number().min(LIMITES.pesoKg.min).max(LIMITES.pesoKg.max),
  /** Se valoró en modo prudente. */
  prudente: z.boolean(),
  /** Lo que respondió el usuario. */
  resultados: esquemaResultadosDePrueba,
  /** Lo que calculó el motor con ello. Se guarda para que no cambie si el motor cambia. */
  valoracion: esquemaValoracionDePrueba,
  creada: esquemaInstante,
});

function problemaDePrueba(p: z.infer<typeof camposDePruebaDeNivel>): string | null {
  if (p.resultados.fecha !== p.fecha || p.valoracion.fecha !== p.fecha) return 'Los resultados y la valoración deben ser del mismo día que la prueba';
  return null;
}

export const esquemaPruebaDeNivel = camposDePruebaDeNivel.superRefine((p, ctx) => {
  const problema = problemaDePrueba(p);
  if (problema) ctx.addIssue({ code: 'custom', message: problema });
});

export const esquemaFilaPruebaDeNivel = camposDePruebaDeNivel.extend({ id: identificador }).superRefine((p, ctx) => {
  const problema = problemaDePrueba(p);
  if (problema) ctx.addIssue({ code: 'custom', message: problema });
});

export type PruebaDeNivel = z.infer<typeof esquemaPruebaDeNivel>;
export type FilaPruebaDeNivel = z.infer<typeof esquemaFilaPruebaDeNivel>;

/* --- Molestias --- */

/** Las tres respuestas a «¿Cómo es?» (docs/diseno/04-voz-y-expertos.md). */
export const TIPOS_DE_MOLESTIA = ['agujetas', 'molestia', 'dolor'] as const;

/**
 * Una molestia: de qué tipo y dónde. El sitio puede ser una zona de las que entiende el motor
 * (articulaciones y espalda), un grupo muscular (lo habitual en las agujetas) o texto libre.
 */
export const esquemaMolestia = z
  .object({
    tipo: z.enum(TIPOS_DE_MOLESTIA),
    zona: z.enum(ZONAS).optional(),
    grupo: z.enum(GRUPOS).optional(),
    nota: nota.optional(),
  })
  .refine((m) => m.zona !== undefined || m.grupo !== undefined || m.nota !== undefined, 'Falta decir dónde: zona, grupo muscular o una nota');

export type Molestia = z.infer<typeof esquemaMolestia>;

/* --- Series y sesiones hechas --- */

/** Una serie hecha. Los tres primeros campos son los que pide el motor (`SerieRegistrada`). */
export const esquemaSerieHecha = z.object({
  /** Kilos usados; `null` en ejercicios sin kilos. */
  kg: kilos.nullable(),
  /** Repeticiones hechas (o segundos, en los isométricos). */
  repeticiones: cantidad,
  /** Margen: repeticiones que cree que le quedaban, si lo indica. */
  rir: rir.optional(),
  nota: nota.optional(),
});

export const SERIE_COMO_EL_MOTOR: Omit<z.infer<typeof esquemaSerieHecha>, 'nota'> extends SerieRegistrada ? true : false = true;

/** Lo hecho en un ejercicio, mientras la sesión está en curso. */
const esquemaAvanceDeEjercicio = z.object({
  series: z.array(esquemaSerieHecha).max(30),
  /** Se saltó (máquina ocupada, sin tiempo…). No cuenta como referencia para la carga siguiente. */
  saltado: z.literal(true).optional(),
  nota: nota.optional(),
  molestia: esquemaMolestia.optional(),
});

/** Lo hecho en un ejercicio de una sesión terminada, con lo que estaba previsto. */
export const esquemaEjercicioHecho = esquemaAvanceDeEjercicio.extend({
  ejercicioId: idDeEjercicio,
  nombre: nombreDeEjercicio,
  medida: z.enum(['repeticiones', 'segundos']),
  /** Lo previsto: series efectivas, rango, lo que se buscaba y margen. */
  seriesPrevistas: z.number().int().min(0).max(20),
  minimo: cantidad,
  maximo: cantidad,
  objetivo: cantidad.optional(),
  rirObjetivo: rir,
  /** La carga que sugería el motor. */
  cargaPrevista: esquemaCarga.optional(),
});

const esquemaCardioHecho = z.object({
  modalidad: z.enum(MODALIDADES_DE_CARDIO),
  ejercicioId: idDeEjercicio.optional(),
  minutos: z.number().min(0).max(600),
});

const camposDeSesionHecha = z.object({
  /** Día de la sesión. */
  fecha: esquemaFecha,
  dia: z.enum(DIAS),
  tipo: z.enum(TIPOS_DE_SESION),
  variante: z.string().max(20),
  /** Era una sesión de la semana de descarga. */
  descarga: z.boolean(),
  empezada: esquemaInstante,
  terminada: esquemaInstante,
  /** `false` si se terminó antes de tiempo. */
  completa: z.boolean(),
  ejercicios: z.array(esquemaEjercicioHecho).max(40),
  cardio: esquemaCardioHecho.optional(),
  /** Cómo se ajustó la sesión por el chequeo del día, si se ajustó. */
  semaforo: z.enum(SEMAFOROS).optional(),
  /** «¿Cómo ha ido?», de 1 a 5. */
  valoracion: z.number().int().min(1).max(5).optional(),
  nota: z.string().trim().min(1).max(500).optional(),
  molestias: z.array(esquemaMolestia).max(10),
});

function problemaDeSesionHecha(s: z.infer<typeof camposDeSesionHecha>): string | null {
  if (s.tipo === 'descanso') return 'Un día de descanso no es una sesión hecha';
  if (Date.parse(s.terminada) < Date.parse(s.empezada)) return 'La sesión no puede terminar antes de empezar';
  return null;
}

export const esquemaSesionHecha = camposDeSesionHecha.superRefine((s, ctx) => {
  const problema = problemaDeSesionHecha(s);
  if (problema) ctx.addIssue({ code: 'custom', message: problema });
});

export const esquemaFilaSesionHecha = camposDeSesionHecha.extend({ id: identificador }).superRefine((s, ctx) => {
  const problema = problemaDeSesionHecha(s);
  if (problema) ctx.addIssue({ code: 'custom', message: problema });
});

export type SerieHecha = z.infer<typeof esquemaSerieHecha>;
export type EjercicioHecho = z.infer<typeof esquemaEjercicioHecho>;
export type SesionHecha = z.infer<typeof esquemaSesionHecha>;
export type FilaSesionHecha = z.infer<typeof esquemaFilaSesionHecha>;

/* --- Sesión en curso --- */

/** Solo hay una sesión en curso. */
export const ID_DE_SESION_EN_CURSO = 'actual';

/** Momento del modo sesión en que se quedó (las hojas de lista y de salir no se guardan). */
export const FASES_DE_SESION = ['calentamiento', 'serie', 'descanso'] as const;

const camposDeSesionEnCurso = z.object({
  id: z.literal(ID_DE_SESION_EN_CURSO),
  fecha: esquemaFecha,
  empezada: esquemaInstante,
  /** Última vez que se guardó (tras cada serie). */
  actualizada: esquemaInstante,
  /** La sesión tal como se empezó (ya ajustada por el chequeo, si tocaba): no depende de que el plan siga igual. */
  sesion: esquemaSesionDeEntreno,
  semaforo: z.enum(SEMAFOROS).optional(),
  /** Ejercicio y serie que tocan (los dos desde 0), como `Posicion` del modo sesión. */
  posicion: z.object({ ejercicio: z.number().int().min(0).max(39), serie: z.number().int().min(0).max(29) }),
  fase: z.enum(FASES_DE_SESION),
  /** Hora real a la que acaba el descanso en marcha: el temporizador se calcula con ella al volver. */
  finDelDescanso: esquemaInstante.optional(),
  /** Lo hecho hasta ahora, un elemento por ejercicio de la sesión y en su mismo orden. */
  hechos: z.array(esquemaAvanceDeEjercicio).max(40),
});

function problemaDeSesionEnCurso(s: z.infer<typeof camposDeSesionEnCurso>): string | null {
  if (s.sesion.tipo === 'descanso') return 'Un día de descanso no se empieza como sesión';
  if (s.hechos.length !== s.sesion.ejercicios.length) return 'Lo hecho debe tener un elemento por ejercicio de la sesión';
  if (s.posicion.ejercicio > Math.max(0, s.sesion.ejercicios.length - 1)) return 'La posición apunta a un ejercicio que no existe';
  if (Date.parse(s.actualizada) < Date.parse(s.empezada)) return 'La sesión no puede guardarse antes de empezar';
  return null;
}

export const esquemaSesionEnCurso = camposDeSesionEnCurso.superRefine((s, ctx) => {
  const problema = problemaDeSesionEnCurso(s);
  if (problema) ctx.addIssue({ code: 'custom', message: problema });
});

/** Lo que entra al guardar el avance: el identificador lo pone la función. */
export const esquemaAvanceDeSesion = camposDeSesionEnCurso.omit({ id: true }).superRefine((s, ctx) => {
  const problema = problemaDeSesionEnCurso({ ...s, id: ID_DE_SESION_EN_CURSO });
  if (problema) ctx.addIssue({ code: 'custom', message: problema });
});

/** Lo que se pregunta al terminar. */
export const esquemaCierreDeSesion = z.object({
  terminada: esquemaInstante,
  completa: z.boolean(),
  /** Minutos de cardio hechos de verdad, si la sesión lo llevaba. Sin el campo, no se hizo. */
  minutosDeCardio: z.number().min(0).max(600).optional(),
  valoracion: z.number().int().min(1).max(5).optional(),
  nota: z.string().trim().min(1).max(500).optional(),
  molestias: z.array(esquemaMolestia).max(10).default([]),
});

export type AvanceDeSesion = z.infer<typeof esquemaAvanceDeSesion>;
export type FilaSesionEnCurso = z.infer<typeof esquemaSesionEnCurso>;
export type CierreDeSesion = z.input<typeof esquemaCierreDeSesion>;

/* --- Chequeo de recuperación del día --- */

/** De dónde sale el sueño del chequeo: lo dijo el usuario o se tomó de lo importado de Salud. */
export const ORIGENES_DEL_SUENO = ['manual', 'salud'] as const;

const escalaDeCinco = z.number().int().min(ESCALA_DE_ENERGIA.min).max(ESCALA_DE_ENERGIA.max);

const camposDeChequeo = z.object({
  /** Día del chequeo. Es la clave: uno por día; corregirlo lo sustituye. */
  fecha: esquemaFecha,
  /** Horas dormidas anoche. */
  horasDeSueno: z.number().min(0).max(24).optional(),
  origenDelSueno: z.enum(ORIGENES_DEL_SUENO).optional(),
  /** Energía, de 1 (muy baja) a 5 (muy buena): la escala del motor. */
  energia: escalaDeCinco.optional(),
  /** Sensaciones del cuerpo, de 1 (cargado) a 5 (fresco). El motor aún no las usa. */
  sensaciones: escalaDeCinco.optional(),
  /** Agujetas, molestias o dolor, con su sitio. */
  molestias: z.array(esquemaMolestia).max(10),
  /** El usuario dijo «Ahora no»: se recuerda para no insistir. */
  apartado: z.literal(true).optional(),
  actualizado: esquemaInstante,
});

function problemaDeChequeo(c: z.infer<typeof camposDeChequeo>): string | null {
  const respondido = c.horasDeSueno !== undefined || c.energia !== undefined || c.sensaciones !== undefined || c.molestias.length > 0;
  if (c.apartado === true && respondido) return 'Un chequeo apartado no lleva respuestas';
  if (c.apartado !== true && !respondido) return 'El chequeo no tiene ninguna respuesta';
  if (c.origenDelSueno !== undefined && c.horasDeSueno === undefined) return 'El origen del sueño va con las horas';
  return null;
}

export const esquemaChequeo = camposDeChequeo.superRefine((c, ctx) => {
  const problema = problemaDeChequeo(c);
  if (problema) ctx.addIssue({ code: 'custom', message: problema });
});

export type FilaChequeo = z.infer<typeof esquemaChequeo>;
