/**
 * Lista de la compra: gramos totales de cada alimento en uno o varios días, agrupados por
 * categoría. Los gramos son de parte comestible y en el estado del plan (crudo, en seco,
 * escurrido…): no incluyen piel, huesos, espinas ni lo que se tira al limpiar.
 * Lo registrado como ya comido no se compra y no cuenta.
 */
import type { CatalogoDelMotor, DiaDeDieta } from './tipos';

/** Orden de las categorías en la lista, como suelen estar en la tienda. Las desconocidas van al final. */
export const ORDEN_DE_CATEGORIAS: readonly string[] = [
  'frutas',
  'verduras',
  'patatas',
  'carnes',
  'pescados',
  'huevos',
  'lacteos',
  'legumbres',
  'cereales',
  'frutos-secos',
  'aceites',
  'despensa',
  'bebidas',
];

export interface ArticuloDeCompra {
  alimentoId: string;
  nombre: string;
  gramos: number;
  /** En cuántas comidas aparece. */
  veces: number;
}

export interface GrupoDeCompra {
  categoria: string;
  articulos: ArticuloDeCompra[];
}

export function listaDeLaCompra(dias: readonly DiaDeDieta[], catalogo: CatalogoDelMotor): GrupoDeCompra[] {
  const categoriaDe = new Map(catalogo.alimentos.map((a) => [a.id, a.categoria] as const));
  const porAlimento = new Map<string, ArticuloDeCompra>();
  for (const dia of dias) {
    for (const comida of dia.comidas) {
      for (const c of comida.componentes) {
        if (c.registrado) continue;
        const actual = porAlimento.get(c.alimentoId) ?? { alimentoId: c.alimentoId, nombre: c.nombre, gramos: 0, veces: 0 };
        actual.gramos += c.gramos;
        actual.veces += 1;
        porAlimento.set(c.alimentoId, actual);
      }
    }
  }
  const grupos = new Map<string, ArticuloDeCompra[]>();
  for (const articulo of porAlimento.values()) {
    const categoria = categoriaDe.get(articulo.alimentoId) ?? 'despensa';
    grupos.set(categoria, [...(grupos.get(categoria) ?? []), articulo]);
  }
  const posicion = (categoria: string): number => {
    const i = ORDEN_DE_CATEGORIAS.indexOf(categoria);
    return i === -1 ? ORDEN_DE_CATEGORIAS.length : i;
  };
  return [...grupos]
    .sort(([a], [b]) => posicion(a) - posicion(b) || a.localeCompare(b))
    .map(([categoria, articulos]) => ({
      categoria,
      articulos: articulos.sort((x, y) => x.nombre.localeCompare(y.nombre, 'es') || x.alimentoId.localeCompare(y.alimentoId)),
    }));
}
