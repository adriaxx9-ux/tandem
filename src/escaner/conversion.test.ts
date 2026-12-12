import { describe, expect, it } from 'vitest';
import { ALERGENOS } from '../datos/perfil';
import { ALERGENO_DE_ETIQUETA, aporteDeRacion, convertirProducto, kcalDeRacion } from './conversion';
import {
  CEREALES,
  CHOCOLATINA,
  CODIGO_RECHAZADO,
  FICHA_VACIA,
  NAPOLITANAS,
  NO_ENCONTRADO,
  NUTELLA,
  REFRESCO,
  SIN_CIFRAS,
} from './respuestasDeEjemplo';
import type { ProductoEscaneado } from './tipos';

type Campos = Record<string, unknown>;

function convertir(texto: string, codigo?: string): ProductoEscaneado {
  return convertirProducto(JSON.parse(texto), codigo);
}

function completo(producto: ProductoEscaneado): Extract<ProductoEscaneado, { estado: 'completo' }> {
  if (producto.estado !== 'completo') throw new Error(`Se esperaba completo y es ${producto.estado}`);
  return producto;
}

/** Cambia algo de una respuesta de ejemplo para probar una variante. */
function variante(texto: string, cambio: (producto: Campos, nutrientes: Campos) => void): ProductoEscaneado {
  const respuesta = JSON.parse(texto) as { product: Campos & { nutriments?: Campos } };
  respuesta.product.nutriments ??= {};
  cambio(respuesta.product, respuesta.product.nutriments);
  return convertirProducto(respuesta);
}

describe('convertirProducto: producto completo', () => {
  it('copia nombre, marca, código y cifras por 100 g', () => {
    expect(convertir(NUTELLA)).toEqual({
      estado: 'completo',
      alimento: {
        origen: 'open-food-facts',
        nombre: 'Nutella',
        marca: 'Nutella',
        codigoDeBarras: '3017620422003',
        por100g: { kcal: 539, proteinaG: 6.3, grasaG: 30.9, carbohidratosG: 57.5 },
        fibraG: 0,
        raciones: [{ nombre: '100 g', gramos: 100 }],
        alergenos: ['leche', 'frutos-secos', 'soja'],
        aproximado: false,
      },
      base: 'g',
      alergenos: { estado: 'declarados', contiene: ['leche', 'frutos-secos', 'soja'], trazas: [], otros: [] },
      avisos: [],
      ficha: 'https://world.openfoodfacts.org/product/3017620422003',
    });
  });

  it('prefiere el nombre en español y añade la ración que declara el envase', () => {
    const { alimento } = completo(convertir(CEREALES));
    expect(alimento.nombre).toBe('Cruesli, pepitas con mezcla de frutos secos');
    expect(alimento.raciones).toEqual([
      { nombre: '100 g', gramos: 100 },
      { nombre: '1 ración (45 g)', gramos: 45 },
    ]);
    expect(alimento.fibraG).toBe(10);
  });

  it('usa el nombre general si no hay nombre en español', () => {
    expect(completo(convertir(CHOCOLATINA)).alimento.nombre).toBe('Snickers');
  });

  it('recorta nombres demasiado largos y se queda con la primera marca', () => {
    const { alimento } = completo(
      variante(NUTELLA, (p) => {
        p['product_name_es'] = `Crema ${'muy '.repeat(40)}larga`;
        p['brands'] = 'Ferrero, Nutella, Otra';
      }),
    );
    expect(alimento.nombre.length).toBeLessThanOrEqual(80);
    expect(alimento.nombre.endsWith('…')).toBe(true);
    expect(alimento.marca).toBe('Ferrero');
  });

  it('marca como aproximado lo que la fuente marca con «~»', () => {
    const producto = completo(convertir(NAPOLITANAS));
    expect(producto.avisos).toEqual(['cifras-aproximadas']);
    expect(producto.alimento.aproximado).toBe(true);
    expect(producto.alimento.por100g).toEqual({ kcal: 489, proteinaG: 6, grasaG: 21, carbohidratosG: 68 });
  });

  it('en una bebida las cifras son por 100 ml y queda como aproximado', () => {
    const producto = completo(convertir(REFRESCO));
    expect(producto.base).toBe('ml');
    expect(producto.avisos).toEqual(['por-100-ml']);
    expect(producto.alimento.aproximado).toBe(true);
    expect(producto.alimento.raciones).toEqual([
      { nombre: '100 ml', gramos: 100 },
      { nombre: '1 ración (330ml)', gramos: 330 },
    ]);
    expect(producto.alimento.fibraG).toBeUndefined();
  });

  it('convierte los kilojulios cuando la etiqueta no trae kilocalorías', () => {
    const producto = completo(variante(NUTELLA, (_p, n) => delete n['energy-kcal_100g']));
    // 2252 kJ / 4,184 = 538,2 kcal
    expect(producto.alimento.por100g.kcal).toBe(538);
    expect(producto.avisos).toEqual(['kcal-de-kilojulios']);
    expect(producto.alimento.aproximado).toBe(false);
  });

  it('entiende números que llegan como texto', () => {
    const { alimento } = completo(
      variante(NUTELLA, (p, n) => {
        n['proteins_100g'] = '6.3';
        n['fat_100g'] = '30,9';
        p['serving_quantity'] = '15';
        p['serving_size'] = '15 g';
      }),
    );
    expect(alimento.por100g.proteinaG).toBe(6.3);
    expect(alimento.por100g.grasaG).toBe(30.9);
    expect(alimento.raciones[1]).toEqual({ nombre: '1 ración (15 g)', gramos: 15 });
  });

  it('descarta una ración imposible sin perder el producto', () => {
    const { alimento } = completo(variante(NUTELLA, (p) => void (p['serving_quantity'] = 25000)));
    expect(alimento.raciones).toEqual([{ nombre: '100 g', gramos: 100 }]);
  });

  it('usa el código que se buscó', () => {
    expect(completo(convertir(NUTELLA, ' 3017620422003 ')).alimento.codigoDeBarras).toBe('3017620422003');
  });
});

describe('convertirProducto: alérgenos', () => {
  it('conoce las catorce etiquetas de Open Food Facts, una por alérgeno de la app', () => {
    expect(Object.keys(ALERGENO_DE_ETIQUETA)).toHaveLength(ALERGENOS.length);
    expect([...new Set(Object.values(ALERGENO_DE_ETIQUETA))].sort()).toEqual([...ALERGENOS].sort());
  });

  it('separa lo que contiene de las trazas y junta las dos cosas en el alimento', () => {
    const producto = completo(convertir(CHOCOLATINA));
    expect(producto.alergenos).toEqual({
      estado: 'declarados',
      contiene: ['huevo', 'leche', 'cacahuete', 'soja'],
      trazas: ['frutos-secos'],
      otros: [],
    });
    expect(producto.alimento.alergenos).toEqual(['huevo', 'leche', 'cacahuete', 'soja', 'frutos-secos']);
  });

  it('enseña aparte los alérgenos declarados que no están entre los catorce', () => {
    expect(completo(convertir(CEREALES)).alergenos).toEqual({
      estado: 'declarados',
      contiene: ['gluten', 'frutos-secos'],
      trazas: ['leche', 'sesamo', 'soja'],
      otros: ['avoine'],
    });
  });

  it('no repite como traza lo que ya contiene', () => {
    const producto = completo(variante(CHOCOLATINA, (p) => void (p['traces_tags'] = ['en:milk', 'en:nuts'])));
    expect(producto.alergenos.trazas).toEqual(['frutos-secos']);
  });

  it('con ingredientes y sin alérgenos: «no declara ninguno», y el alimento guarda la lista vacía', () => {
    const producto = completo(convertir(REFRESCO));
    expect(producto.alergenos).toEqual({ estado: 'ninguno-declarado', contiene: [], trazas: [], otros: [] });
    expect(producto.alimento.alergenos).toEqual([]);
  });

  it('sin ingredientes ni alérgenos: «sin datos», y el alimento no lleva el campo', () => {
    const producto = completo(
      variante(NUTELLA, (p) => {
        p['allergens_tags'] = [];
        p['ingredients_text'] = '';
        p['ingredients_text_es'] = '';
        p['states_tags'] = ['en:ingredients-to-be-completed'];
      }),
    );
    expect(producto.alergenos.estado).toBe('sin-datos');
    expect('alergenos' in producto.alimento).toBe(false);
  });

  it('ignora la etiqueta «ninguno» de Open Food Facts', () => {
    const producto = completo(variante(REFRESCO, (p) => void (p['allergens_tags'] = ['en:none'])));
    expect(producto.alergenos.estado).toBe('ninguno-declarado');
  });

  it('da los alérgenos también cuando el producto está incompleto', () => {
    expect(variante(CHOCOLATINA, (_p, n) => delete n['fat_100g'])).toMatchObject({
      estado: 'incompleto',
      faltan: ['grasa'],
      alergenos: { estado: 'declarados', contiene: ['huevo', 'leche', 'cacahuete', 'soja'], trazas: ['frutos-secos'] },
    });
  });
});

describe('convertirProducto: datos que faltan o no valen', () => {
  it('dice qué falta en una ficha sin cifras y no se inventa nada', () => {
    expect(convertir(SIN_CIFRAS)).toEqual({
      estado: 'incompleto',
      codigoDeBarras: '7622210449283',
      faltan: ['nombre', 'kcal', 'proteina', 'grasa', 'carbohidratos'],
      cifrasImposibles: false,
      alergenos: { estado: 'sin-datos', contiene: [], trazas: [], otros: [] },
      ficha: 'https://world.openfoodfacts.org/product/7622210449283',
    });
  });

  it('trata una ficha vacía como incompleta y sin datos de alérgenos', () => {
    expect(convertir(FICHA_VACIA)).toMatchObject({
      estado: 'incompleto',
      faltan: ['nombre', 'kcal', 'proteina', 'grasa', 'carbohidratos'],
      alergenos: { estado: 'sin-datos' },
    });
  });

  it('conserva nombre y marca de un producto al que le falta la energía', () => {
    const producto = variante(NUTELLA, (_p, n) => {
      delete n['energy-kcal_100g'];
      delete n['energy-kj_100g'];
      delete n['energy_100g'];
    });
    expect(producto).toMatchObject({ estado: 'incompleto', nombre: 'Nutella', marca: 'Nutella', faltan: ['kcal'], cifrasImposibles: false });
  });

  it('rechaza cifras imposibles', () => {
    const imposibles = [
      variante(NUTELLA, (_p, n) => void (n['fat_100g'] = 309)),
      variante(NUTELLA, (_p, n) => void (n['carbohydrates_100g'] = 80)),
      variante(NUTELLA, (_p, n) => void (n['energy-kcal_100g'] = 5390)),
      variante(NUTELLA, (_p, n) => void (n['proteins_100g'] = -1)),
    ];
    for (const producto of imposibles) {
      expect(producto).toMatchObject({ estado: 'incompleto', faltan: [], cifrasImposibles: true });
    }
  });

  it('descarta una fibra imposible sin invalidar el producto', () => {
    const { alimento } = completo(variante(NUTELLA, (_p, n) => void (n['fiber_100g'] = 510)));
    expect('fibraG' in alimento).toBe(false);
  });

  it('distingue no encontrado de respuesta que no se entiende', () => {
    expect(convertir(NO_ENCONTRADO)).toEqual({ estado: 'no-encontrado' });
    expect(convertir(CODIGO_RECHAZADO)).toEqual({ estado: 'no-encontrado' });
    expect(convertirProducto(null)).toEqual({ estado: 'respuesta-no-valida' });
    expect(convertirProducto('<html>error</html>')).toEqual({ estado: 'respuesta-no-valida' });
    expect(convertirProducto({})).toEqual({ estado: 'respuesta-no-valida' });
    expect(convertirProducto({ status: 1, product: 'texto' })).toEqual({ estado: 'respuesta-no-valida' });
    expect(convertirProducto({ status: 1, product: { code: 'abc' } })).toEqual({ estado: 'respuesta-no-valida' });
  });
});

describe('aporteDeRacion: las cuentas las hace el código', () => {
  const nutella = completo(convertir(NUTELLA)).alimento;

  it('calcula lo que aporta una cantidad por regla de tres', () => {
    // 15 g de 539 kcal, 6,3 P, 30,9 G y 57,5 C por 100 g.
    expect(aporteDeRacion(nutella, 15)).toEqual({ gramos: 15, kcal: 81, proteinaG: 0.9, grasaG: 4.6, carbohidratosG: 8.6, fibraG: 0 });
    expect(aporteDeRacion(nutella, 100)).toEqual({ gramos: 100, kcal: 539, proteinaG: 6.3, grasaG: 30.9, carbohidratosG: 57.5, fibraG: 0 });
  });

  it('da las kcal de la ración del envase', () => {
    const chocolatina = completo(convertir(CHOCOLATINA)).alimento;
    const racion = chocolatina.raciones[1];
    // 50 g de 481 kcal por 100 g = 240,5 → 241.
    expect(racion && kcalDeRacion(chocolatina, racion.gramos)).toBe(241);
    // Una lata de 330 ml a 42 kcal por 100 ml = 138,6 → 139.
    expect(kcalDeRacion(completo(convertir(REFRESCO)).alimento, 330)).toBe(139);
  });

  it('no añade fibra si el producto no la da', () => {
    const aporte = aporteDeRacion(completo(convertir(REFRESCO)).alimento, 200);
    expect(aporte).toEqual({ gramos: 200, kcal: 84, proteinaG: 0, grasaG: 0, carbohidratosG: 21.2 });
  });

  it('rechaza cantidades imposibles', () => {
    expect(aporteDeRacion(nutella, 0)).toBeNull();
    expect(aporteDeRacion(nutella, -20)).toBeNull();
    expect(aporteDeRacion(nutella, 3001)).toBeNull();
    expect(aporteDeRacion(nutella, Number.NaN)).toBeNull();
    expect(kcalDeRacion(nutella, 0)).toBeNull();
  });
});
