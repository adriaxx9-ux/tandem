/**
 * Progreso (versión 3 de la base): pesajes, medidas corporales, fotos y revisiones.
 * Diseño y motivos en docs/datos.md.
 */
import { z } from 'zod';
import type { AjusteDeRevision, IdDeAvisoDeRevision } from '../../motor/progreso/revision';
import { LIMITES } from '../../motor/validacion';
import { esquemaFecha, esquemaHora, esquemaInstante, esquemaJson, identificador } from '../comun';
import { EXPERTOS_GUARDADOS } from '../ia/esquemas';

const nota = z.string().trim().min(1).max(300);

/* --- Pesajes --- */

const camposDePesaje = z.object({
  fecha: esquemaFecha,
  hora: esquemaHora.optional(),
  /** Mismos límites que el peso del perfil. */
  pesoKg: z.number().min(LIMITES.pesoKg.min).max(LIMITES.pesoKg.max),
  /** Solo si la báscula lo da. Es una estimación: la app no lo usa para calcular. */
  grasaPct: z.number().min(LIMITES.grasaPct.min).max(LIMITES.grasaPct.max).optional(),
  nota: nota.optional(),
});

export const esquemaPesaje = camposDePesaje;
export const esquemaFilaPesaje = camposDePesaje.extend({ id: identificador });

export type Pesaje = z.infer<typeof esquemaPesaje>;
export type FilaPesaje = z.infer<typeof esquemaFilaPesaje>;

/* --- Medidas corporales --- */

/** Contornos que se pueden apuntar, en centímetros. No se distingue lado izquierdo y derecho. */
export const ZONAS_DE_MEDIDA = ['cuello', 'hombros', 'pecho', 'cintura', 'cadera', 'brazo', 'antebrazo', 'muslo', 'gemelo'] as const;
export type ZonaDeMedida = (typeof ZONAS_DE_MEDIDA)[number];

/** Centímetros admitidos en un contorno: solo frena un dato imposible o una errata. */
export const CM_DE_MEDIDA = { min: 10, max: 300 } as const;

export const esquemaMedidas = z
  .object({
    /** Día de la medición. Es la clave: un juego de medidas por día; guardarlo otra vez lo sustituye. */
    fecha: esquemaFecha,
    cm: z.partialRecord(z.enum(ZONAS_DE_MEDIDA), z.number().min(CM_DE_MEDIDA.min).max(CM_DE_MEDIDA.max)),
    nota: nota.optional(),
  })
  .refine((m) => Object.values(m.cm).some((v) => v !== undefined), 'Falta al menos una medida');

export type FilaMedidas = z.infer<typeof esquemaMedidas>;

/* --- Fotos de progreso --- */

export const VISTAS_DE_FOTO = ['frente', 'perfil', 'espalda', 'otra'] as const;
export const TIPOS_DE_IMAGEN = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type TipoDeImagen = (typeof TIPOS_DE_IMAGEN)[number];

/**
 * Tamaño máximo de una foto guardada. La pantalla debe reducirla antes (lado largo de unos
 * 1600 px en JPEG ocupa entre 300 y 600 kB): así caben años de fotos y la copia no se dispara.
 */
export const BYTES_MAXIMOS_POR_FOTO = 2 * 1024 * 1024;
/** Tamaño máximo de la miniatura que acompaña a la ficha de la foto (para la galería). */
export const BYTES_MAXIMOS_POR_MINIATURA = 100 * 1024;

function esArrayBuffer(valor: unknown): valor is ArrayBuffer {
  return valor instanceof ArrayBuffer || Object.prototype.toString.call(valor) === '[object ArrayBuffer]';
}

function empiezaPor(bytes: Uint8Array, firma: readonly number[], desde = 0): boolean {
  return firma.every((b, i) => bytes[desde + i] === b);
}

/**
 * El formato de una imagen según sus primeros bytes, o `null` si no es JPEG, PNG ni WebP. No se
 * confía en el tipo que diga quien la entrega: se mira el contenido.
 */
export function tipoDeImagenDe(imagen: ArrayBuffer): TipoDeImagen | null {
  const bytes = new Uint8Array(imagen, 0, Math.min(12, imagen.byteLength));
  if (empiezaPor(bytes, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (empiezaPor(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  if (bytes.length >= 12 && empiezaPor(bytes, [0x52, 0x49, 0x46, 0x46]) && empiezaPor(bytes, [0x57, 0x45, 0x42, 0x50], 8)) return 'image/webp';
  return null;
}

/** Bytes de una imagen JPEG, PNG o WebP, con un tope de tamaño. */
export function esquemaImagen(bytesMaximos: number) {
  return z
    .custom<ArrayBuffer>(esArrayBuffer, 'La imagen debe ser un ArrayBuffer')
    .refine((b) => b.byteLength > 0 && b.byteLength <= bytesMaximos, 'La imagen está vacía o es demasiado grande')
    .refine((b) => tipoDeImagenDe(b) !== null, 'La imagen no es JPEG, PNG ni WebP');
}

const pixeles = z.number().int().min(1).max(12_000);

/** Lo que el usuario puede corregir de una foto sin tocar la imagen. */
export const esquemaDatosDeFoto = z.object({
  fecha: esquemaFecha,
  vista: z.enum(VISTAS_DE_FOTO),
  nota: nota.optional(),
});

/** Lo que entra al guardar una foto. El formato y el tamaño en bytes los saca la función de la propia imagen. */
export const esquemaFotoNueva = esquemaDatosDeFoto.extend({
  ancho: pixeles,
  alto: pixeles,
  imagen: esquemaImagen(BYTES_MAXIMOS_POR_FOTO),
  miniatura: esquemaImagen(BYTES_MAXIMOS_POR_MINIATURA).optional(),
});

/** Ficha de una foto (tabla `fotos`). La imagen va aparte, en `imagenesDeFoto`, para poder listar sin cargarlas. */
export const esquemaFilaFoto = esquemaDatosDeFoto.extend({
  id: identificador,
  tipo: z.enum(TIPOS_DE_IMAGEN),
  ancho: pixeles,
  alto: pixeles,
  /** Tamaño de la imagen guardada. */
  bytes: z.number().int().min(1).max(BYTES_MAXIMOS_POR_FOTO),
  miniatura: esquemaImagen(BYTES_MAXIMOS_POR_MINIATURA).optional(),
  creada: esquemaInstante,
});

export const esquemaFilaImagenDeFoto = z.object({
  fotoId: identificador,
  imagen: esquemaImagen(BYTES_MAXIMOS_POR_FOTO),
});

export type FotoNueva = z.infer<typeof esquemaFotoNueva>;
export type FilaFoto = z.infer<typeof esquemaFilaFoto>;
export type FilaImagenDeFoto = z.infer<typeof esquemaFilaImagenDeFoto>;

/* --- Revisiones --- */

export const TIPOS_DE_REVISION = ['semanal', 'mensual'] as const;
export const ESTADOS_DE_REVISION = ['aceptada', 'rechazada'] as const;

/**
 * Lo que el motor de progreso pide guardar de una revisión aceptada (`AjusteDeRevision` en
 * src/motor/progreso/revision.ts): con esto y el perfil se rehace el plan vigente.
 */
export const esquemaAjusteDePlan = z.object({
  fecha: esquemaFecha,
  pesoKg: z.number().min(LIMITES.pesoKg.min).max(LIMITES.pesoKg.max),
  ritmoPctSemana: z.number().gt(0).max(5).optional(),
  ritmoDesde: esquemaFecha.optional(),
});

type Claves<T> = T extends unknown ? keyof T : never;
/** Si el motor de progreso cambia `AjusteDeRevision`, esto deja de ser `true` y no compila. */
export const AJUSTE_COMO_EL_MOTOR: [z.infer<typeof esquemaAjusteDePlan>] extends [AjusteDeRevision]
  ? [Claves<AjusteDeRevision>] extends [Claves<z.infer<typeof esquemaAjusteDePlan>>]
    ? true
    : false
  : false = true;

/**
 * Identificadores de los avisos que puede dar una revisión del motor de progreso
 * (`IdDeAvisoDeRevision` en src/motor/progreso/revision.ts), en el orden del motor.
 */
export const AVISOS_DE_REVISION = [
  'perdida-no-buscada-acumulada',
  'sin-margen-para-aflojar',
  'ritmo-por-encima-del-maximo',
  'ritmo-rapido-por-confirmar',
  'perdida-no-buscada',
  'sin-avance',
] as const satisfies readonly IdDeAvisoDeRevision[];

/** Si el motor añade un aviso, esto deja de ser `true` y no compila hasta que se añada arriba. */
export const AVISOS_DEL_MOTOR_CUBIERTOS: [Exclude<IdDeAvisoDeRevision, (typeof AVISOS_DE_REVISION)[number]>] extends [never] ? true : false = true;

const camposDeRevision = z.object({
  /** Quién la hace: Tomás la semanal del entrenamiento, Nuria la del plan de comidas. */
  experto: z.enum(EXPERTOS_GUARDADOS),
  tipo: z.enum(TIPOS_DE_REVISION),
  /** Periodo revisado, los dos días incluidos. */
  desde: esquemaFecha,
  hasta: esquemaFecha,
  /** Día en que el usuario respondió. */
  fecha: esquemaFecha,
  /** Instante de la respuesta: sirve para saber si es anterior al último cambio del perfil. */
  respondida: esquemaInstante,
  estado: z.enum(ESTADOS_DE_REVISION),
  /** Solo en una revisión aceptada que recalcula el plan base. */
  ajusteDePlan: esquemaAjusteDePlan.optional(),
  /**
   * Los avisos que dio el motor en esta revisión (los `id` de `ResultadoDeRevision.avisos`), se
   * aceptara o se rechazara: la revisión siguiente los necesita (`avisosAnteriores`, P9 del
   * revisor). Lista vacía si no hubo ninguno o si la revisión no sale del motor de progreso. Es
   * obligatoria para que olvidarla no pase inadvertido. Las cifras de cada aviso, si se quieren
   * volver a enseñar, van en `detalle`.
   */
  avisos: z.array(z.enum(AVISOS_DE_REVISION)).max(AVISOS_DE_REVISION.length),
  /**
   * El resto de lo que se enseñó y se respondió (cifras de antes y después, ajustes aceptados uno
   * a uno, causa elegida…). Su forma la define quien construya la revisión; aquí solo se comprueba
   * que es JSON y que no es desmesurado.
   */
  detalle: esquemaJson(20_000).optional(),
  nota: z.string().trim().min(1).max(500).optional(),
});

function problemaDeRevision(r: z.infer<typeof camposDeRevision>): string | null {
  if (r.desde > r.hasta) return 'El periodo revisado acaba antes de empezar';
  if (r.estado === 'rechazada' && r.ajusteDePlan !== undefined) return 'Una revisión rechazada no cambia el plan';
  if (new Set(r.avisos).size !== r.avisos.length) return 'Un aviso repetido en la misma revisión';
  return null;
}

export const esquemaRevision = camposDeRevision.superRefine((r, ctx) => {
  const problema = problemaDeRevision(r);
  if (problema) ctx.addIssue({ code: 'custom', message: problema });
});

export const esquemaFilaRevision = camposDeRevision.extend({ id: identificador }).superRefine((r, ctx) => {
  const problema = problemaDeRevision(r);
  if (problema) ctx.addIssue({ code: 'custom', message: problema });
});

export type AjusteDePlan = z.infer<typeof esquemaAjusteDePlan>;
export type Revision = z.infer<typeof esquemaRevision>;
export type FilaRevision = z.infer<typeof esquemaFilaRevision>;
