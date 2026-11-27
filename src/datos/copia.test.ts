import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { BaseTandem, guardarAjuste, guardarPerfil, leerAjuste, leerPerfil } from './bd';
import {
  crearCopia,
  FORMATO_COPIA,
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
});
