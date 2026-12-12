import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { BaseTandem, guardarAjuste, leerAjuste } from '../../datos/bd';
import {
  AJUSTE_DE_LA_COMPRA,
  AJUSTE_DEL_REAJUSTE,
  cargarCompraMarcada,
  cargarDecisionDeReajuste,
  compradosDeLaSemana,
  decisionVigente,
  guardarCompraMarcada,
  guardarDecisionDeReajuste,
  huellaDelRegistro,
  identidadDelPlan,
  leerCompraMarcada,
  leerDecisionDeReajuste,
  marcarComprado,
} from './ajustesDeDieta';

let contador = 0;
const baseNueva = () => new BaseTandem(`ajustes-dieta-${++contador}`);
const PLAN = identidadDelPlan('2026-11-09', 20261109);

describe('lista de la compra marcada', () => {
  it('se recuerda por semana y solo para el plan con el que se marcó', async () => {
    const base = baseNueva();
    let compra = await cargarCompraMarcada(PLAN, base);
    expect(compradosDeLaSemana(compra, 0).size).toBe(0);
    compra = marcarComprado(compra, 0, 'pollo-pechuga', true);
    compra = marcarComprado(compra, 0, 'arroz-blanco', true);
    compra = marcarComprado(compra, 1, 'pollo-pechuga', true);
    compra = marcarComprado(compra, 0, 'arroz-blanco', false);
    await guardarCompraMarcada(compra, base);

    const leida = await cargarCompraMarcada(PLAN, base);
    expect([...compradosDeLaSemana(leida, 0)]).toEqual(['pollo-pechuga']);
    expect([...compradosDeLaSemana(leida, 1)]).toEqual(['pollo-pechuga']);
    expect(compradosDeLaSemana(leida, 2).size).toBe(0);
    // Con otro plan (bloque nuevo o perfil cambiado) la lista empieza vacía.
    expect((await cargarCompraMarcada(identidadDelPlan('2026-12-07', 20261207), base)).semanas).toEqual({});
    // Una sola clave en los ajustes, de tamaño acotado.
    expect(typeof (await leerAjuste(AJUSTE_DE_LA_COMPRA, base))).toBe('string');
  });

  it('un valor roto o ajeno se trata como si no hubiera nada', async () => {
    expect(leerCompraMarcada('{no es json', PLAN).semanas).toEqual({});
    expect(leerCompraMarcada(42, PLAN).semanas).toEqual({});
    expect(leerCompraMarcada(JSON.stringify({ plan: PLAN, semanas: { 0: 'pollo', 9: ['x'], 1: ['a', 'a', 3] } }), PLAN).semanas).toEqual({});
    expect(leerCompraMarcada(JSON.stringify({ plan: PLAN, semanas: { 2: ['a', 'a'] } }), PLAN).semanas).toEqual({ 2: ['a'] });
    const base = baseNueva();
    await guardarAjuste(AJUSTE_DE_LA_COMPRA, true, base);
    expect((await cargarCompraMarcada(PLAN, base)).semanas).toEqual({});
  });
});

describe('decisión sobre el reajuste del día', () => {
  const registros = [
    { id: 2, estado: 'con-cambios', alimentos: [{ alimentoId: 'pan-de-barra', gramos: 80 }] },
    { id: 1, estado: 'segun-plan', alimentos: [{ alimentoId: 'leche-entera', gramos: 250 }] },
  ];

  it('vale para ese día y con lo mismo registrado; si se registra algo más, se vuelve a preguntar', async () => {
    const base = baseNueva();
    expect(await cargarDecisionDeReajuste(base)).toBeNull();
    const huella = huellaDelRegistro(registros);
    await guardarDecisionDeReajuste({ fecha: '2026-12-12', huella, decision: 'reajustar' }, base);
    const leida = await cargarDecisionDeReajuste(base);
    expect(decisionVigente(leida, '2026-12-12', huellaDelRegistro([...registros].reverse()))).toBe('reajustar');
    expect(decisionVigente(leida, '2026-12-13', huella)).toBeNull();
    const masRegistros = [...registros, { id: 3, estado: 'extra', alimentos: [{ alimentoId: 'manzana', gramos: 150 }] }];
    expect(decisionVigente(leida, '2026-12-12', huellaDelRegistro(masRegistros))).toBeNull();
    const otrosGramos = registros.map((r) => (r.id === 2 ? { ...r, alimentos: [{ alimentoId: 'pan-de-barra', gramos: 60 }] } : r));
    expect(decisionVigente(leida, '2026-12-12', huellaDelRegistro(otrosGramos))).toBeNull();
    expect(typeof (await leerAjuste(AJUSTE_DEL_REAJUSTE, base))).toBe('string');
  });

  it('un valor roto no cuenta como decisión', () => {
    expect(leerDecisionDeReajuste('{')).toBeNull();
    expect(leerDecisionDeReajuste(JSON.stringify({ fecha: '2026-12-12', huella: '', decision: 'otra' }))).toBeNull();
    expect(leerDecisionDeReajuste(undefined)).toBeNull();
  });
});
