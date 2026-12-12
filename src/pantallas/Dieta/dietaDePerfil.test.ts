import { beforeAll, describe, expect, it } from 'vitest';
import { cargarCatalogo, type CatalogoDeAlimentos } from '../../datos/alimentos/base';
import type { Perfil } from '../../datos/perfil';
import { PERFIL_DE_PRUEBA } from '../../datos/perfilDePrueba';
import {
  MAXIMO_DE_PLATOS_DE_HUEVO_EN_7_DIAS,
  PLATOS_DE_HUEVO_RECOMENDADOS_EN_7_DIAS,
  problemasDeFrecuencia,
  problemasDelDia,
  problemasDelPlan,
  sustituirAlimento,
  type DiaDeDieta,
} from '../../motor/dieta';
import {
  DIAS_DEL_PLAN,
  LIMITES_DEL_PLAN_ENSENADO,
  LUNES_DE_REFERENCIA,
  SE_ENSENAN_LIMITES_BLANDOS_CEDIDOS,
  aguaDelDia,
  bloqueDeHoy,
  claveDeAlergia,
  diasDelPlan,
  dietaDePerfil,
  leerHueco,
  limitesBlandosCedidos,
  otraComida,
  reparosDelPlan,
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

  it('«polen», «polvo» y «nada» bloquean el plan como «LTP»: un trozo de palabra no las da por reconocidas (R8)', () => {
    for (const texto of ['polen', 'polvo', 'nada', 'alergia al polen']) {
      expect(dietaDePerfil(conComida({ alergias: [texto] }), HOY, catalogo), texto).toEqual({
        ok: false,
        causa: 'alergias-sin-reconocer',
        textos: [texto],
      });
    }
    // En una frase, solo bloquea la parte sin reconocer.
    expect(dietaDePerfil(conComida({ alergias: ['kiwi y polen'] }), HOY, catalogo)).toEqual({
      ok: false,
      causa: 'alergias-sin-reconocer',
      textos: ['polen'],
    });
    // Confirmado que no es un alimento, hay plan; y la polenta sigue fuera de los menús (quitar de más no hace daño).
    const confirmada = dietaDePerfil(conComida({ alergias: ['polen'] }), HOY, catalogo, { alergiasConfirmadas: new Set([claveDeAlergia('polen')]) });
    if (!confirmada.ok) throw new Error(`Sin plan: ${JSON.stringify(confirmada)}`);
    expect(confirmada.alergias.confirmadas).toEqual(['polen']);
    expect(confirmada.contexto.despensa.permitido(catalogo.porId('polenta-seca')!)).toBe(false);
  });
});

describe('huevo como plato: condición del visto bueno y techo (docs/referencias.md, apartado 20, D10)', () => {
  const huevosDePlato = (dias: readonly DiaDeDieta[]) =>
    dias.map((d) => d.comidas.flatMap((c) => c.componentes).filter((c) => c.alimentoId === 'huevo-crudo' && c.contexto === 'principal').length);
  /** El máximo de platos de huevo en 7 días seguidos, contado aquí, sin el motor. */
  const maximoEn7 = (dias: readonly DiaDeDieta[]) => {
    const porDia = huevosDePlato(dias);
    return Math.max(...porDia.map((_, i) => porDia.slice(Math.max(0, i - 6), i + 1).reduce((s, n) => s + n, 0)));
  };

  it('quien solo tiene el huevo como proteína de plato no recibe menú: faltan alimentos', () => {
    const soloHuevo: Partial<Perfil['comida']>[] = [
      { dieta: 'vegetariana', noGustan: ['legumbres'] },
      { dieta: 'vegetariana', alergias: ['legumbres'] },
    ];
    for (const comida of soloHuevo) {
      const dieta = dietaDePerfil(conComida({ alergias: [], noGustan: [], ...comida }), HOY, catalogo);
      if (dieta.ok || dieta.causa !== 'dieta') throw new Error(`Se esperaba sin dieta: ${JSON.stringify(dieta).slice(0, 200)}`);
      expect(dieta.motivo).toBe('variedad-insuficiente');
      expect(dieta.culpables).toEqual([]);
      expect(dieta.hueco).toBeUndefined();
    }
  });

  it('el plan del perfil de prueba no pasa de 2 platos de huevo en 7 días y se puede enseñar', () => {
    const dieta = dietaDePerfil(PERFIL_DE_PRUEBA, HOY, catalogo);
    if (!dieta.ok) throw new Error('Sin plan');
    const dias = diasDelPlan(dieta.plan);
    expect(maximoEn7(dias)).toBeLessThanOrEqual(2);
    expect(reparosDelPlan(dieta.contexto, dias)).toBeNull();
  });

  it('un plan válido con 3 platos de huevo en 7 días se enseña, con el aviso de que el huevo sale más de lo recomendado', () => {
    const dieta = dietaDePerfil(PERFIL_DE_PRUEBA, HOY, catalogo);
    if (!dieta.ok) throw new Error('Sin plan');
    // Se cambia por huevo la proteína de la comida o de la cena en días de la primera semana, con el
    // motor y dejando ceder los límites blandos (como si el generador hubiera tenido que ceder), hasta juntar 3.
    let dias = diasDelPlan(dieta.plan);
    for (const d of dias.slice(0, 7)) {
      if (maximoEn7(dias.slice(0, 7)) >= 3) break;
      for (const [m, comida] of d.comidas.entries()) {
        const c = comida.componentes.findIndex((x) => x.papel === 'proteina' && x.contexto === 'principal' && x.alimentoId !== 'huevo-crudo');
        if (c < 0) continue;
        const r = sustituirAlimento(dieta.contexto, d, { comida: m, componente: c, alimentoId: 'huevo-crudo' }, dias, { blandosCeden: true });
        if (!r.ok) continue;
        dias = dias.map((x) => (x.indice === d.indice ? r.dia : x));
        break;
      }
    }
    expect(maximoEn7(dias.slice(0, 7))).toBe(3);
    // Pasa todas las garantías del motor (el techo es 7)…
    expect(problemasDelPlan(dieta.contexto, dias)).toEqual([]);
    // …y, con el aviso en pantalla (SE_ENSENAN_LIMITES_BLANDOS_CEDIDOS), se enseña: no es poca variedad.
    expect(SE_ENSENAN_LIMITES_BLANDOS_CEDIDOS).toBe(true);
    expect(reparosDelPlan(dieta.contexto, dias)).toBeNull();
    expect(problemasDeFrecuencia(dias, LIMITES_DEL_PLAN_ENSENADO)).toEqual([]);
    // El aviso D10 sale porque el límite blando ha cedido.
    const cedidos = limitesBlandosCedidos(dias);
    expect(cedidos.length).toBeGreaterThan(0);
    for (const problema of cedidos) expect(problema).toContain('huevo-de-plato 3 veces (máximo 2)');
    // El plan de partida no lo necesita.
    expect(limitesBlandosCedidos(diasDelPlan(dieta.plan))).toEqual([]);
  });

  it('un plan que rompe una garantía del motor se señala como fallo, antes que la variedad', () => {
    const dieta = dietaDePerfil(PERFIL_DE_PRUEBA, HOY, catalogo);
    if (!dieta.ok) throw new Error('Sin plan');
    const dias = diasDelPlan(dieta.plan);
    const sinFruta = dias.map((d, i) => (i === 0 ? { ...d, comidas: d.comidas.map((c) => ({ ...c, componentes: c.componentes.filter((x) => x.papel !== 'fruta') })) } : d));
    expect(reparosDelPlan(dieta.contexto, sinFruta)?.fallo).toBe('garantias');
  });

  it('pedir otra comida nunca pasa del techo de 7 platos de huevo, y si pasa de 2 lo dice el aviso D10', { timeout: 120_000 }, () => {
    const dieta = dietaDePerfil(PERFIL_DE_PRUEBA, HOY, catalogo);
    if (!dieta.ok) throw new Error('Sin plan');
    const dias = diasDelPlan(dieta.plan);
    let cambios = 0;
    for (const d of dias) {
      for (const [m, comida] of d.comidas.entries()) {
        if (comida.momento !== 'comida' && comida.momento !== 'cena') continue;
        for (let intento = 1; intento <= 4; intento++) {
          const r = otraComida(dieta.contexto, dias, { dia: d.indice, comida: m }, dieta.plan.semilla, intento);
          if (!r.ok) continue;
          cambios++;
          const nuevos = dias.map((x) => (x.indice === d.indice ? r.dia : x));
          const maximo = maximoEn7(nuevos);
          expect(maximo, `día ${d.indice}, comida ${m}, intento ${intento}`).toBeLessThanOrEqual(MAXIMO_DE_PLATOS_DE_HUEVO_EN_7_DIAS);
          expect(limitesBlandosCedidos(nuevos).length > 0).toBe(maximo > PLATOS_DE_HUEVO_RECOMENDADOS_EN_7_DIAS);
          expect(reparosDelPlan(dieta.contexto, nuevos)).toBeNull();
        }
      }
    }
    expect(cambios).toBeGreaterThan(100);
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

describe('agua del día', () => {
  const agua = { descansoMl: 2600, conEntrenoMl: 3100, diasDeEntreno: ['lun', 'mie', 'vie'] as const };

  it('los días de entreno del perfil toca el objetivo con sesión; los demás, el de descanso', () => {
    // El 28 de noviembre de 2026 es sábado; el 30, lunes; el 2 de diciembre, miércoles.
    expect(aguaDelDia(agua, '2026-11-28')).toBe(2600);
    expect(aguaDelDia(agua, '2026-11-30')).toBe(3100);
    expect(aguaDelDia(agua, '2026-12-01')).toBe(2600);
    expect(aguaDelDia(agua, '2026-12-02')).toBe(3100);
    expect(aguaDelDia(agua, '2026-12-06')).toBe(2600);
  });

  it('las cifras de agua vienen del plan base del perfil', () => {
    const dieta = dietaDePerfil(PERFIL_DE_PRUEBA, HOY, catalogo);
    if (!dieta.ok) throw new Error('Sin plan');
    expect(dieta.agua.descansoMl).toBeGreaterThan(0);
    expect(dieta.agua.conEntrenoMl).toBeGreaterThanOrEqual(dieta.agua.descansoMl);
    expect(dieta.agua.diasDeEntreno).toEqual(PERFIL_DE_PRUEBA.entreno.dias);
  });
});
