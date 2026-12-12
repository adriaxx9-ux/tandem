import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { BaseTandem } from '../bd';
import { borrarTodo } from '../borrado';
import { AJUSTE_SECRETO_DE_PRUEBA, SALUD_DE_PRUEBA, VIDA_REAL_DE_PRUEBA, contenidoDe, llenarBase } from '../datosDePrueba';
import { leerPerfilComprobado } from '../perfilGuardado';
import { cubre, hayVidaReal, borrarVidaReal, corregirVidaReal, leerVidaRealDelDia, leerVidaRealEntre, registrarVidaReal, terminarVidaReal } from '../vidaReal/vidaReal';
import { DIAS_MAXIMOS_POR_IMPORTACION } from './esquemas';
import { borrarSalud, fusionarDiaDeSalud, importarSalud, leerSaludDelDia, leerSaludEntre, leerUltimoDiaDeSalud } from './salud';

let contador = 0;
function baseNueva(): BaseTandem {
  contador += 1;
  return new BaseTandem(`salud-${contador}`);
}

const PRIMERA = new Date('2026-12-09T20:00:00.000Z');
const SEGUNDA = new Date('2026-12-10T08:00:00.000Z');

describe('importar de Salud', () => {
  it('importar dos veces lo mismo deja la tabla idéntica: ni filas nuevas ni entrenamientos repetidos', async () => {
    const base = baseNueva();
    expect(await importarSalud(SALUD_DE_PRUEBA, PRIMERA, base)).toEqual({ ok: true, valor: { nuevos: 2, actualizados: 0, sinCambios: 0 } });
    const antes = await base.saludDias.toArray();

    expect(await importarSalud(SALUD_DE_PRUEBA, SEGUNDA, base)).toEqual({ ok: true, valor: { nuevos: 0, actualizados: 0, sinCambios: 2 } });
    // Ni siquiera cambia la marca de importación: no ha entrado nada nuevo.
    expect(await base.saludDias.toArray()).toEqual(antes);
    expect(antes).toHaveLength(2);
    expect(antes[1]!.entrenamientos).toHaveLength(1);
    expect(antes.map((d) => d.importado)).toEqual([PRIMERA.toISOString(), PRIMERA.toISOString()]);
  });

  it('lo mismo con los campos en otro orden también cuenta como igual', async () => {
    const base = baseNueva();
    await importarSalud(SALUD_DE_PRUEBA, PRIMERA, base);
    const reordenado = [
      { entrenamientos: [{ kcal: 310, minutos: 52, tipo: 'Entrenamiento de fuerza', hora: '18:05' }], caloriasActivas: 510, suenoHoras: 6, fecha: '2026-12-09' },
    ];
    expect(await importarSalud(reordenado, SEGUNDA, base)).toEqual({ ok: true, valor: { nuevos: 0, actualizados: 0, sinCambios: 1 } });
  });

  it('una importación posterior actualiza lo que trae y conserva lo que no trae', async () => {
    const base = baseNueva();
    await importarSalud(SALUD_DE_PRUEBA, PRIMERA, base);
    const resumen = await importarSalud(
      [
        // El día 9: llegan más calorías, el pulso que faltaba y un segundo entrenamiento; el sueño no viene.
        {
          fecha: '2026-12-09',
          caloriasActivas: 640,
          pulsoEnReposo: 57,
          entrenamientos: [
            { hora: '18:05', tipo: 'Entrenamiento de fuerza', minutos: 55, kcal: 330 }, // el mismo, ya terminado
            { hora: '07:10', tipo: 'Caminata', minutos: 25, distanciaKm: 2.1 },
          ],
        },
        { fecha: '2026-12-10', suenoHoras: 7.5 },
      ],
      SEGUNDA,
      base,
    );
    expect(resumen).toEqual({ ok: true, valor: { nuevos: 1, actualizados: 1, sinCambios: 0 } });
    expect(await leerSaludDelDia('2026-12-09', base)).toEqual({
      fecha: '2026-12-09',
      suenoHoras: 6, // se conserva
      pulsoEnReposo: 57,
      caloriasActivas: 640,
      entrenamientos: [
        { hora: '07:10', tipo: 'Caminata', minutos: 25, distanciaKm: 2.1 },
        { hora: '18:05', tipo: 'Entrenamiento de fuerza', minutos: 55, kcal: 330 },
      ],
      importado: SEGUNDA.toISOString(),
    });
    // El día 8 no venía: sigue igual.
    expect(await leerSaludDelDia('2026-12-08', base)).toMatchObject({ pesoKg: 79.8, pasos: 8300, importado: PRIMERA.toISOString() });
    expect((await leerSaludEntre('2026-12-09', '2026-12-31', base)).map((d) => d.fecha)).toEqual(['2026-12-09', '2026-12-10']);
    expect((await leerUltimoDiaDeSalud(base))?.fecha).toBe('2026-12-10');
    expect(await leerSaludDelDia('2026-12-11', base)).toBeNull();
  });

  it('los entrenamientos sin hora se reconocen por el tipo y los minutos', () => {
    const previo = { fecha: '2026-12-09', entrenamientos: [{ tipo: 'Yoga', minutos: 30 }], importado: 'x' };
    const mismo = fusionarDiaDeSalud(previo, { fecha: '2026-12-09', entrenamientos: [{ tipo: 'yoga', minutos: 30, kcal: 90 }] }, 'y');
    expect(mismo.entrenamientos).toEqual([{ tipo: 'yoga', minutos: 30, kcal: 90 }]);
    const otro = fusionarDiaDeSalud(previo, { fecha: '2026-12-09', entrenamientos: [{ tipo: 'Yoga', minutos: 45 }] }, 'y');
    expect(otro.entrenamientos).toHaveLength(2);
  });

  it('si un solo día no vale, no entra nada de la importación', async () => {
    const base = baseNueva();
    await importarSalud(SALUD_DE_PRUEBA, PRIMERA, base);
    const antes = await base.saludDias.toArray();
    const malas: unknown[] = [
      [{ fecha: '2026-12-10', suenoHoras: 7 }, { fecha: '2026-12-11', suenoHoras: 40 }],
      [{ fecha: '2026-12-10', pulsoEnReposo: 5 }],
      [{ fecha: '2026-12-10', caloriasActivas: -10 }],
      [{ fecha: '2026-12-10', pesoKg: 500 }],
      [{ fecha: '2026-12-10', pasos: 12.5 }],
      [{ fecha: '10/12/2026', suenoHoras: 7 }],
      [{ fecha: '2026-12-10', entrenamientos: [{ tipo: '', minutos: 30 }] }],
      [{ fecha: '2026-12-10', entrenamientos: [{ tipo: 'Carrera', minutos: 30, hora: '7 de la tarde' }] }],
      [{ fecha: '2026-12-10', suenoHoras: 7 }, { fecha: '2026-12-10', suenoHoras: 8 }], // el mismo día dos veces
      Array.from({ length: DIAS_MAXIMOS_POR_IMPORTACION + 1 }, () => ({ fecha: '2026-12-10' })),
      { fecha: '2026-12-10' },
      'sueño: 7 horas',
      null,
    ];
    for (const [i, mala] of malas.entries()) expect(await importarSalud(mala, SEGUNDA, base), `caso ${i}`).toMatchObject({ ok: false, motivo: 'datos-no-validos' });
    expect(await base.saludDias.toArray()).toEqual(antes);
  });

  it('una importación vacía no hace nada; borrar lo importado dice cuántos días había', async () => {
    const base = baseNueva();
    expect(await importarSalud([], PRIMERA, base)).toEqual({ ok: true, valor: { nuevos: 0, actualizados: 0, sinCambios: 0 } });
    expect(await leerUltimoDiaDeSalud(base)).toBeNull();
    await importarSalud(SALUD_DE_PRUEBA, PRIMERA, base);
    expect(await borrarSalud(base)).toBe(2);
    expect(await borrarSalud(base)).toBe(0);
  });
});

describe('vida real: días saltados, viajes y enfermedades', () => {
  it('se guardan con su primer y su último día y se encuentran por el día que cubren', async () => {
    const base = baseNueva();
    for (const v of VIDA_REAL_DE_PRUEBA) expect((await registrarVidaReal(v, base)).ok, v.tipo).toBe(true);

    expect((await leerVidaRealDelDia('2026-12-05', base)).map((v) => v.tipo)).toEqual(['dia-saltado']);
    expect(await leerVidaRealDelDia('2026-12-06', base)).toEqual([]);
    // La enfermedad sigue abierta: cubre desde su primer día en adelante, también durante el viaje.
    expect((await leerVidaRealDelDia('2026-12-22', base)).map((v) => v.tipo)).toEqual(['enfermedad', 'viaje']);
    const todo = await leerVidaRealEntre('2026-12-01', '2026-12-31', base);
    expect(todo.map((v) => v.tipo)).toEqual(['dia-saltado', 'enfermedad', 'viaje']);
    expect(hayVidaReal(todo, 'dia-saltado', '2026-12-05')).toBe(true);
    expect(hayVidaReal(todo, 'dia-saltado', '2026-12-06')).toBe(false);
    expect(hayVidaReal(todo, 'viaje', '2026-12-27')).toBe(true);
    expect(hayVidaReal(todo, 'viaje', '2026-12-28')).toBe(false);
    expect(await leerVidaRealEntre('2026-12-31', '2026-12-01', base)).toEqual([]);
  });

  it('terminar pone el último día; dos del mismo tipo no se pisan', async () => {
    const base = baseNueva();
    const enfermedad = await registrarVidaReal(VIDA_REAL_DE_PRUEBA[2], base);
    if (!enfermedad.ok) throw new Error('sin enfermedad');
    // Otra enfermedad mientras la primera sigue abierta: no.
    expect(await registrarVidaReal({ ...VIDA_REAL_DE_PRUEBA[2], desde: '2026-12-15' }, base)).toEqual({ ok: false, motivo: 'ya-existe' });

    const terminada = await terminarVidaReal(enfermedad.valor.id, '2026-12-12', base);
    expect(terminada.ok && terminada.valor).toMatchObject({ desde: '2026-12-09', hasta: '2026-12-12', detalle: { gravedad: 'leve' } });
    expect(cubre(terminada.ok ? terminada.valor : { desde: 'x', hasta: null }, '2026-12-13')).toBe(false);
    // Ya cerrada, cabe otra después; y no se puede terminar antes de empezar.
    expect((await registrarVidaReal({ ...VIDA_REAL_DE_PRUEBA[2], desde: '2026-12-15' }, base)).ok).toBe(true);
    expect(await terminarVidaReal(enfermedad.valor.id, '2026-12-01', base)).toMatchObject({ ok: false, motivo: 'datos-no-validos' });
    expect(await terminarVidaReal(enfermedad.valor.id, '2026-12-20', base)).toEqual({ ok: false, motivo: 'ya-existe' });
    expect(await terminarVidaReal(999, '2026-12-20', base)).toEqual({ ok: false, motivo: 'no-existe' });

    const corregida = await corregirVidaReal(enfermedad.valor.id, { ...VIDA_REAL_DE_PRUEBA[2], hasta: '2026-12-11', nota: 'Catarro' }, base);
    expect(corregida.ok && corregida.valor).toMatchObject({ hasta: '2026-12-11', nota: 'Catarro' });
    expect((await borrarVidaReal(enfermedad.valor.id, base)).ok).toBe(true);
    expect(await borrarVidaReal(enfermedad.valor.id, base)).toEqual({ ok: false, motivo: 'no-existe' });
  });

  it('lo imposible no se guarda', async () => {
    const base = baseNueva();
    const [saltado, viaje, enfermedad] = VIDA_REAL_DE_PRUEBA;
    const malos: unknown[] = [
      { ...saltado, hasta: '2026-12-06' }, // un día saltado es un solo día
      { ...saltado, hasta: null },
      { ...viaje, hasta: null }, // un viaje lleva fecha de vuelta
      { ...viaje, hasta: '2026-12-19' },
      { ...enfermedad, tipo: 'vacaciones' },
      { ...enfermedad, desde: 'hoy' },
      { ...enfermedad, creado: 'ahora' },
      { ...enfermedad, detalle: { texto: 'x'.repeat(6000) } },
    ];
    for (const [i, malo] of malos.entries()) expect(await registrarVidaReal(malo, base), `caso ${i}`).toMatchObject({ ok: false, motivo: 'datos-no-validos' });
    expect(await base.vidaReal.count()).toBe(0);
  });
});

describe('borrar todos los datos del dispositivo', () => {
  it('vacía todas las tablas, también las claves de la IA y las fotos, y la app vuelve a estar como recién instalada', async () => {
    const base = baseNueva();
    await llenarBase(base);
    const antes = await contenidoDe(base);
    // La base de prueba tiene algo en cada tabla: si se añade una tabla y no se siembra, esto avisa.
    const vacias = Object.entries(antes).filter(([, filas]) => filas.length === 0).map(([tabla]) => tabla);
    expect(vacias).toEqual([]);
    expect(await base.ajustes.get(AJUSTE_SECRETO_DE_PRUEBA.clave)).toBeDefined();

    await borrarTodo(base);

    for (const tabla of base.tables) expect(await tabla.count(), tabla.name).toBe(0);
    expect(await leerPerfilComprobado(base)).toEqual({ estado: 'sin-perfil' });
    // Se puede volver a empezar sin problema, y los identificadores no chocan con nada.
    await llenarBase(base);
    expect(await base.pesajes.count()).toBe(1);
  });

  it('borrar una base vacía no falla', async () => {
    const base = baseNueva();
    await borrarTodo(base);
    expect(await base.perfil.count()).toBe(0);
  });
});
