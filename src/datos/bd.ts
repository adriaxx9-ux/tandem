/**
 * Base de datos local (IndexedDB con Dexie). Todo lo del propietario vive aquí,
 * en su dispositivo. Cada cambio de esquema lleva una versión nueva con su migración.
 */
import Dexie, { type EntityTable } from 'dexie';
import type { Perfil } from './perfil';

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

  constructor(nombre = 'tandem') {
    super(nombre);
    this.version(1).stores({
      perfil: 'id',
      ajustes: 'clave',
      borradores: 'id',
    });
  }
}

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
