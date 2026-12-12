/**
 * Base de datos local (IndexedDB con Dexie). Todo lo del propietario vive aquí,
 * en su dispositivo. Cada cambio de esquema lleva una versión nueva con su migración.
 * El modelo completo está en docs/datos.md.
 */
import Dexie, { type EntityTable, type Table } from 'dexie';
import type { Perfil } from './perfil';
// Solo tipos: `import type` se borra al compilar, así que Zod no entra en el arranque de la app.
import type { FilaAlimentoPropio, FilaPlanDeDieta } from './dieta/esquemas';
import type { FilaChequeo, FilaPruebaDeNivel, FilaSemanaDeEntreno, FilaSesionEnCurso, FilaSesionHecha } from './entreno/esquemas';
import type { FilaMemoriaDeIA, FilaMensajeDeIA, FilaRevisionDeIA } from './ia/esquemas';
import type { FilaFoto, FilaImagenDeFoto, FilaMedidas, FilaPesaje, FilaRevision } from './progreso/esquemas';
import type { FilaAgua, FilaCambioDeDieta, FilaComidaRegistrada } from './registro/esquemas';
import type { FilaSaludDia } from './salud/esquemas';
import type { FilaVidaReal } from './vidaReal/esquemas';

export type { FilaAgua, FilaCambioDeDieta, FilaComidaRegistrada };

export interface FilaPerfil {
  /** Solo hay un perfil: el del propietario. */
  id: 'yo';
  perfil: Perfil;
  /** Fecha y hora del último cambio, en ISO 8601. */
  actualizado: string;
}

export interface FilaAjuste {
  clave: string;
  valor: string | number | boolean;
}

/**
 * Los ajustes cuya clave empieza así son secretos (las claves de la IA): la copia de seguridad
 * nunca los exporta y restaurar una copia no los toca. El mismo prefijo que usa src/ia/ajustes.ts
 * (lo comprueba ia/encajeConIA.test.ts).
 */
export const PREFIJO_SECRETO = 'secreto.';

export function esAjusteSecreto(clave: string): boolean {
  return clave.startsWith(PREFIJO_SECRETO);
}

/**
 * Los ajustes cuya clave empieza así son los contadores de gasto de la IA de cada mes
 * (`ia.gasto.AAAA-MM`; los escribe src/ia/gasto.ts con `AJUSTE.gastoDelMes`). Entran en la copia,
 * pero restaurar una copia nunca pisa el contador que ya tenga el dispositivo: si lo bajara, el
 * tope mensual que fijó el usuario dejaría de proteger. Es el único registro del gasto: no hay
 * tabla con un apunte por llamada. El mismo prefijo que usa src/ia/ajustes.ts (lo comprueba
 * ia/encajeConIA.test.ts).
 */
export const PREFIJO_DE_GASTO_DE_IA = 'ia.gasto.';

export function esContadorDeGastoDeIA(clave: string): boolean {
  return clave.startsWith(PREFIJO_DE_GASTO_DE_IA);
}

/** Respuestas a medio rellenar, para retomar el cuestionario donde se dejó. */
export interface FilaBorrador {
  id: string;
  datos: Record<string, unknown>;
  actualizado: string;
}

export class BaseTandem extends Dexie {
  perfil!: EntityTable<FilaPerfil, 'id'>;
  ajustes!: EntityTable<FilaAjuste, 'clave'>;
  borradores!: EntityTable<FilaBorrador, 'id'>;
  /** Versión 2. Lo comido en cada comida del día (una fila por comida del plan, más los extras). */
  comidasRegistradas!: EntityTable<FilaComidaRegistrada, 'id'>;
  /** Versión 2. Cada vaso o botella de agua, con su hora. */
  agua!: EntityTable<FilaAgua, 'id'>;
  /** Versión 2. Cambios hechos al menú del plan (alimento o comida sustituidos), en el orden en que se hicieron. */
  cambiosDeDieta!: EntityTable<FilaCambioDeDieta, 'id'>;

  /* --- Versión 3 --- */
  /** Planes mensuales de dieta tal como se generaron. El vigente es el que cubre el día de hoy. */
  planesDeDieta!: EntityTable<FilaPlanDeDieta, 'id'>;
  /** Alimentos que no están en la base incluida: del escáner, de la foto del plato o escritos a mano. */
  alimentosPropios!: EntityTable<FilaAlimentoPropio, 'id'>;
  /** Pruebas de nivel, con la valoración del motor. La vigente es la última. */
  pruebasDeNivel!: EntityTable<FilaPruebaDeNivel, 'id'>;
  /** Plan de entrenamiento: una fila por semana, con clave en su lunes. */
  semanasDeEntreno!: Table<FilaSemanaDeEntreno, string>;
  /** Sesiones de entrenamiento hechas, con sus series. */
  sesionesHechas!: EntityTable<FilaSesionHecha, 'id'>;
  /** La sesión a medias (una sola fila), para poder seguirla si la app se cierra. */
  sesionEnCurso!: EntityTable<FilaSesionEnCurso, 'id'>;
  /** Chequeo de recuperación: uno por día. */
  chequeos!: Table<FilaChequeo, string>;
  /** Pesajes apuntados a mano. */
  pesajes!: EntityTable<FilaPesaje, 'id'>;
  /** Medidas corporales: un juego por día. */
  medidas!: Table<FilaMedidas, string>;
  /** Fichas de las fotos de progreso (sin la imagen). */
  fotos!: EntityTable<FilaFoto, 'id'>;
  /** La imagen de cada foto, aparte para no cargarlas todas al listar. */
  imagenesDeFoto!: Table<FilaImagenDeFoto, number>;
  /** Revisiones semanales y mensuales respondidas. */
  revisiones!: EntityTable<FilaRevision, 'id'>;
  /** Días saltados, viajes y enfermedades: de cuándo a cuándo no se sigue el plan tal cual. */
  vidaReal!: EntityTable<FilaVidaReal, 'id'>;
  /** Lo importado de Salud con los Atajos: un día por fila. */
  saludDias!: Table<FilaSaludDia, string>;
  /** Conversaciones con los expertos: un mensaje por fila. Se leen y escriben con `crearAlmacenDeIA` (ia/almacen.ts). */
  mensajesDeIA!: EntityTable<FilaMensajeDeIA, 'id'>;
  /** Memoria de los expertos: el resumen de cada conversación, el cuaderno de notas y las preguntas pendientes. */
  memoriaDeIA!: Table<FilaMemoriaDeIA, string>;
  /** Revisiones semanales y mensuales ya comentadas por el experto, para no volver a pedirlas. */
  revisionesDeIA!: Table<FilaRevisionDeIA, string>;

  constructor(nombre = 'tandem') {
    super(nombre);
    // Versión 1: NO SE TOCA NUNCA. Es la que tiene el propietario en su iPhone; Dexie la necesita
    // tal cual para saber de dónde parte la migración.
    this.version(1).stores({
      perfil: 'id',
      ajustes: 'clave',
      borradores: 'id',
    });
    // Versión 2 (registro diario): NO SE TOCA. No llegó a publicarse, pero existe en los
    // navegadores donde se ha probado. Solo añadía tablas a la 1.
    this.version(2).stores({
      perfil: 'id',
      ajustes: 'clave',
      borradores: 'id',
      // Consultas: un día (`fecha`), una semana o un mes (`fecha` entre dos días) y la fila de una
      // comida concreta del plan (`[fecha+comida]`). Los extras llevan `comida: null`, que IndexedDB
      // no indexa: se encuentran por `fecha`.
      comidasRegistradas: '++id, fecha, [fecha+comida]',
      agua: '++id, fecha',
      // `planInicio` identifica el bloque de cuatro semanas: sirve para descartar de una vez los
      // cambios de un plan que ya no se usa.
      cambiosDeDieta: '++id, fecha, planInicio',
    });
    // Versión 3: todo lo que queda por construir, de una vez. Solo añade tablas: las seis
    // anteriores se repiten igual, sin cambiar claves ni índices, y no hay función de migración.
    // Dexie crea las tablas nuevas vacías y no lee ni reescribe las antiguas, tanto si la base
    // viene de la versión 1 (el iPhone del propietario) como de la 2.
    this.version(3).stores({
      perfil: 'id',
      ajustes: 'clave',
      borradores: 'id',
      comidasRegistradas: '++id, fecha, [fecha+comida]',
      agua: '++id, fecha',
      cambiosDeDieta: '++id, fecha, planInicio',
      // Dieta. `inicio`: el plan que cubre un día (inicio entre hoy − 27 y hoy).
      planesDeDieta: '++id, inicio',
      // `&codigoDeBarras`: un producto escaneado, una sola fila (los que no tienen código no entran en el índice).
      alimentosPropios: '++id, &codigoDeBarras, origen',
      // Entrenamiento.
      pruebasDeNivel: '++id, fecha',
      semanasDeEntreno: 'fechaLunes',
      sesionesHechas: '++id, fecha',
      sesionEnCurso: 'id',
      chequeos: 'fecha',
      // Progreso.
      pesajes: '++id, fecha',
      medidas: 'fecha',
      fotos: '++id, fecha',
      imagenesDeFoto: 'fotoId',
      // `[experto+desde]`: la revisión de un experto para un periodo (no se responde dos veces).
      revisiones: '++id, fecha, [experto+desde]',
      // Vida real: pocas filas; `desde` para leerlas en orden.
      vidaReal: '++id, desde',
      // Salud: la clave es el día, así que importar dos veces el mismo día no duplica.
      saludDias: 'fecha',
      // IA. `experto`: los mensajes de un experto salen ya en orden (por `id`). La memoria tiene una
      // fila por experto, otra para las notas y otra para las preguntas pendientes. Las revisiones
      // comentadas, una por clave (`experto:tipo:desde`). El gasto no tiene tabla: va en los
      // ajustes `ia.gasto.AAAA-MM`.
      mensajesDeIA: '++id, experto',
      memoriaDeIA: 'clave',
      revisionesDeIA: 'clave',
    });
  }
}

/** Versión actual del esquema de la base. */
export const VERSION_DE_LA_BASE = 3;

export const bd = new BaseTandem();

export async function leerPerfil(base: BaseTandem = bd): Promise<Perfil | null> {
  const fila = await base.perfil.get('yo');
  return fila?.perfil ?? null;
}

export async function guardarPerfil(perfil: Perfil, ahora: Date, base: BaseTandem = bd): Promise<void> {
  await base.perfil.put({ id: 'yo', perfil, actualizado: ahora.toISOString() });
}

export async function leerAjuste(clave: string, base: BaseTandem = bd): Promise<FilaAjuste['valor'] | undefined> {
  return (await base.ajustes.get(clave))?.valor;
}

export async function guardarAjuste(clave: string, valor: FilaAjuste['valor'], base: BaseTandem = bd): Promise<void> {
  await base.ajustes.put({ clave, valor });
}

/**
 * Pide al sistema que no borre los datos si falta espacio. iOS puede no concederlo:
 * por eso la copia de seguridad sigue siendo la protección real.
 */
export async function pedirAlmacenamientoPersistente(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}
