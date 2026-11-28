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
