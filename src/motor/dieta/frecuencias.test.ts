import { describe, expect, it } from 'vitest';
import {
  LIMITES_DE_FRECUENCIA,
  MAXIMO_DE_PLATOS_DE_HUEVO_EN_7_DIAS,
  PLATOS_DE_HUEVO_RECOMENDADOS_EN_7_DIAS,
  cuentaPara,
  problemasDeFrecuencia,
  usoEnDias,
  vecesQueNoCeden,
} from './frecuencias';
import type { Componente, Contexto, DiaDeDieta } from './tipos';

const CERO = { kcal: 0, proteinaG: 0, grasaG: 0, carbohidratosG: 0 };

function componente(alimentoId: string, gramos: number, contexto: Contexto = 'principal'): Componente {
  return { alimentoId, nombre: alimentoId, papel: 'proteina', contexto, gramos, aporte: CERO };
}

function dia(indice: number, ...componentes: Componente[]): DiaDeDieta {
  return {
    indice,
    comidas: [{ momento: 'comida', componentes, totales: CERO, objetivo: CERO }],
    totales: CERO,
    objetivo: { ...CERO, kcalMinimo: 0 },
  };
}

const limite = (clave: string) => LIMITES_DE_FRECUENCIA.find((l) => l.clave === clave)!;

describe('qué cuenta para cada límite', () => {
  it('carne roja: ternera, cerdo y cordero juntos (D6)', () => {
    const roja = limite('carne-roja');
    for (const id of ['ternera-filete-crudo', 'cerdo-lomo-crudo', 'cordero-pierna-cruda']) {
      expect(cuentaPara(roja, { alimentoId: id, contexto: 'principal' }), id).toBe(true);
    }
    expect(cuentaPara(roja, { alimentoId: 'pollo-pechuga-cruda', contexto: 'principal' })).toBe(false);
    expect(roja).toMatchObject({ maxVeces: 3, maxGramos: 700 });
  });

  it('fiambres y ahumados: una sola familia, una vez cada 7 días (D5)', () => {
    const fiambre = limite('fiambre-y-ahumado');
    for (const id of ['pavo-fiambre', 'jamon-cocido', 'salmon-ahumado']) {
      expect(cuentaPara(fiambre, { alimentoId: id, contexto: 'ligero' }), id).toBe(true);
    }
    expect(cuentaPara(fiambre, { alimentoId: 'salmon-crudo', contexto: 'principal' })).toBe(false);
    expect(fiambre.maxVeces).toBe(1);
    expect(fiambre.blando).toBeUndefined();
  });

  it('el huevo como plato cuenta; el huevo duro de complemento, no (R3, blando)', () => {
    const huevo = limite('huevo-de-plato');
    expect(cuentaPara(huevo, { alimentoId: 'huevo-crudo', contexto: 'principal' })).toBe(true);
    expect(cuentaPara(huevo, { alimentoId: 'huevo-cocido', contexto: 'complemento' })).toBe(false);
    expect(huevo).toMatchObject({ maxVeces: 2, blando: true, techoVeces: 7 });
  });

  it('el huevo tiene dos escalones: 2 platos recomendados, que ceden, y un techo de 7, que no (D10)', () => {
    expect(PLATOS_DE_HUEVO_RECOMENDADOS_EN_7_DIAS).toBe(2);
    expect(MAXIMO_DE_PLATOS_DE_HUEVO_EN_7_DIAS).toBe(7);
    expect(vecesQueNoCeden(limite('huevo-de-plato'))).toBe(7);
    // En los duros, lo que no cede es su máximo.
    expect(vecesQueNoCeden(limite('carne-roja'))).toBe(3);
    expect(vecesQueNoCeden(limite('fiambre-y-ahumado'))).toBe(1);
  });

  it('suma veces y gramos', () => {
    const u = usoEnDias(limite('carne-roja'), [dia(0, componente('ternera-filete-crudo', 200)), dia(1, componente('cerdo-lomo-crudo', 150))]);
    expect(u).toEqual({ veces: 2, gramos: 350 });
  });
});

describe('tramos de 7 días', () => {
  it('3 platos de carne roja y 700 g en 7 días caben; uno más, no', () => {
    const dias = [
      dia(0, componente('ternera-filete-crudo', 250)),
      dia(2, componente('cerdo-lomo-crudo', 250)),
      dia(4, componente('cordero-pierna-cruda', 200)),
    ];
    expect(problemasDeFrecuencia(dias)).toEqual([]);
    expect(problemasDeFrecuencia([...dias, dia(6, componente('cerdo-solomillo-crudo', 80))])).toHaveLength(2);
    // Al día 7 ya ha salido el día 0 del tramo: vuelve a caber.
    expect(problemasDeFrecuencia([...dias, dia(7, componente('cerdo-solomillo-crudo', 80))])).toEqual([]);
  });

  it('dos platos que pasan de 700 g también se señalan', () => {
    const p = problemasDeFrecuencia([dia(0, componente('ternera-filete-crudo', 250)), dia(1, componente('ternera-filete-crudo', 250)), dia(2, componente('cerdo-lomo-crudo', 250))]);
    expect(p).toEqual([expect.stringContaining('750 g')]);
  });

  it('dos fiambres en 7 días se señalan, aunque sea en el desayuno', () => {
    const p = problemasDeFrecuencia([dia(0, componente('jamon-cocido', 40, 'ligero')), dia(5, componente('salmon-ahumado', 20, 'ligero'))]);
    expect(p).toHaveLength(1);
  });

  it('el huevo de plato solo se mira si se piden los blandos', () => {
    const dias = [0, 1, 2].map((i) => dia(i, componente('huevo-crudo', 100)));
    expect(problemasDeFrecuencia(dias)).toEqual([]);
    expect(problemasDeFrecuencia(dias, { incluirBlandos: true })).toHaveLength(1);
  });

  it('el techo del huevo se mira siempre: 7 platos en 7 días caben, 8 no (D10)', () => {
    // Dos al día los tres primeros días y uno el cuarto: 7 platos.
    const siete = [0, 0, 1, 1, 2, 2, 3].map((i) => dia(i, componente('huevo-crudo', 100)));
    expect(problemasDeFrecuencia(siete)).toEqual([]);
    const ocho = [...siete, dia(6, componente('huevo-crudo', 100))];
    expect(problemasDeFrecuencia(ocho)).toEqual([expect.stringContaining('huevo-de-plato 8 veces (máximo 7)')]);
    // Con los blandos, el mismo tramo se señala por pasar de lo recomendado.
    expect(problemasDeFrecuencia(ocho, { incluirBlandos: true })).toEqual([expect.stringContaining('(máximo 2)')]);
    // Al día 7 ya ha salido el día 0 del tramo: el octavo plato vuelve a caber.
    expect(problemasDeFrecuencia([...siete, dia(7, componente('huevo-crudo', 100))])).toEqual([]);
    // El huevo duro del desayuno o del complemento sigue sin contar.
    expect(problemasDeFrecuencia([...siete, dia(4, componente('huevo-cocido', 100, 'complemento'))])).toEqual([]);
  });

  it('alrededor de un día solo mira los tramos que lo contienen', () => {
    const dias = [dia(0, componente('jamon-cocido', 40, 'ligero')), dia(1, componente('jamon-cocido', 40, 'ligero')), dia(20, componente('pavo-fiambre', 20, 'ligero'))];
    expect(problemasDeFrecuencia(dias, { soloAlrededorDe: 20 })).toEqual([]);
    expect(problemasDeFrecuencia(dias, { soloAlrededorDe: 1 }).length).toBeGreaterThan(0);
  });
});
