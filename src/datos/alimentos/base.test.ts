/**
 * Pruebas del catálogo: carga, consulta por identificador y búsqueda por nombre.
 */
import { describe, expect, it } from 'vitest';
import datos from './alimentos.json';
import { cargarCatalogo, crearCatalogo, nombreConEstado, normalizarTexto } from './base';

const catalogo = crearCatalogo(datos);
const ids = (texto: string, filtros?: Parameters<typeof catalogo.buscar>[1]) =>
  catalogo.buscar(texto, filtros).map((a) => a.id);

describe('carga del catálogo', () => {
  it('carga la base incluida y la reutiliza', async () => {
    const primero = await cargarCatalogo();
    const segundo = await cargarCatalogo();
    expect(segundo).toBe(primero);
    expect(primero.alimentos.length).toBe(catalogo.alimentos.length);
    expect(primero.fuentes['sr-legacy'].nombre).toContain('USDA');
  });

  it('rechaza datos que no cumplen el esquema', () => {
    expect(() => crearCatalogo({})).toThrow();
    expect(() => crearCatalogo({ ...datos, alimentos: [{ id: 'x' }] })).toThrow();
  });

  it('rechaza identificadores repetidos', () => {
    const [primero] = datos.alimentos;
    expect(() => crearCatalogo({ ...datos, alimentos: [primero, primero] })).toThrow(/repetido/);
  });

  it('encuentra por identificador', () => {
    expect(catalogo.porId('lentejas-secas')?.nombre).toBe('Lentejas');
    expect(catalogo.porId('no-existe')).toBeUndefined();
  });

  it('el nombre para mostrar deja claro el estado', () => {
    const cocido = catalogo.porId('arroz-integral-cocido');
    const seco = catalogo.porId('arroz-integral-seco');
    expect(cocido && nombreConEstado(cocido)).toBe('Arroz integral (cocido)');
    expect(seco && nombreConEstado(seco)).toBe('Arroz integral (en seco, sin cocer)');
  });
});

describe('normalizar texto', () => {
  it('quita mayúsculas, tildes, diéresis y signos', () => {
    expect(normalizarTexto('  BRÓCOLI  ')).toBe('brocoli');
    expect(normalizarTexto('Piña')).toBe('pina');
    expect(normalizarTexto('Kétchup, 70-85 %')).toBe('ketchup 70 85');
    expect(normalizarTexto('pingüino')).toBe('pinguino');
  });
});

describe('búsqueda por nombre', () => {
  it('ignora mayúsculas y tildes', () => {
    expect(ids('platano')[0]).toBe('platano');
    expect(ids('PLÁTANO')).toEqual(ids('platano'));
    expect(ids('brócoli')).toEqual(ids('BROCOLI'));
    expect(ids('brocoli')).toEqual(expect.arrayContaining(['brocoli-crudo', 'brocoli-cocido']));
  });

  it('trata la ñ como n, en los dos sentidos', () => {
    expect(ids('pina')).toContain('pina');
    expect(ids('piñones')).toEqual(ids('pinones'));
    expect(ids('champinon')).toContain('champinones-crudos');
  });

  it('acepta varias palabras en cualquier orden', () => {
    expect(ids('pollo pechuga')).toEqual(ids('pechuga pollo'));
    expect(ids('pechuga de pollo')).toContain('pollo-pechuga-cruda');
    expect(ids('pollo pechuga').every((id) => id.startsWith('pollo-pechuga'))).toBe(true);
  });

  it('encuentra aunque se escriba en plural o en singular', () => {
    expect(ids('tomates')).toContain('tomate');
    expect(ids('lenteja')).toContain('lentejas-secas');
    expect(ids('melones')).toContain('melon');
    expect(ids('aceites')).toContain('aceite-de-oliva');
  });

  it('pone primero los nombres que empiezan por lo buscado', () => {
    expect(ids('pan')[0]).toMatch(/^pan-/);
    expect(ids('arroz')[0]).toMatch(/^arroz-/);
    expect(ids('pan')).toContain('cerdo-panceta-cruda');
    expect(ids('pan').indexOf('pan-de-barra')).toBeLessThan(ids('pan').indexOf('cerdo-panceta-cruda'));
  });

  it('permite afinar por estado, pero no buscar solo por estado', () => {
    expect(ids('arroz integral cocido')).toEqual(['arroz-integral-cocido']);
    expect(ids('lentejas seco')).toEqual(['lentejas-secas']);
    expect(ids('crudo')).toEqual([]);
    // "cocido" sí forma parte de algunos nombres, y solo esos salen.
    expect(ids('cocido')).toEqual(expect.arrayContaining(['jamon-cocido']));
    expect(catalogo.buscar('cocido').every((a) => normalizarTexto(a.nombre).includes('cocid'))).toBe(true);
  });

  it('no busca en mitad de palabra', () => {
    expect(ids('pollo')).not.toContain('col-repollo-cruda');
    expect(ids('repollo')).toContain('col-repollo-cruda');
  });

  it('devuelve vacío si nada coincide', () => {
    expect(ids('xyzzy')).toEqual([]);
    expect(ids('pollo xyzzy')).toEqual([]);
  });

  it('sin texto devuelve lo que pase los filtros, por orden alfabético', () => {
    const huevos = catalogo.buscar('', { categoria: 'huevos' });
    expect(huevos.length).toBeGreaterThan(0);
    expect(huevos.every((a) => a.categoria === 'huevos')).toBe(true);
    const nombres = huevos.map((a) => a.nombre);
    expect(nombres).toEqual([...nombres].sort((a, b) => a.localeCompare(b, 'es')));
    expect(catalogo.buscar('').length).toBe(catalogo.alimentos.length);
  });

  it('respeta el límite', () => {
    expect(ids('pollo', { limite: 3 })).toHaveLength(3);
    expect(ids('', { limite: 5 })).toHaveLength(5);
  });

  it('filtra por dieta', () => {
    expect(ids('pollo', { dieta: 'vegetariana' })).toEqual([]);
    expect(ids('salmon', { dieta: 'pescetariana' }).length).toBeGreaterThan(0);
    expect(ids('salmon', { dieta: 'vegetariana' })).toEqual([]);
    expect(ids('yogur', { dieta: 'vegetariana' }).length).toBeGreaterThan(0);
    expect(ids('yogur', { dieta: 'vegana' })).toEqual([]);
    expect(catalogo.buscar('', { dieta: 'vegana' }).every((a) => a.dietas.includes('vegana'))).toBe(true);
  });

  it('descarta los alimentos con los alérgenos indicados', () => {
    expect(ids('pasta').length).toBeGreaterThan(0);
    expect(catalogo.buscar('pasta').some((a) => a.alergenos.includes('gluten'))).toBe(true);
    expect(catalogo.buscar('pasta', { sinAlergenos: ['gluten'] }).some((a) => a.alergenos.includes('gluten'))).toBe(false);
    const sinLecheNiHuevo = catalogo.buscar('', { sinAlergenos: ['leche', 'huevo'] });
    expect(sinLecheNiHuevo.length).toBeGreaterThan(0);
    expect(sinLecheNiHuevo.some((a) => a.alergenos.includes('leche') || a.alergenos.includes('huevo'))).toBe(false);
  });

  it('combina texto y categoría', () => {
    expect(ids('tomate', { categoria: 'bebidas' })).toEqual([]);
    expect(ids('naranja', { categoria: 'bebidas' }).every((id) => id.startsWith('zumo-de-naranja'))).toBe(true);
  });
});
