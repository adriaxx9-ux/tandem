/**
 * Pruebas sobre el archivo de datos `alimentos.json`: que cumple el esquema, que las cifras
 * son coherentes entre sí y que la clasificación de dietas y alérgenos no se contradice.
 */
import { describe, expect, it } from 'vitest';
import { ALERGENOS, DIETAS } from '../perfil';
import datos from './alimentos.json';
import { normalizarTexto } from './base';
import { CATEGORIAS, esquemaBaseDeAlimentos, type Alergeno, type Alimento, type Dieta } from './tipos';

const base = esquemaBaseDeAlimentos.parse(datos);
const alimentos = base.alimentos;
const porId = new Map(alimentos.map((a) => [a.id, a]));

function alimento(id: string): Alimento {
  const encontrado = porId.get(id);
  if (encontrado === undefined) throw new Error(`No existe el alimento ${id}`);
  return encontrado;
}

function repetidos<T>(valores: readonly T[]): T[] {
  return valores.filter((valor, indice) => valores.indexOf(valor) !== indice);
}

describe('archivo de alimentos: esquema y forma', () => {
  it('todo el archivo cumple el esquema', () => {
    const resultado = esquemaBaseDeAlimentos.safeParse(datos);
    expect(resultado.success).toBe(true);
  });

  it('el esquema rechaza campos desconocidos y cifras imposibles', () => {
    const bueno = alimento('lentejas-secas');
    const conLaBase = (cambiado: unknown) => ({ ...base, alimentos: [cambiado] });
    expect(esquemaBaseDeAlimentos.safeParse(conLaBase(bueno)).success).toBe(true);
    expect(esquemaBaseDeAlimentos.safeParse(conLaBase({ ...bueno, inventado: 1 })).success).toBe(false);
    expect(esquemaBaseDeAlimentos.safeParse(conLaBase({ ...bueno, kcal: -1 })).success).toBe(false);
    expect(esquemaBaseDeAlimentos.safeParse(conLaBase({ ...bueno, proteinaG: 101 })).success).toBe(false);
    expect(esquemaBaseDeAlimentos.safeParse(conLaBase({ ...bueno, id: 'Lentejas Secas' })).success).toBe(false);
    expect(esquemaBaseDeAlimentos.safeParse(conLaBase({ ...bueno, alergenos: ['lactosa'] })).success).toBe(false);
    expect(esquemaBaseDeAlimentos.safeParse(conLaBase({ ...bueno, raciones: [] })).success).toBe(false);
    const { kcal: _sinKcal, ...sinEnergia } = bueno;
    expect(esquemaBaseDeAlimentos.safeParse(conLaBase(sinEnergia)).success).toBe(false);
  });

  it('trae una selección amplia y con todas las categorías', () => {
    expect(alimentos.length).toBeGreaterThanOrEqual(350);
    for (const categoria of CATEGORIAS) {
      const cuantos = alimentos.filter((a) => a.categoria === categoria).length;
      expect(cuantos, categoria).toBeGreaterThanOrEqual(5);
    }
  });

  it('pesa menos de 300 KB', () => {
    const bytes = new TextEncoder().encode(JSON.stringify(datos)).length;
    expect(bytes).toBeLessThan(300_000);
  });

  it('no repite identificadores, ni alimentos de la fuente, ni nombre con el mismo estado', () => {
    expect(repetidos(alimentos.map((a) => a.id))).toEqual([]);
    expect(repetidos(alimentos.map((a) => a.origen.fdcId))).toEqual([]);
    expect(repetidos(alimentos.map((a) => `${normalizarTexto(a.nombre)}|${a.estado}`))).toEqual([]);
  });

  it('cada alimento tiene una o dos raciones con nombre distinto y peso positivo', () => {
    for (const a of alimentos) {
      expect(a.raciones.length, a.id).toBeGreaterThanOrEqual(1);
      expect(repetidos(a.raciones.map((r) => r.nombre)), a.id).toEqual([]);
      for (const racion of a.raciones) expect(racion.gramos, a.id).toBeGreaterThan(0);
    }
  });
});

describe('archivo de alimentos: cifras', () => {
  it('ningún valor imprescindible falta ni es negativo', () => {
    for (const a of alimentos) {
      for (const valor of [a.kcal, a.proteinaG, a.grasaG, a.carbohidratosG]) {
        expect(Number.isFinite(valor), a.id).toBe(true);
        expect(valor, a.id).toBeGreaterThanOrEqual(0);
      }
      if (a.fibraG !== undefined) {
        expect(Number.isFinite(a.fibraG), a.id).toBe(true);
        expect(a.fibraG, a.id).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('proteína, grasa y carbohidratos no suman más de 100 g por 100 g', () => {
    for (const a of alimentos) {
      // Medio gramo de holgura por el redondeo de la fuente.
      expect(a.proteinaG + a.grasaG + a.carbohidratosG, a.id).toBeLessThanOrEqual(100.5);
    }
  });

  it('la fibra nunca supera a los carbohidratos, que la incluyen', () => {
    for (const a of alimentos) {
      if (a.fibraG !== undefined) expect(a.fibraG, a.id).toBeLessThanOrEqual(a.carbohidratosG + 0.5);
    }
  });

  it('las cifras coinciden con las de la fuente en una muestra copiada a mano de USDA', () => {
    // Valores leídos directamente de los JSON de USDA, por un camino distinto al del guion.
    const muestra: [string, number, Pick<Alimento, 'kcal' | 'proteinaG' | 'grasaG' | 'carbohidratosG' | 'fibraG'>][] = [
      ['pollo-pechuga-cruda', 171077, { kcal: 120, proteinaG: 22.5, grasaG: 2.62, carbohidratosG: 0, fibraG: 0 }],
      ['lentejas-secas', 172420, { kcal: 352, proteinaG: 24.6, grasaG: 1.06, carbohidratosG: 63.4, fibraG: 10.7 }],
      ['platano', 173944, { kcal: 89, proteinaG: 1.09, grasaG: 0.33, carbohidratosG: 22.8, fibraG: 2.6 }],
      ['aceite-de-oliva', 171413, { kcal: 884, proteinaG: 0, grasaG: 100, carbohidratosG: 0, fibraG: 0 }],
      ['leche-entera', 171265, { kcal: 61, proteinaG: 3.15, grasaG: 3.25, carbohidratosG: 4.8, fibraG: 0 }],
      ['salmon-crudo', 175167, { kcal: 208, proteinaG: 20.4, grasaG: 13.4, carbohidratosG: 0, fibraG: 0 }],
      ['harina-de-trigo', 790018, { kcal: 362, proteinaG: 12, grasaG: 1.7, carbohidratosG: 74.6, fibraG: 3 }],
      ['bebida-de-avena', 2257046, { kcal: 48.3, proteinaG: 0.797, grasaG: 2.75, carbohidratosG: 5.1, fibraG: 0 }],
    ];
    for (const [id, fdcId, cifras] of muestra) {
      const a = alimento(id);
      expect(a.origen.fdcId, id).toBe(fdcId);
      expect(
        { kcal: a.kcal, proteinaG: a.proteinaG, grasaG: a.grasaG, carbohidratosG: a.carbohidratosG, fibraG: a.fibraG },
        id,
      ).toEqual(cifras);
    }
  });
});

describe('archivo de alimentos: coherencia entre energía y macros', () => {
  /**
   * Energía estimada con los factores generales de Atwater: 4 kcal por gramo de proteína y de
   * carbohidratos y 9 por gramo de grasa.
   */
  const estimada = (a: Alimento) => 4 * a.proteinaG + 4 * a.carbohidratosG + 9 * a.grasaG;

  /**
   * Margen: 15 % o 10 kcal, lo que sea mayor. USDA no usa 4-4-9 sino factores propios de cada
   * alimento, así que una diferencia pequeña es normal; 10 kcal de mínimo evitan falsas
   * alarmas en alimentos con muy poca energía.
   */
  const cuadra = (a: Alimento) => Math.abs(a.kcal - estimada(a)) <= Math.max(10, 0.15 * Math.max(a.kcal, estimada(a)));

  type Motivo = 'alcohol' | 'acido-acetico' | 'factores-de-usda';

  /**
   * Excepciones, una a una y con su motivo:
   * - alcohol: aporta 7 kcal/g y no es proteína, grasa ni carbohidrato; la energía de la fuente
   *   es MAYOR que la estimada.
   * - acido-acetico: la energía del vinagre viene del ácido acético, que la fuente no cuenta
   *   como carbohidrato; también es MAYOR que la estimada.
   * - factores-de-usda: alimentos con mucha fibra o ácidos orgánicos. Sus carbohidratos "por
   *   diferencia" incluyen fibra que casi no aporta energía, y USDA les aplica factores muy
   *   por debajo de 4 kcal/g (comprobado en el campo `nutrientConversionFactors` de la fuente:
   *   1,33 para los carbohidratos del cacao, 2,35 para el salvado de avena, 2,48 para limón y
   *   lima, 2,1 para la levadura química, 2,85-2,9 para especias). La energía de la fuente es
   *   MENOR que la estimada.
   */
  const EXCEPCIONES: Record<string, Motivo> = {
    cerveza: 'alcohol',
    'vino-tinto': 'alcohol',
    'vino-blanco': 'alcohol',
    destilados: 'alcohol',
    'vinagre-de-vino': 'acido-acetico',
    'vinagre-de-manzana': 'acido-acetico',
    'vinagre-balsamico': 'acido-acetico',
    limon: 'factores-de-usda',
    lima: 'factores-de-usda',
    alcaparras: 'factores-de-usda',
    'tomate-concentrado': 'factores-de-usda',
    'tomate-seco': 'factores-de-usda',
    'salvado-de-avena': 'factores-de-usda',
    'salvado-de-trigo': 'factores-de-usda',
    'cacao-puro-en-polvo': 'factores-de-usda',
    'levadura-seca': 'factores-de-usda',
    'levadura-quimica': 'factores-de-usda',
    pimenton: 'factores-de-usda',
    'pimienta-negra': 'factores-de-usda',
    canela: 'factores-de-usda',
    oregano: 'factores-de-usda',
    comino: 'factores-de-usda',
    curry: 'factores-de-usda',
    laurel: 'factores-de-usda',
    tomillo: 'factores-de-usda',
    romero: 'factores-de-usda',
  };

  it('las kcal de la fuente cuadran con los macros, salvo las excepciones justificadas', () => {
    const descuadrados = alimentos.filter((a) => !cuadra(a) && !(a.id in EXCEPCIONES)).map((a) => a.id);
    expect(descuadrados).toEqual([]);
  });

  it('la lista de excepciones no tiene entradas de más ni alimentos que ya no existen', () => {
    for (const id of Object.keys(EXCEPCIONES)) {
      expect(cuadra(alimento(id)), id).toBe(false);
    }
  });

  it('cada excepción se desvía en el sentido que explica su motivo', () => {
    for (const [id, motivo] of Object.entries(EXCEPCIONES)) {
      const a = alimento(id);
      if (motivo === 'factores-de-usda') expect(a.kcal, id).toBeLessThan(estimada(a));
      else expect(a.kcal, id).toBeGreaterThan(estimada(a));
    }
  });

  it('ningún alimento declara más energía de la que cabe en 100 g', () => {
    // Fuera del alcohol y el vinagre, la fuente nunca debería superar a 4-4-9 en más del margen.
    for (const a of alimentos) {
      const motivo = EXCEPCIONES[a.id];
      if (motivo === 'alcohol' || motivo === 'acido-acetico') continue;
      expect(a.kcal, a.id).toBeLessThanOrEqual(estimada(a) + Math.max(10, 0.15 * estimada(a)));
    }
  });
});

describe('archivo de alimentos: dietas y alérgenos', () => {
  const DE_ORIGEN_ANIMAL: readonly Alergeno[] = ['leche', 'huevo', 'pescado', 'crustaceos', 'moluscos'];
  const DE_PESCA: readonly Alergeno[] = ['pescado', 'crustaceos', 'moluscos'];
  const tiene = (a: Alimento, lista: readonly Alergeno[]) => lista.some((alergeno) => a.alergenos.includes(alergeno));
  const apto = (a: Alimento, dieta: Dieta) => a.dietas.includes(dieta);

  it('las dietas van encadenadas: lo apto para una más estricta lo es para las menos estrictas', () => {
    // DIETAS está ordenada de menos a más estricta.
    for (const a of alimentos) {
      expect(a.dietas, a.id).toEqual(DIETAS.slice(0, a.dietas.length));
    }
  });

  it('los alérgenos no se repiten y siguen el orden de la lista oficial', () => {
    for (const a of alimentos) {
      expect(a.alergenos, a.id).toEqual(ALERGENOS.filter((alergeno) => a.alergenos.includes(alergeno)));
    }
  });

  it('los alimentos veganos no llevan alérgenos de origen animal', () => {
    for (const a of alimentos.filter((x) => apto(x, 'vegana'))) {
      expect(tiene(a, DE_ORIGEN_ANIMAL), a.id).toBe(false);
    }
  });

  it('los alimentos vegetarianos no llevan pescado, crustáceos ni moluscos', () => {
    for (const a of alimentos.filter((x) => apto(x, 'vegetariana'))) {
      expect(tiene(a, DE_PESCA), a.id).toBe(false);
    }
  });

  it('las carnes solo valen para la dieta omnívora', () => {
    for (const a of alimentos.filter((x) => x.categoria === 'carnes')) {
      expect(a.dietas, a.id).toEqual(['omnivora']);
      expect(tiene(a, DE_PESCA), a.id).toBe(false);
    }
  });

  it('pescados y mariscos valen para omnívora y pescetariana, y declaran su alérgeno', () => {
    for (const a of alimentos.filter((x) => x.categoria === 'pescados')) {
      expect(a.dietas, a.id).toEqual(['omnivora', 'pescetariana']);
      expect(tiene(a, DE_PESCA), a.id).toBe(true);
    }
  });

  it('los lácteos declaran leche y los huevos declaran huevo; ninguno es vegano', () => {
    for (const a of alimentos.filter((x) => x.categoria === 'lacteos')) {
      expect(a.alergenos, a.id).toContain('leche');
      expect(a.dietas, a.id).toEqual(['omnivora', 'pescetariana', 'vegetariana']);
    }
    for (const a of alimentos.filter((x) => x.categoria === 'huevos')) {
      expect(a.alergenos, a.id).toContain('huevo');
      expect(a.dietas, a.id).toEqual(['omnivora', 'pescetariana', 'vegetariana']);
    }
  });

  it('verduras, frutas y legumbres son aptas para veganos', () => {
    for (const a of alimentos.filter((x) => ['verduras', 'patatas', 'frutas', 'legumbres'].includes(x.categoria))) {
      expect(apto(a, 'vegana'), a.id).toBe(true);
    }
  });

  /**
   * Red de seguridad por nombre: si el nombre contiene una de estas palabras, el alimento debe
   * declarar el alérgeno. Las excepciones son alimentos cuyo nombre engaña.
   */
  const POR_NOMBRE: { alergeno: Alergeno; palabras: RegExp; salvo?: readonly string[] }[] = [
    {
      alergeno: 'gluten',
      palabras: /\b(trigo|pan|pasta|cebada|centeno|avena|cuscus|bulgur|semola|biscotes|galletas|cruasan|cerveza)\b/,
      // El trigo sarraceno no es trigo; el tahini es pasta de sésamo; la polenta es sémola de maíz.
      salvo: ['trigo-sarraceno', 'tahini', 'polenta-seca'],
    },
    {
      alergeno: 'soja',
      palabras: /\b(soja|tofu|tempeh|edamame|miso)\b/,
      // En España se llama "soja verde" y "brotes de soja" a la judía mungo, que no es soja.
      salvo: ['brotes-de-soja', 'judia-mungo-seca', 'judia-mungo-cocida'],
    },
    {
      alergeno: 'frutos-secos',
      palabras: /\b(almendras?|avellanas?|nuez|nueces|anacardos?|pistachos?|pinones|castanas)\b/,
      // La nuez moscada es una semilla, no un fruto de cáscara.
      salvo: ['nuez-moscada', 'mantequilla'],
    },
    {
      alergeno: 'cacahuete',
      palabras: /\bcacahuetes?\b/,
      // "Calabaza cacahuete" es una variedad de calabaza.
      salvo: ['calabaza-cacahuete-cruda', 'calabaza-cacahuete-asada'],
    },
    { alergeno: 'sesamo', palabras: /\b(sesamo|tahini|hummus)\b/ },
    { alergeno: 'mostaza', palabras: /\b(mostaza|mayonesa|curry)\b/ },
    { alergeno: 'apio', palabras: /\b(apio|caldo)\b/ },
    { alergeno: 'altramuces', palabras: /\baltramuces\b/ },
    { alergeno: 'sulfitos', palabras: /\b(vino|vinagre|pasas|orejones)\b/ },
    {
      alergeno: 'leche',
      palabras: /\b(leche|yogur|queso|nata|mantequilla|requeson|chocolate)\b/,
      // La leche de coco no es leche.
      salvo: ['leche-de-coco'],
    },
    { alergeno: 'huevo', palabras: /\b(huevo|mayonesa|tortilla francesa)\b/ },
    { alergeno: 'crustaceos', palabras: /\b(gambas|langostinos|bogavante|cangrejo|surimi)\b/ },
    { alergeno: 'moluscos', palabras: /\b(mejillones|almejas|calamar|sepia|pulpo|vieiras|ostras)\b/ },
    {
      alergeno: 'pescado',
      palabras: /\b(bacalao|salmon|atun|bonito|caballa|sardinas|boquerones|anchoas|trucha|rape|surimi)\b/,
    },
  ];

  it('los nombres que delatan un alérgeno lo declaran', () => {
    for (const { alergeno, palabras, salvo = [] } of POR_NOMBRE) {
      const afectados = alimentos.filter((a) => palabras.test(normalizarTexto(a.nombre)) && !salvo.includes(a.id));
      expect(afectados.length, alergeno).toBeGreaterThan(0);
      for (const a of afectados) expect(a.alergenos, `${a.id} debería declarar ${alergeno}`).toContain(alergeno);
    }
  });

  it('las excepciones por nombre existen de verdad en la base', () => {
    for (const { salvo = [] } of POR_NOMBRE) {
      for (const id of salvo) expect(porId.has(id), id).toBe(true);
    }
  });

  it('la miel y la gelatina no figuran como veganas', () => {
    expect(apto(alimento('miel'), 'vegana')).toBe(false);
    expect(apto(alimento('miel'), 'vegetariana')).toBe(true);
    expect(alimento('gelatina-neutra').dietas).toEqual(['omnivora']);
    expect(alimento('manteca-de-cerdo').dietas).toEqual(['omnivora']);
    expect(alimento('caldo-de-pollo').dietas).toEqual(['omnivora']);
  });
});
