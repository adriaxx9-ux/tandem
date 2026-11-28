import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { GRAMOS_MAXIMOS_REGISTRO } from '../../motor/dieta/cambios';
import datos from '../alimentos/alimentos.json';
import { crearCatalogo } from '../alimentos/base';
import { BaseTandem } from '../bd';
import { aguaPorDia, borrarAgua, corregirAgua, leerAguaDelDia, leerAguaEntre, registrarAgua, totalDeAgua } from './agua';
import {
  borrarCambio,
  borrarCambiosDelDia,
  deshacerUltimoCambio,
  leerCambiosDelDia,
  leerCambiosEntre,
  registrarCambio,
} from './cambios';
import { alimentoComido, borrarComida, corregirComida, leerComidasDelDia, leerComidasEntre, registrarComida } from './comidas';
import { GRAMOS_MAXIMOS, LISTAS_COMPLETAS, type CambioDeDieta, type ComidaRegistrada } from './esquemas';
import { semanaDe, sumarDias, ultimosDias } from './fechas';

const catalogo = crearCatalogo(datos);
function alimento(id: string) {
  const a = catalogo.porId(id);
  if (!a) throw new Error(`Falta ${id} en la base`);
  return a;
}

let contador = 0;
function baseNueva(): BaseTandem {
  contador += 1;
  return new BaseTandem(`registro-${contador}`);
}

const DIA = '2026-11-28';

function hecha(cambios: Partial<ComidaRegistrada> = {}): ComidaRegistrada {
  return {
    fecha: DIA,
    comida: 0,
    momento: 'desayuno',
    estado: 'con-cambios',
    alimentos: [alimentoComido(alimento('acelgas-crudas'), 150)],
    estimacion: null,
    aproximada: false,
    fuente: 'usuario',
    ...cambios,
  };
}

describe('listas y topes compartidos con el motor', () => {
  it('las listas de momentos, papeles y contextos están completas (se comprueba también al compilar)', () => {
    expect(LISTAS_COMPLETAS).toBe(true);
  });

  it('el tope de gramos por alimento es el mismo que usa el motor al reajustar', () => {
    expect(GRAMOS_MAXIMOS).toBe(GRAMOS_MAXIMOS_REGISTRO);
  });
});

describe('fechas de las consultas', () => {
  it('la semana va de lunes a domingo', () => {
    // El 28 de noviembre de 2026 es sábado.
    expect(semanaDe('2026-11-28')).toEqual({ desde: '2026-11-23', hasta: '2026-11-29' });
    expect(semanaDe('2026-11-23')).toEqual({ desde: '2026-11-23', hasta: '2026-11-29' });
    expect(semanaDe('2026-11-29')).toEqual({ desde: '2026-11-23', hasta: '2026-11-29' });
    // Cruza de año.
    expect(semanaDe('2027-01-01')).toEqual({ desde: '2026-12-28', hasta: '2027-01-03' });
  });

  it('el último mes son 30 días con hoy incluido', () => {
    expect(ultimosDias('2026-11-28', 30)).toEqual({ desde: '2026-10-30', hasta: '2026-11-28' });
    expect(ultimosDias('2026-03-01', 1)).toEqual({ desde: '2026-03-01', hasta: '2026-03-01' });
    expect(sumarDias('2028-02-28', 1)).toBe('2028-02-29');
    expect(() => ultimosDias('2026-11-28', 0)).toThrow();
  });
});

describe('comidas registradas', () => {
  it('registra, lee, corrige y borra', async () => {
    const base = baseNueva();
    const r = await registrarComida(hecha(), base);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(await leerComidasDelDia(DIA, base)).toEqual([r.valor]);

    const corregida = await corregirComida(r.valor.id, hecha({ alimentos: [alimentoComido(alimento('acelgas-crudas'), 200)] }), base);
    expect(corregida.ok).toBe(true);
    const leidas = await leerComidasDelDia(DIA, base);
    expect(leidas).toHaveLength(1);
    expect(leidas[0]?.alimentos[0]?.gramos).toBe(200);

    expect((await borrarComida(r.valor.id, base)).ok).toBe(true);
    expect(await leerComidasDelDia(DIA, base)).toEqual([]);
    expect(await borrarComida(r.valor.id, base)).toEqual({ ok: false, motivo: 'no-existe' });
    expect(await corregirComida(r.valor.id, hecha(), base)).toEqual({ ok: false, motivo: 'no-existe' });
  });

  it('copia las cifras por 100 g de la base tal cual, con su origen', () => {
    const a = alimento('acelgas-crudas');
    expect(alimentoComido(a, 150)).toEqual({
      origen: 'base',
      alimentoId: 'acelgas-crudas',
      nombre: a.nombre,
      gramos: 150,
      por100g: { kcal: a.kcal, proteinaG: a.proteinaG, grasaG: a.grasaG, carbohidratosG: a.carbohidratosG },
    });
  });

  it('una comida del plan solo tiene un registro por día: el segundo se rechaza y no se guarda', async () => {
    const base = baseNueva();
    expect((await registrarComida(hecha(), base)).ok).toBe(true);
    expect(await registrarComida(hecha({ estado: 'saltada', alimentos: [] }), base)).toEqual({ ok: false, motivo: 'ya-registrada' });
    expect(await base.comidasRegistradas.count()).toBe(1);
    // Otro día, o la misma comida otro día, sí.
    expect((await registrarComida(hecha({ fecha: '2026-11-29' }), base)).ok).toBe(true);
    // Corregir una para llevarla a una comida ya ocupada tampoco.
    const otra = await registrarComida(hecha({ comida: 1, momento: 'comida' }), base);
    if (!otra.ok) throw new Error('no se registró');
    expect(await corregirComida(otra.valor.id, hecha(), base)).toEqual({ ok: false, motivo: 'ya-registrada' });
  });

  it('los extras no ocupan comida del plan: puede haber varios el mismo día', async () => {
    const base = baseNueva();
    const extra = hecha({ comida: null, momento: null, estado: 'extra' });
    expect((await registrarComida(extra, base)).ok).toBe(true);
    expect((await registrarComida(extra, base)).ok).toBe(true);
    expect((await registrarComida(hecha(), base)).ok).toBe(true);
    const leidas = await leerComidasDelDia(DIA, base);
    // Las del plan primero, los extras al final.
    expect(leidas.map((f) => f.estado)).toEqual(['con-cambios', 'extra', 'extra']);
  });

  it('lee una semana y el último mes, en orden y sin días de fuera', async () => {
    const base = baseNueva();
    for (const fecha of ['2026-10-29', '2026-10-30', '2026-11-22', '2026-11-23', '2026-11-29', '2026-11-30']) {
      await registrarComida(hecha({ fecha }), base);
    }
    const semana = semanaDe(DIA);
    expect((await leerComidasEntre(semana.desde, semana.hasta, base)).map((f) => f.fecha)).toEqual(['2026-11-23', '2026-11-29']);
    const mes = ultimosDias(DIA, 30);
    expect((await leerComidasEntre(mes.desde, mes.hasta, base)).map((f) => f.fecha)).toEqual(['2026-10-30', '2026-11-22', '2026-11-23']);
    expect(await leerComidasEntre('2026-12-01', '2026-11-01', base)).toEqual([]);
  });

  it('una estimación a ojo se guarda siempre como aproximada', async () => {
    const base = baseNueva();
    const fuera = hecha({ estado: 'fuera', alimentos: [], estimacion: { kcal: 850, proteinaG: 35 }, aproximada: true, nota: 'Menú del día' });
    expect((await registrarComida(fuera, base)).ok).toBe(true);
    const r = await registrarComida({ ...fuera, comida: 1, momento: 'comida', aproximada: false }, base);
    expect(r).toMatchObject({ ok: false, motivo: 'datos-no-validos' });
  });

  it('rechaza lo que no tiene sentido y no guarda nada', async () => {
    const base = baseNueva();
    const malas: Array<[string, unknown]> = [
      ['sin nada', undefined],
      ['fecha inventada', hecha({ fecha: '2026-02-30' })],
      ['fecha en otro formato', hecha({ fecha: '28/11/2026' })],
      ['comida negativa', hecha({ comida: -1 })],
      ['extra con comida del plan', hecha({ estado: 'extra' })],
      ['comida del plan sin momento', hecha({ momento: null })],
      ['momento inventado', hecha({ momento: 'brunch' as never })],
      ['saltada con alimentos', hecha({ estado: 'saltada' })],
      ['con cambios sin nada comido', hecha({ alimentos: [] })],
      ['según el plan sin alimentos', hecha({ estado: 'segun-plan', alimentos: [], fuente: 'plan' })],
      ['según el plan con fuente usuario', hecha({ estado: 'segun-plan' })],
      ['foto del plato no aproximada', hecha({ fuente: 'foto-ia' })],
      ['cero gramos', hecha({ alimentos: [alimentoComido(alimento('acelgas-crudas'), 0)] })],
      ['gramos de más', hecha({ alimentos: [alimentoComido(alimento('acelgas-crudas'), 3001)] })],
      ['gramos no numéricos', hecha({ alimentos: [{ ...alimentoComido(alimento('acelgas-crudas'), 100), gramos: Number.NaN }] })],
      [
        'cifras imposibles por 100 g',
        hecha({ alimentos: [{ ...alimentoComido(alimento('acelgas-crudas'), 100), por100g: { kcal: 2000, proteinaG: 1, grasaG: 1, carbohidratosG: 1 } }] }),
      ],
      [
        'macros que suman más de 100 g',
        hecha({ alimentos: [{ ...alimentoComido(alimento('acelgas-crudas'), 100), por100g: { kcal: 400, proteinaG: 60, grasaG: 30, carbohidratosG: 30 } }] }),
      ],
      ['estimación con calorías negativas', hecha({ estado: 'fuera', alimentos: [], estimacion: { kcal: -5 }, aproximada: true })],
      ['origen desconocido', hecha({ alimentos: [{ ...alimentoComido(alimento('acelgas-crudas'), 100), origen: 'inventado' as 'base' }] })],
    ];
    for (const [caso, entrada] of malas) {
      expect(await registrarComida(entrada, base), caso).toMatchObject({ ok: false, motivo: 'datos-no-validos' });
    }
    expect(await base.comidasRegistradas.count()).toBe(0);
  });

  it('las consultas con una fecha mal escrita fallan en vez de devolver una lista vacía engañosa', async () => {
    const base = baseNueva();
    await expect(leerComidasDelDia('ayer', base)).rejects.toThrow(RangeError);
    await expect(leerComidasEntre('2026-11-01', '2026-13-01', base)).rejects.toThrow(RangeError);
  });
});

describe('agua', () => {
  it('registra, lee por hora, corrige y borra', async () => {
    const base = baseNueva();
    const tarde = await registrarAgua({ fecha: DIA, hora: '18:05', ml: 500 }, base);
    const manana = await registrarAgua({ fecha: DIA, hora: '08:30', ml: 250 }, base);
    await registrarAgua({ fecha: '2026-11-27', hora: '12:00', ml: 330 }, base);
    if (!tarde.ok || !manana.ok) throw new Error('no se registró');

    const delDia = await leerAguaDelDia(DIA, base);
    expect(delDia.map((f) => f.hora)).toEqual(['08:30', '18:05']);
    expect(totalDeAgua(delDia)).toBe(750);

    expect((await corregirAgua(tarde.valor.id, { fecha: DIA, hora: '18:05', ml: 330 }, base)).ok).toBe(true);
    expect(totalDeAgua(await leerAguaDelDia(DIA, base))).toBe(580);

    expect((await borrarAgua(manana.valor.id, base)).ok).toBe(true);
    expect(totalDeAgua(await leerAguaDelDia(DIA, base))).toBe(330);
    expect(await borrarAgua(manana.valor.id, base)).toEqual({ ok: false, motivo: 'no-existe' });

    const semana = semanaDe(DIA);
    const porDia = aguaPorDia(await leerAguaEntre(semana.desde, semana.hasta, base));
    expect([...porDia]).toEqual([
      ['2026-11-27', 330],
      ['2026-11-28', 330],
    ]);
  });

  it('rechaza horas, cantidades y fechas imposibles', async () => {
    const base = baseNueva();
    const malas = [
      { fecha: DIA, hora: '24:00', ml: 250 },
      { fecha: DIA, hora: '8:30', ml: 250 },
      { fecha: DIA, hora: '08:30', ml: 0 },
      { fecha: DIA, hora: '08:30', ml: 250.5 },
      { fecha: DIA, hora: '08:30', ml: 3001 },
      { fecha: '2026-11-31', hora: '08:30', ml: 250 },
      { fecha: DIA, ml: 250 },
    ];
    for (const entrada of malas) {
      expect(await registrarAgua(entrada, base), JSON.stringify(entrada)).toMatchObject({ ok: false, motivo: 'datos-no-validos' });
    }
    expect(await base.agua.count()).toBe(0);
  });
});

describe('cambios del plan de dieta', () => {
  const resultado = {
    comidas: [
      { momento: 'desayuno' as const, componentes: [{ alimentoId: 'acelgas-crudas', papel: 'verdura' as const, contexto: 'ligero' as const, gramos: 100 }] },
      { momento: 'comida' as const, componentes: [{ alimentoId: 'apio', papel: 'verdura' as const, contexto: 'principal' as const, gramos: 120, opcional: true as const }] },
    ],
  };
  function cambio(c: Partial<CambioDeDieta> = {}): CambioDeDieta {
    return {
      fecha: DIA,
      planInicio: '2026-11-23',
      planSemilla: 20261123,
      comida: 1,
      momento: 'comida',
      cambio: { tipo: 'alimento', componente: 0, alimentoAnterior: 'berros', alimentoNuevo: 'apio' },
      resultado,
      ...c,
    };
  }

  it('se guardan en orden y se leen por día y por bloque', async () => {
    const base = baseNueva();
    const a = await registrarCambio(cambio(), base);
    const b = await registrarCambio(cambio({ comida: 0, momento: 'desayuno', cambio: { tipo: 'comida', semilla: 20261124 } }), base);
    await registrarCambio(cambio({ fecha: '2026-12-20' }), base);
    if (!a.ok || !b.ok) throw new Error('no se registró');
    expect(b.valor.id).toBeGreaterThan(a.valor.id);
    expect((await leerCambiosDelDia(DIA, base)).map((c) => c.id)).toEqual([a.valor.id, b.valor.id]);
    expect(await leerCambiosEntre('2026-11-23', sumarDias('2026-11-23', 27), base)).toHaveLength(3);
  });

  it('solo se deshace el último de cada día', async () => {
    const base = baseNueva();
    const a = await registrarCambio(cambio(), base);
    const b = await registrarCambio(cambio({ cambio: { tipo: 'comida', semilla: 7 } }), base);
    if (!a.ok || !b.ok) throw new Error('no se registró');
    expect(await borrarCambio(a.valor.id, base)).toEqual({ ok: false, motivo: 'no-es-el-ultimo' });
    expect(await base.cambiosDeDieta.count()).toBe(2);

    const deshecho = await deshacerUltimoCambio(DIA, base);
    expect(deshecho.ok && deshecho.valor.id).toBe(b.valor.id);
    expect((await borrarCambio(a.valor.id, base)).ok).toBe(true);
    expect(await deshacerUltimoCambio(DIA, base)).toEqual({ ok: false, motivo: 'no-existe' });
  });

  it('volver al menú del plan borra los cambios de ese día y no los de otros', async () => {
    const base = baseNueva();
    await registrarCambio(cambio(), base);
    await registrarCambio(cambio(), base);
    await registrarCambio(cambio({ fecha: '2026-11-29' }), base);
    expect(await borrarCambiosDelDia(DIA, base)).toBe(2);
    expect(await base.cambiosDeDieta.count()).toBe(1);
  });

  it('rechaza cambios que no encajan consigo mismos', async () => {
    const base = baseNueva();
    const malos: Array<[string, unknown]> = [
      ['comida que no está en el día guardado', cambio({ comida: 5 })],
      ['momento distinto del guardado', cambio({ momento: 'cena' })],
      ['mismo alimento', cambio({ cambio: { tipo: 'alimento', componente: 0, alimentoAnterior: 'apio', alimentoNuevo: 'apio' } })],
      ['tipo desconocido', cambio({ cambio: { tipo: 'todo' } as never })],
      ['día guardado vacío', cambio({ resultado: { comidas: [] } })],
      ['gramos a cero en el día guardado', cambio({ resultado: { comidas: [{ momento: 'desayuno', componentes: [] }, { momento: 'comida', componentes: [{ alimentoId: 'apio', papel: 'verdura', contexto: 'principal', gramos: 0 }] }] } })],
      ['papel inventado', cambio({ resultado: { comidas: [{ momento: 'desayuno', componentes: [] }, { momento: 'comida', componentes: [{ alimentoId: 'apio', papel: 'postre' as never, contexto: 'principal', gramos: 10 }] }] } })],
      ['sin semilla del plan', { ...cambio(), planSemilla: undefined }],
    ];
    for (const [caso, entrada] of malos) {
      expect(await registrarCambio(entrada, base), caso).toMatchObject({ ok: false, motivo: 'datos-no-validos' });
    }
    expect(await base.cambiosDeDieta.count()).toBe(0);
  });
});
