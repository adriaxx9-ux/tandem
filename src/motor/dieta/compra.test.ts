import { describe, expect, it } from 'vitest';
import datos from '../../datos/alimentos/alimentos.json';
import { crearCatalogo } from '../../datos/alimentos/base';
import { listaDeLaCompra } from './compra';
import { generarSemana, prepararDieta } from './generador';
import { aporte } from './totales';
import type { Componente, DiaDeDieta } from './tipos';

const catalogo = crearCatalogo(datos);

function componente(alimentoId: string, gramos: number, registrado = false): Componente {
  const a = catalogo.porId(alimentoId)!;
  return { alimentoId, nombre: a.nombre, papel: 'proteina', contexto: 'principal', gramos, aporte: aporte(a, gramos), ...(registrado ? { registrado } : {}) };
}

function diaCon(componentes: Componente[]): DiaDeDieta {
  const cero = { kcal: 0, proteinaG: 0, grasaG: 0, carbohidratosG: 0 };
  return { indice: 0, comidas: [{ momento: 'comida', componentes, totales: cero, objetivo: cero }], totales: cero, objetivo: { ...cero, kcal: 1, kcalMinimo: 0 } };
}

describe('lista de la compra', () => {
  it('suma los gramos de cada alimento y los agrupa por categoría, en el orden de la tienda', () => {
    const dias = [
      diaCon([componente('pollo-pechuga-cruda', 150), componente('platano', 110), componente('arroz-blanco-redondo-seco', 70)]),
      diaCon([componente('pollo-pechuga-cruda', 120), componente('platano', 100), componente('aceite-de-oliva', 10)]),
    ];
    const lista = listaDeLaCompra(dias, catalogo);
    expect(lista.map((g) => g.categoria)).toEqual(['frutas', 'carnes', 'cereales', 'aceites']);
    expect(lista[0]!.articulos).toEqual([{ alimentoId: 'platano', nombre: 'Plátano', gramos: 210, veces: 2 }]);
    expect(lista[1]!.articulos[0]).toMatchObject({ alimentoId: 'pollo-pechuga-cruda', gramos: 270, veces: 2 });
  });

  it('no cuenta lo registrado como ya comido', () => {
    const lista = listaDeLaCompra([diaCon([componente('platano', 110, true), componente('pera', 170)])], catalogo);
    expect(lista).toEqual([{ categoria: 'frutas', articulos: [{ alimentoId: 'pera', nombre: 'Pera', gramos: 170, veces: 1 }] }]);
  });

  it('con una semana generada, el total de gramos coincide con lo que suman sus días', () => {
    const preparada = prepararDieta({
      catalogo,
      preferencias: { alergias: [], dieta: 'omnivora', comidasAlDia: 5, gustan: [], noGustan: [], presupuesto: 'medio', minutosDeCocina: 30 },
      objetivo: { kcal: 2400, proteinaG: 150, grasaG: 67, carbohidratosG: 300, kcalMinimo: 1500 },
    });
    if (!preparada.ok) throw new Error(preparada.motivo);
    const semana = generarSemana(preparada.contexto, { semilla: 4 });
    if (!semana.ok) throw new Error(semana.motivo);
    const enDias = semana.semana.dias.flatMap((d) => d.comidas.flatMap((c) => c.componentes)).reduce((s, c) => s + c.gramos, 0);
    const enLista = listaDeLaCompra(semana.semana.dias, catalogo).flatMap((g) => g.articulos).reduce((s, a) => s + a.gramos, 0);
    expect(enLista).toBe(enDias);
  });
});
