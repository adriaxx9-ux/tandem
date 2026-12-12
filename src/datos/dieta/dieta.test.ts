import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { generarPlanMensual, prepararDieta, type ObjetivoDiario, type PlanMensualDeDieta } from '../../motor/dieta';
import datos from '../alimentos/alimentos.json';
import { crearCatalogo } from '../alimentos/base';
import { BaseTandem } from '../bd';
import { ALIMENTO_DE_FOTO, ALIMENTO_ESCANEADO, PLAN_DE_DIETA_DE_PRUEBA } from '../datosDePrueba';
import { PERFIL_DE_PRUEBA } from '../perfilDePrueba';
import { alimentoComido, leerComidasDelDia, registrarComida } from '../registro/comidas';
import { esquemaAlimentoComido } from '../registro/esquemas';
import { reconstruirDia } from '../registro/menu';
import {
  alimentoPropioComido,
  borrarAlimentoPropio,
  buscarPorCodigoDeBarras,
  corregirAlimentoPropio,
  guardarAlimentoPropio,
  leerAlimentosPropios,
} from './alimentosPropios';
import { esquemaAlimentoPropio, esquemaPlanDeDieta } from './esquemas';
import {
  borrarPlanDeDieta,
  finDelPlanDeDieta,
  guardarPlanDeDieta,
  leerPlanDeDietaVigente,
  leerPlanesDeDieta,
  planDeDietaGuardadoDe,
  reconstruirPlanDeDieta,
} from './planDeDieta';

let contador = 0;
function baseNueva(): BaseTandem {
  contador += 1;
  return new BaseTandem(`dieta-${contador}`);
}

const catalogo = crearCatalogo(datos);
const porId = (id: string) => catalogo.porId(id);
const OBJETIVO: ObjetivoDiario = { kcal: 2330, proteinaG: 170, grasaG: 65, carbohidratosG: 266, kcalMinimo: 1500, proteinaMinimaPorComidaG: 20 };
const INICIO = '2026-12-07';
const SEMILLA = 20261207;
const CREADO = '2026-12-07T08:00:00.000Z';

/** El plan de cuatro semanas del motor de verdad, con la base de alimentos de verdad. */
function planDelMotor(semilla = SEMILLA): PlanMensualDeDieta {
  const preparada = prepararDieta({ catalogo, preferencias: PERFIL_DE_PRUEBA.comida, objetivo: OBJETIVO });
  if (!preparada.ok) throw new Error(preparada.motivo);
  const r = generarPlanMensual(preparada.contexto, { semilla, fechaInicio: INICIO });
  if (!r.ok) throw new Error(r.motivo);
  return r.plan;
}
const PLAN = planDelMotor();
const extra = { generador: 1, preferencias: PERFIL_DE_PRUEBA.comida, creado: CREADO };

describe('plan mensual de dieta guardado', () => {
  it('lo guardado y vuelto a leer reconstruye el plan del motor idéntico, sin volver a generarlo', async () => {
    const base = baseNueva();
    const guardable = planDeDietaGuardadoDe(PLAN, extra);
    expect(guardable).not.toBeNull();
    const guardado = await guardarPlanDeDieta(guardable, base);
    expect(guardado.ok).toBe(true);

    const leido = await leerPlanDeDietaVigente('2026-12-20', base);
    expect(leido).not.toBeNull();
    expect(leido).toMatchObject({ inicio: INICIO, semilla: SEMILLA, generador: 1, creado: CREADO, preferencias: PERFIL_DE_PRUEBA.comida });
    expect(leido!.dias).toHaveLength(28);

    const reconstruido = reconstruirPlanDeDieta(leido!, porId);
    expect(reconstruido.ok).toBe(true);
    if (!reconstruido.ok) return;
    // Alimentos, gramos, aportes, totales de cada comida, día y semana, objetivos y fechas: todo igual.
    expect(reconstruido.plan).toEqual(PLAN);
  });

  it('el plan guardado no cambia aunque el generador dé otra cosa después', async () => {
    const base = baseNueva();
    await guardarPlanDeDieta(planDeDietaGuardadoDe(PLAN, extra), base);
    // «Otra versión del generador»: con otra semilla da otro menú; lo guardado sigue siendo el primero.
    const otro = planDelMotor(SEMILLA + 1);
    expect(otro).not.toEqual({ ...PLAN, semilla: SEMILLA + 1 });
    const leido = await leerPlanDeDietaVigente(INICIO, base);
    const reconstruido = reconstruirPlanDeDieta(leido!, porId);
    expect(reconstruido.ok && reconstruido.plan).toEqual(PLAN);
  });

  it('las cifras no se guardan: salen de la base, y el día reconstruido sirve para aplicar los cambios del menú', async () => {
    const guardable = planDeDietaGuardadoDe(PLAN, extra)!;
    expect(JSON.stringify(guardable)).not.toContain('aporte');
    expect(JSON.stringify(guardable.dias[0]!.comidas[0]!.componentes[0])).not.toContain('kcal');
    const reconstruido = reconstruirPlanDeDieta(guardable, porId);
    if (!reconstruido.ok) throw new Error('no reconstruido');
    const dia = reconstruido.plan.semanas[0]!.dias[2]!;
    const menu = reconstruirDia(dia, dia.fecha!, { inicio: INICIO, semilla: SEMILLA }, [], porId);
    expect(menu).toEqual({ dia, estado: 'sin-cambios', cambios: 0 });
  });

  it('si un alimento del plan ya no está en la base, no se inventan cifras: dice cuáles faltan', () => {
    const guardable = planDeDietaGuardadoDe(PLAN, extra)!;
    const primero = guardable.dias[0]!.comidas[0]!.componentes[0]!.alimentoId;
    const sinEse = (id: string) => (id === primero ? undefined : catalogo.porId(id));
    expect(reconstruirPlanDeDieta(guardable, sinEse)).toEqual({ ok: false, faltan: [primero] });
  });

  it('el vigente es el que cubre el día; fuera de sus 28 días no hay plan', async () => {
    const base = baseNueva();
    await guardarPlanDeDieta(PLAN_DE_DIETA_DE_PRUEBA, base);
    expect(finDelPlanDeDieta(INICIO)).toBe('2027-01-03');
    expect((await leerPlanDeDietaVigente(INICIO, base))?.inicio).toBe(INICIO);
    expect((await leerPlanDeDietaVigente('2027-01-03', base))?.inicio).toBe(INICIO);
    expect(await leerPlanDeDietaVigente('2026-12-06', base)).toBeNull();
    expect(await leerPlanDeDietaVigente('2027-01-04', base)).toBeNull();
    await expect(leerPlanDeDietaVigente('2027-02-30', base)).rejects.toThrow(RangeError);
  });

  it('no se pisa un plan ya guardado; regenerarlo en el mismo bloque pide otra semilla y pasa a ser el vigente', async () => {
    const base = baseNueva();
    const primero = await guardarPlanDeDieta(PLAN_DE_DIETA_DE_PRUEBA, base);
    expect(await guardarPlanDeDieta({ ...PLAN_DE_DIETA_DE_PRUEBA, generador: 2 }, base)).toEqual({ ok: false, motivo: 'ya-existe' });
    expect(await base.planesDeDieta.count()).toBe(1);

    const segundo = await guardarPlanDeDieta({ ...PLAN_DE_DIETA_DE_PRUEBA, semilla: 20261208 }, base);
    expect(segundo.ok).toBe(true);
    expect((await leerPlanDeDietaVigente('2026-12-15', base))?.semilla).toBe(20261208);
    // El anterior sigue guardado (sus cambios del menú apuntan a él).
    expect((await leerPlanesDeDieta(base)).map((p) => p.semilla)).toEqual([20261207, 20261208]);

    if (!primero.ok) throw new Error('sin primero');
    expect((await borrarPlanDeDieta(primero.valor.id, base)).ok).toBe(true);
    expect(await borrarPlanDeDieta(primero.valor.id, base)).toEqual({ ok: false, motivo: 'no-existe' });
  });

  it('planes imposibles no se guardan', async () => {
    const base = baseNueva();
    const p = PLAN_DE_DIETA_DE_PRUEBA;
    const malos: unknown[] = [
      { ...p, dias: p.dias.slice(0, 27) },
      { ...p, inicio: '2026-02-30' },
      { ...p, semilla: -1 },
      { ...p, semilla: 1.5 },
      { ...p, generador: 0 },
      { ...p, creado: 'ayer' },
      { ...p, preferencias: { ...p.preferencias, comidasAlDia: 9 } },
      { ...p, dias: [{ ...p.dias[0]!, objetivo: { ...p.dias[0]!.objetivo, kcal: 0 } }, ...p.dias.slice(1)] },
      { ...p, dias: [{ ...p.dias[0]!, comidas: [] }, ...p.dias.slice(1)] },
      { ...p, dias: [{ ...p.dias[0]!, comidas: [{ ...p.dias[0]!.comidas[0]!, momento: 'brunch' }] }, ...p.dias.slice(1)] },
      { ...p, dias: [{ ...p.dias[0]!, comidas: [{ ...p.dias[0]!.comidas[0]!, componentes: [{ alimentoId: 'apio', papel: 'verdura', contexto: 'ligero', gramos: 0 }] }] }, ...p.dias.slice(1)] },
      null,
      'un plan',
    ];
    for (const [i, malo] of malos.entries()) {
      const r = await guardarPlanDeDieta(malo, base);
      expect(r.ok, `caso ${i}`).toBe(false);
      expect(!r.ok && r.motivo, `caso ${i}`).toBe('datos-no-validos');
    }
    expect(await base.planesDeDieta.count()).toBe(0);
  });

  it('un plan sin fecha de inicio o con algo registrado como comido no es un plan que se guarde', () => {
    const { fechaInicio: _f, ...sinFecha } = PLAN;
    expect(planDeDietaGuardadoDe(sinFecha, extra)).toBeNull();
    const conRegistro = structuredClone(PLAN);
    conRegistro.semanas[0]!.dias[0]!.comidas[0]!.componentes[0]!.registrado = true;
    expect(planDeDietaGuardadoDe(conRegistro, extra)).toBeNull();
    expect(planDeDietaGuardadoDe({ ...PLAN, semanas: PLAN.semanas.slice(0, 3) }, extra)).toBeNull();
    // Lo que sale de un plan del motor cumple el esquema tal cual.
    expect(esquemaPlanDeDieta.safeParse(planDeDietaGuardadoDe(PLAN, extra)).success).toBe(true);
  });
});

describe('alimentos propios', () => {
  it('guarda un producto escaneado con su origen y lo encuentra por el código de barras', async () => {
    const base = baseNueva();
    const r = await guardarAlimentoPropio(ALIMENTO_ESCANEADO, base);
    expect(r.ok && r.valor.actualizado).toBe(false);
    const hallado = await buscarPorCodigoDeBarras('8400000000017', base);
    expect(hallado).toMatchObject({ origen: 'open-food-facts', nombre: 'Yogur natural', aproximado: false, obtenido: '2026-12-09' });
    expect(hallado?.por100g).toEqual(ALIMENTO_ESCANEADO.por100g);
    expect(await buscarPorCodigoDeBarras('8400000000024', base)).toBeNull();
    expect(await buscarPorCodigoDeBarras('no es un código', base)).toBeNull();
  });

  it('escanear dos veces el mismo producto no lo duplica: actualiza sus datos y conserva el identificador', async () => {
    const base = baseNueva();
    const primera = await guardarAlimentoPropio(ALIMENTO_ESCANEADO, base);
    const segunda = await guardarAlimentoPropio({ ...ALIMENTO_ESCANEADO, por100g: { ...ALIMENTO_ESCANEADO.por100g, kcal: 63 }, obtenido: '2026-12-20' }, base);
    expect(segunda.ok && segunda.valor.actualizado).toBe(true);
    expect(segunda.ok && primera.ok && segunda.valor.fila.id).toBe(primera.ok && primera.valor.fila.id);
    const todos = await leerAlimentosPropios(base);
    expect(todos).toHaveLength(1);
    expect(todos[0]).toMatchObject({ obtenido: '2026-12-20', por100g: { kcal: 63 } });
  });

  it('lo que sale de la foto del plato va siempre marcado como aproximado', async () => {
    const base = baseNueva();
    expect((await guardarAlimentoPropio(ALIMENTO_DE_FOTO, base)).ok).toBe(true);
    expect(await guardarAlimentoPropio({ ...ALIMENTO_DE_FOTO, aproximado: false }, base)).toMatchObject({ ok: false, motivo: 'datos-no-validos' });
    expect(await guardarAlimentoPropio({ ...ALIMENTO_DE_FOTO, codigoDeBarras: '8400000000017' }, base)).toMatchObject({ ok: false, motivo: 'datos-no-validos' });
  });

  it('rechaza alimentos imposibles o sin su origen', () => {
    const a = ALIMENTO_ESCANEADO;
    const { codigoDeBarras: _c, ...sinCodigo } = a;
    const malos: unknown[] = [
      sinCodigo,
      { ...a, origen: 'internet' },
      { ...a, codigoDeBarras: '12AB' },
      { ...a, nombre: '   ' },
      { ...a, por100g: { ...a.por100g, kcal: 950 } },
      { ...a, por100g: { kcal: 400, proteinaG: 60, grasaG: 30, carbohidratosG: 30 } },
      { ...a, por100g: { ...a.por100g, proteinaG: -1 } },
      { ...a, alergenos: ['kiwi'] },
      { ...a, raciones: [{ nombre: 'vaso', gramos: 0 }] },
      { ...a, obtenido: '09/12/2026' },
      { ...a, aproximado: 'no' },
    ];
    for (const [i, malo] of malos.entries()) expect(esquemaAlimentoPropio.safeParse(malo).success, `caso ${i}`).toBe(false);
    // A mano, desde la etiqueta: sin código de barras vale.
    expect(esquemaAlimentoPropio.safeParse({ ...sinCodigo, origen: 'usuario' }).success).toBe(true);
  });

  it('corregir y borrar; el código de barras de otro alimento no se puede tomar', async () => {
    const base = baseNueva();
    const yogur = await guardarAlimentoPropio(ALIMENTO_ESCANEADO, base);
    const otro = await guardarAlimentoPropio({ ...ALIMENTO_ESCANEADO, nombre: 'Queso fresco', codigoDeBarras: '8400000000024' }, base);
    if (!yogur.ok || !otro.ok) throw new Error('sin alimentos');
    expect(await corregirAlimentoPropio(otro.valor.fila.id, ALIMENTO_ESCANEADO, base)).toEqual({ ok: false, motivo: 'ya-existe' });
    const corregido = await corregirAlimentoPropio(otro.valor.fila.id, { ...ALIMENTO_ESCANEADO, nombre: 'Queso batido', codigoDeBarras: '8400000000024' }, base);
    expect(corregido.ok && corregido.valor.nombre).toBe('Queso batido');
    expect(await corregirAlimentoPropio(999, ALIMENTO_DE_FOTO, base)).toEqual({ ok: false, motivo: 'no-existe' });
    expect((await leerAlimentosPropios(base)).map((a) => a.nombre)).toEqual(['Queso batido', 'Yogur natural']);
    expect((await borrarAlimentoPropio(yogur.valor.fila.id, base)).ok).toBe(true);
    expect(await borrarAlimentoPropio(yogur.valor.fila.id, base)).toEqual({ ok: false, motivo: 'no-existe' });
  });

  it('un alimento propio se registra como comido con sus cifras copiadas y su origen; si es aproximado, la comida también', async () => {
    const base = baseNueva();
    const yogur = await guardarAlimentoPropio(ALIMENTO_ESCANEADO, base);
    const guiso = await guardarAlimentoPropio(ALIMENTO_DE_FOTO, base);
    if (!yogur.ok || !guiso.ok) throw new Error('sin alimentos');
    const comidoYogur = alimentoPropioComido(yogur.valor.fila, 125);
    expect(comidoYogur).toEqual({
      origen: 'open-food-facts',
      alimentoId: `propio:${yogur.valor.fila.id}`,
      nombre: 'Yogur natural (Marca inventada)',
      gramos: 125,
      por100g: ALIMENTO_ESCANEADO.por100g,
    });
    const comidoGuiso = alimentoPropioComido(guiso.valor.fila, 300);
    expect(comidoGuiso).toMatchObject({ origen: 'foto-ia', aproximado: true });

    const comida = { fecha: '2026-12-09', comida: null, momento: null, estado: 'extra', estimacion: null, fuente: 'usuario' };
    expect((await registrarComida({ ...comida, alimentos: [comidoYogur], aproximada: false }, base)).ok).toBe(true);
    // Con un alimento aproximado, la comida no puede decir que es exacta.
    expect(await registrarComida({ ...comida, alimentos: [comidoGuiso], aproximada: false }, base)).toMatchObject({ ok: false, motivo: 'datos-no-validos' });
    expect((await registrarComida({ ...comida, alimentos: [comidoGuiso], aproximada: true }, base)).ok).toBe(true);
    expect(await leerComidasDelDia('2026-12-09', base)).toHaveLength(2);
    // Borrar el alimento propio no cambia lo ya comido.
    await borrarAlimentoPropio(yogur.valor.fila.id, base);
    expect((await leerComidasDelDia('2026-12-09', base))[0]!.alimentos[0]).toEqual(comidoYogur);
  });

  it('un nombre y una marca muy largos no impiden registrar el alimento como comido', async () => {
    const base = baseNueva();
    const largo = await guardarAlimentoPropio({ ...ALIMENTO_ESCANEADO, nombre: 'N'.repeat(120), marca: 'M'.repeat(80) }, base);
    const justo = await guardarAlimentoPropio({ ...ALIMENTO_ESCANEADO, codigoDeBarras: '8400000000024', nombre: 'N'.repeat(80), marca: 'M'.repeat(37) }, base);
    if (!largo.ok || !justo.ok) throw new Error('sin alimentos');
    // No caben los dos: se queda el nombre. Si caben justos (80 + 37 + 3 = 120), van los dos.
    expect(alimentoPropioComido(largo.valor.fila, 50).nombre).toBe('N'.repeat(120));
    expect(alimentoPropioComido(justo.valor.fila, 50).nombre).toHaveLength(120);
    for (const fila of [largo.valor.fila, justo.valor.fila]) {
      const r = await registrarComida({ fecha: '2026-12-09', comida: null, momento: null, estado: 'extra', estimacion: null, fuente: 'usuario', alimentos: [alimentoPropioComido(fila, 50)], aproximada: false }, base);
      expect(r.ok).toBe(true);
    }
  });

  it('el identificador de un alimento comido tiene que corresponder a su origen', () => {
    const deLaBase = alimentoComido(catalogo.porId('apio')!, 100);
    expect(esquemaAlimentoComido.safeParse(deLaBase).success).toBe(true);
    expect(esquemaAlimentoComido.safeParse({ ...deLaBase, alimentoId: 'propio:3' }).success).toBe(false);
    expect(esquemaAlimentoComido.safeParse({ ...deLaBase, origen: 'open-food-facts' }).success).toBe(false);
    expect(esquemaAlimentoComido.safeParse({ ...deLaBase, origen: 'foto-ia', alimentoId: 'propio:3' }).success).toBe(false);
  });
});

describe('todos los alimentos de la base incluida se pueden registrar como comidos', () => {
  it('ninguno queda fuera por los topes de calorías o de macros por 100 g', () => {
    // Antes el tope era 900 kcal y 100 g de macros: la manteca de cerdo (902 kcal) y el aceite de
    // lino (100,11 g de macros, por redondeo de la fuente) no se podían marcar como comidos.
    const rechazados = catalogo.alimentos.filter((a) => !esquemaAlimentoComido.safeParse(alimentoComido(a, 10)).success);
    expect(rechazados.map((a) => a.id)).toEqual([]);
    expect(catalogo.alimentos.length).toBeGreaterThan(400);
  });
});
