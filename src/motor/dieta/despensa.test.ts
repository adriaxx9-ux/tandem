import { describe, expect, it } from 'vitest';
import datos from '../../datos/alimentos/alimentos.json';
import { crearCatalogo } from '../../datos/alimentos/base';
import { crearDespensa, factorDeCocina, motivoDeExclusion } from './despensa';
import type { PreferenciasDeComida } from './tipos';

const catalogo = crearCatalogo(datos);
const BASE: PreferenciasDeComida = {
  alergias: [],
  dieta: 'omnivora',
  comidasAlDia: 4,
  gustan: [],
  noGustan: [],
  presupuesto: 'holgado',
  minutosDeCocina: 60,
};
const ids = (p: Partial<PreferenciasDeComida>, papel: Parameters<ReturnType<typeof crearDespensa>['candidatos']>[0], contexto: 'principal' | 'ligero') =>
  crearDespensa(catalogo, { ...BASE, ...p }).candidatos(papel, { contexto }).map((c) => c.ficha.id);

describe('exclusiones', () => {
  it('alergia, dieta y "no me gusta", por ese orden', () => {
    const leche = catalogo.porId('leche-semidesnatada')!;
    expect(motivoDeExclusion(leche, { alergias: ['leche'], dieta: 'vegana', noGustan: ['leche'] })).toBe('alergia');
    expect(motivoDeExclusion(leche, { alergias: [], dieta: 'vegana', noGustan: ['leche'] })).toBe('dieta');
    expect(motivoDeExclusion(leche, { alergias: [], dieta: 'vegetariana', noGustan: ['leche'] })).toBe('no-gusta');
    expect(motivoDeExclusion(leche, { alergias: [], dieta: 'vegetariana', noGustan: [] })).toBeNull();
  });

  it('una dieta vegetariana no recibe carne ni pescado como proteína de plato', () => {
    const lista = ids({ dieta: 'vegetariana' }, 'proteina', 'principal');
    expect(lista.length).toBeGreaterThan(3);
    for (const id of lista) expect(['legumbres', 'huevos']).toContain(catalogo.porId(id)!.categoria);
  });

  it('avisa de lo escrito que no coincide con ningún alimento', () => {
    const d = crearDespensa(catalogo, { ...BASE, alergias: ['kiwi', 'zarzaparrilla'], noGustan: ['picante'], gustan: ['pollo'] });
    expect(d.sinCoincidencia).toEqual({ alergias: ['zarzaparrilla'], noGustan: ['picante'], gustan: [] });
  });

  it('devuelve cada trozo sin reconocer: reconocer una parte de la frase no basta (D1, D2)', () => {
    const d = crearDespensa(catalogo, { ...BASE, alergias: ['pescado y anisakis', 'LTP', 'látex', 'kiwi/zarzaparrilla'] });
    expect(d.sinCoincidencia.alergias).toEqual(['anisakis', 'LTP', 'látex', 'zarzaparrilla']);
  });

  it('una alergia solo se da por reconocida con la palabra entera; para excluir sigue valiendo el trozo (R8)', () => {
    const d = crearDespensa(catalogo, { ...BASE, alergias: ['polen', 'polvo', 'nada', 'kiwis', 'gamba y pólenes'], noGustan: ['polen'] });
    expect(d.sinCoincidencia.alergias).toEqual(['polen', 'polvo', 'nada', 'pólenes']);
    // Sin reconocer, pero quitan de más: la polenta, lo que va «en polvo» y la granada no entran en los menús.
    for (const id of ['polenta-seca', 'cacao-puro-en-polvo', 'granada', 'kiwi', 'gambas-crudas']) {
      expect(d.permitido(catalogo.porId(id)!), id).toBe(false);
    }
    // En lo que no gusta no cambia nada: es solo un aviso y sigue valiendo el trozo de palabra.
    expect(d.sinCoincidencia.noGustan).toEqual([]);
  });

  it('los textos del revisor que antes no quitaban nada ya se reconocen y quitan sus alimentos', () => {
    const textos = [
      'nuez', 'melocotón', 'cereales', 'celíaca', 'frutos de cáscara', 'caseína', 'proteína de leche',
      'leche de vaca', 'pescado y marisco', 'cefalópodos', 'lupino', 'cacahuate', 'alergia a la leche',
    ];
    const d = crearDespensa(catalogo, { ...BASE, alergias: textos });
    expect(d.sinCoincidencia.alergias).toEqual([]);
    for (const q of d.quitadosPorAlergia) {
      // «lupino» quita los altramuces, que no están en los menús pero sí en la base.
      expect(q.enLosMenus.length + q.enLaBase, q.alergia).toBeGreaterThan(0);
    }
    const quitadoPor = (texto: string) => d.quitadosPorAlergia.find((q) => q.alergia === texto)!.enLosMenus.map((a) => a.id);
    expect(quitadoPor('nuez')).toEqual(expect.arrayContaining(['nueces', 'almendras', 'avellanas', 'pistachos']));
    expect(quitadoPor('melocotón')).toEqual(expect.arrayContaining(['melocoton', 'nectarina']));
    expect(quitadoPor('alergia a la leche')).toEqual(expect.arrayContaining(['leche-semidesnatada', 'yogur-natural']));
    // Y ninguno de esos alimentos queda en la despensa.
    for (const id of ['nueces', 'nectarina', 'pan-de-barra', 'yogur-natural', 'gambas-crudas', 'calamar-crudo', 'cacahuetes-tostados']) {
      expect(d.permitido(catalogo.porId(id)!), id).toBe(false);
    }
  });

  it('dice qué alimentos de los menús quita cada alergia, en el orden del perfil (D3)', () => {
    const d = crearDespensa(catalogo, { ...BASE, alergias: ['kiwi', 'gluten', 'apio'] });
    expect(d.quitadosPorAlergia.map((q) => q.alergia)).toEqual(['kiwi', 'gluten', 'apio']);
    expect(d.quitadosPorAlergia[0]!.enLosMenus).toEqual([{ id: 'kiwi', nombre: catalogo.porId('kiwi')!.nombre }]);
    expect(d.quitadosPorAlergia[1]!.enLosMenus.map((a) => a.id)).toEqual(expect.arrayContaining(['pan-de-barra', 'pasta-seca', 'copos-de-avena']));
    // Ningún alimento de los menús lleva apio, pero sí alguno de la base (el kétchup, D9).
    expect(d.quitadosPorAlergia[2]!.enLosMenus).toEqual([]);
    expect(d.quitadosPorAlergia[2]!.enLaBase).toBeGreaterThan(0);
  });
});

describe('preferencias blandas', () => {
  it('con presupuesto ajustado se apartan los alimentos de coste alto', () => {
    expect(ids({ presupuesto: 'holgado' }, 'proteina', 'principal')).toContain('ternera-solomillo-crudo');
    expect(ids({ presupuesto: 'ajustado' }, 'proteina', 'principal')).not.toContain('ternera-solomillo-crudo');
  });

  it('con poco tiempo se apartan los de cocina larga', () => {
    expect(ids({ minutosDeCocina: 60 }, 'proteina', 'principal')).toContain('lentejas-secas');
    expect(ids({ minutosDeCocina: 30 }, 'proteina', 'principal')).not.toContain('lentejas-secas');
    expect(factorDeCocina('media', 10)).toBe(0.25);
    expect(factorDeCocina('rapida', 5)).toBe(1);
  });

  it('si apartar deja un hueco vacío, vuelve lo apartado', () => {
    // Vegano sin soja, con presupuesto ajustado y 5 minutos: las legumbres secas vuelven si no quedara otra cosa.
    const lista = ids({ dieta: 'vegana', alergias: ['soja'], presupuesto: 'ajustado', minutosDeCocina: 5 }, 'proteina', 'principal');
    expect(lista.length).toBeGreaterThan(0);
  });

  it('lo que gusta pesa el triple', () => {
    const conGusto = crearDespensa(catalogo, { ...BASE, gustan: ['salmón'] }).candidatos('proteina', { contexto: 'principal' });
    const sinGusto = crearDespensa(catalogo, BASE).candidatos('proteina', { contexto: 'principal' });
    const peso = (lista: typeof conGusto) => lista.find((c) => c.ficha.id === 'salmon-crudo')!.peso;
    expect(peso(conGusto)).toBeCloseTo(peso(sinGusto) * 3, 9);
  });
});
