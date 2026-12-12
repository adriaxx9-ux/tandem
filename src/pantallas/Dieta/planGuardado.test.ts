import 'fake-indexeddb/auto';
import { beforeAll, describe, expect, it } from 'vitest';
import { cargarCatalogo, type CatalogoDeAlimentos } from '../../datos/alimentos/base';
import { BaseTandem, guardarPerfil } from '../../datos/bd';
import { leerPlanesDeDieta } from '../../datos/dieta/planDeDieta';
import type { Perfil } from '../../datos/perfil';
import { PERFIL_DE_PRUEBA } from '../../datos/perfilDePrueba';
import { registrarPesaje } from '../../datos/progreso/pesajes';
import { registrarRevision } from '../../datos/progreso/revisiones';
import { leerCambiosEntre } from '../../datos/registro/cambios';
import { sumarDias } from '../../datos/registro/fechas';
import { diasDelPlan, dietaDePerfil, otraComida, semillaDelBloque } from './dietaDePerfil';
import {
  abrirPlanDeDieta,
  aplicarCambios,
  claveDeComida,
  deshacerCambio,
  guardarCambio,
  leerProgresoDeLaDieta,
  mismasPreferencias,
  mismoObjetivo,
  type PlanAbierto,
} from './planGuardado';

let catalogo: CatalogoDeAlimentos;
beforeAll(async () => {
  catalogo = await cargarCatalogo();
});

let contador = 0;
function baseNueva(): BaseTandem {
  contador += 1;
  return new BaseTandem(`plan-guardado-${contador}`);
}

const HOY = '2026-11-28';
const AHORA = new Date('2026-11-28T10:00:00Z');

/**
 * El perfil de prueba con el día en que se fijó el objetivo (lunes 23 de noviembre: el bloque
 * empieza ese día y hoy es su sexto día). Sin ese día y sin pesajes, perdiendo grasa, el plan
 * que rige sería el de mantener (P7 del revisor) y no el del perfil.
 */
const PERFIL: Perfil = { ...PERFIL_DE_PRUEBA, objetivo: { ...PERFIL_DE_PRUEBA.objetivo, fechaInicio: '2026-11-23' } };

function conComida(cambio: Partial<Perfil['comida']>): Perfil {
  return { ...PERFIL, comida: { ...PERFIL.comida, ...cambio } };
}

function conPlan(abierto: PlanAbierto): Extract<PlanAbierto, { ok: true }> {
  if (!abierto.ok) throw new Error(`Sin plan: ${JSON.stringify(abierto).slice(0, 200)}`);
  return abierto;
}

/** Lo que importa de un día para compararlo: alimentos y gramos de cada comida. */
const menu = (dias: readonly { comidas: readonly { componentes: readonly { alimentoId: string; gramos: number }[] }[] }[]) =>
  dias.map((d) => d.comidas.map((c) => c.componentes.map((x) => `${x.alimentoId}:${x.gramos}`)));

describe('plan de dieta guardado en el dispositivo', { timeout: 60_000 }, () => {
  it('la primera vez genera el plan, lo valida y lo guarda; la segunda lo lee sin regenerarlo', async () => {
    const base = baseNueva();
    const primero = conPlan(await abrirPlanDeDieta(PERFIL, HOY, catalogo, { ahora: AHORA }, base));
    expect(primero.origen).toBe('nuevo');
    expect(primero.motivoDeNuevo).toBe('sin-plan');
    expect(primero.enLaBase).toBe(true);
    // Es el mismo plan que daba la versión sin guardar: la semilla del bloque.
    expect(primero.plan.semilla).toBe(semillaDelBloque(primero.inicio));
    const generado = dietaDePerfil(PERFIL, HOY, catalogo);
    if (!generado.ok) throw new Error('Sin plan');
    expect(menu(primero.dias)).toEqual(menu(diasDelPlan(generado.plan)));

    const filas = await leerPlanesDeDieta(base);
    expect(filas).toHaveLength(1);
    expect(filas[0]).toMatchObject({ inicio: primero.inicio, semilla: primero.plan.semilla, creado: AHORA.toISOString() });

    const segundo = conPlan(await abrirPlanDeDieta(PERFIL, '2026-11-30', catalogo, { ahora: new Date('2026-11-30T09:00:00Z') }, base));
    expect(segundo.origen).toBe('guardado');
    expect(segundo.motivoDeNuevo).toBeNull();
    expect(segundo.indiceDeHoy).toBe(primero.indiceDeHoy + 2);
    expect(menu(segundo.dias)).toEqual(menu(primero.dias));
    expect(await leerPlanesDeDieta(base)).toHaveLength(1);
  });

  it('dos aperturas a la vez (otra pestaña, o React al montar dos veces) guardan un solo plan', async () => {
    const base = baseNueva();
    const [a, b] = await Promise.all([
      abrirPlanDeDieta(PERFIL, HOY, catalogo, { ahora: AHORA }, base),
      abrirPlanDeDieta(PERFIL, HOY, catalogo, { ahora: AHORA }, base),
    ]);
    expect(conPlan(a).plan.semilla).toBe(conPlan(b).plan.semilla);
    expect(menu(conPlan(a).dias)).toEqual(menu(conPlan(b).dias));
    expect(conPlan(a).enLaBase && conPlan(b).enLaBase).toBe(true);
    expect(await leerPlanesDeDieta(base)).toHaveLength(1);
  });

  it('si cambian las preferencias de comida, genera otro plan con otra semilla y lo guarda junto al anterior', async () => {
    const base = baseNueva();
    const antes = conPlan(await abrirPlanDeDieta(PERFIL, HOY, catalogo, { ahora: AHORA }, base));
    const perfil = conComida({ noGustan: [...PERFIL.comida.noGustan, 'brócoli'] });
    const despues = conPlan(await abrirPlanDeDieta(perfil, HOY, catalogo, { ahora: AHORA }, base));
    expect(despues.origen).toBe('nuevo');
    expect(despues.motivoDeNuevo).toBe('perfil-cambiado');
    expect(despues.inicio).toBe(antes.inicio);
    expect(despues.plan.semilla).toBe(antes.plan.semilla + 1);
    expect(despues.dias.flatMap((d) => d.comidas.flatMap((c) => c.componentes)).some((c) => c.alimentoId.startsWith('brocoli'))).toBe(false);
    expect(await leerPlanesDeDieta(base)).toHaveLength(2);

    // Volver al perfil anterior no recupera el primer plan: el vigente es el último guardado.
    const otraVez = conPlan(await abrirPlanDeDieta(PERFIL, HOY, catalogo, { ahora: AHORA }, base));
    expect(otraVez.motivoDeNuevo).toBe('perfil-cambiado');
    expect(otraVez.plan.semilla).toBe(antes.plan.semilla + 2);
  });

  it('si cambia el objetivo (otro peso), también hay plan nuevo', async () => {
    const base = baseNueva();
    await abrirPlanDeDieta(PERFIL, HOY, catalogo, { ahora: AHORA }, base);
    const perfil: Perfil = { ...PERFIL, pesoKg: PERFIL.pesoKg - 3 };
    const despues = conPlan(await abrirPlanDeDieta(perfil, HOY, catalogo, { ahora: AHORA }, base));
    expect(despues.motivoDeNuevo).toBe('perfil-cambiado');
  });

  it('al pasar al bloque siguiente se genera el plan de las cuatro semanas nuevas', async () => {
    const base = baseNueva();
    const actual = conPlan(await abrirPlanDeDieta(PERFIL, HOY, catalogo, { ahora: AHORA }, base));
    const otroDia = sumarDias(actual.inicio, 28);
    const siguiente = conPlan(await abrirPlanDeDieta(PERFIL, otroDia, catalogo, { ahora: AHORA }, base));
    expect(siguiente.inicio).toBe(otroDia);
    expect(siguiente.indiceDeHoy).toBe(0);
    expect(siguiente.motivoDeNuevo).toBe('sin-plan');
    expect(await leerPlanesDeDieta(base)).toHaveLength(2);
  });

  it('los cambios de comida se guardan, se ven al volver a abrir y se pueden deshacer', async () => {
    const base = baseNueva();
    const abierto = conPlan(await abrirPlanDeDieta(PERFIL, HOY, catalogo, { ahora: AHORA }, base));
    const dia = abierto.indiceDeHoy;
    const fecha = abierto.dias[dia]!.fecha!;
    const comida = abierto.dias[dia]!.comidas.findIndex((c) => c.momento === 'comida');
    const otra = otraComida(abierto.contexto, abierto.dias, { dia, comida }, abierto.plan.semilla, 1);
    if (!otra.ok) throw new Error('Sin otra comida');
    const plan = { inicio: abierto.inicio, semilla: abierto.plan.semilla };
    expect(await guardarCambio({ fecha, plan, comida, cambio: { tipo: 'comida', semilla: abierto.plan.semilla + 1 }, dia: otra.dia }, base)).toBe(true);

    const reabierto = conPlan(await abrirPlanDeDieta(PERFIL, HOY, catalogo, { ahora: AHORA }, base));
    expect(reabierto.origen).toBe('guardado');
    expect(reabierto.cambiadas.has(claveDeComida(dia, comida))).toBe(true);
    expect(reabierto.cambiosSinAplicar).toBe(0);
    expect(menu([reabierto.dias[dia]!])).toEqual(menu([otra.dia]));
    // Los demás días no cambian.
    expect(menu(reabierto.dias.filter((_, i) => i !== dia))).toEqual(menu(abierto.dias.filter((_, i) => i !== dia)));

    expect(await deshacerCambio(fecha, base)).toBe(true);
    expect(await leerCambiosEntre(fecha, fecha, base)).toHaveLength(0);
    const sinCambio = conPlan(await abrirPlanDeDieta(PERFIL, HOY, catalogo, { ahora: AHORA }, base));
    expect(sinCambio.cambiadas.size).toBe(0);
    expect(menu(sinCambio.dias)).toEqual(menu(abierto.dias));
  });

  it('un cambio de otro plan (perfil cambiado) no se aplica al plan nuevo', async () => {
    const base = baseNueva();
    const abierto = conPlan(await abrirPlanDeDieta(PERFIL, HOY, catalogo, { ahora: AHORA }, base));
    const dia = abierto.indiceDeHoy;
    const otra = otraComida(abierto.contexto, abierto.dias, { dia, comida: 1 }, abierto.plan.semilla, 1);
    if (!otra.ok) throw new Error('Sin otra comida');
    await guardarCambio(
      { fecha: abierto.dias[dia]!.fecha!, plan: { inicio: abierto.inicio, semilla: abierto.plan.semilla }, comida: 1, cambio: { tipo: 'comida', semilla: 7 }, dia: otra.dia },
      base,
    );
    const nuevo = conPlan(await abrirPlanDeDieta(conComida({ noGustan: ['coliflor', 'pera'] }), HOY, catalogo, { ahora: AHORA }, base));
    expect(nuevo.cambiadas.size).toBe(0);
    expect(nuevo.cambiosSinAplicar).toBe(0);
  });

  it('un día cambiado que ya no pasa las comprobaciones se enseña como estaba en el plan', () => {
    const abierto = dietaDePerfil(PERFIL, HOY, catalogo);
    if (!abierto.ok) throw new Error('Sin plan');
    const dias = diasDelPlan(abierto.plan);
    const dia = dias[0]!;
    // Un «cambio» que quita la fruta del día: no pasa las garantías del motor.
    const roto = { comidas: dia.comidas.map((c) => ({ momento: c.momento, componentes: c.componentes.filter((x) => x.papel !== 'fruta').map(({ alimentoId, papel, contexto, gramos }) => ({ alimentoId, papel, contexto, gramos })) })) };
    const cambio = { id: 1, fecha: dia.fecha!, planInicio: abierto.inicio, planSemilla: abierto.plan.semilla, comida: 0, momento: dia.comidas[0]!.momento, cambio: { tipo: 'comida' as const, semilla: 3 }, resultado: roto };
    const r = aplicarCambios(abierto.contexto, dias, { inicio: abierto.inicio, semilla: abierto.plan.semilla }, [cambio], (id) => catalogo.porId(id));
    expect(r.sinAplicar).toBe(1);
    expect(r.cambiadas.size).toBe(0);
    expect(menu(r.dias)).toEqual(menu(dias));
  });
});

/** Una revisión semanal de Nuria aceptada que recalcula el plan con otro peso. */
function revisionAceptada(fecha: string, respondida: string, pesoKg: number) {
  return { experto: 'nuria', tipo: 'semanal', desde: sumarDias(fecha, -7), hasta: sumarDias(fecha, -1), fecha, respondida, estado: 'aceptada', ajusteDePlan: { fecha, pesoKg }, avisos: [] };
}

describe('el objetivo del plan que rige (revisión semanal aceptada)', { timeout: 60_000 }, () => {
  it('rehace el menú desde hoy: los días pasados se quedan como se vieron, con sus cambios, y avisa con «plan revisado»', async () => {
    const base = baseNueva();
    await guardarPerfil(PERFIL, new Date('2026-11-23T08:00:00Z'), base);
    // Miércoles 25: plan del perfil y un cambio de comida ese día.
    const antes = conPlan(await abrirPlanDeDieta(PERFIL, '2026-11-25', catalogo, { ahora: new Date('2026-11-25T09:00:00Z') }, base));
    const dia = antes.indiceDeHoy;
    const comida = antes.dias[dia]!.comidas.findIndex((c) => c.momento === 'comida');
    const otra = otraComida(antes.contexto, antes.dias, { dia, comida }, antes.plan.semilla, 1);
    if (!otra.ok) throw new Error('Sin otra comida');
    const plan = { inicio: antes.inicio, semilla: antes.plan.semilla };
    expect(await guardarCambio({ fecha: antes.dias[dia]!.fecha!, plan, comida, cambio: { tipo: 'comida', semilla: 9 }, dia: otra.dia }, base)).toBe(true);
    const visto = conPlan(await abrirPlanDeDieta(PERFIL, '2026-11-25', catalogo, { ahora: new Date('2026-11-25T09:05:00Z') }, base));
    expect(visto.cambiadas.size).toBe(1);

    // Viernes 27: revisión aceptada que recalcula el plan con 77 kg.
    expect((await registrarRevision(revisionAceptada('2026-11-27', '2026-11-27T19:00:00.000Z', 77), base)).ok).toBe(true);

    const despues = conPlan(await abrirPlanDeDieta(PERFIL, HOY, catalogo, { ahora: AHORA }, base));
    expect(despues.motivoDeNuevo).toBe('plan-revisado');
    expect(despues.origen).toBe('nuevo');
    expect(despues.enLaBase).toBe(true);
    expect(mismoObjetivo(despues.objetivo, antes.objetivo)).toBe(false);
    const hoy = despues.indiceDeHoy;
    expect(hoy).toBe(5);
    // Los días pasados, tal como se vieron (con el cambio del miércoles) y con el objetivo de entonces.
    expect(menu(despues.dias.slice(0, hoy))).toEqual(menu(visto.dias.slice(0, hoy)));
    expect(despues.dias.slice(0, hoy).every((d) => mismoObjetivo(d.objetivo, antes.objetivo))).toBe(true);
    // De hoy en adelante, el objetivo nuevo, y cada día con el contexto de su objetivo.
    expect(despues.dias.slice(hoy).every((d) => mismoObjetivo(d.objetivo, despues.objetivo))).toBe(true);
    expect(despues.contextoDelDia(despues.dias[hoy]!)).toBe(despues.contexto);
    expect(despues.contextoDelDia(despues.dias[0]!).objetivo).toEqual(antes.objetivo);
    expect(await leerPlanesDeDieta(base)).toHaveLength(2);

    // Al volver a abrir, se lee tal cual: no se rehace otra vez.
    const otraVez = conPlan(await abrirPlanDeDieta(PERFIL, HOY, catalogo, { ahora: new Date('2026-11-28T12:00:00Z') }, base));
    expect(otraVez.origen).toBe('guardado');
    expect(otraVez.motivoDeNuevo).toBeNull();
    expect(menu(otraVez.dias)).toEqual(menu(despues.dias));
    expect(await leerPlanesDeDieta(base)).toHaveLength(2);
  });

  it('el primer día del bloque no hay días pasados: se rehace entero, también con «plan revisado»', async () => {
    const base = baseNueva();
    await guardarPerfil(PERFIL, new Date('2026-11-23T07:00:00Z'), base);
    const antes = conPlan(await abrirPlanDeDieta(PERFIL, '2026-11-23', catalogo, { ahora: new Date('2026-11-23T08:00:00Z') }, base));
    expect((await registrarRevision(revisionAceptada('2026-11-23', '2026-11-23T09:00:00.000Z', 77), base)).ok).toBe(true);
    const despues = conPlan(await abrirPlanDeDieta(PERFIL, '2026-11-23', catalogo, { ahora: new Date('2026-11-23T10:00:00Z') }, base));
    expect(despues.motivoDeNuevo).toBe('plan-revisado');
    expect(despues.plan.semilla).not.toBe(antes.plan.semilla);
    expect(despues.dias.every((d) => mismoObjetivo(d.objetivo, despues.objetivo))).toBe(true);
    expect(mismoObjetivo(despues.objetivo, antes.objetivo)).toBe(false);
  });

  it('si el perfil se ha guardado después del plan, es «perfil cambiado» y el plan se rehace entero', async () => {
    const base = baseNueva();
    await guardarPerfil(PERFIL, new Date('2026-11-23T08:00:00Z'), base);
    await abrirPlanDeDieta(PERFIL, '2026-11-25', catalogo, { ahora: new Date('2026-11-25T09:00:00Z') }, base);
    const otroPeso: Perfil = { ...PERFIL, pesoKg: 77 };
    await guardarPerfil(otroPeso, new Date('2026-11-26T08:00:00Z'), base);
    const despues = conPlan(await abrirPlanDeDieta(otroPeso, HOY, catalogo, { ahora: AHORA }, base));
    expect(despues.motivoDeNuevo).toBe('perfil-cambiado');
    expect(despues.dias.every((d) => mismoObjetivo(d.objetivo, despues.objetivo))).toBe(true);
  });

  it('lee la revisión que vale (posterior al último cambio del perfil) y los pesajes', async () => {
    const base = baseNueva();
    await guardarPerfil(PERFIL, new Date('2026-11-23T08:00:00Z'), base);
    expect((await registrarPesaje({ fecha: '2026-11-26', pesoKg: 79.4 }, base)).ok).toBe(true);
    expect((await registrarRevision(revisionAceptada('2026-11-27', '2026-11-27T19:00:00.000Z', 77), base)).ok).toBe(true);
    const leido = await leerProgresoDeLaDieta(HOY, base);
    expect(leido.perfilActualizado).toBe('2026-11-23T08:00:00.000Z');
    expect(leido.progreso.ajuste).toMatchObject({ fecha: '2026-11-27', pesoKg: 77 });
    expect(leido.progreso.pesajes).toEqual([expect.objectContaining({ fecha: '2026-11-26', pesoKg: 79.4 })]);

    // Si el perfil se guarda después de aceptar la revisión, esa revisión ya no vale.
    await guardarPerfil(PERFIL, new Date('2026-11-28T08:00:00Z'), base);
    expect((await leerProgresoDeLaDieta(HOY, base)).progreso.ajuste).toBeUndefined();
  });
});

describe('cuándo un plan guardado sigue valiendo', () => {
  it('las preferencias se comparan sin importar el orden de las claves', () => {
    const a = PERFIL.comida;
    const b = Object.fromEntries(Object.entries(a).reverse()) as Perfil['comida'];
    expect(mismasPreferencias(a, b)).toBe(true);
    expect(mismasPreferencias(a, { ...a, alergias: [...a.alergias, 'huevo'] })).toBe(false);
    expect(mismasPreferencias(a, { ...a, comidasAlDia: a.comidasAlDia + 1 })).toBe(false);
  });

  it('el objetivo se compara cifra a cifra, también el mínimo y la proteína por comida', () => {
    const o = { kcal: 2330, proteinaG: 170, grasaG: 65, carbohidratosG: 266, kcalMinimo: 1500, proteinaMinimaPorComidaG: 20 };
    expect(mismoObjetivo(o, { ...o })).toBe(true);
    expect(mismoObjetivo(o, { ...o, kcal: 2331 })).toBe(false);
    expect(mismoObjetivo(o, { ...o, kcalMinimo: 1200 })).toBe(false);
    const { proteinaMinimaPorComidaG: _p, ...sinProteina } = o;
    expect(mismoObjetivo(o, sinProteina)).toBe(false);
  });
});
