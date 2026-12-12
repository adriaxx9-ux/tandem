/**
 * Copia de seguridad, formato 3: todas las tablas de la versión 3 de la base, las fotos (si se
 * piden), los secretos que nunca salen y el gasto de la IA que nunca baja. Las pruebas del
 * formato y de las tablas de las versiones 1 y 2 están en copia.test.ts.
 */
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { BaseTandem, guardarAjuste, leerAjuste } from './bd';
import {
  AJUSTE_ULTIMA_COPIA,
  AJUSTE_ULTIMA_COPIA_CON_FOTOS,
  crearCopia,
  exportarCopia,
  importarCopia,
  leerCopia,
  nombreDeArchivo,
  restaurarCopia,
  seSabriaRestaurar,
  serializarCopia,
  TAMANO_MAXIMO_DE_COPIA_BYTES,
} from './copia';
import { TAMANO_MAXIMO_BYTES } from './archivoCopia';
import { AHORA_DE_PRUEBA, AJUSTE_SECRETO_DE_PRUEBA, contenidoDe, imagenDePrueba, llenarBase, sembrarVersion1, sembrarVersion2 } from './datosDePrueba';
import type { FilaSesionEnCurso } from './entreno/esquemas';
import { PERFIL_DE_PRUEBA } from './perfilDePrueba';
import type { FilaPesaje } from './progreso/esquemas';
import { guardarFoto, leerFotos, leerImagenDeFoto } from './progreso/fotos';
import { leerPesajes } from './progreso/pesajes';

let contador = 0;
function baseNueva(): BaseTandem {
  contador += 1;
  return new BaseTandem(`copia3-${contador}`);
}

async function baseLlena(): Promise<BaseTandem> {
  const base = baseNueva();
  await llenarBase(base);
  return base;
}

/** Para comparar filas con imágenes: los bytes pasan a una lista de números. */
function comparable(valor: unknown): unknown {
  if (Object.prototype.toString.call(valor) === '[object ArrayBuffer]') return { bytes: Array.from(new Uint8Array(valor as ArrayBuffer)) };
  if (Array.isArray(valor)) return valor.map(comparable);
  if (typeof valor === 'object' && valor !== null) return Object.fromEntries(Object.entries(valor).map(([k, v]) => [k, comparable(v)]));
  return valor;
}

async function contenidoComparable(base: BaseTandem): Promise<Record<string, unknown>> {
  return comparable(await contenidoDe(base)) as Record<string, unknown>;
}

/** El archivo tal como queda escrito, para poder manipularlo como haría alguien con un editor. */
type Archivo = { version: number; creada: string; datos: Record<string, unknown[]> & { fotos: Record<string, unknown>[] | null; sesionEnCurso: unknown } };
async function archivoDe(base: BaseTandem, fotos = false): Promise<Archivo> {
  return JSON.parse(serializarCopia(await crearCopia(base, AHORA_DE_PRUEBA, { fotos }))) as Archivo;
}

describe('copia con todo lo de la versión 3', () => {
  it('ida y vuelta con fotos: en otro dispositivo queda cada tabla idéntica, salvo los secretos', async () => {
    const origen = await baseLlena();
    const texto = serializarCopia(await crearCopia(origen, AHORA_DE_PRUEBA, { fotos: true }));
    const lectura = leerCopia(texto);
    if (!lectura.ok) throw new Error(lectura.motivo);
    expect(lectura.versionDelArchivo).toBe(3);

    const destino = baseNueva();
    await restaurarCopia(destino, lectura.copia);

    const antes = await contenidoComparable(origen);
    const despues = await contenidoComparable(destino);
    // Todas las tablas de la base, sin nombrarlas: una tabla nueva que la copia olvide hace fallar esto.
    expect(Object.keys(despues).sort()).toEqual(origen.tables.map((t) => t.name).sort());
    for (const tabla of origen.tables.map((t) => t.name)) {
      const esperado = tabla === 'ajustes' ? (antes[tabla] as { clave: string }[]).filter((a) => a.clave !== AJUSTE_SECRETO_DE_PRUEBA.clave) : antes[tabla];
      expect((esperado as unknown[]).length, tabla).toBeGreaterThan(0);
      expect(despues[tabla], tabla).toEqual(esperado);
    }
    // Las imágenes vuelven byte a byte.
    const [primera] = await leerFotos(destino);
    const imagen = await leerImagenDeFoto(primera!.id, destino);
    expect(imagen?.tipo).toBe('image/jpeg');
    expect(Array.from(new Uint8Array(imagen!.imagen))).toEqual(Array.from(new Uint8Array(imagenDePrueba(5000, 1))));
    // Y una segunda copia del destino es igual que la primera.
    expect(comparable((await crearCopia(destino, AHORA_DE_PRUEBA, { fotos: true })).datos)).toEqual(comparable(lectura.copia.datos));
  });

  it('se conservan los identificadores, y lo que se registre después no pisa nada de lo restaurado', async () => {
    const origen = await baseLlena();
    const destino = baseNueva();
    await restaurarCopia(destino, await crearCopia(origen, AHORA_DE_PRUEBA, { fotos: true }));
    const idsAntes = (await leerPesajes(destino)).map((p) => p.id);
    const nuevo = await destino.pesajes.add({ fecha: '2026-12-10', pesoKg: 79 } as FilaPesaje);
    expect(idsAntes).not.toContain(nuevo);
    const otraFoto = await guardarFoto({ fecha: '2026-12-10', vista: 'frente', ancho: 10, alto: 10, imagen: imagenDePrueba() }, AHORA_DE_PRUEBA, destino);
    expect(otraFoto.ok && otraFoto.valor.id).toBe(3);
    expect(await destino.imagenesDeFoto.count()).toBe(3);
  });

  it('la sesión a medias viaja en la copia; si lo guardado no se entiende, se deja fuera y no estropea la copia', async () => {
    const base = await baseLlena();
    expect((await crearCopia(base, AHORA_DE_PRUEBA)).datos.sesionEnCurso).toMatchObject({ id: 'actual', fase: 'descanso' });
    await base.sesionEnCurso.put({ id: 'actual', algo: 'de otra versión' } as unknown as FilaSesionEnCurso);
    const copia = await crearCopia(base, AHORA_DE_PRUEBA);
    expect(copia.datos.sesionEnCurso).toBeNull();
    expect(seSabriaRestaurar(copia)).toBe(true);
  });
});

describe('las claves secretas nunca salen del dispositivo', () => {
  it('no están en la copia ni en el texto del archivo', async () => {
    const base = await baseLlena();
    const copia = await crearCopia(base, AHORA_DE_PRUEBA, { fotos: true });
    expect(copia.datos.ajustes.map((a) => a.clave)).not.toContain(AJUSTE_SECRETO_DE_PRUEBA.clave);
    const texto = serializarCopia(copia);
    expect(texto).not.toContain(AJUSTE_SECRETO_DE_PRUEBA.valor);
    expect(texto).not.toContain('secreto.');
    // Los demás ajustes sí.
    expect(copia.datos.ajustes.map((a) => a.clave).sort()).toEqual(['agua.objetivoMl', 'tema']);
  });

  it('aunque alguien arme una copia a mano con un secreto dentro, serializarla lo quita', async () => {
    const copia = await crearCopia(await baseLlena(), AHORA_DE_PRUEBA);
    copia.datos.ajustes.push({ clave: 'secreto.ia.clave.gemini', valor: 'otra-clave-inventada-111' });
    expect(serializarCopia(copia)).not.toContain('otra-clave-inventada-111');
  });

  it('restaurar no borra ni cambia las claves que ya tiene el dispositivo', async () => {
    const dispositivo = await baseLlena();
    const otro = baseNueva();
    await sembrarVersion1(otro);
    const texto = serializarCopia(await crearCopia(otro, AHORA_DE_PRUEBA));

    expect((await importarCopia(dispositivo, texto)).ok).toBe(true);

    expect(await leerAjuste(AJUSTE_SECRETO_DE_PRUEBA.clave, dispositivo)).toBe(AJUSTE_SECRETO_DE_PRUEBA.valor);
    // Lo demás sí es lo de la copia: las tablas que esa copia traía vacías quedan vacías.
    expect(await dispositivo.pesajes.count()).toBe(0);
    expect(await dispositivo.mensajesDeIA.count()).toBe(0);
  });

  it('un secreto escrito a mano en un archivo no entra en el dispositivo ni sustituye al que hay', async () => {
    const archivo = await archivoDe(await baseLlena());
    archivo.datos.ajustes!.push({ clave: 'secreto.ia.clave.claude', valor: 'clave-colada-en-el-archivo' }, { clave: 'secreto.otra', valor: 'x' });
    const texto = JSON.stringify(archivo);

    const lectura = leerCopia(texto);
    if (!lectura.ok) throw new Error(lectura.motivo);
    expect(lectura.copia.datos.ajustes.some((a) => a.clave.startsWith('secreto.'))).toBe(false);

    const nuevo = baseNueva();
    await importarCopia(nuevo, texto);
    expect(await leerAjuste('secreto.ia.clave.claude', nuevo)).toBeUndefined();
    expect(await leerAjuste('secreto.otra', nuevo)).toBeUndefined();

    const conClave = await baseLlena();
    await importarCopia(conClave, texto);
    expect(await leerAjuste(AJUSTE_SECRETO_DE_PRUEBA.clave, conClave)).toBe(AJUSTE_SECRETO_DE_PRUEBA.valor);
  });

  it('una copia de la versión 1 o 2 con un secreto dentro tampoco lo deja pasar', () => {
    const v1 = {
      formato: 'tandem-copia',
      version: 1,
      creada: '2026-11-20T08:00:00.000Z',
      datos: { perfil: null, ajustes: [{ clave: 'secreto.ia.clave.claude', valor: 'colada' }, { clave: 'tema', valor: 'claro' }], borradores: [] },
    };
    const lectura = leerCopia(JSON.stringify(v1));
    expect(lectura.ok && lectura.copia.datos.ajustes).toEqual([{ clave: 'tema', valor: 'claro' }]);
  });
});

describe('las fotos en la copia', () => {
  it('por defecto no van: el archivo es pequeño, lleva `fotos: null` y su nombre lo dice', async () => {
    const base = await baseLlena();
    const sin = serializarCopia(await crearCopia(base, AHORA_DE_PRUEBA));
    const con = serializarCopia(await crearCopia(base, AHORA_DE_PRUEBA, { fotos: true }));
    expect((JSON.parse(sin) as Archivo).datos.fotos).toBeNull();
    expect((JSON.parse(con) as Archivo).datos.fotos).toHaveLength(2);
    // Dos fotos de prueba de 5000 y 300 bytes, más una miniatura de 200: en base64, un tercio más.
    expect(con.length - sin.length).toBeGreaterThan(7000);
    expect(nombreDeArchivo('2026-12-09')).toBe('tandem-2026-12-09.copia.json');
    expect(nombreDeArchivo('2026-12-09', { fotos: true })).toBe('tandem-2026-12-09-con-fotos.copia.json');
    expect(nombreDeArchivo('2026-12-09', { fotos: false })).toBe('tandem-2026-12-09.copia.json');
  });

  it('restaurar una copia sin fotos deja las fotos del dispositivo como están', async () => {
    const dispositivo = await baseLlena();
    await guardarAjuste(AJUSTE_ULTIMA_COPIA_CON_FOTOS, '2026-12-01', dispositivo);
    const fotosAntes = comparable(await dispositivo.fotos.toArray());
    const imagenesAntes = comparable(await dispositivo.imagenesDeFoto.toArray());
    const otro = baseNueva();
    await sembrarVersion1(otro);

    const lectura = await importarCopia(dispositivo, serializarCopia(await crearCopia(otro, AHORA_DE_PRUEBA)));

    expect(lectura.ok).toBe(true);
    expect(comparable(await dispositivo.fotos.toArray())).toEqual(fotosAntes);
    expect(comparable(await dispositivo.imagenesDeFoto.toArray())).toEqual(imagenesAntes);
    // La fecha de la última copia con fotos tampoco cambia: esa copia sigue siendo la que las tiene.
    expect(await leerAjuste(AJUSTE_ULTIMA_COPIA_CON_FOTOS, dispositivo)).toBe('2026-12-01');
    expect(await leerAjuste(AJUSTE_ULTIMA_COPIA, dispositivo)).toBe('2026-12-09');
  });

  it('restaurar una copia con fotos sustituye las del dispositivo por las de la copia', async () => {
    const dispositivo = baseNueva();
    await guardarFoto({ fecha: '2026-10-01', vista: 'otra', ancho: 10, alto: 10, imagen: imagenDePrueba(40, 9) }, AHORA_DE_PRUEBA, dispositivo);
    const origen = await baseLlena();

    const lectura = await importarCopia(dispositivo, serializarCopia(await crearCopia(origen, AHORA_DE_PRUEBA, { fotos: true })));

    expect(lectura.ok).toBe(true);
    expect((await leerFotos(dispositivo)).map((f) => f.vista)).toEqual(['frente', 'perfil']);
    expect(await dispositivo.imagenesDeFoto.count()).toBe(2);
    expect(await leerAjuste(AJUSTE_ULTIMA_COPIA_CON_FOTOS, dispositivo)).toBe('2026-12-09');
  });

  it('una copia antigua (versión 1 o 2) no trae fotos: tampoco toca las del dispositivo', async () => {
    const dispositivo = await baseLlena();
    const v2 = baseNueva();
    await sembrarVersion1(v2);
    await sembrarVersion2(v2);
    const { perfil, ajustes, borradores, comidasRegistradas, agua, cambiosDeDieta } = (await crearCopia(v2, AHORA_DE_PRUEBA)).datos;
    // Un archivo como los que escribía la versión 2.
    const texto = JSON.stringify({ formato: 'tandem-copia', version: 2, creada: '2026-12-01T08:00:00.000Z', datos: { perfil, ajustes, borradores, comidasRegistradas, agua, cambiosDeDieta } });

    const lectura = await importarCopia(dispositivo, texto);

    expect(lectura.ok && lectura.versionDelArchivo).toBe(2);
    expect(lectura.ok && lectura.copia.datos.fotos).toBeNull();
    expect(await dispositivo.fotos.count()).toBe(2);
    expect(await dispositivo.imagenesDeFoto.count()).toBe(2);
    expect(await dispositivo.comidasRegistradas.count()).toBe(2);
    // Las tablas que esa copia no tenía quedan vacías; la clave de la IA sigue.
    for (const tabla of ['planesDeDieta', 'alimentosPropios', 'pruebasDeNivel', 'semanasDeEntreno', 'sesionesHechas', 'sesionEnCurso', 'chequeos', 'pesajes', 'medidas', 'revisiones', 'vidaReal', 'saludDias', 'mensajesDeIA', 'memoriaDeIA', 'revisionesDeIA']) {
      expect(await dispositivo.table(tabla).count(), tabla).toBe(0);
    }
    expect(await leerAjuste(AJUSTE_SECRETO_DE_PRUEBA.clave, dispositivo)).toBe(AJUSTE_SECRETO_DE_PRUEBA.valor);
    expect(await leerAjuste(AJUSTE_ULTIMA_COPIA, dispositivo)).toBe('2026-12-01');
  });

  it('una ficha sin su imagen no entra en la copia, en vez de impedir toda la copia', async () => {
    const base = await baseLlena();
    const [primera] = await leerFotos(base);
    await base.imagenesDeFoto.delete(primera!.id);
    const copia = await crearCopia(base, AHORA_DE_PRUEBA, { fotos: true });
    expect(copia.datos.fotos?.map((f) => f.vista)).toEqual(['perfil']);
    expect(leerCopia(serializarCopia(copia)).ok).toBe(true);
  });

  it('no se aceptan fotos que no son lo que dice su ficha', async () => {
    const archivo = await archivoDe(await baseLlena(), true);
    const noImagen = btoa('<script>alert(1)</script> esto no es una foto, por mucho que lo diga la ficha');
    const casos: [string, (foto: Record<string, unknown>) => void][] = [
      ['no es una imagen', (f) => Object.assign(f, { imagen: noImagen, bytes: atob(noImagen).length })],
      ['el tamaño no coincide', (f) => Object.assign(f, { bytes: 4999 })],
      ['el formato no coincide', (f) => Object.assign(f, { tipo: 'image/png' })],
      ['no es base64', (f) => Object.assign(f, { imagen: '¡¡esto no es base64!!' })],
      ['la miniatura no es una imagen', (f) => Object.assign(f, { miniatura: noImagen })],
      ['sin imagen', (f) => delete f.imagen],
      ['vista inventada', (f) => Object.assign(f, { vista: 'selfie' })],
    ];
    for (const [nombre, estropear] of casos) {
      const mala = structuredClone(archivo);
      estropear(mala.datos.fotos![0]!);
      expect(leerCopia(JSON.stringify(mala)), nombre).toEqual({ ok: false, motivo: 'datos-no-validos' });
    }
    expect(leerCopia(JSON.stringify(archivo)).ok).toBe(true);
  });
});

describe('el gasto de la IA no baja al restaurar', () => {
  it('el contador del mes que ya lleva el dispositivo se queda; de la copia solo entran los meses que no tiene', async () => {
    // La copia, hecha a primeros de diciembre: 0,10 € en diciembre y 0,80 € en noviembre.
    const origen = baseNueva();
    await guardarAjuste('ia.gasto.2026-12', '{"eur":0.1,"peticiones":2}', origen);
    await guardarAjuste('ia.gasto.2026-11', '{"eur":0.8,"peticiones":30}', origen);
    await guardarAjuste('ia.topeEur', 3, origen);
    const texto = serializarCopia(await crearCopia(origen, AHORA_DE_PRUEBA));
    expect(texto).toContain('ia.gasto.2026-12');

    // El dispositivo, a 20 de diciembre: ya van 2,40 € este mes.
    const dispositivo = baseNueva();
    await guardarAjuste('ia.gasto.2026-12', '{"eur":2.4,"peticiones":70}', dispositivo);

    expect((await importarCopia(dispositivo, texto)).ok).toBe(true);

    // Diciembre: lo del dispositivo. Si bajara a 0,10 €, el tope de 3 € dejaría gastar otros 2,90 €.
    expect(await leerAjuste('ia.gasto.2026-12', dispositivo)).toBe('{"eur":2.4,"peticiones":70}');
    // Noviembre: el dispositivo no sabía nada, así que entra lo de la copia. El tope, como cualquier ajuste, es el de la copia.
    expect(await leerAjuste('ia.gasto.2026-11', dispositivo)).toBe('{"eur":0.8,"peticiones":30}');
    expect(await leerAjuste('ia.topeEur', dispositivo)).toBe(3);
  });

  it('en un dispositivo nuevo entra todo el gasto de la copia', async () => {
    const origen = await baseLlena();
    await guardarAjuste('ia.gasto.2026-12', '{"eur":0.5,"peticiones":9}', origen);
    await guardarAjuste('ia.gasto.2026-11', '{"eur":0.7,"peticiones":12}', origen);
    const nuevo = baseNueva();
    await importarCopia(nuevo, serializarCopia(await crearCopia(origen, AHORA_DE_PRUEBA)));
    expect(await leerAjuste('ia.gasto.2026-12', nuevo)).toBe('{"eur":0.5,"peticiones":9}');
    expect(await leerAjuste('ia.gasto.2026-11', nuevo)).toBe('{"eur":0.7,"peticiones":12}');
  });
});

describe('archivos del formato 3 que no se aceptan', () => {
  it('filas que al restaurar se pisarían: mismo identificador o mismo sitio', async () => {
    const archivo = await archivoDe(await baseLlena(), true);
    const duplicar = (tabla: string, cambios: Record<string, unknown> = {}) => {
      const mala = structuredClone(archivo);
      const lista = (tabla === 'fotos' ? mala.datos.fotos : mala.datos[tabla]) as Record<string, unknown>[];
      lista.push({ ...lista[0]!, ...cambios });
      return JSON.stringify(mala);
    };
    const casos: [string, string][] = [
      ['plan repetido', duplicar('planesDeDieta')],
      ['el mismo plan con otro identificador', duplicar('planesDeDieta', { id: 99 })],
      ['alimento propio repetido', duplicar('alimentosPropios')],
      ['el mismo código de barras en dos alimentos', duplicar('alimentosPropios', { id: 99 })],
      ['prueba de nivel repetida', duplicar('pruebasDeNivel')],
      ['la misma semana dos veces', duplicar('semanasDeEntreno')],
      ['sesión hecha repetida', duplicar('sesionesHechas')],
      ['dos chequeos el mismo día', duplicar('chequeos')],
      ['pesaje repetido', duplicar('pesajes')],
      ['dos juegos de medidas el mismo día', duplicar('medidas')],
      ['revisión repetida', duplicar('revisiones')],
      ['la misma revisión con otro identificador', duplicar('revisiones', { id: 99 })],
      ['vida real repetida', duplicar('vidaReal')],
      ['foto repetida', duplicar('fotos')],
      ['el mismo día de Salud dos veces', duplicar('saludDias')],
      ['mensaje repetido', duplicar('mensajesDeIA')],
      ['la misma memoria dos veces', duplicar('memoriaDeIA')],
      ['la misma revisión comentada dos veces', duplicar('revisionesDeIA', { comentario: 'Otro comentario.' })],
    ];
    for (const [nombre, texto] of casos) expect(leerCopia(texto), nombre).toEqual({ ok: false, motivo: 'datos-no-validos' });
    // Sin tocar, el archivo vale.
    expect(leerCopia(JSON.stringify(archivo)).ok).toBe(true);
  });

  it('un dato imposible en cualquiera de las tablas nuevas', async () => {
    const archivo = await archivoDe(await baseLlena());
    const estropear = (tabla: string, cambios: Record<string, unknown>) => {
      const mala = structuredClone(archivo);
      Object.assign((mala.datos[tabla] as Record<string, unknown>[])[0]!, cambios);
      return JSON.stringify(mala);
    };
    const casos: [string, string][] = [
      ['plan de dieta sin días', estropear('planesDeDieta', { dias: [] })],
      ['alimento con 5000 kcal', estropear('alimentosPropios', { por100g: { kcal: 5000, proteinaG: 1, grasaG: 1, carbohidratosG: 1 } })],
      ['prueba de nivel con peso imposible', estropear('pruebasDeNivel', { pesoKg: 5 })],
      ['semana que no empieza en lunes', estropear('semanasDeEntreno', { fechaLunes: '2026-12-08' })],
      ['sesión que acaba antes de empezar', estropear('sesionesHechas', { terminada: '2026-12-07T10:00:00.000Z' })],
      ['chequeo con energía 9', estropear('chequeos', { energia: 9 })],
      ['pesaje de 900 kg', estropear('pesajes', { pesoKg: 900 })],
      ['medidas sin ninguna medida', estropear('medidas', { cm: {} })],
      ['revisión de un experto que no existe', estropear('revisiones', { experto: 'pepe' })],
      ['revisión con un aviso que el motor no tiene', estropear('revisiones', { avisos: ['vas-muy-bien'] })],
      ['revisión sin la lista de avisos', estropear('revisiones', { avisos: undefined })],
      ['día saltado de dos días', estropear('vidaReal', { hasta: '2026-12-06' })],
      ['día de Salud con 40 horas de sueño', estropear('saludDias', { suenoHoras: 40 })],
      ['mensaje de alguien que no es ni el usuario ni el experto', estropear('mensajesDeIA', { rol: 'nadie' })],
      ['mensaje con una fecha que no es una fecha', estropear('mensajesDeIA', { fecha: 'ayer' })],
      ['mensaje desmesurado', estropear('mensajesDeIA', { texto: 'x'.repeat(100_001) })],
      ['mensaje con una propuesta sin estado', estropear('mensajesDeIA', { propuestas: [{ resumen: 'Algo' }] })],
      ['memoria de nadie', estropear('memoriaDeIA', { clave: 'pepe' })],
      ['revisión comentada de un experto que no existe', estropear('revisionesDeIA', { experto: 'pepe' })],
      ['revisión comentada sin clave', estropear('revisionesDeIA', { clave: '' })],
    ];
    for (const [nombre, texto] of casos) expect(leerCopia(texto), nombre).toEqual({ ok: false, motivo: 'datos-no-validos' });

    const resumenRaro = structuredClone(archivo);
    const memoriaDeNuria = (resumenRaro.datos.memoriaDeIA as Record<string, unknown>[]).find((f) => f.clave === 'nuria')!;
    memoriaDeNuria.resumidos = -1;
    expect(leerCopia(JSON.stringify(resumenRaro)), 'resumen con un número de mensajes negativo').toEqual({ ok: false, motivo: 'datos-no-validos' });
    const notasRaras = structuredClone(archivo);
    (notasRaras.datos.memoriaDeIA as Record<string, unknown>[]).find((f) => f.clave === 'notas')!.notas = [{ texto: 'Sin experto', fecha: '2026-12-09T09:00:00.000Z' }];
    expect(leerCopia(JSON.stringify(notasRaras)), 'nota sin experto').toEqual({ ok: false, motivo: 'datos-no-validos' });

    const sesionRara = structuredClone(archivo);
    sesionRara.datos.sesionEnCurso = { id: 'actual', algo: 'raro' };
    expect(leerCopia(JSON.stringify(sesionRara))).toEqual({ ok: false, motivo: 'datos-no-validos' });
    const sinTabla = structuredClone(archivo);
    delete sinTabla.datos.pesajes;
    expect(leerCopia(JSON.stringify(sinTabla))).toEqual({ ok: false, motivo: 'datos-no-validos' });
  });

  it('un archivo rechazado no cambia nada de lo guardado, en ninguna tabla', async () => {
    const base = await baseLlena();
    const antes = await contenidoComparable(base);
    const archivo = await archivoDe(base, true);
    (archivo.datos.pesajes as Record<string, unknown>[])[0]!.pesoKg = 900;

    expect(await importarCopia(base, JSON.stringify(archivo))).toEqual({ ok: false, motivo: 'datos-no-validos' });
    expect(await importarCopia(base, JSON.stringify({ ...archivo, version: 4 }))).toEqual({ ok: false, motivo: 'version-no-compatible' });

    expect(await contenidoComparable(base)).toEqual(antes);
  });
});

describe('restaurar es todo o nada', () => {
  it('si falla al final, después de vaciar y de escribir casi todo, ninguna tabla cambia: ni las fotos ni las claves', async () => {
    const destino = await baseLlena();
    const antes = await contenidoComparable(destino);
    const origen = baseNueva();
    await sembrarVersion1(origen);
    const copia = await crearCopia(origen, AHORA_DE_PRUEBA, { fotos: true });
    // Una foto con un identificador que IndexedDB no admite como clave: falla en lo último que se escribe.
    const rota = { ...copia, datos: { ...copia.datos, fotos: [{ id: { no: 'es una clave' }, imagen: imagenDePrueba() }] } } as unknown as typeof copia;

    await expect(restaurarCopia(destino, rota)).rejects.toThrow();

    expect(await contenidoComparable(destino)).toEqual(antes);
  });

  it('si falla a mitad, tampoco', async () => {
    const destino = await baseLlena();
    const antes = await contenidoComparable(destino);
    const copia = await crearCopia(baseNueva(), AHORA_DE_PRUEBA);
    const rota = { ...copia, datos: { ...copia.datos, pesajes: [{ id: { no: 'es una clave' } }] } } as unknown as typeof copia;
    await expect(restaurarCopia(destino, rota)).rejects.toThrow();
    expect(await contenidoComparable(destino)).toEqual(antes);
  });
});

describe('exportar con el formato 3', () => {
  const entregar = () => {
    const entregas: { texto: string; nombre: string }[] = [];
    return {
      entregas,
      guardar: async (texto: string, nombre: string) => {
        entregas.push({ texto, nombre });
        return 'guardada' as const;
      },
    };
  };

  it('sin fotos anota la copia; con fotos anota además la copia con fotos', async () => {
    const base = await baseLlena();
    const sin = entregar();
    expect(await exportarCopia(base, AHORA_DE_PRUEBA, '2026-12-09', sin.guardar)).toBe('guardada');
    expect(sin.entregas[0]!.nombre).toBe('tandem-2026-12-09.copia.json');
    expect(await leerAjuste(AJUSTE_ULTIMA_COPIA, base)).toBe('2026-12-09');
    expect(await leerAjuste(AJUSTE_ULTIMA_COPIA_CON_FOTOS, base)).toBeUndefined();

    const con = entregar();
    expect(await exportarCopia(base, AHORA_DE_PRUEBA, '2026-12-10', con.guardar, { fotos: true })).toBe('guardada');
    expect(con.entregas[0]!.nombre).toBe('tandem-2026-12-10-con-fotos.copia.json');
    expect(await leerAjuste(AJUSTE_ULTIMA_COPIA, base)).toBe('2026-12-10');
    expect(await leerAjuste(AJUSTE_ULTIMA_COPIA_CON_FOTOS, base)).toBe('2026-12-10');
    // Lo entregado se puede volver a leer, y no lleva la clave de la IA.
    const lectura = leerCopia(con.entregas[0]!.texto);
    expect(lectura.ok && lectura.copia.datos.fotos).toHaveLength(2);
    expect(con.entregas[0]!.texto).not.toContain(AJUSTE_SECRETO_DE_PRUEBA.valor);
  });

  it('si el archivo no cabría, no se entrega nada ni se anota ninguna copia', async () => {
    const base = await baseLlena();
    const { entregas, guardar } = entregar();
    expect(await exportarCopia(base, AHORA_DE_PRUEBA, '2026-12-09', guardar, { fotos: true, bytesMaximos: 20_000 })).toBe('demasiado-grande');
    expect(entregas).toEqual([]);
    expect(await leerAjuste(AJUSTE_ULTIMA_COPIA, base)).toBeUndefined();
    // El tope no se puede subir por encima del que la app sabe leer.
    expect(await exportarCopia(base, AHORA_DE_PRUEBA, '2026-12-09', guardar, { bytesMaximos: TAMANO_MAXIMO_DE_COPIA_BYTES * 10 })).toBe('guardada');
    // Y el lector de archivos admite justo ese tamaño: lo que se exporta se puede importar.
    expect(TAMANO_MAXIMO_BYTES).toBe(TAMANO_MAXIMO_DE_COPIA_BYTES);
  });

  it('si algo guardado en el dispositivo haría la copia imposible de restaurar, no se entrega y se dice', async () => {
    const base = await baseLlena();
    // Una fila que ninguna función de la app escribiría (solo llegaría aquí por un fallo).
    await base.pesajes.add({ fecha: 'ayer', pesoKg: -5 } as FilaPesaje);
    const { entregas, guardar } = entregar();
    expect(await exportarCopia(base, AHORA_DE_PRUEBA, '2026-12-09', guardar)).toBe('copia-no-valida');
    expect(await exportarCopia(base, AHORA_DE_PRUEBA, '2026-12-09', guardar, { fotos: true })).toBe('copia-no-valida');
    expect(entregas).toEqual([]);
    expect(await leerAjuste(AJUSTE_ULTIMA_COPIA, base)).toBeUndefined();
  });

  it('una base vacía y una con solo el perfil se exportan y se restauran', async () => {
    for (const sembrar of [async () => undefined, sembrarVersion1]) {
      const base = baseNueva();
      await sembrar(base);
      const { entregas, guardar } = entregar();
      expect(await exportarCopia(base, AHORA_DE_PRUEBA, '2026-12-09', guardar, { fotos: true })).toBe('guardada');
      const destino = baseNueva();
      expect((await importarCopia(destino, entregas[0]!.texto)).ok).toBe(true);
    }
    const base = baseNueva();
    await sembrarVersion1(base);
    const lectura = leerCopia(serializarCopia(await crearCopia(base, AHORA_DE_PRUEBA)));
    expect(lectura.ok && lectura.copia.datos.perfil?.perfil).toEqual(PERFIL_DE_PRUEBA);
  });
});
