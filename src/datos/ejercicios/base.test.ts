/**
 * Pruebas del catálogo de ejercicios: carga, consulta, alternativas, búsqueda y filtros.
 */
import { describe, expect, it } from 'vitest';
import datos from './ejercicios.json';
import { cargarCatalogo, crearCatalogo, normalizarTexto, sePuedeHacerCon } from './base';
import { NIVELES } from './tipos';

const catalogo = crearCatalogo(datos);
const ids = (texto: string, filtros?: Parameters<typeof catalogo.buscar>[1]) =>
  catalogo.buscar(texto, filtros).map((e) => e.id);

const [primero, segundo] = datos.ejercicios;
if (primero === undefined || segundo === undefined) throw new Error('La base tiene menos de dos ejercicios');

describe('carga del catálogo', () => {
  it('carga la base incluida y la reutiliza', async () => {
    const uno = await cargarCatalogo();
    const otro = await cargarCatalogo();
    expect(otro).toBe(uno);
    expect(uno.ejercicios.length).toBe(catalogo.ejercicios.length);
    expect(uno.fuente.nombre).toBe('free-exercise-db');
  });

  it('rechaza datos que no cumplen el esquema', () => {
    expect(() => crearCatalogo({})).toThrow();
    expect(() => crearCatalogo({ ...datos, ejercicios: [{ id: 'x' }] })).toThrow();
  });

  it('rechaza identificadores repetidos', () => {
    expect(() => crearCatalogo({ ...datos, ejercicios: [primero, primero] })).toThrow(/repetido/);
  });

  it('rechaza alternativas que no existen o que apuntan al propio ejercicio', () => {
    const conAlternativaRota = { ...primero, alternativas: ['no-existe'] };
    expect(() => crearCatalogo({ ...datos, ejercicios: [conAlternativaRota, segundo] })).toThrow(/no está en la base/);
    const aSiMismo = { ...primero, alternativas: [primero.id] };
    expect(() => crearCatalogo({ ...datos, ejercicios: [aSiMismo, segundo] })).toThrow(/sí mismo/);
  });

  it('encuentra por identificador y resuelve las alternativas', () => {
    expect(catalogo.porId('dominadas')?.origen.id).toBe('Pullups');
    expect(catalogo.porId('no-existe')).toBeUndefined();
    const alternativas = catalogo.alternativasDe('press-banca-barra');
    expect(alternativas.length).toBeGreaterThan(0);
    expect(alternativas.map((e) => e.id)).toEqual(catalogo.porId('press-banca-barra')?.alternativas);
    expect(catalogo.alternativasDe('no-existe')).toEqual([]);
  });
});

describe('normalizar texto', () => {
  it('quita mayúsculas, tildes, diéresis y signos', () => {
    expect(normalizarTexto('  BÍCEPS  ')).toBe('biceps');
    expect(normalizarTexto('Muñeca')).toBe('muneca');
    expect(normalizarTexto('Pájaros (reverse flyes)')).toBe('pajaros reverse flyes');
  });
});

describe('búsqueda por nombre', () => {
  it('ignora mayúsculas y tildes', () => {
    expect(ids('jalon')).toEqual(ids('JALÓN'));
    expect(ids('jalon').length).toBeGreaterThan(0);
    expect(ids('cuadriceps')).toEqual(ids('Cuádriceps'));
    expect(ids('cuadriceps')).toContain('extension-cuadriceps');
    expect(ids('pajaros')).toEqual(expect.arrayContaining(['pajaros-sentado', 'pajaros-banco-inclinado']));
  });

  it('trata la ñ como n, en los dos sentidos', () => {
    expect(ids('muñeca')).toEqual(ids('muneca'));
    expect(ids('muneca')).toContain('curl-muneca-barra');
    expect(ids('leñador')).toContain('lenador-polea');
  });

  it('encuentra también por el nombre en inglés que va entre paréntesis', () => {
    expect(ids('bench press')).toContain('press-banca-barra');
    expect(ids('pull ups')).toContain('dominadas');
    expect(ids('dead bug')).toEqual(['bicho-muerto']);
  });

  it('acepta varias palabras en cualquier orden y el comienzo de una palabra', () => {
    expect(ids('press banca mancuernas')).toEqual(ids('mancuernas banca press'));
    expect(ids('press banca mancuernas')).toContain('press-banca-mancuernas');
    expect(ids('sentad')).toContain('sentadilla-barra');
  });

  it('encuentra aunque se escriba en singular o en plural', () => {
    expect(ids('dominada')).toContain('dominadas');
    expect(ids('zancada')).toContain('zancadas-mancuernas');
    expect(ids('flexion')).toContain('flexiones');
  });

  it('pone primero los nombres que empiezan por lo buscado', () => {
    expect(ids('curl')[0]).toMatch(/^curl-/);
    const remo = ids('remo');
    expect(remo[0]).toMatch(/^remo-/);
  });

  it('no busca en mitad de palabra', () => {
    expect(ids('remo')).not.toContain('extension-triceps-polea-barra');
    expect(ids('ras')).toEqual([]);
  });

  it('devuelve vacío si nada coincide', () => {
    expect(ids('xyzzy')).toEqual([]);
    expect(ids('press xyzzy')).toEqual([]);
  });

  it('sin texto devuelve todo lo que pase los filtros, por orden alfabético', () => {
    expect(catalogo.buscar('').length).toBe(catalogo.ejercicios.length);
    const nombres = catalogo.buscar('').map((e) => e.nombre);
    expect(nombres).toEqual([...nombres].sort((a, b) => a.localeCompare(b, 'es')));
  });

  it('respeta el límite', () => {
    expect(ids('press', { limite: 3 })).toHaveLength(3);
    expect(ids('', { limite: 5 })).toHaveLength(5);
  });
});

describe('filtros', () => {
  it('por músculo principal y, si se pide, también secundario', () => {
    const pecho = catalogo.buscar('', { musculo: 'pectoral' });
    expect(pecho.length).toBeGreaterThan(10);
    expect(pecho.every((e) => e.musculosPrincipales.includes('pectoral'))).toBe(true);
    const conSecundarios = catalogo.buscar('', { musculo: 'pectoral', incluirSecundarios: true });
    expect(conSecundarios.length).toBeGreaterThan(pecho.length);
    expect(conSecundarios.map((e) => e.id)).toContain('press-banca-agarre-cerrado');
  });

  it('por material', () => {
    const conKettlebell = catalogo.buscar('', { material: 'kettlebell' });
    expect(conKettlebell.length).toBeGreaterThan(0);
    expect(conKettlebell.every((e) => e.material.includes('kettlebell'))).toBe(true);
    expect(ids('sentadilla', { material: 'kettlebell' })).toEqual(
      expect.arrayContaining(['sentadilla-goblet', 'sentadilla-frontal-kettlebells']),
    );
  });

  it('por el material disponible en casa', () => {
    const sinNada = catalogo.buscar('', { materialDisponible: [] });
    expect(sinNada.length).toBeGreaterThan(20);
    expect(sinNada.every((e) => e.material.every((m) => m === 'peso-corporal'))).toBe(true);
    expect(sinNada.map((e) => e.id)).toContain('flexiones');
    expect(sinNada.map((e) => e.id)).not.toContain('dominadas');

    const enCasa = catalogo.buscar('', { materialDisponible: ['mancuernas', 'bandas', 'banco'] });
    expect(enCasa.map((e) => e.id)).toEqual(expect.arrayContaining(['press-banca-mancuernas', 'press-banca-bandas']));
    expect(enCasa.map((e) => e.id)).not.toContain('press-banca-barra');
    expect(enCasa.every((e) => sePuedeHacerCon(e, ['mancuernas', 'bandas', 'banco']))).toBe(true);
  });

  it('por nivel exacto y por nivel máximo', () => {
    const avanzados = catalogo.buscar('', { nivel: 'avanzado' });
    expect(avanzados.length).toBeGreaterThan(0);
    expect(avanzados.every((e) => e.nivel === 'avanzado')).toBe(true);
    const hastaIntermedio = catalogo.buscar('', { nivelMaximo: 'intermedio' });
    expect(hastaIntermedio.some((e) => e.nivel === 'avanzado')).toBe(false);
    expect(hastaIntermedio.length + avanzados.length).toBe(catalogo.ejercicios.length);
    expect(catalogo.buscar('', { nivelMaximo: 'principiante' }).every((e) => e.nivel === NIVELES[0])).toBe(true);
  });

  it('por patrón y por tipo', () => {
    const traccionVertical = catalogo.buscar('', { patron: 'traccion-vertical' });
    expect(traccionVertical.map((e) => e.id)).toEqual(expect.arrayContaining(['dominadas', 'jalon-agarre-ancho']));
    expect(traccionVertical.every((e) => e.patron === 'traccion-vertical')).toBe(true);
    const estiramientos = catalogo.buscar('', { tipo: 'estiramiento' });
    expect(estiramientos.length).toBeGreaterThan(0);
    expect(estiramientos.every((e) => e.tipo === 'estiramiento')).toBe(true);
  });

  it('combina texto y varios filtros', () => {
    const resultado = catalogo.buscar('press', { musculo: 'hombros', material: 'mancuernas', nivelMaximo: 'intermedio' });
    expect(resultado.map((e) => e.id)).toEqual(expect.arrayContaining(['press-hombro-mancuernas', 'press-arnold']));
    expect(resultado.every((e) => e.musculosPrincipales.includes('hombros') && e.material.includes('mancuernas'))).toBe(
      true,
    );
    expect(ids('press', { musculo: 'gemelos' })).toEqual([]);
  });
});
