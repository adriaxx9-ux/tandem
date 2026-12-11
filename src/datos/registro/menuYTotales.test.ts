import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import {
  equivalentes,
  generarDia,
  prepararDieta,
  reajustarDia,
  sustituirAlimento,
  sustituirComida,
  type ContextoDeDieta,
  type DiaDeDieta,
  type ObjetivoDiario,
} from '../../motor/dieta';
import { aporte, sumar } from '../../motor/dieta/totales';
import datos from '../alimentos/alimentos.json';
import { crearCatalogo } from '../alimentos/base';
import { BaseTandem } from '../bd';
import { PERFIL_DE_PRUEBA } from '../perfilDePrueba';
import { leerCambiosDelDia, registrarCambio } from './cambios';
import { alimentoComido, comidaSegunPlan } from './comidas';
import type { CambioDeDieta, ComidaRegistrada, FilaCambioDeDieta } from './esquemas';
import { diaGuardadoDe, reconstruirDia, type IdentidadDePlan } from './menu';
import { consumidoEn, totalesDelDia } from './totalesDelDia';

const catalogo = crearCatalogo(datos);
const porId = (id: string) => catalogo.porId(id);
function alimento(id: string) {
  const a = catalogo.porId(id);
  if (!a) throw new Error(`Falta ${id} en la base`);
  return a;
}

const OBJETIVO: ObjetivoDiario = { kcal: 2330, proteinaG: 170, grasaG: 65, carbohidratosG: 266, kcalMinimo: 1500 };
const FECHA = '2026-11-28';
const PLAN: IdentidadDePlan = { inicio: '2026-11-23', semilla: 20261123 };

function preparar(): ContextoDeDieta {
  const r = prepararDieta({ catalogo, preferencias: PERFIL_DE_PRUEBA.comida, objetivo: OBJETIVO });
  if (!r.ok) throw new Error(r.motivo);
  return r.contexto;
}
const contexto = preparar();

function diaDelPlan(semilla = 5): DiaDeDieta {
  const r = generarDia(contexto, { semilla, indice: 5, fecha: FECHA });
  if (!r.ok) throw new Error(r.motivo);
  return r.dia;
}

/** Lo que guardaría la pantalla tras un cambio del motor. */
function cambioGuardado(id: number, resultado: DiaDeDieta, cambio: Pick<CambioDeDieta, 'comida' | 'cambio'>, plan = PLAN): FilaCambioDeDieta {
  const guardado = diaGuardadoDe(resultado);
  if (!guardado) throw new Error('día con registros');
  return {
    id,
    fecha: FECHA,
    planInicio: plan.inicio,
    planSemilla: plan.semilla,
    comida: cambio.comida,
    momento: resultado.comidas[cambio.comida]!.momento,
    cambio: cambio.cambio,
    resultado: guardado,
  };
}

/** Primer alimento del día que tiene un equivalente, y el día tras cambiarlo. */
function cambiarUnAlimento(dia: DiaDeDieta): { dia: DiaDeDieta; comida: number; componente: number; anterior: string; nuevo: string } {
  for (const [m, comida] of dia.comidas.entries()) {
    for (const [c, componente] of comida.componentes.entries()) {
      const opciones = equivalentes(contexto, dia, { comida: m, componente: c });
      if (!Array.isArray(opciones) || opciones.length === 0) continue;
      const nuevo = opciones[0]!.alimentoId;
      const r = sustituirAlimento(contexto, dia, { comida: m, componente: c, alimentoId: nuevo });
      if (r.ok) return { dia: r.dia, comida: m, componente: c, anterior: componente.alimentoId, nuevo };
    }
  }
  throw new Error('ningún alimento se puede cambiar');
}

describe('reconstruir el menú con los cambios guardados', () => {
  it('sin cambios, el menú es el del plan', () => {
    const plan = diaDelPlan();
    expect(reconstruirDia(plan, FECHA, PLAN, [], porId)).toEqual({ dia: plan, estado: 'sin-cambios', cambios: 0 });
  });

  it('tras cambiar un alimento y luego una comida entera, sale idéntico al que dio el motor (pasando por la base)', async () => {
    const base = new BaseTandem('menu-1');
    const plan = diaDelPlan();

    const paso1 = cambiarUnAlimento(plan);
    const r1 = await registrarCambio(
      cambioGuardado(0, paso1.dia, {
        comida: paso1.comida,
        cambio: { tipo: 'alimento', componente: paso1.componente, alimentoAnterior: paso1.anterior, alimentoNuevo: paso1.nuevo },
      }),
      base,
    );
    expect(r1.ok).toBe(true);

    const comidaACambiar = paso1.comida === 0 ? 1 : 0;
    const semilla = PLAN.semilla + 1;
    const paso2 = sustituirComida(contexto, paso1.dia, { comida: comidaACambiar, semilla });
    if (!paso2.ok) throw new Error(paso2.motivo);
    const r2 = await registrarCambio(cambioGuardado(0, paso2.dia, { comida: comidaACambiar, cambio: { tipo: 'comida', semilla } }), base);
    expect(r2.ok).toBe(true);

    const guardados = await leerCambiosDelDia(FECHA, base);
    expect(guardados).toHaveLength(2);
    const menu = reconstruirDia(plan, FECHA, PLAN, guardados, porId);
    expect(menu.estado).toBe('con-cambios');
    expect(menu.cambios).toBe(2);
    // Igual hasta el último decimal: mismas cuentas que el motor, con el campo kcal de la base.
    expect(menu.dia).toEqual(paso2.dia);

    // Deshacer el último devuelve el menú tras el primer cambio.
    const soloElPrimero = reconstruirDia(plan, FECHA, PLAN, guardados.slice(0, 1), porId);
    expect(soloElPrimero.dia).toEqual(paso1.dia);
    base.close();
  });

  it('el orden lo da el identificador, no la posición en la lista', () => {
    const plan = diaDelPlan();
    const paso1 = cambiarUnAlimento(plan);
    const primero = cambioGuardado(3, plan, { comida: 0, cambio: { tipo: 'comida', semilla: 1 } });
    const ultimo = cambioGuardado(8, paso1.dia, { comida: paso1.comida, cambio: { tipo: 'comida', semilla: 2 } });
    expect(reconstruirDia(plan, FECHA, PLAN, [ultimo, primero], porId).dia).toEqual(paso1.dia);
  });

  it('los cambios de otro plan o de otro día no se aplican', () => {
    const plan = diaDelPlan();
    const paso1 = cambiarUnAlimento(plan);
    const deOtroPlan = cambioGuardado(1, paso1.dia, { comida: paso1.comida, cambio: { tipo: 'comida', semilla: 1 } }, { inicio: PLAN.inicio, semilla: 999 });
    expect(reconstruirDia(plan, FECHA, PLAN, [deOtroPlan], porId)).toEqual({ dia: plan, estado: 'cambios-de-otro-plan', cambios: 0 });
    const deOtroDia = { ...cambioGuardado(2, paso1.dia, { comida: paso1.comida, cambio: { tipo: 'comida', semilla: 1 } }), fecha: '2026-11-29' };
    expect(reconstruirDia(plan, FECHA, PLAN, [deOtroDia], porId).estado).toBe('sin-cambios');
  });

  it('si el cambio no encaja con el día (otras comidas o un alimento que ya no está), se enseña el plan y el cambio no se pierde', () => {
    const plan = diaDelPlan();
    const paso1 = cambiarUnAlimento(plan);
    const bueno = cambioGuardado(1, paso1.dia, { comida: paso1.comida, cambio: { tipo: 'comida', semilla: 1 } });

    const menosComidas = { ...bueno, resultado: { comidas: bueno.resultado.comidas.slice(0, 2) } };
    expect(reconstruirDia(plan, FECHA, PLAN, [menosComidas], porId)).toEqual({ dia: plan, estado: 'no-encaja', cambios: 1 });

    const otroMomento = structuredClone(bueno);
    otroMomento.resultado.comidas[0]!.momento = 'antes-de-dormir';
    expect(reconstruirDia(plan, FECHA, PLAN, [otroMomento], porId).estado).toBe('no-encaja');

    const alimentoDesaparecido = structuredClone(bueno);
    alimentoDesaparecido.resultado.comidas[0]!.componentes[0]!.alimentoId = 'ya-no-existe';
    expect(reconstruirDia(plan, FECHA, PLAN, [alimentoDesaparecido], porId).estado).toBe('no-encaja');
  });

  it('un día con algo registrado como comido no se guarda como cambio del menú', () => {
    const plan = diaDelPlan();
    const r = reajustarDia(contexto, plan, { comido: [{ comida: 0, alimentos: [{ alimentoId: 'apio', gramos: 100 }] }] });
    if (!r.ok) throw new Error(r.motivo);
    expect(diaGuardadoDe(r.dia)).toBeNull();
    expect(diaGuardadoDe(plan)).not.toBeNull();
  });
});

describe('totales del día', () => {
  const plan = diaDelPlan();
  const segunPlan = (m: number): ComidaRegistrada => {
    const r = comidaSegunPlan(FECHA, m, plan.comidas[m]!, porId);
    if (!r) throw new Error('alimento desconocido');
    return r;
  };

  it('sin nada registrado: consumido cero, queda el objetivo y está pendiente todo el plan', () => {
    const t = totalesDelDia(FECHA, plan, []);
    expect(t.consumido).toEqual({ kcal: 0, proteinaG: 0, grasaG: 0, carbohidratosG: 0 });
    expect(t.queda).toEqual({ kcal: OBJETIVO.kcal, proteinaG: OBJETIVO.proteinaG, grasaG: OBJETIVO.grasaG, carbohidratosG: OBJETIVO.carbohidratosG });
    expect(t.pendienteDelPlan).toEqual(plan.totales);
    expect(t.comidasPendientes).toEqual(plan.comidas.map((_, m) => m));
    expect(t.aproximado).toBe(false);
  });

  it('una comida hecha según el plan cuenta exactamente lo que el motor dice que aporta', () => {
    const t = totalesDelDia(FECHA, plan, [segunPlan(0)]);
    expect(t.consumido).toEqual(plan.comidas[0]!.totales);
    expect(t.comidasPendientes).not.toContain(0);
    expect(t.pendienteDelPlan).toEqual(sumar(plan.comidas.slice(1).map((c) => c.totales)));
    // Si se hacen todas tal cual, lo consumido es el total del día del plan.
    const todas = totalesDelDia(FECHA, plan, plan.comidas.map((_, m) => segunPlan(m)));
    expect(todas.consumido).toEqual(plan.totales);
    expect(todas.comidasPendientes).toEqual([]);
  });

  it('usa el campo kcal de la base tal cual, no 4-4-9 (cifras calculadas a mano)', () => {
    // Acelgas crudas: 19 kcal por 100 g → 150 g son 28,5 kcal. Apio: 14 kcal por 100 g → 200 g son 28 kcal.
    // Con 4-4-9 las acelgas darían (1,8 × 4 + 0,2 × 9 + 3,74 × 4) × 1,5 = 35,94 kcal: no es lo que se usa.
    const registro: ComidaRegistrada = {
      fecha: FECHA,
      comida: null,
      momento: null,
      estado: 'extra',
      alimentos: [alimentoComido(alimento('acelgas-crudas'), 150), alimentoComido(alimento('apio'), 200)],
      estimacion: null,
      aproximada: false,
      fuente: 'usuario',
    };
    expect(alimento('acelgas-crudas').kcal).toBe(19);
    expect(alimento('apio').kcal).toBe(14);
    const consumido = consumidoEn(registro);
    expect(consumido.kcal).toBeCloseTo(56.5, 10);
    expect(consumido.proteinaG).toBeCloseTo(1.8 * 1.5 + 0.69 * 2, 10);
    // Y es la misma cuenta que hace el motor con `aporte`.
    expect(consumido).toEqual(sumar([aporte(alimento('acelgas-crudas'), 150), aporte(alimento('apio'), 200)]));
  });

  it('las cifras de un registro son las del día en que se guardó, aunque la base cambie después', () => {
    const guardado = alimentoComido(alimento('apio'), 100);
    const registro: ComidaRegistrada = { ...segunPlan(0), alimentos: [{ ...guardado, por100g: { ...guardado.por100g, kcal: 16 } }] };
    expect(consumidoEn(registro).kcal).toBe(16);
  });

  it('saltada no suma nada pero ya no está pendiente; un extra suma sin tachar ninguna comida', () => {
    const saltada: ComidaRegistrada = {
      fecha: FECHA,
      comida: 1,
      momento: plan.comidas[1]!.momento,
      estado: 'saltada',
      alimentos: [],
      estimacion: null,
      aproximada: false,
      fuente: 'usuario',
    };
    const extra: ComidaRegistrada = { ...saltada, comida: null, momento: null, estado: 'extra', alimentos: [alimentoComido(alimento('apio'), 100)] };
    const t = totalesDelDia(FECHA, plan, [saltada, extra]);
    expect(t.consumido.kcal).toBe(14);
    expect(t.comidasPendientes).toEqual(plan.comidas.map((_, m) => m).filter((m) => m !== 1));
  });

  it('una estimación a ojo marca el día como aproximado y avisa de los macros que no se saben', () => {
    const fuera: ComidaRegistrada = {
      fecha: FECHA,
      comida: 1,
      momento: plan.comidas[1]!.momento,
      estado: 'fuera',
      alimentos: [],
      estimacion: { kcal: 900, proteinaG: 40 },
      aproximada: true,
      fuente: 'usuario',
    };
    const t = totalesDelDia(FECHA, plan, [fuera]);
    expect(t.aproximado).toBe(true);
    expect(t.macrosIncompletos).toEqual(['grasaG', 'carbohidratosG']);
    expect(t.consumido).toEqual({ kcal: 900, proteinaG: 40, grasaG: 0, carbohidratosG: 0 });
  });

  it('si se pasa del objetivo, lo que queda sale negativo', () => {
    const atracon: ComidaRegistrada = {
      fecha: FECHA,
      comida: null,
      momento: null,
      estado: 'extra',
      alimentos: [],
      estimacion: { kcal: 3000, proteinaG: 50, grasaG: 150, carbohidratosG: 300 },
      aproximada: true,
      fuente: 'usuario',
    };
    expect(totalesDelDia(FECHA, plan, [atracon]).queda.kcal).toBe(OBJETIVO.kcal - 3000);
  });

  it('un registro de una comida que el plan ya no tiene cuenta como comido pero no tacha nada', () => {
    const base = segunPlan(0);
    const fueraDeRango: ComidaRegistrada = { ...base, comida: 7 };
    const otroMomento: ComidaRegistrada = { ...base, momento: 'antes-de-dormir' };
    const t = totalesDelDia(FECHA, plan, [fueraDeRango, otroMomento]);
    expect(t.sinCorrespondencia).toHaveLength(2);
    expect(t.comidasPendientes).toEqual(plan.comidas.map((_, m) => m));
    expect(t.consumido.kcal).toBeCloseTo(2 * plan.comidas[0]!.totales.kcal, 9);
  });

  it('ignora lo registrado otros días', () => {
    const ayer = { ...segunPlan(0), fecha: '2026-11-27' };
    expect(totalesDelDia(FECHA, plan, [ayer]).consumido.kcal).toBe(0);
  });
});
