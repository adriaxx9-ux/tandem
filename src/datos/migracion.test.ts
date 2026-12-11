/**
 * Migración de la base de la versión 1 (la que tiene hoy el propietario en su iPhone) a la 2.
 *
 * `BaseV1` es una copia literal del esquema publicado en la versión 1 (commit 08d08bd y
 * siguientes): así se crea una base exactamente como la del iPhone y luego se abre con la app actual.
 */
import 'fake-indexeddb/auto';
import Dexie, { type EntityTable } from 'dexie';
import { describe, expect, it } from 'vitest';
import { BaseTandem, VERSION_DE_LA_BASE, type FilaAjuste, type FilaBorrador, type FilaPerfil } from './bd';
import { crearCopia } from './copia';
import { PERFIL_DE_PRUEBA } from './perfilDePrueba';
import { leerPerfilComprobado } from './perfilGuardado';
import { registrarAgua } from './registro/agua';
import { leerComidasDelDia, registrarComida } from './registro/comidas';

/** El esquema de la versión 1, tal cual se publicó. No se toca. */
class BaseV1 extends Dexie {
  perfil!: EntityTable<FilaPerfil, 'id'>;
  ajustes!: EntityTable<FilaAjuste, 'clave'>;
  borradores!: EntityTable<FilaBorrador, 'id'>;

  constructor(nombre: string) {
    super(nombre);
    this.version(1).stores({
      perfil: 'id',
      ajustes: 'clave',
      borradores: 'id',
    });
  }
}

let contador = 0;
function nombreNuevo(): string {
  contador += 1;
  return `migracion-${contador}`;
}

const ACTUALIZADO = '2026-11-28T09:15:00.000Z';
const FILA_PERFIL: FilaPerfil = { id: 'yo', perfil: PERFIL_DE_PRUEBA, actualizado: ACTUALIZADO };
const AJUSTES: FilaAjuste[] = [
  { clave: 'agua.objetivoMl', valor: 2500 },
  { clave: 'copia.ultima', valor: '2026-11-28' },
  { clave: 'sonido', valor: false },
  { clave: 'tema', valor: 'oscuro' },
];
const BORRADORES: FilaBorrador[] = [
  { id: 'cuestionario', datos: { paso: 7, respuestas: { pesoKg: 80, alergias: ['kiwi'] } }, actualizado: ACTUALIZADO },
  { id: 'repeticion', datos: { paso: 1 }, actualizado: ACTUALIZADO },
];

/** Crea una base en la versión 1 con datos, como la del iPhone, y la cierra. */
async function baseV1ConDatos(nombre: string): Promise<void> {
  const v1 = new BaseV1(nombre);
  await v1.perfil.put(FILA_PERFIL);
  await v1.ajustes.bulkPut(AJUSTES);
  await v1.borradores.bulkPut(BORRADORES);
  expect(v1.verno).toBe(1);
  v1.close();
}

/** Versión y almacenes que hay de verdad en IndexedDB, sin pasar por Dexie. */
function leerEsquemaReal(nombre: string): Promise<{ version: number; almacenes: Record<string, { clave: unknown; indices: string[] }> }> {
  return new Promise((resolver, rechazar) => {
    const peticion = indexedDB.open(nombre);
    peticion.onerror = () => rechazar(peticion.error);
    peticion.onsuccess = () => {
      const idb = peticion.result;
      const almacenes: Record<string, { clave: unknown; indices: string[] }> = {};
      const nombres = Array.from(idb.objectStoreNames);
      if (nombres.length > 0) {
        const tx = idb.transaction(nombres, 'readonly');
        for (const n of nombres) {
          const almacen = tx.objectStore(n);
          almacenes[n] = { clave: almacen.keyPath, indices: Array.from(almacen.indexNames).sort() };
        }
      }
      const version = idb.version;
      idb.close();
      resolver({ version, almacenes });
    };
  });
}

describe('migración de la versión 1 a la 2', () => {
  it('perfil, ajustes y borradores siguen exactamente igual y las tablas nuevas existen vacías', async () => {
    const nombre = nombreNuevo();
    await baseV1ConDatos(nombre);

    const v2 = new BaseTandem(nombre);
    await v2.open();

    expect(v2.verno).toBe(VERSION_DE_LA_BASE);
    expect(await v2.perfil.toArray()).toEqual([FILA_PERFIL]);
    expect(await v2.ajustes.toArray()).toEqual(AJUSTES);
    expect(await v2.borradores.toArray()).toEqual(BORRADORES);
    expect(await v2.comidasRegistradas.count()).toBe(0);
    expect(await v2.agua.count()).toBe(0);
    expect(await v2.cambiosDeDieta.count()).toBe(0);
    // La app lee el perfil igual que antes.
    expect(await leerPerfilComprobado(v2)).toEqual({ estado: 'ok', perfil: PERFIL_DE_PRUEBA });
    v2.close();
  });

  it('en IndexedDB quedan las tres tablas antiguas con sus claves y las tres nuevas con sus índices', async () => {
    const nombre = nombreNuevo();
    await baseV1ConDatos(nombre);
    const antes = await leerEsquemaReal(nombre);

    const v2 = new BaseTandem(nombre);
    await v2.open();
    v2.close();
    const despues = await leerEsquemaReal(nombre);

    // Dexie guarda en IndexedDB su versión multiplicada por 10.
    expect(antes.version).toBe(10);
    expect(despues.version).toBe(20);
    for (const tabla of ['perfil', 'ajustes', 'borradores']) {
      expect(despues.almacenes[tabla], tabla).toEqual(antes.almacenes[tabla]);
    }
    expect(despues.almacenes.comidasRegistradas).toEqual({ clave: 'id', indices: ['[fecha+comida]', 'fecha'] });
    expect(despues.almacenes.agua).toEqual({ clave: 'id', indices: ['fecha'] });
    expect(despues.almacenes.cambiosDeDieta).toEqual({ clave: 'id', indices: ['fecha', 'planInicio'] });
  });

  it('tras migrar se puede registrar en las tablas nuevas sin tocar lo antiguo', async () => {
    const nombre = nombreNuevo();
    await baseV1ConDatos(nombre);
    const v2 = new BaseTandem(nombre);

    const agua = await registrarAgua({ fecha: '2026-11-28', hora: '10:30', ml: 250 }, v2);
    expect(agua.ok).toBe(true);
    const comida = await registrarComida(
      { fecha: '2026-11-28', comida: 1, momento: 'comida', estado: 'saltada', alimentos: [], estimacion: null, aproximada: false, fuente: 'usuario' },
      v2,
    );
    expect(comida.ok).toBe(true);
    expect(await leerComidasDelDia('2026-11-28', v2)).toHaveLength(1);
    expect(await v2.perfil.toArray()).toEqual([FILA_PERFIL]);
    expect(await v2.ajustes.toArray()).toEqual(AJUSTES);
    v2.close();
  });

  it('la copia de seguridad de una base recién migrada lleva todo lo de la versión 1', async () => {
    const nombre = nombreNuevo();
    await baseV1ConDatos(nombre);
    const v2 = new BaseTandem(nombre);
    const copia = await crearCopia(v2, new Date(ACTUALIZADO));
    expect(copia.datos).toEqual({
      perfil: { perfil: PERFIL_DE_PRUEBA, actualizado: ACTUALIZADO },
      ajustes: AJUSTES,
      borradores: BORRADORES,
      comidasRegistradas: [],
      agua: [],
      cambiosDeDieta: [],
    });
    v2.close();
  });

  it('migra aunque el perfil guardado tenga una forma que esta versión no entiende, y no lo cambia', async () => {
    // La migración no lee ni valida nada de lo antiguo: solo añade tablas.
    const nombre = nombreNuevo();
    const v1 = new BaseV1(nombre);
    const raro = { id: 'yo' as const, perfil: { algo: 'que no es un perfil' } as unknown as FilaPerfil['perfil'], actualizado: 'x' };
    await v1.perfil.put(raro);
    v1.close();

    const v2 = new BaseTandem(nombre);
    expect(await v2.perfil.toArray()).toEqual([raro]);
    expect(await leerPerfilComprobado(v2)).toEqual({ estado: 'no-valido' });
    v2.close();
  });

  it('una base vacía de la versión 1 (instalada pero sin cuestionario) también migra', async () => {
    const nombre = nombreNuevo();
    const v1 = new BaseV1(nombre);
    await v1.open();
    v1.close();
    const v2 = new BaseTandem(nombre);
    await v2.open();
    expect(v2.verno).toBe(2);
    expect(await leerPerfilComprobado(v2)).toEqual({ estado: 'sin-perfil' });
    v2.close();
  });

  it('si la versión antigua sigue abierta (otra pestaña o la página sin recargar), cede y la migración no se bloquea', async () => {
    const nombre = nombreNuevo();
    await baseV1ConDatos(nombre);
    const antigua = new BaseV1(nombre);
    await antigua.open();

    const v2 = new BaseTandem(nombre);
    await v2.open();

    // Dexie cierra por su cuenta la conexión antigua al recibir el aviso de cambio de versión.
    expect(antigua.isOpen()).toBe(false);
    expect(await v2.perfil.toArray()).toEqual([FILA_PERFIL]);
    v2.close();
  });

  it('abrir dos veces la versión 2 no repite nada ni cambia los datos', async () => {
    const nombre = nombreNuevo();
    await baseV1ConDatos(nombre);
    const primera = new BaseTandem(nombre);
    await primera.open();
    primera.close();
    const segunda = new BaseTandem(nombre);
    expect(await segunda.ajustes.toArray()).toEqual(AJUSTES);
    expect(segunda.verno).toBe(2);
    segunda.close();
  });

  it('vuelta atrás: si se volviera a publicar la versión 1, abre la base migrada, lee lo suyo y no borra lo nuevo', async () => {
    // Dexie 4 abre una base de versión superior a la declarada si el esquema es compatible
    // (comprobado aquí con Dexie 4.4.7 y fake-indexeddb; en Safari de iOS no se ha comprobado).
    const nombre = nombreNuevo();
    await baseV1ConDatos(nombre);
    const v2 = new BaseTandem(nombre);
    await registrarAgua({ fecha: '2026-11-28', hora: '08:00', ml: 300 }, v2);
    v2.close();

    const vuelta = new BaseV1(nombre);
    await vuelta.open();
    expect(await vuelta.perfil.toArray()).toEqual([FILA_PERFIL]);
    expect(await vuelta.ajustes.toArray()).toEqual(AJUSTES);
    await vuelta.ajustes.put({ clave: 'tema', valor: 'claro' });
    vuelta.close();

    const otraVez = new BaseTandem(nombre);
    expect(await otraVez.agua.count()).toBe(1);
    expect(await otraVez.ajustes.get('tema')).toEqual({ clave: 'tema', valor: 'claro' });
    otraVez.close();
  });
});
