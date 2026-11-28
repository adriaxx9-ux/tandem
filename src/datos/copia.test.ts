import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { BaseTandem, guardarAjuste, guardarPerfil, leerAjuste, leerPerfil } from './bd';
import { leerPerfilComprobado } from './perfilGuardado';
import {
  AJUSTE_ULTIMA_COPIA,
  crearCopia,
  diasDesdeUltimaCopia,
  exportarCopia,
  FORMATO_COPIA,
  importarCopia,
  leerCopia,
  nombreDeArchivo,
  restaurarCopia,
  serializarCopia,
  tocaHacerCopia,
  VERSION_COPIA,
} from './copia';
import { PERFIL_DE_PRUEBA } from './perfilDePrueba';

let contador = 0;
/** Cada prueba usa su propia base para que no compartan datos. */
function baseNueva(): BaseTandem {
  contador += 1;
  return new BaseTandem(`prueba-${contador}`);
}

const AHORA = new Date('2026-11-27T10:00:00.000Z');

async function baseConDatos(): Promise<BaseTandem> {
  const base = baseNueva();
  await guardarPerfil(PERFIL_DE_PRUEBA, AHORA, base);
  await guardarAjuste('tema', 'oscuro', base);
  await guardarAjuste('agua.objetivoMl', 2000, base);
  await base.borradores.put({ id: 'cuestionario', datos: { paso: 3 }, actualizado: AHORA.toISOString() });
  return base;
}

describe('base de datos', () => {
  it('una base vacía no tiene perfil', async () => {
    expect(await leerPerfil(baseNueva())).toBeNull();
  });

  it('la lectura comprobada distingue entre sin perfil, perfil válido y perfil con otra forma', async () => {
    const vacia = baseNueva();
    expect(await leerPerfilComprobado(vacia)).toEqual({ estado: 'sin-perfil' });

    const buena = await baseConDatos();
    expect(await leerPerfilComprobado(buena)).toEqual({ estado: 'ok', perfil: PERFIL_DE_PRUEBA });

    // Lo que QA encontró: un perfil guardado con otra forma dejaba la app en blanco.
    const rota = baseNueva();
    await rota.perfil.put({ id: 'yo', perfil: {} as typeof PERFIL_DE_PRUEBA, actualizado: AHORA.toISOString() });
    expect(await leerPerfilComprobado(rota)).toEqual({ estado: 'no-valido' });
    // No se borra: sigue ahí por si una versión posterior sabe leerlo.
    expect(await rota.perfil.count()).toBe(1);

    const sinNombre = baseNueva();
    const { nombre: _nombre, ...resto } = PERFIL_DE_PRUEBA;
    await sinNombre.perfil.put({ id: 'yo', perfil: resto as typeof PERFIL_DE_PRUEBA, actualizado: AHORA.toISOString() });
    expect(await leerPerfilComprobado(sinNombre)).toEqual({ estado: 'no-valido' });
  });

  it('guarda y lee el perfil y los ajustes', async () => {
    const base = await baseConDatos();
    expect(await leerPerfil(base)).toEqual(PERFIL_DE_PRUEBA);
    expect(await leerAjuste('tema', base)).toBe('oscuro');
    expect(await leerAjuste('no-existe', base)).toBeUndefined();
  });
});

describe('copia de seguridad', () => {
  it('lleva el formato, la versión y la fecha', async () => {
    const copia = await crearCopia(await baseConDatos(), AHORA);
    expect(copia.formato).toBe(FORMATO_COPIA);
    expect(copia.version).toBe(VERSION_COPIA);
    expect(copia.creada).toBe('2026-11-27T10:00:00.000Z');
  });

  it('ida y vuelta: exportar, leer el archivo y restaurar en otro dispositivo deja lo mismo', async () => {
    const origen = await baseConDatos();
    const texto = serializarCopia(await crearCopia(origen, AHORA));

    const lectura = leerCopia(texto);
    expect(lectura.ok).toBe(true);
    if (!lectura.ok) return;

    const destino = baseNueva();
    await restaurarCopia(destino, lectura.copia);

    expect(await leerPerfil(destino)).toEqual(PERFIL_DE_PRUEBA);
    expect(await leerAjuste('tema', destino)).toBe('oscuro');
    expect(await leerAjuste('agua.objetivoMl', destino)).toBe(2000);
    expect(await destino.borradores.get('cuestionario')).toEqual({
      id: 'cuestionario',
      datos: { paso: 3 },
      actualizado: AHORA.toISOString(),
    });
    // Una segunda copia del destino es idéntica a la primera, salvo la fecha de creación.
    expect((await crearCopia(destino, AHORA)).datos).toEqual(lectura.copia.datos);
  });

  it('restaurar sustituye lo que hubiera: no mezcla datos viejos con nuevos', async () => {
    const destino = baseNueva();
    await guardarAjuste('ajuste-viejo', true, destino);
    const copia = await crearCopia(await baseConDatos(), AHORA);

    await restaurarCopia(destino, copia);

    expect(await leerAjuste('ajuste-viejo', destino)).toBeUndefined();
    expect(await destino.ajustes.count()).toBe(2);
  });

  it('si la restauración falla a medias, la base queda como estaba', async () => {
    const destino = await baseConDatos();
    const copia = await crearCopia(baseNueva(), AHORA);
    // Un ajuste sin clave no se puede guardar: fuerza el fallo después de haber vaciado las tablas.
    const rota = { ...copia, datos: { ...copia.datos, ajustes: [{ valor: 1 }] } } as unknown as typeof copia;

    await expect(restaurarCopia(destino, rota)).rejects.toThrow();

    expect(await leerPerfil(destino)).toEqual(PERFIL_DE_PRUEBA);
    expect(await destino.ajustes.count()).toBe(2);
    expect(await destino.borradores.count()).toBe(1);
  });

  it('una base vacía también se puede copiar y restaurar', async () => {
    const copia = await crearCopia(baseNueva(), AHORA);
    expect(copia.datos.perfil).toBeNull();
    const lectura = leerCopia(serializarCopia(copia));
    expect(lectura.ok).toBe(true);
  });

  it('el nombre del archivo lleva la fecha', () => {
    expect(nombreDeArchivo('2026-11-27')).toBe('tandem-2026-11-27.copia.json');
  });
});

describe('archivos que no son una copia válida', () => {
  it('texto que no es JSON', () => {
    expect(leerCopia('esto no es una copia')).toEqual({ ok: false, motivo: 'no-es-json' });
  });

  it('JSON de otra cosa', () => {
    expect(leerCopia('{"hola":"mundo"}')).toEqual({ ok: false, motivo: 'no-es-una-copia' });
    expect(leerCopia('[1,2,3]')).toEqual({ ok: false, motivo: 'no-es-una-copia' });
    expect(leerCopia('null')).toEqual({ ok: false, motivo: 'no-es-una-copia' });
  });

  it('copia de una versión que esta app no conoce', async () => {
    const copia = await crearCopia(await baseConDatos(), AHORA);
    const futura = JSON.stringify({ ...copia, version: 99 });
    expect(leerCopia(futura)).toEqual({ ok: false, motivo: 'version-no-compatible' });
  });

  it('una versión anterior o ilegible no se presenta como "más nueva"', async () => {
    const copia = await crearCopia(await baseConDatos(), AHORA);
    expect(leerCopia(JSON.stringify({ ...copia, version: 0 }))).toEqual({ ok: false, motivo: 'no-es-una-copia' });
    expect(leerCopia(JSON.stringify({ ...copia, version: '2' }))).toEqual({ ok: false, motivo: 'no-es-una-copia' });
  });

  it('copia con la fecha de creación ilegible: la app la enseña al restaurar, así que no se acepta', async () => {
    const copia = await crearCopia(await baseConDatos(), AHORA);
    for (const creada of ['ayer por la tarde', '', '2026-13-45T99:00:00Z', '20/11/2026']) {
      expect(leerCopia(JSON.stringify({ ...copia, creada })), creada).toEqual({ ok: false, motivo: 'datos-no-validos' });
    }
  });

  it('copia con un dato imposible dentro', async () => {
    const copia = await crearCopia(await baseConDatos(), AHORA);
    const manipulada = JSON.parse(serializarCopia(copia)) as { datos: { perfil: { perfil: { pesoKg: number } } } };
    manipulada.datos.perfil.perfil.pesoKg = 9999;
    expect(leerCopia(JSON.stringify(manipulada))).toEqual({ ok: false, motivo: 'datos-no-validos' });
  });

  it('un archivo rechazado no toca lo que ya había guardado', async () => {
    const base = await baseConDatos();
    const lectura = leerCopia('{"formato":"tandem-copia","version":1,"creada":"x","datos":{}}');
    expect(lectura.ok).toBe(false);
    // No hay copia que restaurar, así que la base sigue intacta.
    expect(await leerPerfil(base)).toEqual(PERFIL_DE_PRUEBA);
    expect(await base.ajustes.count()).toBe(2);
  });
});

describe('exportar', () => {
  it('entrega el archivo con su nombre y anota la fecha de la copia', async () => {
    const base = await baseConDatos();
    const entregas: Array<{ texto: string; nombre: string }> = [];

    const resultado = await exportarCopia(base, AHORA, '2026-11-27', async (texto, nombre) => {
      entregas.push({ texto, nombre });
      return 'guardada';
    });

    expect(resultado).toBe('guardada');
    expect(entregas).toHaveLength(1);
    expect(entregas[0]?.nombre).toBe('tandem-2026-11-27.copia.json');
    expect(leerCopia(entregas[0]?.texto ?? '').ok).toBe(true);
    expect(await leerAjuste(AJUSTE_ULTIMA_COPIA, base)).toBe('2026-11-27');
  });

  it('si el usuario cancela, no se anota ninguna copia', async () => {
    const base = await baseConDatos();
    const resultado = await exportarCopia(base, AHORA, '2026-11-27', async () => 'cancelada');
    expect(resultado).toBe('cancelada');
    expect(await leerAjuste(AJUSTE_ULTIMA_COPIA, base)).toBeUndefined();
  });

  it('si la entrega falla, el error sale y no se anota ninguna copia', async () => {
    const base = await baseConDatos();
    const exportacion = exportarCopia(base, AHORA, '2026-11-27', async () => {
      throw new Error('sin permiso');
    });
    await expect(exportacion).rejects.toThrow('sin permiso');
    expect(await leerAjuste(AJUSTE_ULTIMA_COPIA, base)).toBeUndefined();
  });
});

describe('importar', () => {
  it('restaura una copia válida y anota su fecha como última copia', async () => {
    const texto = serializarCopia(await crearCopia(await baseConDatos(), AHORA));
    const destino = baseNueva();

    const lectura = await importarCopia(destino, texto);

    expect(lectura.ok).toBe(true);
    expect(await leerPerfil(destino)).toEqual(PERFIL_DE_PRUEBA);
    expect(await leerAjuste(AJUSTE_ULTIMA_COPIA, destino)).toBe('2026-11-27');
  });

  it('un archivo que no es una copia no cambia nada de lo guardado', async () => {
    const base = await baseConDatos();
    const antes = (await crearCopia(base, AHORA)).datos;

    const lectura = await importarCopia(base, '{"formato":"otra-cosa"}');

    expect(lectura).toEqual({ ok: false, motivo: 'no-es-una-copia' });
    expect((await crearCopia(base, AHORA)).datos).toEqual(antes);
  });

  it('una copia con un dato imposible tampoco cambia nada', async () => {
    const base = await baseConDatos();
    const antes = (await crearCopia(base, AHORA)).datos;
    const manipulada = JSON.parse(serializarCopia(await crearCopia(base, AHORA))) as {
      datos: { perfil: { perfil: { alturaCm: number } } };
    };
    manipulada.datos.perfil.perfil.alturaCm = 5;

    const lectura = await importarCopia(base, JSON.stringify(manipulada));

    expect(lectura).toEqual({ ok: false, motivo: 'datos-no-validos' });
    expect((await crearCopia(base, AHORA)).datos).toEqual(antes);
  });
});

describe('recordatorio de copia', () => {
  it('toca si nunca se ha hecho', () => {
    expect(tocaHacerCopia(undefined, '2026-11-27')).toBe(true);
  });

  it('no toca antes de 14 días y sí al cumplirlos', () => {
    expect(tocaHacerCopia('2026-11-20', '2026-11-27')).toBe(false);
    expect(tocaHacerCopia('2026-11-14', '2026-11-27')).toBe(false);
    expect(tocaHacerCopia('2026-11-13', '2026-11-27')).toBe(true);
  });

  it('una fecha guardada ilegible cuenta como "toca"', () => {
    expect(tocaHacerCopia('ayer', '2026-11-27')).toBe(true);
  });

  it('cuenta los días desde la última copia', () => {
    expect(diasDesdeUltimaCopia('2026-11-27', '2026-11-27')).toBe(0);
    expect(diasDesdeUltimaCopia('2026-11-13', '2026-11-27')).toBe(14);
    expect(diasDesdeUltimaCopia('2026-10-28', '2026-11-27')).toBe(30);
  });

  it('sin copia o con una fecha ilegible no hay días que contar', () => {
    expect(diasDesdeUltimaCopia(undefined, '2026-11-27')).toBeUndefined();
    expect(diasDesdeUltimaCopia('ayer', '2026-11-27')).toBeUndefined();
  });

  it('una copia con fecha posterior a hoy (reloj cambiado) cuenta como hecha hoy', () => {
    expect(diasDesdeUltimaCopia('2026-12-05', '2026-11-27')).toBe(0);
    expect(tocaHacerCopia('2026-12-05', '2026-11-27')).toBe(false);
  });
});
