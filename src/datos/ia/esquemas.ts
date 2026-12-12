/**
 * IA (versión 3 de la base): forma de las filas de las tres tablas de la capa de IA.
 *
 * - `mensajesDeIA`: un mensaje de una conversación por fila, con el experto con el que es.
 * - `memoriaDeIA`: una fila por experto con el resumen de su conversación (`resumen` y cuántos
 *   mensajes recoge, `resumidos`), una con el cuaderno de notas común (`notas`) y otra con las
 *   preguntas escritas sin IA que esperan respuesta (`pendientes`).
 * - `revisionesDeIA`: las revisiones semanales y mensuales ya comentadas por el experto, una por
 *   clave (`experto:tipo:desde`, la que da `claveDeRevision` en src/ia/expertos/revision.ts).
 *
 * El gasto de la IA no tiene tabla: el contador de cada mes es el ajuste `ia.gasto.AAAA-MM`
 * (ver `PREFIJO_DE_GASTO_DE_IA` en bd.ts).
 *
 * Lo que guarda cada fila es lo de los tipos de src/ia/expertos/memoria.ts (`MensajeGuardado`,
 * `Nota`, `PreguntaPendiente`, `RevisionGuardada`), con dos añadidos: topes de tamaño, para que la
 * copia de seguridad no acepte archivos desmesurados, y fechas que tienen que ser fechas. Al
 * compilar se comprueba que casan campo a campo con esos tipos (`IA_COMO_EN_SRC_IA`): si la capa
 * de IA añade o cambia un campo, esto deja de compilar hasta que se actualice aquí, y así nada se
 * guarda recortado sin que nadie lo note.
 *
 * De src/ia/ solo se importan tipos: este archivo no carga nada de esa carpeta. Lo usan la copia
 * de seguridad (para validar lo que entra de un archivo) y el almacén (`almacen.ts`, para validar
 * lo que se guarda): como los dos usan los mismos esquemas, todo lo que el almacén acepta cabe en
 * una copia y se puede restaurar.
 */
import { z } from 'zod';
import type { Conversacion, MensajeGuardado, Nota, PreguntaPendiente, PropuestaGuardada, RevisionGuardada } from '../../ia/expertos/memoria';
import { esquemaFecha, esquemaInstante, identificador } from '../comun';

/**
 * Los dos expertos, con el identificador que usa la capa de IA: Nuria (nutricionista) y Tomás
 * (entrenador). Es la misma lista que `EXPERTOS` en src/ia/tipos.ts: lo comprueban el compilador
 * (`IA_COMO_EN_SRC_IA`) y una prueba (`encajeConIA.test.ts`).
 */
export const EXPERTOS_GUARDADOS = ['nuria', 'tomas'] as const;
export type ExpertoGuardado = (typeof EXPERTOS_GUARDADOS)[number];

/* --- Topes (muy por encima de lo que escribe la capa de IA; solo frenan lo absurdo) --- */

/** Caracteres de un mensaje. La consulta avanzada puede contestar con varias páginas. */
export const LONGITUD_MAXIMA_DE_MENSAJE = 100_000;
const LONGITUD_MAXIMA_DE_RESUMEN = 20_000;
const textoCorto = z.string().max(2000);
const textoMedio = z.string().max(10_000);
const experto = z.enum(EXPERTOS_GUARDADOS);

/* --- Conversaciones: un mensaje por fila --- */

const esquemaAccionDeIA = z.object({
  tipo: textoCorto,
  dia: textoCorto,
  comida: textoCorto,
  de: textoCorto,
  a: textoCorto,
  motivo: textoCorto,
  cantidad: z.number(),
});

/** Una propuesta de cambio tal como se enseñó (sin el plan calculado: se vuelve a validar al aceptarla). */
export const esquemaPropuestaDeIA = z.object({
  estado: z.enum(['valida', 'corregida', 'rechazada']),
  resumen: textoMedio.optional(),
  explicacion: textoMedio.optional(),
  accion: esquemaAccionDeIA.optional(),
  decision: z.enum(['aceptada', 'descartada']).optional(),
});

const camposDeMensaje = z.object({
  /** Con qué experto es la conversación. Hay una conversación seguida por experto. */
  experto,
  rol: z.enum(['usuario', 'experto']),
  texto: z.string().max(LONGITUD_MAXIMA_DE_MENSAJE),
  /** Fecha y hora, ISO 8601. */
  fecha: esquemaInstante,
  propuestas: z.array(esquemaPropuestaDeIA).max(20).optional(),
  /** Avisos que puso la interfaz bajo el mensaje (112, cifras sin respaldo…). */
  avisos: z.array(textoMedio).max(20).optional(),
  /** El experto cede el tema a su compañero. */
  pasarA: experto.optional(),
  /** Respuesta preparada, sin IA. */
  preparada: z.boolean().optional(),
});

/** Un mensaje antes de guardarlo (sin identificador). */
export const esquemaMensajeDeIA = camposDeMensaje;
/** Un mensaje guardado. El identificador da el orden de la conversación. */
export const esquemaFilaMensajeDeIA = camposDeMensaje.extend({ id: identificador });

/* --- Memoria: resúmenes, notas y preguntas pendientes --- */

export const esquemaNotaDeIA = z.object({
  texto: textoCorto,
  experto,
  fecha: esquemaInstante,
});

export const esquemaPendienteDeIA = z.object({
  experto,
  texto: textoMedio,
  fecha: esquemaInstante,
});

/** Clave de la fila con el cuaderno de notas que comparten los dos expertos. */
export const CLAVE_DE_NOTAS = 'notas';
/** Clave de la fila con las preguntas escritas sin IA que esperan respuesta. */
export const CLAVE_DE_PENDIENTES = 'pendientes';
export const CLAVES_DE_MEMORIA = [...EXPERTOS_GUARDADOS, CLAVE_DE_NOTAS, CLAVE_DE_PENDIENTES] as const;

/** La memoria de la conversación con un experto. Clave: el experto. */
const esquemaMemoriaDeExperto = z.object({
  clave: experto,
  /** Resumen de los primeros `resumidos` mensajes, que ya no se envían enteros al modelo. */
  resumen: z.string().max(LONGITUD_MAXIMA_DE_RESUMEN),
  resumidos: z.number().int().min(0).max(1_000_000),
});

const esquemaMemoriaDeNotas = z.object({
  clave: z.literal(CLAVE_DE_NOTAS),
  notas: z.array(esquemaNotaDeIA).max(1000),
});

const esquemaMemoriaDePendientes = z.object({
  clave: z.literal(CLAVE_DE_PENDIENTES),
  pendientes: z.array(esquemaPendienteDeIA).max(1000),
});

export const esquemaFilaMemoriaDeIA = z.union([esquemaMemoriaDeExperto, esquemaMemoriaDeNotas, esquemaMemoriaDePendientes]);

/* --- Revisiones comentadas: una por experto, tipo y periodo --- */

const camposDeRevision = z.object({
  experto,
  tipo: z.enum(['semanal', 'mensual']),
  desde: esquemaFecha,
  hasta: esquemaFecha,
  /** Las cifras del motor, en frases. */
  resumen: z.string().max(LONGITUD_MAXIMA_DE_RESUMEN),
  cambios: z.array(textoCorto).max(20),
  comentario: textoMedio,
  porque: textoMedio,
  pregunta: textoCorto,
  origen: z.enum(['ia', 'plantilla-sin-ia', 'plantilla-descartada']),
  fecha: esquemaInstante,
});

/** Una revisión comentada antes de guardarla (sin su clave). */
export const esquemaRevisionDeIA = camposDeRevision;
/** Una revisión comentada guardada. `clave`: la que da `claveDeRevision`. */
export const esquemaFilaRevisionDeIA = camposDeRevision.extend({ clave: z.string().min(1).max(200) });

export type FilaMensajeDeIA = z.infer<typeof esquemaFilaMensajeDeIA>;
export type MensajeDeIA = z.infer<typeof esquemaMensajeDeIA>;
export type FilaMemoriaDeIA = z.infer<typeof esquemaFilaMemoriaDeIA>;
export type FilaRevisionDeIA = z.infer<typeof esquemaFilaRevisionDeIA>;

/* --- Comprobación al compilar: lo guardado casa con los tipos de src/ia/expertos/memoria.ts --- */

type Claves<T> = T extends unknown ? keyof T : never;
/** `true` solo si los dos tipos admiten los mismos valores y tienen exactamente los mismos campos. */
type Igual<A, B> = [A] extends [B]
  ? [B] extends [A]
    ? [Claves<A>] extends [Claves<B>]
      ? [Claves<B>] extends [Claves<A>]
        ? true
        : false
      : false
    : false
  : false;

/** Si la capa de IA cambia un tipo de lo que se guarda, alguna de estas deja de ser `true` y no compila. */
export const IA_COMO_EN_SRC_IA: [
  Igual<ExpertoGuardado, Conversacion['experto']>,
  Igual<NonNullable<z.infer<typeof esquemaPropuestaDeIA>['accion']>, NonNullable<PropuestaGuardada['accion']>>,
  Igual<z.infer<typeof esquemaPropuestaDeIA>, PropuestaGuardada>,
  Igual<Omit<MensajeDeIA, 'experto'>, MensajeGuardado>,
  Igual<z.infer<typeof esquemaNotaDeIA>, Nota>,
  Igual<z.infer<typeof esquemaPendienteDeIA>, PreguntaPendiente>,
  Igual<z.infer<typeof esquemaRevisionDeIA>, RevisionGuardada>,
  Igual<Omit<z.infer<typeof esquemaMemoriaDeExperto>, 'clave'>, Pick<Conversacion, 'resumen' | 'resumidos'>>,
] = [true, true, true, true, true, true, true, true];
