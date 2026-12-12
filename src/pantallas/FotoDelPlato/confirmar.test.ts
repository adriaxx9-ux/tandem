import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { esquemaAlimentoComido } from '../../datos/registro/esquemas';
import { construirPropuesta, editarLinea, type AlimentoParaFoto, type BuscadorDeAlimentos } from '../../ia';
import { alimentosDeLaPropuesta, leerGramos } from './confirmar';

const ARROZ: AlimentoParaFoto = { id: 'arroz-blanco-cocido', nombre: 'Arroz blanco cocido', categoria: 'cereales', kcal: 130, proteinaG: 2.7, grasaG: 0.3, carbohidratosG: 28, dietas: ['omnivora'], alergenos: [], estado: 'cocido' };
const POLLO: AlimentoParaFoto = { id: 'pollo-pechuga-plancha', nombre: 'Pechuga de pollo a la plancha', categoria: 'carnes', kcal: 165, proteinaG: 31, grasaG: 3.6, carbohidratosG: 0, dietas: ['omnivora'], alergenos: [], estado: 'plancha' };

const buscador: BuscadorDeAlimentos = {
  buscar: (texto) => [ARROZ, POLLO].filter((a) => a.nombre.toLowerCase().includes(texto.toLowerCase().split(' ')[0] ?? '')),
};

describe('foto del plato: lo que se entrega al registro', () => {
  const propuesta = construirPropuesta(
    { reconocido: true, alimentos: [{ nombre: 'arroz', gramos: 180, confianza: 'alta' }, { nombre: 'pechuga', gramos: 650, confianza: 'media' }] },
    buscador,
  );

  it('cada línea es un alimento comido válido, de la base y siempre aproximado', () => {
    const alimentos = alimentosDeLaPropuesta(propuesta);
    expect(alimentos.length).toBe(propuesta.lineas.length);
    for (const a of alimentos) {
      expect(a.aproximado).toBe(true);
      expect(esquemaAlimentoComido.safeParse(a).success).toBe(true);
    }
  });

  it('las cifras por 100 g se copian de la base y los gramos son los corregidos por el usuario', () => {
    const corregida = editarLinea(propuesta, 0, { gramos: 150 });
    const [arroz] = alimentosDeLaPropuesta(corregida);
    expect(arroz?.gramos).toBe(150);
    expect(arroz?.por100g.kcal).toBe(130);
  });

  it('la capa de IA marca para revisar lo de más de 600 g o de confianza baja (R4)', () => {
    expect(propuesta.lineas.map((l) => l.revisar)).toEqual([false, true]);
  });

  it('lee los gramos escritos con coma o punto y rechaza lo que no es una cifra', () => {
    expect(leerGramos('120,5')).toBe(120.5);
    expect(leerGramos(' 80 ')).toBe(80);
    expect(leerGramos('0')).toBeUndefined();
    expect(leerGramos('-5')).toBeUndefined();
    expect(leerGramos('mucho')).toBeUndefined();
  });
});
