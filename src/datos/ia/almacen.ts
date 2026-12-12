/**
 * La memoria de los expertos guardada en la base del dispositivo: implementa `AlmacenDeIA`
 * (src/ia/expertos/memoria.ts) sobre las tablas `mensajesDeIA`, `memoriaDeIA` y `revisionesDeIA`.
 *
 * - Conversación: un mensaje por fila, en el orden de su identificador; el resumen y cuántos
 *   mensajes recoge van en la fila del experto en `memoriaDeIA`. La capa de IA entrega siempre la
 *   conversación entera, pero aquí solo se escribe lo que ha cambiado: lo normal (dos mensajes
 *   nuevos y, si se pasa del máximo, los dos más antiguos fuera) son cuatro escrituras, no doscientas.
 * - Notas del cuaderno común y preguntas pendientes: una fila cada una en `memoriaDeIA`.
 * - Revisiones comentadas: una fila por clave en `revisionesDeIA`.
 *
 * Antes de guardar, todo se valida dos veces: con los esquemas de src/ia/expertos/memoria.ts (lo
 * que significa cada cosa) y con los de `esquemas.ts` (los mismos que usa la copia de seguridad: así
 * todo lo guardado se puede exportar y restaurar). Al leer se valida otra vez con los de src/ia/.
 * Si algo no pasa, se lanza `ErrorDeAlmacenDeIA` y no se cambia nada: ni se guarda a medias ni se
 * descarta en silencio lo que ya había.
 *
 * Cada operación es una sola transacción. Las lecturas devuelven objetos nuevos: modificarlos no
 * cambia lo guardado. Ninguna función lee el reloj: las fechas vienen dentro de lo que se guarda.
 *
 * Importa Zod y src/ia/expertos/memoria.ts: lo carga la capa de IA con `import()`, nunca el
 * arranque de la app.
 */
import { z } from 'zod';
import {
  esquemaDeConversacion,
  esquemaDeNota,
  esquemaDePendiente,
  esquemaDeRevisionGuardada,
  type AlmacenDeIA,
  type Conversacion,
  type MensajeGuardado,
} from '../../ia/expertos/memoria';
import { bd, type BaseTandem } from '../bd';
import { detalleDe } from '../comun';
import {
  CLAVE_DE_NOTAS,
  CLAVE_DE_PENDIENTES,
  esquemaFilaMemoriaDeIA,
  esquemaFilaRevisionDeIA,
  esquemaMensajeDeIA,
  type FilaMensajeDeIA,
  type MensajeDeIA,
} from './esquemas';

type Experto = Conversacion['experto'];

/** Qué se estaba leyendo o guardando cuando algo no pasó la validación. */
export type ParteDeLaMemoria = 'conversacion' | 'notas' | 'pendientes' | 'revision';

/**
 * Lo que se quería guardar, o lo que había guardado, no tiene la forma esperada. No debería
 * ocurrir: la capa de IA limpia lo que guarda y la copia de seguridad valida lo que restaura.
 * Si ocurre al leer, lo guardado sigue ahí sin tocar (la pantalla puede ofrecer borrarlo).
 */
export class ErrorDeAlmacenDeIA extends Error {
  readonly motivo = 'datos-no-validos';
  readonly parte: ParteDeLaMemoria;
  readonly al: 'leer' | 'guardar';

  constructor(parte: ParteDeLaMemoria, al: 'leer' | 'guardar', detalle: string) {
    // El detalle es el de Zod (dónde y qué regla), sin el contenido de los mensajes.
    super(`Memoria de la IA: ${parte} no válida al ${al} (${detalle})`);
    this.name = 'ErrorDeAlmacenDeIA';
    this.parte = parte;
    this.al = al;
  }
}

function validar<T>(esquema: z.ZodType<T>, valor: unknown, parte: ParteDeLaMemoria, al: 'leer' | 'guardar'): T {
  const resultado = esquema.safeParse(valor);
  if (!resultado.success) throw new ErrorDeAlmacenDeIA(parte, al, detalleDe(resultado.error));
  return resultado.data;
}

const esquemaDeNotas = z.array(esquemaDeNota);
const esquemaDePendientes = z.array(esquemaDePendiente);

/* --- Conversación: qué filas hay que escribir --- */

/** Texto que identifica el contenido de un valor, con las claves de cada objeto en orden: lo mismo da siempre el mismo texto. */
function huella(valor: unknown): string {
  return JSON.stringify(valor, (_clave, v: unknown) =>
    v !== null && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : v,
  );
}

interface Escrituras {
  borrar: number[];
  cambiar: FilaMensajeDeIA[];
  anadir: MensajeDeIA[];
}

/**
 * Qué escribir para que los mensajes guardados de un experto (`viejas`, en orden) pasen a ser
 * `nuevos`, tocando las menos filas posibles.
 *
 * Se prueba cuántos de los mensajes más antiguos sobran (`d`, de ninguno a todos). Las filas que
 * quedan se emparejan en orden con los primeros mensajes nuevos y solo se reescriben las que
 * cambian, conservando su identificador; las que sobran al final se borran y los mensajes que
 * faltan se añaden detrás. Los añadidos reciben un identificador mayor que cualquiera de la tabla,
 * así que leer por identificador da exactamente `nuevos`, sea cual sea el `d` elegido: `d` solo
 * decide cuántas escrituras hacen falta.
 */
function escriturasPara(viejas: readonly FilaMensajeDeIA[], nuevos: readonly MensajeDeIA[]): Escrituras {
  // Cada contenido distinto recibe un número: comparar números es mucho más rápido que comparar textos largos.
  const numeros = new Map<string, number>();
  const numeroDe = (valor: unknown): number => {
    const texto = huella(valor);
    let numero = numeros.get(texto);
    if (numero === undefined) {
      numero = numeros.size;
      numeros.set(texto, numero);
    }
    return numero;
  };
  const antes = viejas.map(({ id: _id, ...mensaje }) => numeroDe(mensaje));
  const despues = nuevos.map(numeroDe);
  const n = antes.length;
  const m = despues.length;

  let mejorD = n;
  let menorCoste = Number.POSITIVE_INFINITY;
  for (let d = 0; d <= n; d++) {
    const comunes = Math.min(n - d, m);
    let distintas = 0;
    for (let i = 0; i < comunes; i++) if (antes[d + i] !== despues[i]) distintas++;
    // Borrar los `d` primeros y los que sobran al final, reescribir los distintos y añadir los que faltan.
    const coste = n - comunes + distintas + (m - comunes);
    if (coste < menorCoste) {
      menorCoste = coste;
      mejorD = d;
    }
  }

  const comunes = Math.min(n - mejorD, m);
  const cambiar: FilaMensajeDeIA[] = [];
  for (let i = 0; i < comunes; i++) {
    if (antes[mejorD + i] !== despues[i]) cambiar.push({ ...nuevos[i]!, id: viejas[mejorD + i]!.id });
  }
  return {
    borrar: [...viejas.slice(0, mejorD), ...viejas.slice(mejorD + comunes)].map((f) => f.id),
    cambiar,
    anadir: nuevos.slice(comunes),
  };
}

/** Los mensajes guardados de un experto, en orden. */
async function filasDe(base: BaseTandem, experto: Experto): Promise<FilaMensajeDeIA[]> {
  const filas = await base.mensajesDeIA.where('experto').equals(experto).toArray();
  return filas.sort((a, b) => a.id - b.id);
}

function mensajeDe(fila: FilaMensajeDeIA): MensajeGuardado {
  const { id: _id, experto: _experto, ...mensaje } = fila;
  return mensaje;
}

/* --- El almacén --- */

/**
 * El almacén de la memoria de los expertos sobre la base del dispositivo (por defecto, la de la app).
 * Lo construye la pantalla y lo pasa a la capa de IA en su entorno (`EntornoDeChat.almacen`).
 */
export function crearAlmacenDeIA(base: BaseTandem = bd): AlmacenDeIA {
  return {
    async leerConversacion(experto) {
      const [memoria, filas] = await base.transaction('r', [base.mensajesDeIA, base.memoriaDeIA], () =>
        Promise.all([base.memoriaDeIA.get(experto), filasDe(base, experto)]),
      );
      if (memoria === undefined && filas.length === 0) return undefined;
      // Sin fila de memoria (solo podría venir de un archivo de copia editado a mano) no se pierden
      // los mensajes: se leen sin resumen. Con una fila que no se entiende, se avisa.
      const { resumen, resumidos } = (memoria ?? { resumen: '', resumidos: 0 }) as { resumen?: unknown; resumidos?: unknown };
      return validar(esquemaDeConversacion, { experto, mensajes: filas.map(mensajeDe), resumen, resumidos }, 'conversacion', 'leer');
    },

    async guardarConversacion(entrada) {
      const conversacion = validar(esquemaDeConversacion, entrada, 'conversacion', 'guardar');
      const { experto } = conversacion;
      const nuevos = conversacion.mensajes.map((mensaje) => validar(esquemaMensajeDeIA, { experto, ...mensaje }, 'conversacion', 'guardar'));
      const memoria = validar(esquemaFilaMemoriaDeIA, { clave: experto, resumen: conversacion.resumen, resumidos: conversacion.resumidos }, 'conversacion', 'guardar');
      await base.transaction('rw', [base.mensajesDeIA, base.memoriaDeIA], async () => {
        const { borrar, cambiar, anadir } = escriturasPara(await filasDe(base, experto), nuevos);
        if (borrar.length > 0) await base.mensajesDeIA.bulkDelete(borrar);
        if (cambiar.length > 0) await base.mensajesDeIA.bulkPut(cambiar);
        // En este orden: cada uno recibe un identificador mayor que el anterior.
        if (anadir.length > 0) await base.mensajesDeIA.bulkAdd(anadir);
        await base.memoriaDeIA.put(memoria);
      });
    },

    async borrarConversacion(experto) {
      await base.transaction('rw', [base.mensajesDeIA, base.memoriaDeIA], async () => {
        await base.mensajesDeIA.where('experto').equals(experto).delete();
        await base.memoriaDeIA.delete(experto);
      });
    },

    async leerNotas() {
      const fila = await base.memoriaDeIA.get(CLAVE_DE_NOTAS);
      if (fila === undefined) return [];
      return validar(esquemaDeNotas, (fila as { notas?: unknown }).notas, 'notas', 'leer');
    },

    async guardarNotas(entrada) {
      const notas = validar(esquemaDeNotas, entrada, 'notas', 'guardar');
      await base.memoriaDeIA.put(validar(esquemaFilaMemoriaDeIA, { clave: CLAVE_DE_NOTAS, notas }, 'notas', 'guardar'));
    },

    async leerPendientes() {
      const fila = await base.memoriaDeIA.get(CLAVE_DE_PENDIENTES);
      if (fila === undefined) return [];
      return validar(esquemaDePendientes, (fila as { pendientes?: unknown }).pendientes, 'pendientes', 'leer');
    },

    async guardarPendientes(entrada) {
      const pendientes = validar(esquemaDePendientes, entrada, 'pendientes', 'guardar');
      await base.memoriaDeIA.put(validar(esquemaFilaMemoriaDeIA, { clave: CLAVE_DE_PENDIENTES, pendientes }, 'pendientes', 'guardar'));
    },

    async leerRevision(clave) {
      const fila = await base.revisionesDeIA.get(clave);
      if (fila === undefined) return undefined;
      const { clave: _clave, ...revision } = fila;
      return validar(esquemaDeRevisionGuardada, revision, 'revision', 'leer');
    },

    async guardarRevision(clave, entrada) {
      const revision = validar(esquemaDeRevisionGuardada, entrada, 'revision', 'guardar');
      await base.revisionesDeIA.put(validar(esquemaFilaRevisionDeIA, { ...revision, clave }, 'revision', 'guardar'));
    },
  };
}
