import { beforeAll, describe, expect, it } from 'vitest';
import { cargarCatalogo, type CatalogoDeAlimentos } from '../../datos/alimentos/base';
import type { Perfil } from '../../datos/perfil';
import { PERFIL_DE_PRUEBA } from '../../datos/perfilDePrueba';
import { problemasDelDia, problemasDelPlan } from '../../motor/dieta';
import {
  DIAS_DEL_PLAN,
  LUNES_DE_REFERENCIA,
  bloqueDeHoy,
  claveDeAlergia,
  diasDelPlan,
  dietaDePerfil,
  leerHueco,
  otraComida,
  semillaDelBloque,
} from './dietaDePerfil';

let catalogo: CatalogoDeAlimentos;

beforeAll(async () => {
  catalogo = await cargarCatalogo();
});

const HOY = '2026-11-28';

function conComida(cambio: Partial<Perfil['comida']>): Perfil {
  return { ...PERFIL_DE_PRUEBA, comida: { ...PERFIL_DE_PRUEBA.comida, ...cambio } };
}

describe('bloque de cuatro semanas y semilla', () => {
  it('sin fecha de inicio del objetivo, cuenta bloques de 28 días desde el lunes de referencia', () => {
    // Del 5 de enero al 28 de noviembre de 2026 van 327 días: 11 bloques enteros (308) y 19 días más.
    expect(bloqueDeHoy(PERFIL_DE_PRUEBA, HOY)).toEqual({ inicio: '2026-11-09', indiceDeHoy: 19 });
    expect(bloqueDeHoy(PERFIL_DE_PRUEBA, LUNES_DE_REFERENCIA)).toEqual({ inicio: LUNES_DE_REFERENCIA, indiceDeHoy: 0 });
  });

  it('con fecha de inicio, el bloque empieza el lunes de esa semana', () => {
    // El 25 de noviembre de 2026 es miércoles: el lunes de esa semana es el 23.
    const perfil: Perfil = { ...PERFIL_DE_PRUEBA, objetivo: { ...PERFIL_DE_PRUEBA.objetivo, fechaInicio: '2026-11-25' } };
    expect(bloqueDeHoy(perfil, HOY)).toEqual({ inicio: '2026-11-23', indiceDeHoy: 5 });
    // El domingo 20 de diciembre es el último día del bloque; el lunes 21 empieza otro.
    expect(bloqueDeHoy(perfil, '2026-12-20')).toEqual({ inicio: '2026-11-23', indiceDeHoy: 27 });
    expect(bloqueDeHoy(perfil, '2026-12-21')).toEqual({ inicio: '2026-12-21', indiceDeHoy: 0 });
  });

  it('la semilla es la fecha de inicio del bloque escrita como número', () => {
    expect(semillaDelBloque('2026-11-23')).toBe(20261123);
  });
});

describe('dieta del perfil de prueba', () => {
  it('da un plan de 28 días que cumple las garantías del motor, con hoy en su sitio', () => {
    const dieta = dietaDePerfil(PERFIL_DE_PRUEBA, HOY, catalogo);
    if (!dieta.ok) throw new Error(`Sin plan: ${JSON.stringify(dieta)}`);
    const dias = diasDelPlan(dieta.plan);
    expect(dias).toHaveLength(DIAS_DEL_PLAN);
    expect(dieta.inicio).toBe('2026-11-09');
    expect(dias[dieta.indiceDeHoy]?.fecha).toBe(HOY);
    expect(dieta.plan.semilla).toBe(20261109);
    // Cuatro comidas al día, como pide el perfil.
    for (const dia of dias) expect(dia.comidas).toHaveLength(PERFIL_DE_PRUEBA.comida.comidasAlDia);
    for (const dia of dias) expect(problemasDelDia(dieta.contexto, dia)).toEqual([]);
    expect(problemasDelPlan(dieta.contexto, dias)).toEqual([]);
    // «frutos-secos» es un alérgeno de la lista y «coliflor» un alimento: no hay nada que avisar.
    expect(dieta.sinCoincidencia).toEqual({ alergias: [], noGustan: [] });
  });

  it('la misma entrada da el mismo plan, y otro día del mismo bloque también', () => {
    const a = dietaDePerfil(PERFIL_DE_PRUEBA, HOY, catalogo);
    const b = dietaDePerfil(PERFIL_DE_PRUEBA, HOY, catalogo);
    const otroDia = dietaDePerfil(PERFIL_DE_PRUEBA, '2026-11-30', catalogo);
    if (!a.ok || !b.ok || !otroDia.ok) throw new Error('Sin plan');
    expect(b.plan).toEqual(a.plan);
    expect(otroDia.plan).toEqual(a.plan);
    expect(otroDia.indiceDeHoy).toBe(a.indiceDeHoy + 2);
  });

  it('con fecha de inicio del objetivo, el plan tampoco cambia de un día a otro del bloque', () => {
    const perfil: Perfil = { ...PERFIL_DE_PRUEBA, objetivo: { ...PERFIL_DE_PRUEBA.objetivo, fechaInicio: '2026-11-25' } };
    const a = dietaDePerfil(perfil, '2026-11-25', catalogo);
    const b = dietaDePerfil(perfil, '2026-12-20', catalogo);
    if (!a.ok || !b.ok) throw new Error('Sin plan');
    expect(a.inicio).toBe('2026-11-23');
    expect(b.plan).toEqual(a.plan);
  });

  it('en el bloque siguiente cambia el plan', () => {
    const a = dietaDePerfil(PERFIL_DE_PRUEBA, HOY, catalogo);
    const siguiente = dietaDePerfil(PERFIL_DE_PRUEBA, '2026-12-07', catalogo);
    if (!a.ok || !siguiente.ok) throw new Error('Sin plan');
    expect(siguiente.inicio).toBe('2026-12-07');
    expect(siguiente.plan).not.toEqual(a.plan);
  });

  it('respeta la alergia: ningún fruto seco en todo el mes', () => {
    const dieta = dietaDePerfil(PERFIL_DE_PRUEBA, HOY, catalogo);
    if (!dieta.ok) throw new Error('Sin plan');
    const categorias = diasDelPlan(dieta.plan)
      .flatMap((d) => d.comidas.flatMap((c) => c.componentes))
      .map((c) => catalogo.porId(c.alimentoId)?.categoria);
    expect(categorias).not.toContain('frutos-secos');
  });

  it('otra comida mantiene el día dentro de las garantías', () => {
    const dieta = dietaDePerfil(PERFIL_DE_PRUEBA, HOY, catalogo);
    if (!dieta.ok) throw new Error('Sin plan');
    const dias = diasDelPlan(dieta.plan);
    const r = otraComida(dieta.contexto, dias, { dia: dieta.indiceDeHoy, comida: 1 }, dieta.plan.semilla, 0);
    if (!r.ok) throw new Error(`No hay otra comida: ${r.motivo}`);
    expect(problemasDelDia(dieta.contexto, r.dia)).toEqual([]);
    expect(r.dia.comidas[1]).not.toEqual(dias[dieta.indiceDeHoy]?.comidas[1]);
  });
});

describe('sin plan', () => {
  it('con una situación que requiere un profesional no hay dieta', () => {
    const perfil: Perfil = { ...PERFIL_DE_PRUEBA, requiereProfesional: true, objetivo: { tipo: 'mantener' } };
    expect(dietaDePerfil(perfil, HOY, catalogo)).toEqual({ ok: false, causa: 'plan-base', motivo: 'requiere-profesional' });
  });

  it('con datos fuera de los límites del motor lo dice en lugar de fallar', () => {
    const perfil: Perfil = { ...PERFIL_DE_PRUEBA, fechaNacimiento: '2020-01-01' };
    expect(dietaDePerfil(perfil, HOY, catalogo)).toEqual({ ok: false, causa: 'datos-fuera-de-rango' });
  });

  it('si lo que no gusta deja una comida sin alimentos, dice cuál y por qué', () => {
    const dieta = dietaDePerfil(conComida({ noGustan: ['coliflor', 'fruta'] }), HOY, catalogo);
    if (dieta.ok || dieta.causa !== 'dieta') throw new Error(`Se esperaba sin dieta: ${JSON.stringify(dieta)}`);
    expect(dieta.motivo).toBe('catalogo-insuficiente');
    expect(dieta.hueco?.papeles).toContain('fruta');
    expect(dieta.culpables).toEqual([{ tipo: 'no-gusta', texto: 'fruta' }]);
  });

  it('una alergia escrita a mano que no coincide con nada bloquea el plan hasta confirmarla (D1)', () => {
    const perfil = conComida({ alergias: ['frutos-secos', 'zarzaparrilla'], noGustan: ['brócolis', 'xyzzy'] });
    expect(dietaDePerfil(perfil, HOY, catalogo)).toEqual({ ok: false, causa: 'alergias-sin-reconocer', textos: ['zarzaparrilla'] });
    // Confirmada como «no es un alimento», hay plan; lo que no gusta sin reconocer sigue avisándose.
    const confirmada = dietaDePerfil(perfil, HOY, catalogo, { alergiasConfirmadas: new Set([claveDeAlergia('Zarzaparrilla')]) });
    if (!confirmada.ok) throw new Error(`Sin plan: ${JSON.stringify(confirmada)}`);
    expect(confirmada.sinCoincidencia).toEqual({ alergias: [], noGustan: ['xyzzy'] });
    expect(confirmada.alergias.confirmadas).toEqual(['zarzaparrilla']);
  });

  it('también bloquea la parte no reconocida de una frase y los textos que el revisor encontró sin efecto', () => {
    for (const texto of ['pescado y anisakis', 'LTP', 'látex']) {
      const dieta = dietaDePerfil(conComida({ alergias: [texto] }), HOY, catalogo);
      expect(dieta.ok, texto).toBe(false);
      if (!dieta.ok) expect(dieta.causa, texto).toBe('alergias-sin-reconocer');
    }
    // Una confirmación vale solo para ese texto: otro sin reconocer sigue bloqueando.
    const dos = dietaDePerfil(conComida({ alergias: ['LTP', 'látex'] }), HOY, catalogo, { alergiasConfirmadas: new Set([claveDeAlergia('LTP')]) });
    expect(dos).toEqual({ ok: false, causa: 'alergias-sin-reconocer', textos: ['látex'] });
  });
});

describe('alergias en el plan (D3)', () => {
  it('dice qué quita cada alergia y el plan nuevo no lleva nada de eso ni rompe las garantías', () => {
    const antes = dietaDePerfil(PERFIL_DE_PRUEBA, HOY, catalogo);
    const despues = dietaDePerfil(conComida({ alergias: ['frutos-secos', 'nuez', 'melocotón', 'leche'] }), HOY, catalogo);
    if (!antes.ok || !despues.ok) throw new Error('Sin plan');
    // Cambiar las alergias da otro plan, hecho de cero.
    expect(despues.plan).not.toEqual(antes.plan);
    expect(problemasDelPlan(despues.contexto, diasDelPlan(despues.plan))).toEqual([]);
    const quitados = new Set(despues.alergias.quitados.flatMap((q) => q.enLosMenus.map((a) => a.id)));
    for (const id of ['nueces', 'almendras', 'melocoton', 'nectarina', 'leche-semidesnatada', 'yogur-natural']) expect(quitados, id).toContain(id);
    const usados = diasDelPlan(despues.plan).flatMap((d) => d.comidas.flatMap((c) => c.componentes.map((x) => x.alimentoId)));
    for (const id of usados) expect(quitados.has(id), id).toBe(false);
  });

  it('avisa de que la alergia al cacahuete no quita los frutos secos (T2)', () => {
    const cacahuete = dietaDePerfil(conComida({ alergias: ['cacahuete'] }), HOY, catalogo);
    const ambos = dietaDePerfil(conComida({ alergias: ['cacahuete', 'frutos-secos'] }), HOY, catalogo);
    if (!cacahuete.ok || !ambos.ok) throw new Error('Sin plan');
    expect(cacahuete.alergias.avisoCacahuete).toBe(true);
    expect(ambos.alergias.avisoCacahuete).toBe(false);
  });

  it('marca la dieta vegana para el aviso de vitamina B12 (T3)', () => {
    const dieta = dietaDePerfil(conComida({ dieta: 'vegana', comidasAlDia: 5 }), HOY, catalogo);
    // Con el perfil de prueba puede no haber plan vegano; si lo hay, lleva la marca.
    if (dieta.ok) expect(dieta.vegana).toBe(true);
    const omnivora = dietaDePerfil(PERFIL_DE_PRUEBA, HOY, catalogo);
    if (!omnivora.ok) throw new Error('Sin plan');
    expect(omnivora.vegana).toBe(false);
  });
});

describe('lectura del detalle del motor', () => {
  it('lee la comida y los papeles que faltan', () => {
    expect(leerHueco('merienda: sin alimentos permitidos para fruta o lacteo (ligero)')).toEqual({
      momento: 'merienda',
      papeles: ['fruta', 'lacteo'],
    });
  });

  it('si la redacción no es la esperada, no inventa nada', () => {
    expect(leerHueco('otra cosa')).toBeUndefined();
    expect(leerHueco(undefined)).toBeUndefined();
    expect(leerHueco('cena: sin alimentos permitidos para queso (ligero)')).toBeUndefined();
  });
});
