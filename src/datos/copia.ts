/**
 * Copia de seguridad: un único archivo JSON con todo lo guardado en el dispositivo.
 * Lo que se importa se valida entero antes de tocar la base; o entra todo o no entra nada.
 *
 * Versiones del archivo:
 * - 1 (Fase 1): perfil, ajustes y borradores.
 * - 2 (Fase 2): lo mismo, más comidas registradas, agua y cambios del plan de dieta.
 * Esta app escribe siempre la 2 y lee las dos: una copia de la versión 1 se restaura con las
 * tablas nuevas vacías. Una versión posterior a la 2 se rechaza como «más nueva».
 */
import { z } from 'zod';
import type { BaseTandem } from './bd';
import { esquemaPerfil } from './perfil';
import { esquemaFilaAgua, esquemaFilaCambioDeDieta, esquemaFilaComidaRegistrada } from './registro/esquemas';

export const FORMATO_COPIA = 'tandem-copia';
export const VERSION_COPIA = 2;
/** Versiones anteriores que esta app sigue sabiendo restaurar. */
export const VERSIONES_ANTERIORES_ADMITIDAS = [1] as const;

/** Días que pueden pasar sin copia antes de recordarla. */
export const DIAS_ENTRE_COPIAS = 14;

/** Ajuste donde se guarda la fecha de la última copia hecha. */
export const AJUSTE_ULTIMA_COPIA = 'copia.ultima';

const valorDeAjuste = z.union([z.string(), z.number(), z.boolean()]);

/** Fecha y hora en que se creó, en ISO 8601. Debe poder leerse como fecha: la app la enseña al restaurar. */
const esquemaCreada = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T/)
  .refine((texto) => !Number.isNaN(Date.parse(texto)), 'La fecha de creación no se puede leer');

/** Lo que guardaba la versión 1. No se cambia: es la forma de las copias que ya existen. */
const esquemaDatosV1 = z.object({
  perfil: z
    .object({
      perfil: esquemaPerfil,
      actualizado: z.string().min(1),
    })
    .nullable(),
  ajustes: z.array(z.object({ clave: z.string().min(1).max(80), valor: valorDeAjuste })).max(500),
  borradores: z
    .array(
      z.object({
        id: z.string().min(1).max(80),
        datos: z.record(z.string(), z.unknown()),
        actualizado: z.string().min(1),
      }),
    )
    .max(50),
});

export const esquemaCopiaV1 = z.object({
  formato: z.literal(FORMATO_COPIA),
  version: z.literal(1),
  creada: esquemaCreada,
  datos: esquemaDatosV1,
});

/** Topes de filas, muy por encima de años de uso; solo frenan un archivo absurdo. */
export const FILAS_MAXIMAS = { comidasRegistradas: 100_000, agua: 200_000, cambiosDeDieta: 50_000 } as const;

/** Primer valor repetido de una lista, o undefined. */
function repetido<T>(valores: readonly T[]): T | undefined {
  const vistos = new Set<T>();
  for (const v of valores) {
    if (vistos.has(v)) return v;
    vistos.add(v);
  }
  return undefined;
}

const esquemaDatosV2 = esquemaDatosV1
  .extend({
    comidasRegistradas: z.array(esquemaFilaComidaRegistrada).max(FILAS_MAXIMAS.comidasRegistradas),
    agua: z.array(esquemaFilaAgua).max(FILAS_MAXIMAS.agua),
    cambiosDeDieta: z.array(esquemaFilaCambioDeDieta).max(FILAS_MAXIMAS.cambiosDeDieta),
  })
  // Dos filas con el mismo identificador se pisarían al restaurar y se perdería una sin avisar.
  // Y una comida del plan no puede tener dos registros el mismo día.
  .superRefine((d, ctx) => {
    const comprobar = (lista: string, valores: readonly unknown[]) => {
      const r = repetido(valores);
      if (r !== undefined) ctx.addIssue({ code: 'custom', path: [lista], message: `Valor repetido: ${String(r)}` });
    };
    comprobar('ajustes', d.ajustes.map((a) => a.clave));
    comprobar('borradores', d.borradores.map((b) => b.id));
    comprobar('comidasRegistradas', d.comidasRegistradas.map((c) => c.id));
    comprobar('agua', d.agua.map((a) => a.id));
    comprobar('cambiosDeDieta', d.cambiosDeDieta.map((c) => c.id));
    comprobar(
      'comidasRegistradas',
      d.comidasRegistradas.filter((c) => c.comida !== null).map((c) => `${c.fecha} comida ${String(c.comida)}`),
    );
  });

export const esquemaCopia = z.object({
  formato: z.literal(FORMATO_COPIA),
  version: z.literal(VERSION_COPIA),
  creada: esquemaCreada,
  datos: esquemaDatosV2,
});

export type CopiaV1 = z.infer<typeof esquemaCopiaV1>;
export type Copia = z.infer<typeof esquemaCopia>;

export type MotivoDeRechazo = 'no-es-json' | 'no-es-una-copia' | 'version-no-compatible' | 'datos-no-validos';

export type LecturaDeCopia =
  | {
      ok: true;
      /** Siempre en la forma de la versión actual: una copia antigua llega ya convertida. */
      copia: Copia;
      /** Versión que traía el archivo. */
      versionDelArchivo: number;
    }
  | { ok: false; motivo: MotivoDeRechazo };

/**
 * Convierte una copia de la versión 1 a la forma actual. No cambia nada de lo que traía: solo
 * añade las tablas nuevas, vacías, porque esa versión de la app no las tenía.
 */
export function copiaV1AActual(v1: CopiaV1): Copia {
  return {
    formato: FORMATO_COPIA,
    version: VERSION_COPIA,
    creada: v1.creada,
    datos: { ...v1.datos, comidasRegistradas: [], agua: [], cambiosDeDieta: [] },
  };
}

/** Lee toda la base y la convierte en una copia. Se lee en una sola transacción para que todo sea del mismo instante. */
export async function crearCopia(base: BaseTandem, ahora: Date): Promise<Copia> {
  const [filaPerfil, ajustes, borradores, comidasRegistradas, agua, cambiosDeDieta] = await base.transaction(
    'r',
    [base.perfil, base.ajustes, base.borradores, base.comidasRegistradas, base.agua, base.cambiosDeDieta],
    () =>
      Promise.all([
        base.perfil.get('yo'),
        base.ajustes.toArray(),
        base.borradores.toArray(),
        base.comidasRegistradas.toArray(),
        base.agua.toArray(),
        base.cambiosDeDieta.toArray(),
      ]),
  );
  return {
    formato: FORMATO_COPIA,
    version: VERSION_COPIA,
    creada: ahora.toISOString(),
    datos: {
      perfil: filaPerfil ? { perfil: filaPerfil.perfil, actualizado: filaPerfil.actualizado } : null,
      ajustes,
      borradores,
      comidasRegistradas,
      agua,
      cambiosDeDieta,
    },
  };
}

export function serializarCopia(copia: Copia): string {
  return JSON.stringify(copia, null, 2);
}

/** Nombre del archivo que se guarda en Archivos, con la fecha del día. */
export function nombreDeArchivo(hoy: string): string {
  return `tandem-${hoy}.copia.json`;
}

/** Comprueba que un texto es una copia válida, sin tocar la base. */
export function leerCopia(texto: string): LecturaDeCopia {
  let bruto: unknown;
  try {
    bruto = JSON.parse(texto);
  } catch {
    return { ok: false, motivo: 'no-es-json' };
  }
  if (typeof bruto !== 'object' || bruto === null || (bruto as { formato?: unknown }).formato !== FORMATO_COPIA) {
    return { ok: false, motivo: 'no-es-una-copia' };
  }
  const version = (bruto as { version?: unknown }).version;
  if (version === 1) {
    const v1 = esquemaCopiaV1.safeParse(bruto);
    if (!v1.success) return { ok: false, motivo: 'datos-no-validos' };
    return { ok: true, copia: copiaV1AActual(v1.data), versionDelArchivo: 1 };
  }
  if (version !== VERSION_COPIA) {
    // Solo una versión posterior a la de esta app es «más nueva»; cualquier otra cosa no es una copia que se pueda leer.
    const esPosterior = typeof version === 'number' && version > VERSION_COPIA;
    return { ok: false, motivo: esPosterior ? 'version-no-compatible' : 'no-es-una-copia' };
  }
  const resultado = esquemaCopia.safeParse(bruto);
  if (!resultado.success) return { ok: false, motivo: 'datos-no-validos' };
  return { ok: true, copia: resultado.data, versionDelArchivo: VERSION_COPIA };
}

/**
 * Sustituye todo el contenido de la base por el de la copia, en una sola transacción: si algo
 * falla, IndexedDB deshace también el vaciado y la base queda como estaba.
 */
export async function restaurarCopia(base: BaseTandem, copia: Copia): Promise<void> {
  const tablas = [base.perfil, base.ajustes, base.borradores, base.comidasRegistradas, base.agua, base.cambiosDeDieta];
  await base.transaction('rw', tablas, async () => {
    await Promise.all(tablas.map((t) => t.clear()));
    if (copia.datos.perfil) {
      await base.perfil.put({ id: 'yo', ...copia.datos.perfil });
    }
    await base.ajustes.bulkPut(copia.datos.ajustes);
    await base.borradores.bulkPut(copia.datos.borradores);
    // Con su identificador: así se conserva el orden de los cambios del menú, del que depende reconstruirlo.
    await base.comidasRegistradas.bulkPut(copia.datos.comidasRegistradas);
    await base.agua.bulkPut(copia.datos.agua);
    await base.cambiosDeDieta.bulkPut(copia.datos.cambiosDeDieta);
  });
}

export type ResultadoDeGuardado = 'guardada' | 'cancelada';

/** Función que entrega el archivo al usuario (hoja de compartir o descarga). Se inyecta para poder probarla. */
export type GuardarArchivo = (texto: string, nombre: string) => Promise<ResultadoDeGuardado>;

/**
 * Crea la copia, la entrega y, solo si el usuario la ha guardado, anota la fecha.
 * `hoy` es la fecha local del dispositivo en formato AAAA-MM-DD.
 */
export async function exportarCopia(
  base: BaseTandem,
  ahora: Date,
  hoy: string,
  guardar: GuardarArchivo,
): Promise<ResultadoDeGuardado> {
  const copia = await crearCopia(base, ahora);
  const resultado = await guardar(serializarCopia(copia), nombreDeArchivo(hoy));
  if (resultado === 'guardada') {
    await base.ajustes.put({ clave: AJUSTE_ULTIMA_COPIA, valor: hoy });
  }
  return resultado;
}

/**
 * Valida el texto de un archivo y, solo si es una copia válida, sustituye el contenido de la base.
 * Tras restaurar, la fecha de la última copia pasa a ser la del archivo importado.
 */
export async function importarCopia(base: BaseTandem, texto: string): Promise<LecturaDeCopia> {
  const lectura = leerCopia(texto);
  if (!lectura.ok) return lectura;
  await restaurarCopia(base, lectura.copia);
  const fechaDeLaCopia = lectura.copia.creada.slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(fechaDeLaCopia)) {
    await base.ajustes.put({ clave: AJUSTE_ULTIMA_COPIA, valor: fechaDeLaCopia });
  }
  return lectura;
}

/** Días completos entre dos fechas AAAA-MM-DD. */
function diasEntre(desde: string, hasta: string): number {
  const ms = Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`);
  return Math.floor(ms / 86_400_000);
}

/** Días desde la última copia, o `undefined` si nunca se ha hecho o la fecha guardada no se entiende. */
export function diasDesdeUltimaCopia(ultimaCopia: string | undefined, hoy: string): number | undefined {
  if (ultimaCopia === undefined) return undefined;
  const dias = diasEntre(ultimaCopia, hoy);
  return Number.isNaN(dias) ? undefined : Math.max(0, dias);
}

/** Indica si toca recordar la copia: nunca se ha hecho o han pasado demasiados días. */
export function tocaHacerCopia(ultimaCopia: string | undefined, hoy: string): boolean {
  const dias = diasDesdeUltimaCopia(ultimaCopia, hoy);
  return dias === undefined || dias >= DIAS_ENTRE_COPIAS;
}
