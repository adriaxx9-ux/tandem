/**
 * Migración de la base a la versión 3, desde la 1 (la que tiene hoy el propietario en su iPhone,
 * con su perfil de verdad) y desde la 2 (la del registro diario, que existe en los navegadores
 * donde se ha probado).
 *
 * `BaseV1` y `BaseV2` son copias literales de los esquemas de esas versiones: así se crea una
 * base exactamente como las que existen y luego se abre con la app actual.
 */
import 'fake-indexeddb/auto';
import Dexie, { type EntityTable } from 'dexie';
import { describe, expect, it } from 'vitest';
import { BaseTandem, VERSION_DE_LA_BASE, type FilaAgua, type FilaAjuste, type FilaBorrador, type FilaCambioDeDieta, type FilaComidaRegistrada, type FilaPerfil } from './bd';
import { crearCopia, leerCopia, restaurarCopia, seSabriaRestaurar, serializarCopia } from './copia';
import {
  CLAVE_DE_REVISION_COMENTADA_DE_PRUEBA,
  CONVERSACION_CON_NURIA_DE_PRUEBA,
  NOTAS_DE_PRUEBA,
  REVISION_COMENTADA_DE_PRUEBA,
  contenidoDe,
  sembrarVersion1,
  sembrarVersion2,
  sembrarVersion3,
} from './datosDePrueba';
import { crearAlmacenDeIA } from './ia/almacen';
import { PERFIL_DE_PRUEBA } from './perfilDePrueba';
import { leerPerfilComprobado } from './perfilGuardado';
import { registrarPesaje } from './progreso/pesajes';
import { leerAguaDelDia, registrarAgua, totalDeAgua } from './registro/agua';
import { leerCambiosDelDia } from './registro/cambios';
import { leerComidasDelDia, registrarComida } from './registro/comidas';

/** El esquema de la versión 1, tal cual se publicó (commit 08d08bd y siguientes). No se toca. */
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

/** El esquema de la versión 2, tal cual quedó en el commit 9c46dac. No se toca. */
class BaseV2 extends Dexie {
  perfil!: EntityTable<FilaPerfil, 'id'>;
  ajustes!: EntityTable<FilaAjuste, 'clave'>;
  borradores!: EntityTable<FilaBorrador, 'id'>;
  comidasRegistradas!: EntityTable<FilaComidaRegistrada, 'id'>;
  agua!: EntityTable<FilaAgua, 'id'>;
  cambiosDeDieta!: EntityTable<FilaCambioDeDieta, 'id'>;

  constructor(nombre: string) {
    super(nombre);
    this.version(1).stores({
      perfil: 'id',
      ajustes: 'clave',
      borradores: 'id',
    });
    this.version(2).stores({
      perfil: 'id',
      ajustes: 'clave',
      borradores: 'id',
      comidasRegistradas: '++id, fecha, [fecha+comida]',
      agua: '++id, fecha',
      cambiosDeDieta: '++id, fecha, planInicio',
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

const TABLAS_DE_LA_1 = ['perfil', 'ajustes', 'borradores'] as const;
const TABLAS_DE_LA_2 = [...TABLAS_DE_LA_1, 'comidasRegistradas', 'agua', 'cambiosDeDieta'] as const;

/**
 * Lo que tiene que haber en IndexedDB tras abrir con la versión 3: cada tabla con su clave y sus
 * índices. Si alguien cambia la declaración de la versión 3 en bd.ts, esta lista deja de cuadrar:
 * un cambio así pide una versión 4, no retocar la 3.
 */
const ESQUEMA_DE_LA_3: Record<string, { clave: unknown; indices: string[] }> = {
  perfil: { clave: 'id', indices: [] },
  ajustes: { clave: 'clave', indices: [] },
  borradores: { clave: 'id', indices: [] },
  comidasRegistradas: { clave: 'id', indices: ['[fecha+comida]', 'fecha'] },
  agua: { clave: 'id', indices: ['fecha'] },
  cambiosDeDieta: { clave: 'id', indices: ['fecha', 'planInicio'] },
  planesDeDieta: { clave: 'id', indices: ['inicio'] },
  alimentosPropios: { clave: 'id', indices: ['codigoDeBarras', 'origen'] },
  pruebasDeNivel: { clave: 'id', indices: ['fecha'] },
  semanasDeEntreno: { clave: 'fechaLunes', indices: [] },
  sesionesHechas: { clave: 'id', indices: ['fecha'] },
  sesionEnCurso: { clave: 'id', indices: [] },
  chequeos: { clave: 'fecha', indices: [] },
  pesajes: { clave: 'id', indices: ['fecha'] },
  medidas: { clave: 'fecha', indices: [] },
  fotos: { clave: 'id', indices: ['fecha'] },
  imagenesDeFoto: { clave: 'fotoId', indices: [] },
  revisiones: { clave: 'id', indices: ['[experto+desde]', 'fecha'] },
  vidaReal: { clave: 'id', indices: ['desde'] },
  saludDias: { clave: 'fecha', indices: [] },
  mensajesDeIA: { clave: 'id', indices: ['experto'] },
  memoriaDeIA: { clave: 'clave', indices: [] },
  revisionesDeIA: { clave: 'clave', indices: [] },
};
const TABLAS_NUEVAS_DE_LA_3 = Object.keys(ESQUEMA_DE_LA_3).filter((t) => !(TABLAS_DE_LA_2 as readonly string[]).includes(t));

/** Crea una base en la versión 1 con datos, como la del iPhone, y la cierra. */
async function baseV1ConDatos(nombre: string): Promise<void> {
  const v1 = new BaseV1(nombre);
  await v1.perfil.put(FILA_PERFIL);
  await v1.ajustes.bulkPut(AJUSTES);
  await v1.borradores.bulkPut(BORRADORES);
  expect(v1.verno).toBe(1);
  v1.close();
}

/** Las filas de las seis tablas de la versión 2, tal como las escribía esa versión. */
async function filasDeLaVersion2(): Promise<Record<(typeof TABLAS_DE_LA_2)[number], unknown[]>> {
  const temporal = new BaseTandem(nombreNuevo());
  await sembrarVersion1(temporal);
  await sembrarVersion2(temporal);
  const todo = await contenidoDe(temporal);
  temporal.close();
  await temporal.delete();
  const filas = Object.fromEntries(TABLAS_DE_LA_2.map((t) => [t, todo[t] ?? []])) as Record<(typeof TABLAS_DE_LA_2)[number], unknown[]>;
  for (const tabla of TABLAS_DE_LA_2) expect(filas[tabla].length, tabla).toBeGreaterThan(0);
  return filas;
}

/** Crea una base en la versión 2 con datos en sus seis tablas y la cierra. Devuelve lo sembrado. */
async function baseV2ConDatos(nombre: string): Promise<Record<string, unknown[]>> {
  const filas = await filasDeLaVersion2();
  const v2 = new BaseV2(nombre);
  for (const tabla of TABLAS_DE_LA_2) await v2.table(tabla).bulkPut(filas[tabla]);
  expect(v2.verno).toBe(2);
  v2.close();
  return filas;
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

describe('la versión 3 de la base', () => {
  it('es la 3 y una base nueva nace con sus 23 tablas, claves e índices', async () => {
    const nombre = nombreNuevo();
    const base = new BaseTandem(nombre);
    await base.open();
    expect(VERSION_DE_LA_BASE).toBe(3);
    expect(base.verno).toBe(3);
    expect(base.tables.map((t) => t.name).sort()).toEqual(Object.keys(ESQUEMA_DE_LA_3).sort());
    base.close();
    const real = await leerEsquemaReal(nombre);
    // Dexie guarda en IndexedDB su versión multiplicada por 10.
    expect(real.version).toBe(30);
    expect(real.almacenes).toEqual(ESQUEMA_DE_LA_3);
  });

  it('el código de barras de un alimento propio es único en la base, no solo en el código', async () => {
    const base = new BaseTandem(nombreNuevo());
    const fila = { origen: 'open-food-facts', nombre: 'A', codigoDeBarras: '8400000000017', por100g: { kcal: 1, proteinaG: 0, grasaG: 0, carbohidratosG: 0 }, raciones: [], aproximado: false, obtenido: '2026-12-09' } as const;
    await base.alimentosPropios.add({ ...fila } as never);
    await expect(base.alimentosPropios.add({ ...fila, nombre: 'B' } as never)).rejects.toThrow();
    // Los que no tienen código de barras no chocan entre sí.
    const { codigoDeBarras: _c, ...sinCodigo } = fila;
    await base.alimentosPropios.add({ ...sinCodigo, origen: 'usuario' } as never);
    await base.alimentosPropios.add({ ...sinCodigo, origen: 'usuario' } as never);
    expect(await base.alimentosPropios.count()).toBe(3);
    base.close();
  });
});

describe('migración de la versión 1 a la 3 (el iPhone del propietario)', () => {
  it('perfil, ajustes y borradores siguen exactamente igual y todas las tablas nuevas existen vacías', async () => {
    const nombre = nombreNuevo();
    await baseV1ConDatos(nombre);

    const v3 = new BaseTandem(nombre);
    await v3.open();

    expect(v3.verno).toBe(VERSION_DE_LA_BASE);
    expect(await v3.perfil.toArray()).toEqual([FILA_PERFIL]);
    expect(await v3.ajustes.toArray()).toEqual(AJUSTES);
    expect(await v3.borradores.toArray()).toEqual(BORRADORES);
    for (const tabla of [...TABLAS_NUEVAS_DE_LA_3, 'comidasRegistradas', 'agua', 'cambiosDeDieta']) {
      expect(await v3.table(tabla).count(), tabla).toBe(0);
    }
    // La app lee el perfil igual que antes.
    expect(await leerPerfilComprobado(v3)).toEqual({ estado: 'ok', perfil: PERFIL_DE_PRUEBA });
    v3.close();
  });

  it('en IndexedDB las tres tablas antiguas no cambian y aparecen las veinte nuevas con sus índices', async () => {
    const nombre = nombreNuevo();
    await baseV1ConDatos(nombre);
    const antes = await leerEsquemaReal(nombre);

    const v3 = new BaseTandem(nombre);
    await v3.open();
    v3.close();
    const despues = await leerEsquemaReal(nombre);

    expect(antes.version).toBe(10);
    expect(Object.keys(antes.almacenes).sort()).toEqual([...TABLAS_DE_LA_1].sort());
    expect(despues.version).toBe(30);
    for (const tabla of TABLAS_DE_LA_1) expect(despues.almacenes[tabla], tabla).toEqual(antes.almacenes[tabla]);
    expect(despues.almacenes).toEqual(ESQUEMA_DE_LA_3);
  });

  it('tras migrar se puede escribir en todas las tablas nuevas sin tocar lo antiguo', async () => {
    const nombre = nombreNuevo();
    await baseV1ConDatos(nombre);
    const v3 = new BaseTandem(nombre);

    await sembrarVersion2(v3);
    await sembrarVersion3(v3);

    const contenido = await contenidoDe(v3);
    for (const tabla of [...TABLAS_NUEVAS_DE_LA_3, 'comidasRegistradas', 'agua', 'cambiosDeDieta']) {
      expect(contenido[tabla]?.length, tabla).toBeGreaterThan(0);
    }
    expect(await v3.perfil.toArray()).toEqual([FILA_PERFIL]);
    expect(await v3.borradores.toArray()).toEqual(BORRADORES);
    // De los ajustes antiguos no se ha perdido ni cambiado ninguno (sembrar añade uno: la clave de IA de prueba).
    for (const ajuste of AJUSTES) expect(await v3.ajustes.get(ajuste.clave)).toEqual(ajuste);
    v3.close();
  });

  it('la copia de seguridad de una base recién migrada lleva todo lo de la versión 1 y se puede restaurar', async () => {
    const nombre = nombreNuevo();
    await baseV1ConDatos(nombre);
    const v3 = new BaseTandem(nombre);
    const copia = await crearCopia(v3, new Date(ACTUALIZADO));
    expect(copia.version).toBe(3);
    expect(copia.datos.perfil).toEqual({ perfil: PERFIL_DE_PRUEBA, actualizado: ACTUALIZADO });
    expect(copia.datos.ajustes).toEqual(AJUSTES);
    expect(copia.datos.borradores).toEqual(BORRADORES);
    expect(seSabriaRestaurar(copia)).toBe(true);

    const otro = new BaseTandem(nombreNuevo());
    const lectura = leerCopia(serializarCopia(copia));
    if (!lectura.ok) throw new Error(lectura.motivo);
    await restaurarCopia(otro, lectura.copia);
    expect(await otro.perfil.toArray()).toEqual([FILA_PERFIL]);
    expect(await otro.ajustes.toArray()).toEqual(AJUSTES);
    expect(await otro.borradores.toArray()).toEqual(BORRADORES);
    v3.close();
    otro.close();
  });

  it('migra aunque el perfil guardado tenga una forma que esta versión no entiende, y no lo cambia', async () => {
    // La migración no lee ni valida nada de lo antiguo: solo añade tablas.
    const nombre = nombreNuevo();
    const v1 = new BaseV1(nombre);
    const raro = { id: 'yo' as const, perfil: { algo: 'que no es un perfil' } as unknown as FilaPerfil['perfil'], actualizado: 'x' };
    await v1.perfil.put(raro);
    v1.close();

    const v3 = new BaseTandem(nombre);
    expect(await v3.perfil.toArray()).toEqual([raro]);
    expect(await leerPerfilComprobado(v3)).toEqual({ estado: 'no-valido' });
    v3.close();
  });

  it('una base vacía de la versión 1 (instalada pero sin cuestionario) también migra', async () => {
    const nombre = nombreNuevo();
    const v1 = new BaseV1(nombre);
    await v1.open();
    v1.close();
    const v3 = new BaseTandem(nombre);
    await v3.open();
    expect(v3.verno).toBe(3);
    expect(await leerPerfilComprobado(v3)).toEqual({ estado: 'sin-perfil' });
    for (const tabla of v3.tables) expect(await tabla.count(), tabla.name).toBe(0);
    v3.close();
  });

  it('si la versión antigua sigue abierta (otra pestaña o la página sin recargar), cede y la migración no se bloquea', async () => {
    const nombre = nombreNuevo();
    await baseV1ConDatos(nombre);
    const antigua = new BaseV1(nombre);
    await antigua.open();

    const v3 = new BaseTandem(nombre);
    await v3.open();

    // Dexie cierra por su cuenta la conexión antigua al recibir el aviso de cambio de versión.
    expect(antigua.isOpen()).toBe(false);
    expect(await v3.perfil.toArray()).toEqual([FILA_PERFIL]);
    v3.close();
  });

  it('abrir dos veces la versión 3 no repite nada ni cambia los datos', async () => {
    const nombre = nombreNuevo();
    await baseV1ConDatos(nombre);
    const primera = new BaseTandem(nombre);
    await primera.open();
    await registrarPesaje({ fecha: '2026-12-09', pesoKg: 80 }, primera);
    primera.close();
    const segunda = new BaseTandem(nombre);
    expect(await segunda.ajustes.toArray()).toEqual(AJUSTES);
    expect(await segunda.perfil.toArray()).toEqual([FILA_PERFIL]);
    expect(await segunda.pesajes.count()).toBe(1);
    expect(segunda.verno).toBe(3);
    segunda.close();
    expect((await leerEsquemaReal(nombre)).almacenes).toEqual(ESQUEMA_DE_LA_3);
  });

  it('vuelta atrás: si se volviera a publicar la versión 1, abre la base migrada, lee lo suyo y no borra lo nuevo', async () => {
    // Dexie 4 abre una base de versión superior a la declarada si el esquema es compatible
    // (comprobado aquí con Dexie 4.4.7 y fake-indexeddb; en Safari de iOS no se ha comprobado).
    const nombre = nombreNuevo();
    await baseV1ConDatos(nombre);
    const v3 = new BaseTandem(nombre);
    await registrarAgua({ fecha: '2026-11-28', hora: '08:00', ml: 300 }, v3);
    await registrarPesaje({ fecha: '2026-11-28', pesoKg: 80 }, v3);
    v3.close();

    const vuelta = new BaseV1(nombre);
    await vuelta.open();
    expect(await vuelta.perfil.toArray()).toEqual([FILA_PERFIL]);
    expect(await vuelta.ajustes.toArray()).toEqual(AJUSTES);
    await vuelta.ajustes.put({ clave: 'tema', valor: 'claro' });
    vuelta.close();

    const otraVez = new BaseTandem(nombre);
    expect(await otraVez.agua.count()).toBe(1);
    expect(await otraVez.pesajes.count()).toBe(1);
    expect(await otraVez.ajustes.get('tema')).toEqual({ clave: 'tema', valor: 'claro' });
    otraVez.close();
  });
});

describe('migración de la versión 2 a la 3', () => {
  it('las seis tablas de la versión 2 siguen exactamente igual, fila a fila, y las nuevas existen vacías', async () => {
    const nombre = nombreNuevo();
    const sembrado = await baseV2ConDatos(nombre);

    const v3 = new BaseTandem(nombre);
    await v3.open();
    expect(v3.verno).toBe(3);
    const contenido = await contenidoDe(v3);
    for (const tabla of TABLAS_DE_LA_2) expect(contenido[tabla], tabla).toEqual(sembrado[tabla]);
    for (const tabla of TABLAS_NUEVAS_DE_LA_3) expect(contenido[tabla], tabla).toEqual([]);
    v3.close();
  });

  it('en IndexedDB las seis tablas antiguas no cambian de clave ni de índices', async () => {
    const nombre = nombreNuevo();
    await baseV2ConDatos(nombre);
    const antes = await leerEsquemaReal(nombre);

    const v3 = new BaseTandem(nombre);
    await v3.open();
    v3.close();
    const despues = await leerEsquemaReal(nombre);

    expect(antes.version).toBe(20);
    expect(Object.keys(antes.almacenes).sort()).toEqual([...TABLAS_DE_LA_2].sort());
    expect(despues.version).toBe(30);
    for (const tabla of TABLAS_DE_LA_2) expect(despues.almacenes[tabla], tabla).toEqual(antes.almacenes[tabla]);
    expect(despues.almacenes).toEqual(ESQUEMA_DE_LA_3);
  });

  it('lo registrado con la versión 2 se lee con las funciones de ahora y se puede seguir registrando', async () => {
    const nombre = nombreNuevo();
    await baseV2ConDatos(nombre);
    const v3 = new BaseTandem(nombre);

    const comidas = await leerComidasDelDia('2026-12-09', v3);
    expect(comidas.map((c) => c.estado)).toEqual(['con-cambios', 'fuera']);
    expect(comidas[0]!.alimentos[0]).toMatchObject({ origen: 'base', alimentoId: 'apio', gramos: 120 });
    expect(totalDeAgua(await leerAguaDelDia('2026-12-09', v3))).toBe(330);
    expect(await leerCambiosDelDia('2026-12-09', v3)).toHaveLength(1);

    // Los identificadores siguen donde iban: lo nuevo no pisa lo antiguo.
    const agua = await registrarAgua({ fecha: '2026-12-09', hora: '11:00', ml: 250 }, v3);
    expect(agua.ok && agua.valor.id).toBe(2);
    const cena = await registrarComida({ fecha: '2026-12-09', comida: 2, momento: 'cena', estado: 'saltada', alimentos: [], estimacion: null, aproximada: false, fuente: 'usuario' }, v3);
    expect(cena.ok && cena.valor.id).toBe(3);
    expect(await leerComidasDelDia('2026-12-09', v3)).toHaveLength(3);
    v3.close();
  });

  it('la copia de una base recién migrada desde la 2 lleva todo lo que había y esta app la sabe restaurar', async () => {
    const nombre = nombreNuevo();
    const sembrado = await baseV2ConDatos(nombre);
    const v3 = new BaseTandem(nombre);
    const copia = await crearCopia(v3, new Date(ACTUALIZADO));
    expect(copia.datos.comidasRegistradas).toEqual(sembrado.comidasRegistradas);
    expect(copia.datos.agua).toEqual(sembrado.agua);
    expect(copia.datos.cambiosDeDieta).toEqual(sembrado.cambiosDeDieta);
    // Las filas que escribió la versión 2 cumplen los esquemas de ahora.
    expect(seSabriaRestaurar(copia)).toBe(true);

    const otro = new BaseTandem(nombreNuevo());
    const lectura = leerCopia(serializarCopia(copia));
    if (!lectura.ok) throw new Error(lectura.motivo);
    await restaurarCopia(otro, lectura.copia);
    const restaurado = await contenidoDe(otro);
    for (const tabla of TABLAS_DE_LA_2) expect(restaurado[tabla], tabla).toEqual(sembrado[tabla]);
    v3.close();
    otro.close();
  });

  it('una base vacía de la versión 2 también migra, y si la 2 sigue abierta en otra pestaña, cede', async () => {
    const nombre = nombreNuevo();
    const v2 = new BaseV2(nombre);
    await v2.open();
    const v3 = new BaseTandem(nombre);
    await v3.open();
    expect(v2.isOpen()).toBe(false);
    expect(v3.verno).toBe(3);
    for (const tabla of v3.tables) expect(await tabla.count(), tabla.name).toBe(0);
    v3.close();
  });

  it('vuelta atrás: el código de la versión 2 abre la base de la 3, lee lo suyo y no borra lo nuevo', async () => {
    const nombre = nombreNuevo();
    const sembrado = await baseV2ConDatos(nombre);
    const v3 = new BaseTandem(nombre);
    await registrarPesaje({ fecha: '2026-12-09', pesoKg: 80 }, v3);
    v3.close();

    const vuelta = new BaseV2(nombre);
    await vuelta.open();
    expect(await vuelta.comidasRegistradas.toArray()).toEqual(sembrado.comidasRegistradas);
    expect(await vuelta.perfil.toArray()).toEqual(sembrado.perfil);
    vuelta.close();

    const otraVez = new BaseTandem(nombre);
    expect(await otraVez.pesajes.count()).toBe(1);
    expect(await otraVez.agua.toArray()).toEqual(sembrado.agua);
    otraVez.close();
  });
});

describe('la memoria de los expertos en una base migrada', () => {
  for (const desde of [1, 2] as const) {
    it(`desde la versión ${desde}: el almacén de la IA guarda y lee, y no toca lo que había`, async () => {
      const nombre = nombreNuevo();
      const sembrado = desde === 1 ? null : await baseV2ConDatos(nombre);
      if (desde === 1) await baseV1ConDatos(nombre);

      const v3 = new BaseTandem(nombre);
      const almacen = crearAlmacenDeIA(v3);
      expect(await almacen.leerConversacion('nuria')).toBeUndefined();
      expect(await almacen.leerNotas()).toEqual([]);

      await almacen.guardarConversacion(CONVERSACION_CON_NURIA_DE_PRUEBA);
      await almacen.guardarNotas(NOTAS_DE_PRUEBA);
      await almacen.guardarRevision(CLAVE_DE_REVISION_COMENTADA_DE_PRUEBA, REVISION_COMENTADA_DE_PRUEBA);
      v3.close();

      // Al volver a abrir (otra sesión de la app) sigue todo, y lo antiguo está igual.
      const otraVez = new BaseTandem(nombre);
      const deNuevo = crearAlmacenDeIA(otraVez);
      expect(await deNuevo.leerConversacion('nuria')).toEqual(CONVERSACION_CON_NURIA_DE_PRUEBA);
      expect(await deNuevo.leerNotas()).toEqual(NOTAS_DE_PRUEBA);
      expect(await deNuevo.leerRevision(CLAVE_DE_REVISION_COMENTADA_DE_PRUEBA)).toEqual(REVISION_COMENTADA_DE_PRUEBA);
      expect(await otraVez.perfil.toArray()).toEqual(desde === 1 ? [FILA_PERFIL] : sembrado!.perfil);
      if (sembrado !== null) {
        const contenido = await contenidoDe(otraVez);
        for (const tabla of TABLAS_DE_LA_2) expect(contenido[tabla], tabla).toEqual(sembrado[tabla]);
      } else {
        expect(await otraVez.ajustes.toArray()).toEqual(AJUSTES);
        expect(await otraVez.borradores.toArray()).toEqual(BORRADORES);
      }
      otraVez.close();
    });
  }
});
