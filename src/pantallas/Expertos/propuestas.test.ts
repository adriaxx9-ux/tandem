import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { bd, leerPerfil } from '../../datos/bd';
import { PERFIL_DE_PRUEBA } from '../../datos/perfilDePrueba';
import * as ia from '../../ia';
import type { DiaDeDieta } from '../../motor/dieta';
import type { SemanaDeEntreno } from '../../motor/entreno';
import { planDePerfil } from '../Plan/planDePerfil';
import { ACCION_MANTENER, aplicarPropuesta, type EntornoDeAplicar } from './aplicarPropuesta';
import { entradaDePlan, type DatosDeExpertos } from './datosDeExpertos';
import { cambioDeComidaEntre, cambioDeEjercicioEn, mismoPlan, perfilConObjetivo, propuestaGuardable } from './propuestas';

const HOY = '2026-12-09';

/** Día de prueba con solo lo que miran estas funciones. */
function dia(comidas: { momento: string; ids: string[] }[]): DiaDeDieta {
  return {
    indice: 3,
    fecha: HOY,
    comidas: comidas.map((c) => ({ momento: c.momento, componentes: c.ids.map((alimentoId) => ({ alimentoId, nombre: alimentoId, gramos: 100 })) })),
  } as unknown as DiaDeDieta;
}

function semana(ids: string[]): SemanaDeEntreno {
  return { sesiones: [{ dia: 'mie', ejercicios: ids.map((ejercicioId) => ({ ejercicioId })) }] } as unknown as SemanaDeEntreno;
}

describe('cambioDeComidaEntre', () => {
  const antes = dia([
    { momento: 'desayuno', ids: ['avena', 'leche'] },
    { momento: 'comida', ids: ['arroz', 'pollo', 'aceite'] },
  ]);

  it('un alimento cambiado: posición, anterior y nuevo', () => {
    const despues = dia([
      { momento: 'desayuno', ids: ['avena', 'leche'] },
      { momento: 'comida', ids: ['arroz', 'pavo', 'aceite'] },
    ]);
    expect(cambioDeComidaEntre('cambiar-alimento', antes, despues, 7)).toEqual({
      comida: 1,
      cambio: { tipo: 'alimento', componente: 1, alimentoAnterior: 'pollo', alimentoNuevo: 'pavo' },
    });
  });

  it('otra comida: se apunta con la semilla del plan', () => {
    const despues = dia([
      { momento: 'desayuno', ids: ['pan', 'tomate', 'aceite'] },
      { momento: 'comida', ids: ['arroz', 'pollo', 'aceite'] },
    ]);
    expect(cambioDeComidaEntre('cambiar-comida', antes, despues, 7)).toEqual({ comida: 0, cambio: { tipo: 'comida', semilla: 7 } });
  });

  it('si cambian dos comidas, o nada, no se apunta nada', () => {
    const dos = dia([
      { momento: 'desayuno', ids: ['pan'] },
      { momento: 'comida', ids: ['arroz'] },
    ]);
    expect(cambioDeComidaEntre('cambiar-comida', antes, dos, 7)).toBeNull();
    expect(cambioDeComidaEntre('cambiar-alimento', antes, antes, 7)).toBeNull();
  });
});

describe('cambioDeEjercicioEn', () => {
  it('encuentra el único ejercicio cambiado', () => {
    const nueva = semana(['sentadilla', 'remo-mancuerna', 'plancha']).sesiones[0]!;
    expect(cambioDeEjercicioEn(semana(['sentadilla', 'remo-barra', 'plancha']), nueva)).toEqual({ dia: 'mie', indice: 1, nuevoId: 'remo-mancuerna' });
  });

  it('si no hay ninguno o hay más de uno, nada', () => {
    const igual = semana(['a', 'b']).sesiones[0]!;
    expect(cambioDeEjercicioEn(semana(['a', 'b']), igual)).toBeNull();
    expect(cambioDeEjercicioEn(semana(['c', 'd']), igual)).toBeNull();
  });
});

describe('objetivo y plan', () => {
  it('pasar a mantenimiento: el perfil da exactamente el plan que validó el motor', () => {
    const v = ia.validarAccion(ACCION_MANTENER, { plan: { entrada: entradaDePlan(PERFIL_DE_PRUEBA, HOY) }, soloProtectoras: true });
    expect(v.estado).not.toBe('rechazada');
    if (v.estado === 'rechazada' || v.efecto.tipo !== 'plan') return;
    const nuevo = perfilConObjetivo(PERFIL_DE_PRUEBA, 'mantener', HOY);
    expect(nuevo.objetivo).toEqual({ tipo: 'mantener', fechaInicio: HOY });
    const calculado = planDePerfil(nuevo, HOY);
    expect(calculado.ok && mismoPlan(calculado.plan, v.efecto.plan)).toBe(true);
  });

  it('un ritmo que el perfil no puede guardar no coincide: no se aplica', () => {
    const accion = { ...ACCION_MANTENER, a: 'perder-grasa', cantidad: 0.25, motivo: '' };
    const v = ia.validarAccion(accion, { plan: { entrada: entradaDePlan(PERFIL_DE_PRUEBA, HOY) } });
    if (v.estado === 'rechazada' || v.efecto.tipo !== 'plan') throw new Error('El motor debería admitir un ritmo prudente');
    const calculado = planDePerfil(perfilConObjetivo(PERFIL_DE_PRUEBA, 'perder-grasa', HOY), HOY);
    expect(calculado.ok && mismoPlan(calculado.plan, v.efecto.plan)).toBe(false);
  });

  it('las propuestas se guardan sin efecto y con lo que hace falta para volver a validarlas', () => {
    const v = ia.validarAccion(ACCION_MANTENER, { plan: { entrada: entradaDePlan(PERFIL_DE_PRUEBA, HOY) } });
    const guardable = propuestaGuardable(v);
    expect(guardable).not.toHaveProperty('efecto');
    expect(guardable.accion).toEqual(ACCION_MANTENER);
    expect(ia.esquemaDePropuestaGuardada.safeParse(guardable).success).toBe(true);
  });
});

describe('aplicarPropuesta', () => {
  const datos = (): Promise<DatosDeExpertos> =>
    Promise.resolve({ datos: { hoy: HOY } as DatosDeExpertos['datos'], acciones: { plan: { entrada: entradaDePlan(PERFIL_DE_PRUEBA, HOY) } }, fuente: {} });

  const entorno = (p: { soloProtectoras: boolean; ningunaPropuesta: boolean }): EntornoDeAplicar => ({
    ia,
    perfil: PERFIL_DE_PRUEBA,
    hoy: HOY,
    ahora: new Date(`${HOY}T10:00:00Z`),
    proteccion: () => Promise.resolve({ ...p, embarazoOLactancia: false }),
    planes: { dieta: false, entreno: false },
    cargar: datos,
  });

  beforeEach(async () => {
    await bd.perfil.clear();
  });

  it('vuelve a validar y guarda el objetivo nuevo en el perfil', async () => {
    const r = await aplicarPropuesta(entorno({ soloProtectoras: true, ningunaPropuesta: false }), ACCION_MANTENER);
    expect(r.ok).toBe(true);
    expect((await leerPerfil())?.objetivo.tipo).toBe('mantener');
  });

  it('con embarazo o lactancia, el mantenimiento lleva el aviso de medida provisional (IA3)', async () => {
    const e = { ...entorno({ soloProtectoras: true, ningunaPropuesta: false }) };
    e.proteccion = () => Promise.resolve({ soloProtectoras: true, ningunaPropuesta: false, embarazoOLactancia: true });
    const r = await aplicarPropuesta(e, ACCION_MANTENER);
    expect(r.ok && r.resumen).toContain(ia.TEXTO_DE_MANTENIMIENTO_EN_EMBARAZO);
  });

  it('con TCA, crisis o urgencia no aplica nada (IA4)', async () => {
    const r = await aplicarPropuesta(entorno({ soloProtectoras: true, ningunaPropuesta: true }), ACCION_MANTENER);
    expect(r).toMatchObject({ ok: false, motivo: 'ya-no-vale' });
    expect(await leerPerfil()).toBeNull();
  });

  it('con derivación, lo que no protege se rechaza al volver a validar (IA6)', async () => {
    const accion = { ...ACCION_MANTENER, a: 'perder-grasa', cantidad: 0.5, motivo: '' };
    const r = await aplicarPropuesta(entorno({ soloProtectoras: true, ningunaPropuesta: false }), accion);
    expect(r).toMatchObject({ ok: false, motivo: 'ya-no-vale' });
    expect(await leerPerfil()).toBeNull();
  });

  it('una acción mal formada no se aplica', async () => {
    const r = await aplicarPropuesta(entorno({ soloProtectoras: false, ningunaPropuesta: false }), { tipo: 'borrar-todo' });
    expect(r.ok).toBe(false);
  });
});

describe('entornoParaLaPropuesta: cada día con su objetivo', () => {
  it('una propuesta de dieta para un día del plan se revalida con el contexto de ese día', async () => {
    const { entornoParaLaPropuesta } = await import('./datosDeExpertos');
    const contextoDeHoy = { de: 'hoy' } as never;
    const contextoDelPasado = { de: 'pasado' } as never;
    const dias = [{ fecha: '2026-12-01', objetivo: { kcal: 1 } }, { fecha: '2026-12-12', objetivo: { kcal: 2 } }] as never[];
    const datos = {
      datos: {},
      acciones: { dieta: { contexto: contextoDeHoy, dias, semilla: 1 } },
      fuente: {},
      dieta: {
        plan: { inicio: '2026-12-01', semilla: 1 },
        dias,
        contextoDelDia: (d: { objetivo: { kcal: number } }) => (d.objetivo.kcal === 1 ? contextoDelPasado : contextoDeHoy),
      },
    } as never;
    expect(entornoParaLaPropuesta(datos, { tipo: 'cambiar-comida', dia: '2026-12-01' }).dieta?.contexto).toBe(contextoDelPasado);
    expect(entornoParaLaPropuesta(datos, { tipo: 'cambiar-comida', dia: '2026-12-12' }).dieta?.contexto).toBe(contextoDeHoy);
    // Sin día del plan (o una propuesta de otro tipo), el entorno no cambia.
    expect(entornoParaLaPropuesta(datos, { tipo: 'ajustar-plan', dia: '' })).toBe((datos as { acciones: unknown }).acciones);
    expect(entornoParaLaPropuesta(datos, 'nada')).toBe((datos as { acciones: unknown }).acciones);
  });
});
