/**
 * Copia de seguridad: un único archivo JSON con todo lo guardado en el dispositivo.
 * Lo que se importa se valida entero antes de tocar la base; o entra todo o no entra nada.
 *
 * Versiones del archivo:
 * - 1 (Fase 1): perfil, ajustes y borradores.
 * - 2: lo mismo, más comidas registradas, agua y cambios del plan de dieta.
 * - 3: lo mismo, más todas las tablas de la versión 3 de la base (planes, alimentos propios,
 *   entrenamiento, progreso, Salud y la memoria de los expertos: conversaciones, resúmenes, notas,
 *   preguntas pendientes y revisiones comentadas) y, si se pide, las fotos.
 * Esta app escribe siempre la 3 y lee las tres: una copia antigua se restaura con las tablas que
 * no traía vacías. Una versión posterior a la 3 se rechaza como «más nueva».
 *
 * Dos cosas quedan siempre fuera del archivo y restaurar no las toca en el dispositivo:
 * - Los ajustes secretos (clave que empieza por `secreto.`: las claves de la IA).
 * - Las fotos, salvo que la copia se haga con `{ fotos: true }`. Una copia sin fotos lleva
 *   `fotos: null` y al restaurarla las fotos del dispositivo se quedan como están.
 *
 * Y una tercera sí viaja en el archivo, pero restaurar nunca la baja: el gasto de la IA (los
 * ajustes `ia.gasto.AAAA-MM`, su único registro). De cada mes vale lo que ya tenga apuntado el
 * dispositivo; lo de la copia solo entra en los meses de los que el dispositivo no sabe nada. Así
 * restaurar una copia antigua no «devuelve» gasto ya hecho ni deja sin efecto el tope mensual.
 *
 * Antes de entregar un archivo, `exportarCopia` comprueba que esta misma app sabría leerlo: una
 * copia que luego no se pudiera restaurar es peor que un aviso a tiempo.
 */
import { z } from 'zod';
import { aBase64, deBase64 } from './base64';
import { esAjusteSecreto, esContadorDeGastoDeIA, type BaseTandem, type FilaAjuste } from './bd';
import { repetido } from './comun';
import { esquemaFilaAlimentoPropio, esquemaFilaPlanDeDieta } from './dieta/esquemas';
import { esquemaChequeo, esquemaFilaPruebaDeNivel, esquemaFilaSemanaDeEntreno, esquemaFilaSesionHecha, esquemaSesionEnCurso } from './entreno/esquemas';
import { CLAVES_DE_MEMORIA, esquemaFilaMemoriaDeIA, esquemaFilaMensajeDeIA, esquemaFilaRevisionDeIA } from './ia/esquemas';
import { esquemaPerfil } from './perfil';
import {
  BYTES_MAXIMOS_POR_FOTO,
  BYTES_MAXIMOS_POR_MINIATURA,
  esquemaFilaFoto,
  esquemaFilaPesaje,
  esquemaFilaRevision,
  esquemaMedidas,
  tipoDeImagenDe,
  type FilaFoto,
} from './progreso/esquemas';
import { esquemaFilaAgua, esquemaFilaCambioDeDieta, esquemaFilaComidaRegistrada } from './registro/esquemas';
import { esquemaFilaSaludDia } from './salud/esquemas';
import { esquemaFilaVidaReal } from './vidaReal/esquemas';

export const FORMATO_COPIA = 'tandem-copia';
export const VERSION_COPIA = 3;
/** Versiones anteriores que esta app sigue sabiendo restaurar. */
export const VERSIONES_ANTERIORES_ADMITIDAS = [1, 2] as const;

/** Días que pueden pasar sin copia antes de recordarla. */
export const DIAS_ENTRE_COPIAS = 14;

/** Ajuste donde se guarda la fecha de la última copia hecha. */
export const AJUSTE_ULTIMA_COPIA = 'copia.ultima';
/** Ajuste con la fecha de la última copia hecha con las fotos dentro. */
export const AJUSTE_ULTIMA_COPIA_CON_FOTOS = 'copia.ultimaConFotos';

/**
 * Tamaño máximo del archivo de copia, al escribirlo y al leerlo. Una copia sin fotos ocupa muy
 * poco (unos pocos MB tras años de uso). Con fotos, cada una pesa en el archivo un tercio más
 * que en el dispositivo: caben unas 500 fotos de 300 kB. Si no caben, no se entrega un archivo
 * que luego no se podría restaurar: `exportarCopia` devuelve `demasiado-grande`.
 */
export const TAMANO_MAXIMO_DE_COPIA_BYTES = 200 * 1024 * 1024;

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
export const FILAS_MAXIMAS = {
  comidasRegistradas: 100_000,
  agua: 200_000,
  cambiosDeDieta: 50_000,
  planesDeDieta: 2000,
  alimentosPropios: 20_000,
  pruebasDeNivel: 1000,
  semanasDeEntreno: 5000,
  sesionesHechas: 50_000,
  chequeos: 40_000,
  pesajes: 100_000,
  medidas: 40_000,
  revisiones: 10_000,
  vidaReal: 20_000,
  fotos: 5000,
  saludDias: 40_000,
  mensajesDeIA: 200_000,
  revisionesDeIA: 10_000,
} as const;

type Contexto = { addIssue: (problema: { code: 'custom'; path: string[]; message: string }) => void };

function comprobarSinRepetidos(ctx: Contexto, lista: string, valores: readonly unknown[]): void {
  const r = repetido(valores);
  if (r !== undefined) ctx.addIssue({ code: 'custom', path: [lista], message: `Valor repetido: ${String(r)}` });
}

/* --- Versión 2 --- */

const camposDeDatosV2 = esquemaDatosV1.extend({
  comidasRegistradas: z.array(esquemaFilaComidaRegistrada).max(FILAS_MAXIMAS.comidasRegistradas),
  agua: z.array(esquemaFilaAgua).max(FILAS_MAXIMAS.agua),
  cambiosDeDieta: z.array(esquemaFilaCambioDeDieta).max(FILAS_MAXIMAS.cambiosDeDieta),
});

// Dos filas con el mismo identificador se pisarían al restaurar y se perdería una sin avisar.
// Y una comida del plan no puede tener dos registros el mismo día.
function comprobarDatosV2(d: z.infer<typeof camposDeDatosV2>, ctx: Contexto): void {
  comprobarSinRepetidos(ctx, 'ajustes', d.ajustes.map((a) => a.clave));
  comprobarSinRepetidos(ctx, 'borradores', d.borradores.map((b) => b.id));
  comprobarSinRepetidos(ctx, 'comidasRegistradas', d.comidasRegistradas.map((c) => c.id));
  comprobarSinRepetidos(ctx, 'agua', d.agua.map((a) => a.id));
  comprobarSinRepetidos(ctx, 'cambiosDeDieta', d.cambiosDeDieta.map((c) => c.id));
  comprobarSinRepetidos(
    ctx,
    'comidasRegistradas',
    d.comidasRegistradas.filter((c) => c.comida !== null).map((c) => `${c.fecha} comida ${String(c.comida)}`),
  );
}

export const esquemaCopiaV2 = z.object({
  formato: z.literal(FORMATO_COPIA),
  version: z.literal(2),
  creada: esquemaCreada,
  datos: camposDeDatosV2.superRefine(comprobarDatosV2),
});

/* --- Versión 3 --- */

/** Una imagen dentro del archivo: texto base64. Al leer la copia se convierte en bytes y se comprueba. */
function imagenEnBase64(bytesMaximos: number) {
  return z
    .string()
    .max(Math.ceil(bytesMaximos / 3) * 4)
    .regex(/^[A-Za-z0-9+/]*={0,2}$/, 'La imagen no está en base64');
}

const esquemaFotoEnElArchivo = esquemaFilaFoto.omit({ miniatura: true }).extend({
  imagen: imagenEnBase64(BYTES_MAXIMOS_POR_FOTO),
  miniatura: imagenEnBase64(BYTES_MAXIMOS_POR_MINIATURA).optional(),
});

/** Una foto dentro de una copia ya leída: la ficha y los bytes de la imagen. */
export type FotoEnCopia = Omit<FilaFoto, 'miniatura'> & { imagen: ArrayBuffer; miniatura?: ArrayBuffer };

const esquemaFotoEnCopia = esquemaFotoEnElArchivo.transform((foto, ctx): FotoEnCopia => {
  const problema = (message: string): never => {
    ctx.issues.push({ code: 'custom', message, input: foto.id });
    return z.NEVER;
  };
  const imagen = deBase64(foto.imagen);
  if (imagen === null) return problema('La imagen no se puede leer');
  // El formato y el tamaño de la ficha tienen que ser los de la imagen que viene de verdad.
  if (imagen.byteLength !== foto.bytes) return problema('El tamaño de la imagen no coincide con el de su ficha');
  if (tipoDeImagenDe(imagen) !== foto.tipo) return problema('La imagen no es del formato que dice su ficha');
  const { miniatura: miniaturaEnTexto, ...ficha } = foto;
  if (miniaturaEnTexto === undefined) return { ...ficha, imagen };
  const miniatura = deBase64(miniaturaEnTexto);
  if (miniatura === null || miniatura.byteLength === 0 || miniatura.byteLength > BYTES_MAXIMOS_POR_MINIATURA || tipoDeImagenDe(miniatura) === null) {
    return problema('La miniatura no es una imagen válida');
  }
  return { ...ficha, imagen, miniatura };
});

const camposDeDatosV3 = camposDeDatosV2.extend({
  planesDeDieta: z.array(esquemaFilaPlanDeDieta).max(FILAS_MAXIMAS.planesDeDieta),
  alimentosPropios: z.array(esquemaFilaAlimentoPropio).max(FILAS_MAXIMAS.alimentosPropios),
  pruebasDeNivel: z.array(esquemaFilaPruebaDeNivel).max(FILAS_MAXIMAS.pruebasDeNivel),
  semanasDeEntreno: z.array(esquemaFilaSemanaDeEntreno).max(FILAS_MAXIMAS.semanasDeEntreno),
  sesionesHechas: z.array(esquemaFilaSesionHecha).max(FILAS_MAXIMAS.sesionesHechas),
  /** La sesión a medias, si la había al hacer la copia. */
  sesionEnCurso: esquemaSesionEnCurso.nullable(),
  chequeos: z.array(esquemaChequeo).max(FILAS_MAXIMAS.chequeos),
  pesajes: z.array(esquemaFilaPesaje).max(FILAS_MAXIMAS.pesajes),
  medidas: z.array(esquemaMedidas).max(FILAS_MAXIMAS.medidas),
  revisiones: z.array(esquemaFilaRevision).max(FILAS_MAXIMAS.revisiones),
  vidaReal: z.array(esquemaFilaVidaReal).max(FILAS_MAXIMAS.vidaReal),
  /** `null`: la copia se hizo sin fotos (no es lo mismo que una lista vacía: «no había ninguna»). */
  fotos: z.array(esquemaFotoEnCopia).max(FILAS_MAXIMAS.fotos).nullable(),
  saludDias: z.array(esquemaFilaSaludDia).max(FILAS_MAXIMAS.saludDias),
  mensajesDeIA: z.array(esquemaFilaMensajeDeIA).max(FILAS_MAXIMAS.mensajesDeIA),
  /** Una fila por experto, otra para las notas y otra para las preguntas pendientes. */
  memoriaDeIA: z.array(esquemaFilaMemoriaDeIA).max(CLAVES_DE_MEMORIA.length),
  revisionesDeIA: z.array(esquemaFilaRevisionDeIA).max(FILAS_MAXIMAS.revisionesDeIA),
});

/** Además de lo de la versión 2: ninguna clave repetida en las tablas nuevas, ni dos filas que ocupen el mismo sitio. */
function comprobarDatosV3(d: z.infer<typeof camposDeDatosV3>, ctx: Contexto): void {
  comprobarDatosV2(d, ctx);
  comprobarSinRepetidos(ctx, 'planesDeDieta', d.planesDeDieta.map((p) => p.id));
  comprobarSinRepetidos(ctx, 'planesDeDieta', d.planesDeDieta.map((p) => `${p.inicio} semilla ${p.semilla}`));
  comprobarSinRepetidos(ctx, 'alimentosPropios', d.alimentosPropios.map((a) => a.id));
  comprobarSinRepetidos(ctx, 'alimentosPropios', d.alimentosPropios.flatMap((a) => (a.codigoDeBarras !== undefined ? [a.codigoDeBarras] : [])));
  comprobarSinRepetidos(ctx, 'pruebasDeNivel', d.pruebasDeNivel.map((p) => p.id));
  comprobarSinRepetidos(ctx, 'semanasDeEntreno', d.semanasDeEntreno.map((s) => s.fechaLunes));
  comprobarSinRepetidos(ctx, 'sesionesHechas', d.sesionesHechas.map((s) => s.id));
  comprobarSinRepetidos(ctx, 'chequeos', d.chequeos.map((c) => c.fecha));
  comprobarSinRepetidos(ctx, 'pesajes', d.pesajes.map((p) => p.id));
  comprobarSinRepetidos(ctx, 'medidas', d.medidas.map((m) => m.fecha));
  comprobarSinRepetidos(ctx, 'revisiones', d.revisiones.map((r) => r.id));
  comprobarSinRepetidos(ctx, 'revisiones', d.revisiones.map((r) => `${r.experto} ${r.tipo} ${r.desde}`));
  comprobarSinRepetidos(ctx, 'vidaReal', d.vidaReal.map((v) => v.id));
  comprobarSinRepetidos(ctx, 'fotos', (d.fotos ?? []).map((f) => f.id));
  comprobarSinRepetidos(ctx, 'saludDias', d.saludDias.map((s) => s.fecha));
  comprobarSinRepetidos(ctx, 'mensajesDeIA', d.mensajesDeIA.map((m) => m.id));
  comprobarSinRepetidos(ctx, 'memoriaDeIA', d.memoriaDeIA.map((m) => m.clave));
  comprobarSinRepetidos(ctx, 'revisionesDeIA', d.revisionesDeIA.map((r) => r.clave));
}

export const esquemaCopia = z.object({
  formato: z.literal(FORMATO_COPIA),
  version: z.literal(VERSION_COPIA),
  creada: esquemaCreada,
  datos: camposDeDatosV3.superRefine(comprobarDatosV3),
});

export type CopiaV1 = z.infer<typeof esquemaCopiaV1>;
export type CopiaV2 = z.infer<typeof esquemaCopiaV2>;
/** Una copia en memoria, siempre en la forma de la versión actual. Las imágenes de las fotos van como bytes. */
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

/** Un secreto nunca viaja en un archivo: si una copia trae alguno (editada a mano), se ignora. */
function sinSecretos(ajustes: readonly FilaAjuste[]): FilaAjuste[] {
  return ajustes.filter((a) => !esAjusteSecreto(a.clave));
}

/**
 * Convierte una copia de la versión 2 a la forma actual. No cambia nada de lo que traía: solo
 * añade las tablas nuevas, vacías, y marca que no trae fotos.
 */
export function copiaV2AActual(v2: CopiaV2): Copia {
  return {
    formato: FORMATO_COPIA,
    version: VERSION_COPIA,
    creada: v2.creada,
    datos: {
      ...v2.datos,
      ajustes: sinSecretos(v2.datos.ajustes),
      planesDeDieta: [],
      alimentosPropios: [],
      pruebasDeNivel: [],
      semanasDeEntreno: [],
      sesionesHechas: [],
      sesionEnCurso: null,
      chequeos: [],
      pesajes: [],
      medidas: [],
      revisiones: [],
      vidaReal: [],
      fotos: null,
      saludDias: [],
      mensajesDeIA: [],
      memoriaDeIA: [],
      revisionesDeIA: [],
    },
  };
}

/** Convierte una copia de la versión 1 a la forma actual, con todo lo que esa versión no tenía vacío. */
export function copiaV1AActual(v1: CopiaV1): Copia {
  return copiaV2AActual({ ...v1, version: 2, datos: { ...v1.datos, comidasRegistradas: [], agua: [], cambiosDeDieta: [] } });
}

/**
 * La sesión a medias que entra en la copia. Es un estado de paso: si lo guardado no tiene la
 * forma esperada se deja fuera, en vez de escribir una copia que luego no se podría restaurar.
 */
function sesionEnCursoValida(fila: unknown): Copia['datos']['sesionEnCurso'] {
  if (fila === undefined) return null;
  const comprobada = esquemaSesionEnCurso.safeParse(fila);
  return comprobada.success ? comprobada.data : null;
}

export interface OpcionesDeCopia {
  /**
   * Incluir las fotos de progreso. Por defecto no: una copia con fotos puede ocupar cientos de
   * megas y tarda en guardarse. Sin ellas, la copia lleva `fotos: null`.
   */
  fotos?: boolean;
  /** Tope de tamaño del archivo, en bytes. Por defecto, `TAMANO_MAXIMO_DE_COPIA_BYTES`; no se puede subir de ahí. */
  bytesMaximos?: number;
}

/**
 * Lee toda la base y la convierte en una copia. Se lee en una sola transacción para que todo sea
 * del mismo instante. Los ajustes secretos no entran nunca.
 */
export async function crearCopia(base: BaseTandem, ahora: Date, opciones: OpcionesDeCopia = {}): Promise<Copia> {
  const conFotos = opciones.fotos === true;
  return base.transaction('r', base.tables, async (): Promise<Copia> => {
    const [filaPerfil, ajustes, borradores, comidasRegistradas, agua, cambiosDeDieta] = await Promise.all([
      base.perfil.get('yo'),
      base.ajustes.toArray(),
      base.borradores.toArray(),
      base.comidasRegistradas.toArray(),
      base.agua.toArray(),
      base.cambiosDeDieta.toArray(),
    ]);
    const [planesDeDieta, alimentosPropios, pruebasDeNivel, semanasDeEntreno, sesionesHechas, sesionesEnCurso, chequeos] = await Promise.all([
      base.planesDeDieta.toArray(),
      base.alimentosPropios.toArray(),
      base.pruebasDeNivel.toArray(),
      base.semanasDeEntreno.toArray(),
      base.sesionesHechas.toArray(),
      base.sesionEnCurso.toArray(),
      base.chequeos.toArray(),
    ]);
    const [pesajes, medidas, revisiones, vidaReal, saludDias, mensajesDeIA, memoriaDeIA, revisionesDeIA] = await Promise.all([
      base.pesajes.toArray(),
      base.medidas.toArray(),
      base.revisiones.toArray(),
      base.vidaReal.toArray(),
      base.saludDias.toArray(),
      base.mensajesDeIA.toArray(),
      base.memoriaDeIA.toArray(),
      base.revisionesDeIA.toArray(),
    ]);
    let fotos: FotoEnCopia[] | null = null;
    if (conFotos) {
      const [fichas, imagenes] = await Promise.all([base.fotos.toArray(), base.imagenesDeFoto.toArray()]);
      const imagenDe = new Map(imagenes.map((i) => [i.fotoId, i.imagen]));
      fotos = [];
      for (const ficha of fichas) {
        const imagen = imagenDe.get(ficha.id);
        // Una ficha sin imagen no se puede restaurar como foto: se deja fuera en vez de bloquear toda la copia.
        if (imagen !== undefined) fotos.push({ ...ficha, imagen });
      }
    }
    return {
      formato: FORMATO_COPIA,
      version: VERSION_COPIA,
      creada: ahora.toISOString(),
      datos: {
        perfil: filaPerfil ? { perfil: filaPerfil.perfil, actualizado: filaPerfil.actualizado } : null,
        ajustes: sinSecretos(ajustes),
        borradores,
        comidasRegistradas,
        agua,
        cambiosDeDieta,
        planesDeDieta,
        alimentosPropios,
        pruebasDeNivel,
        semanasDeEntreno,
        sesionesHechas,
        sesionEnCurso: sesionEnCursoValida(sesionesEnCurso[0]),
        chequeos,
        pesajes,
        medidas,
        revisiones,
        vidaReal,
        fotos,
        saludDias,
        mensajesDeIA,
        memoriaDeIA,
        revisionesDeIA,
      },
    };
  });
}

/** El texto del archivo. Las imágenes de las fotos, si van, se escriben en base64. */
export function serializarCopia(copia: Copia): string {
  const fotos =
    copia.datos.fotos === null
      ? null
      : copia.datos.fotos.map(({ imagen, miniatura, ...ficha }) => ({
          ...ficha,
          imagen: aBase64(imagen),
          ...(miniatura !== undefined ? { miniatura: aBase64(miniatura) } : {}),
        }));
  return JSON.stringify({ ...copia, datos: { ...copia.datos, ajustes: sinSecretos(copia.datos.ajustes), fotos } }, null, 2);
}

/** Nombre del archivo que se guarda en Archivos, con la fecha del día. */
export function nombreDeArchivo(hoy: string, opciones: OpcionesDeCopia = {}): string {
  return opciones.fotos === true ? `tandem-${hoy}-con-fotos.copia.json` : `tandem-${hoy}.copia.json`;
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
  if (version === 2) {
    const v2 = esquemaCopiaV2.safeParse(bruto);
    if (!v2.success) return { ok: false, motivo: 'datos-no-validos' };
    return { ok: true, copia: copiaV2AActual(v2.data), versionDelArchivo: 2 };
  }
  if (version !== VERSION_COPIA) {
    // Solo una versión posterior a la de esta app es «más nueva»; cualquier otra cosa no es una copia que se pueda leer.
    const esPosterior = typeof version === 'number' && version > VERSION_COPIA;
    return { ok: false, motivo: esPosterior ? 'version-no-compatible' : 'no-es-una-copia' };
  }
  const resultado = esquemaCopia.safeParse(bruto);
  if (!resultado.success) return { ok: false, motivo: 'datos-no-validos' };
  const copia = resultado.data;
  return { ok: true, copia: { ...copia, datos: { ...copia.datos, ajustes: sinSecretos(copia.datos.ajustes) } }, versionDelArchivo: VERSION_COPIA };
}

/**
 * Sustituye el contenido de la base por el de la copia, en una sola transacción: si algo falla,
 * IndexedDB deshace también el vaciado y la base queda como estaba.
 *
 * Lo que la copia no trae nunca, no se toca en el dispositivo: los ajustes secretos (las claves
 * de la IA siguen donde estaban) y, si la copia se hizo sin fotos (`fotos: null`), las fotos y la
 * fecha de la última copia con fotos. El gasto de la IA tampoco baja: de cada mes se queda el
 * contador `ia.gasto.AAAA-MM` que el dispositivo ya tenía y de la copia solo entran los meses que
 * el dispositivo no tiene. Todo lo demás se sustituye, también las conversaciones y la memoria de
 * los expertos: restaurar una copia antigua deja vacías las tablas que esa copia no tenía.
 */
export async function restaurarCopia(base: BaseTandem, copia: Copia): Promise<void> {
  const d = copia.datos;
  const conFotos = d.fotos !== null;
  await base.transaction('rw', base.tables, async () => {
    // El gasto de la IA que ya conoce el dispositivo, por mes: eso no se pisa.
    const clavesDeAjustes = (await base.ajustes.toCollection().primaryKeys()) as string[];
    const contadoresDelDispositivo = new Set(clavesDeAjustes.filter(esContadorDeGastoDeIA));
    const seQueda = (clave: string): boolean =>
      esAjusteSecreto(clave) || contadoresDelDispositivo.has(clave) || (!conFotos && clave === AJUSTE_ULTIMA_COPIA_CON_FOTOS);

    const seConservan: readonly string[] = conFotos ? [] : [base.fotos.name, base.imagenesDeFoto.name];
    await Promise.all(
      base.tables.map((tabla) => {
        if (tabla.name === base.ajustes.name) return base.ajustes.filter((a) => !seQueda(a.clave)).delete();
        if (seConservan.includes(tabla.name)) return undefined;
        return tabla.clear();
      }),
    );
    if (d.perfil) await base.perfil.put({ id: 'yo', ...d.perfil });
    await base.ajustes.bulkPut(d.ajustes.filter((a) => !seQueda(a.clave)));
    await base.borradores.bulkPut(d.borradores);
    // Con su identificador: así se conserva el orden de los cambios del menú, del que depende reconstruirlo.
    await base.comidasRegistradas.bulkPut(d.comidasRegistradas);
    await base.agua.bulkPut(d.agua);
    await base.cambiosDeDieta.bulkPut(d.cambiosDeDieta);
    await base.planesDeDieta.bulkPut(d.planesDeDieta);
    await base.alimentosPropios.bulkPut(d.alimentosPropios);
    await base.pruebasDeNivel.bulkPut(d.pruebasDeNivel);
    await base.semanasDeEntreno.bulkPut(d.semanasDeEntreno);
    await base.sesionesHechas.bulkPut(d.sesionesHechas);
    if (d.sesionEnCurso) await base.sesionEnCurso.put(d.sesionEnCurso);
    await base.chequeos.bulkPut(d.chequeos);
    await base.pesajes.bulkPut(d.pesajes);
    await base.medidas.bulkPut(d.medidas);
    await base.revisiones.bulkPut(d.revisiones);
    await base.vidaReal.bulkPut(d.vidaReal);
    await base.saludDias.bulkPut(d.saludDias);
    // Con su identificador: da el orden de cada conversación.
    await base.mensajesDeIA.bulkPut(d.mensajesDeIA);
    await base.memoriaDeIA.bulkPut(d.memoriaDeIA);
    await base.revisionesDeIA.bulkPut(d.revisionesDeIA);
    if (d.fotos !== null) {
      await base.fotos.bulkPut(d.fotos.map(({ imagen: _imagen, ...ficha }) => ficha));
      await base.imagenesDeFoto.bulkPut(d.fotos.map((f) => ({ fotoId: f.id, imagen: f.imagen })));
    }
  });
}

export type ResultadoDeGuardado = 'guardada' | 'cancelada';

/**
 * Resultado de exportar. En los dos casos nuevos no se entrega ningún archivo ni se anota ninguna
 * copia:
 * - `demasiado-grande` (solo puede darse con fotos): el archivo pasaría del tamaño que la app
 *   sabe volver a leer.
 * - `copia-no-valida`: algo guardado en el dispositivo no tiene la forma esperada y la copia no
 *   se podría restaurar. No debería ocurrir (todo se valida al guardarlo); si ocurre es un fallo
 *   de la app y hay que avisar al usuario de que hoy NO tiene copia nueva.
 */
export type ResultadoDeExportacion = ResultadoDeGuardado | 'demasiado-grande' | 'copia-no-valida';

/** Función que entrega el archivo al usuario (hoja de compartir o descarga). Se inyecta para poder probarla. */
export type GuardarArchivo = (texto: string, nombre: string) => Promise<ResultadoDeGuardado>;

/** ¿Ocupará el texto, ya en el archivo (UTF-8), más bytes que el tope? */
function pasaDe(texto: string, bytesMaximos: number): boolean {
  // Cada carácter ocupa entre 1 y 3 bytes: solo se cuenta de verdad si podría pasarse del tope.
  if (texto.length * 3 <= bytesMaximos) return false;
  if (texto.length > bytesMaximos) return true;
  return new Blob([texto]).size > bytesMaximos;
}

/**
 * ¿Sabría esta app leer el archivo que saldría de esta copia? Se comprueba todo menos las
 * imágenes de las fotos (ya se comprobaron una a una al guardarlas, y volver a leer cientos de
 * megas duplicaría la memoria que hace falta para exportar).
 */
export function seSabriaRestaurar(copia: Copia): boolean {
  const sinImagenes: Copia = { ...copia, datos: { ...copia.datos, fotos: copia.datos.fotos === null ? null : [] } };
  return leerCopia(serializarCopia(sinImagenes)).ok;
}

/**
 * Crea la copia, la entrega y, solo si el usuario la ha guardado, anota la fecha.
 * `hoy` es la fecha local del dispositivo en formato AAAA-MM-DD.
 */
export async function exportarCopia(
  base: BaseTandem,
  ahora: Date,
  hoy: string,
  guardar: GuardarArchivo,
  opciones: OpcionesDeCopia = {},
): Promise<ResultadoDeExportacion> {
  const copia = await crearCopia(base, ahora, opciones);
  if (!seSabriaRestaurar(copia)) return 'copia-no-valida';
  const texto = serializarCopia(copia);
  if (pasaDe(texto, Math.min(opciones.bytesMaximos ?? TAMANO_MAXIMO_DE_COPIA_BYTES, TAMANO_MAXIMO_DE_COPIA_BYTES))) return 'demasiado-grande';
  const resultado = await guardar(texto, nombreDeArchivo(hoy, opciones));
  if (resultado === 'guardada') {
    await base.ajustes.put({ clave: AJUSTE_ULTIMA_COPIA, valor: hoy });
    if (copia.datos.fotos !== null) await base.ajustes.put({ clave: AJUSTE_ULTIMA_COPIA_CON_FOTOS, valor: hoy });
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
    if (lectura.copia.datos.fotos !== null) await base.ajustes.put({ clave: AJUSTE_ULTIMA_COPIA_CON_FOTOS, valor: fechaDeLaCopia });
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
