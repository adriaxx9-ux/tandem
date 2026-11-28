/**
 * Copia de seguridad: un único archivo JSON con todo lo guardado en el dispositivo.
 * Lo que se importa se valida entero antes de tocar la base; o entra todo o no entra nada.
 */
import { z } from 'zod';
import type { BaseTandem } from './bd';
import { esquemaPerfil } from './perfil';

export const FORMATO_COPIA = 'tandem-copia';
export const VERSION_COPIA = 1;

/** Días que pueden pasar sin copia antes de recordarla. */
export const DIAS_ENTRE_COPIAS = 14;

/** Ajuste donde se guarda la fecha de la última copia hecha. */
export const AJUSTE_ULTIMA_COPIA = 'copia.ultima';

const valorDeAjuste = z.union([z.string(), z.number(), z.boolean()]);

export const esquemaCopia = z.object({
  formato: z.literal(FORMATO_COPIA),
  version: z.literal(VERSION_COPIA),
  /** Fecha y hora en que se creó, en ISO 8601. Debe poder leerse como fecha: la app la enseña al restaurar. */
  creada: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}T/)
    .refine((texto) => !Number.isNaN(Date.parse(texto)), 'La fecha de creación no se puede leer'),
  datos: z.object({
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
  }),
});

export type Copia = z.infer<typeof esquemaCopia>;

export type MotivoDeRechazo = 'no-es-json' | 'no-es-una-copia' | 'version-no-compatible' | 'datos-no-validos';

export type LecturaDeCopia = { ok: true; copia: Copia } | { ok: false; motivo: MotivoDeRechazo };

/** Lee toda la base y la convierte en una copia. */
export async function crearCopia(base: BaseTandem, ahora: Date): Promise<Copia> {
  const [filaPerfil, ajustes, borradores] = await Promise.all([
    base.perfil.get('yo'),
    base.ajustes.toArray(),
    base.borradores.toArray(),
  ]);
  return {
    formato: FORMATO_COPIA,
    version: VERSION_COPIA,
    creada: ahora.toISOString(),
    datos: {
      perfil: filaPerfil ? { perfil: filaPerfil.perfil, actualizado: filaPerfil.actualizado } : null,
      ajustes,
      borradores,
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
  if (version !== VERSION_COPIA) {
    // Solo una versión posterior a la de esta app es «más nueva»; cualquier otra cosa no es una copia que se pueda leer.
    const esPosterior = typeof version === 'number' && version > VERSION_COPIA;
    return { ok: false, motivo: esPosterior ? 'version-no-compatible' : 'no-es-una-copia' };
  }
  const resultado = esquemaCopia.safeParse(bruto);
  if (!resultado.success) return { ok: false, motivo: 'datos-no-validos' };
  return { ok: true, copia: resultado.data };
}

/** Sustituye todo el contenido de la base por el de la copia, en una sola transacción. */
export async function restaurarCopia(base: BaseTandem, copia: Copia): Promise<void> {
  await base.transaction('rw', base.perfil, base.ajustes, base.borradores, async () => {
    await Promise.all([base.perfil.clear(), base.ajustes.clear(), base.borradores.clear()]);
    if (copia.datos.perfil) {
      await base.perfil.put({ id: 'yo', ...copia.datos.perfil });
    }
    await base.ajustes.bulkPut(copia.datos.ajustes);
    await base.borradores.bulkPut(copia.datos.borradores);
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
