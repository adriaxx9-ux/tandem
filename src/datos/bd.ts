/**
 * Base de datos local (IndexedDB con Dexie). Todo lo del propietario vive aquí,
 * en su dispositivo. Cada cambio de esquema lleva una versión nueva con su migración.
 */
import Dexie, { type EntityTable } from 'dexie';
import type { Perfil } from './perfil';
// Solo tipos: `import type` se borra al compilar, así que Zod no entra en el arranque de la app.
import type { FilaAgua, FilaCambioDeDieta, FilaComidaRegistrada } from './registro/esquemas';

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

  constructor(nombre = 'tandem') {
    super(nombre);
    // Versión 1: NO SE TOCA NUNCA. Es la que tiene el propietario en su iPhone; Dexie la necesita
    // tal cual para saber de dónde parte la migración.
    this.version(1).stores({
      perfil: 'id',
      ajustes: 'clave',
      borradores: 'id',
    });
    // Versión 2 (Fase 2): solo añade tablas. Las de la versión 1 se repiten igual, sin cambiar
    // claves ni índices, y no hay función de migración: Dexie crea las tablas nuevas vacías y no
    // lee ni reescribe las antiguas. Diseño en docs/datos-registro.md.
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
  }
}

/** Versión actual del esquema de la base. */
export const VERSION_DE_LA_BASE = 2;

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
