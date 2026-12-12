/**
 * Pruebas sobre el archivo de datos `ejercicios.json`: que cumple el esquema, que no hay
 * repetidos, que las alternativas son coherentes y que la base cubre todos los grupos
 * musculares con material variado.
 */
import { describe, expect, it } from 'vitest';
import datos from './ejercicios.json';
import {
  MATERIALES,
  MUSCULOS,
  NIVELES,
  esquemaBaseDeEjercicios,
  esquemaEjercicio,
  type Ejercicio,
  type Material,
  type Musculo,
} from './tipos';

const base = esquemaBaseDeEjercicios.parse(datos);
const ejercicios = base.ejercicios;
const porId = new Map(ejercicios.map((e) => [e.id, e]));

function ejercicio(id: string): Ejercicio {
  const encontrado = porId.get(id);
  if (encontrado === undefined) throw new Error(`No existe el ejercicio ${id}`);
  return encontrado;
}

function repetidos<T>(valores: readonly T[]): T[] {
  return valores.filter((valor, indice) => valores.indexOf(valor) !== indice);
}

const primerEjercicio = ejercicios[0];
if (primerEjercicio === undefined) throw new Error('La base está vacía');

/** Material principal de los ejercicios cuyo músculo principal es `musculo`. */
function materialesDe(musculo: Musculo): Set<Material> {
  return new Set(
    ejercicios.filter((e) => e.musculosPrincipales.includes(musculo)).flatMap((e) => e.material.slice(0, 1)),
  );
}

describe('archivo de ejercicios: esquema y forma', () => {
  it('todo el archivo cumple el esquema', () => {
    expect(esquemaBaseDeEjercicios.safeParse(datos).success).toBe(true);
  });

  it('el esquema rechaza campos desconocidos y valores fuera de las listas', () => {
    expect(esquemaEjercicio.safeParse({ ...primerEjercicio, extra: 1 }).success).toBe(false);
    expect(esquemaEjercicio.safeParse({ ...primerEjercicio, nivel: 'experto' }).success).toBe(false);
    expect(esquemaEjercicio.safeParse({ ...primerEjercicio, musculosPrincipales: ['biceps femoral'] }).success).toBe(
      false,
    );
    expect(esquemaEjercicio.safeParse({ ...primerEjercicio, material: ['barra', 'barra'] }).success).toBe(false);
    expect(esquemaEjercicio.safeParse({ ...primerEjercicio, instrucciones: [] }).success).toBe(false);
    expect(esquemaEjercicio.safeParse({ ...primerEjercicio, instrucciones: [''] }).success).toBe(false);
    expect(esquemaEjercicio.safeParse({ ...primerEjercicio, id: 'Con Mayúsculas' }).success).toBe(false);
    expect(esquemaEjercicio.safeParse({ ...primerEjercicio, musculosPrincipales: [] }).success).toBe(false);
  });

  it('tiene entre 150 y 250 ejercicios', () => {
    expect(ejercicios.length).toBeGreaterThanOrEqual(150);
    expect(ejercicios.length).toBeLessThanOrEqual(250);
  });

  it('pesa menos de 300 KB', () => {
    const bytes = new TextEncoder().encode(JSON.stringify(datos)).length;
    expect(bytes).toBeLessThan(300_000);
  });

  it('cita la fuente y su licencia', () => {
    expect(base.fuente.nombre).toBe('free-exercise-db');
    expect(base.fuente.licencia).toMatch(/Unlicense/);
    expect(base.fuente.licencia).toMatch(/imágenes no incluidas/);
  });

  it('no hay identificadores, ejercicios de la fuente ni nombres repetidos', () => {
    expect(repetidos(ejercicios.map((e) => e.id))).toEqual([]);
    expect(repetidos(ejercicios.map((e) => e.origen.id))).toEqual([]);
    expect(repetidos(ejercicios.map((e) => e.nombre.toLowerCase()))).toEqual([]);
  });
});

describe('instrucciones', () => {
  it('ningún ejercicio se queda sin instrucciones', () => {
    for (const e of ejercicios) {
      expect(e.instrucciones.length, e.id).toBeGreaterThan(0);
      for (const paso of e.instrucciones) expect(paso.trim().length, e.id).toBeGreaterThan(0);
    }
  });

  it('cada paso es una frase completa y corta', () => {
    for (const e of ejercicios) {
      for (const paso of e.instrucciones) {
        expect(paso, e.id).toMatch(/^[¿¡"(A-ZÁÉÍÓÚÑ0-9]/);
        expect(paso, e.id).toMatch(/[.:!?)]$/);
        expect(paso.length, e.id).toBeLessThanOrEqual(320);
      }
    }
  });

  it('no quedan frases en inglés sin traducir', () => {
    const ingles = /\b(the|and|your|with|this|starting position|repeat for)\b/i;
    for (const e of ejercicios) {
      for (const paso of e.instrucciones) expect(ingles.test(paso), `${e.id}: ${paso}`).toBe(false);
    }
  });

  it('usa el sistema métrico (sin pulgadas, pies ni libras)', () => {
    for (const e of ejercicios) {
      for (const paso of e.instrucciones) {
        expect(/\b(pulgadas?|pies de distancia|libras?|inch|feet|lb)\b/i.test(paso), `${e.id}: ${paso}`).toBe(false);
      }
    }
  });
});

describe('datos copiados de la fuente', () => {
  // Comparados a mano con datos-crudos/free-exercise-db/dist/exercises.json.
  it('músculos y nivel coinciden con la fuente en ejercicios de muestra', () => {
    const sentadilla = ejercicio('sentadilla-barra');
    expect(sentadilla.origen.id).toBe('Barbell_Squat');
    expect(sentadilla.musculosPrincipales).toEqual(['cuadriceps']);
    expect(sentadilla.musculosSecundarios).toEqual(['lumbares', 'gluteos', 'isquiotibiales', 'gemelos']);
    expect(sentadilla.nivel).toBe('principiante');

    const dominadas = ejercicio('dominadas');
    expect(dominadas.origen.id).toBe('Pullups');
    expect(dominadas.musculosPrincipales).toEqual(['dorsales']);
    expect(dominadas.musculosSecundarios).toEqual(['biceps', 'espalda-media']);

    expect(ejercicio('elevacion-piernas-colgado').nivel).toBe('avanzado');
    expect(ejercicio('sentadilla-frontal-barra').nivel).toBe('avanzado');
    expect(ejercicio('peso-muerto').musculosPrincipales).toEqual(['lumbares']);
    expect(ejercicio('peso-muerto').nivel).toBe('intermedio');
    // La fuente da el cuádriceps como principal de la aducción en polea: es un error de la fuente,
    // corregido a aductores en herramientas/ejercicios/correcciones.txt (E16 del revisor).
    expect(ejercicio('aduccion-cadera-polea').origen.id).toBe('Cable_Hip_Adduction');
    expect(ejercicio('aduccion-cadera-polea').musculosPrincipales).toEqual(['aductores']);
  });

  it('un músculo principal nunca se repite como secundario', () => {
    for (const e of ejercicios) {
      for (const m of e.musculosSecundarios) expect(e.musculosPrincipales.includes(m), e.id).toBe(false);
    }
  });

  it('guarda el origen de cada imagen, pero no incluye imágenes', () => {
    for (const e of ejercicios) {
      for (const ruta of e.origen.imagenes) expect(ruta.startsWith(`${e.origen.id}/`), e.id).toBe(true);
    }
    expect(ejercicios.filter((e) => e.origen.imagenes.length > 0).length).toBeGreaterThan(ejercicios.length * 0.9);
  });
});

describe('alternativas', () => {
  it('todas existen en la base y ninguna apunta a sí misma', () => {
    for (const e of ejercicios) {
      for (const id of e.alternativas) {
        expect(porId.has(id), `${e.id} -> ${id}`).toBe(true);
        expect(id, e.id).not.toBe(e.id);
      }
    }
  });

  it('son de la misma familia y usan otro material o son de menor nivel', () => {
    for (const e of ejercicios) {
      for (const otra of e.alternativas.map(ejercicio)) {
        expect(otra.familia, `${e.id} -> ${otra.id}`).toBe(e.familia);
        const otroMaterial = otra.material[0] !== e.material[0];
        const masFacil = NIVELES.indexOf(otra.nivel) < NIVELES.indexOf(e.nivel);
        expect(otroMaterial || masFacil, `${e.id} -> ${otra.id}`).toBe(true);
      }
    }
  });

  it('los ejercicios de fuerza tienen alternativa, salvo los que no tienen equivalente en la base', () => {
    const sinEquivalente = [
      'dominada-escapular',
      'paseo-granjero',
      'extension-cuadriceps',
      'flexion-lateral-mancuerna',
      'isometrico-cuello-delante-detras',
      'isometrico-cuello-lados',
    ];
    const sinAlternativa = ejercicios.filter((e) => e.tipo === 'fuerza' && e.alternativas.length === 0).map((e) => e.id);
    expect(sinAlternativa.sort()).toEqual([...sinEquivalente].sort());
  });

  it('las variantes con material habitual llevan a una versión sin material o con otro material', () => {
    expect(ejercicio('press-banca-barra').alternativas).toContain('flexiones');
    expect(ejercicio('jalon-agarre-ancho').alternativas).toContain('dominadas');
    expect(ejercicio('sentadilla-barra').alternativas).toContain('sentadilla-sin-peso');
  });
});

describe('cobertura', () => {
  it('cada grupo muscular tiene ejercicios con al menos tres materiales distintos', () => {
    // El cuello solo tiene ejercicios sin material: los de la fuente con discos o arnés se
    // dejaron fuera por prudencia (ver docs/datos-ejercicios.md).
    const excepciones: readonly Musculo[] = ['cuello'];
    for (const musculo of MUSCULOS) {
      const materiales = materialesDe(musculo);
      if (excepciones.includes(musculo)) {
        expect(materiales.size, musculo).toBeGreaterThanOrEqual(1);
      } else {
        expect(materiales.size, musculo).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('cada grupo muscular tiene algún ejercicio con el peso corporal', () => {
    for (const musculo of MUSCULOS) expect(materialesDe(musculo).has('peso-corporal'), musculo).toBe(true);
  });

  it('los grandes grupos tienen ejercicios de fuerza con el peso corporal', () => {
    const grupos: readonly Musculo[] = [
      'pectoral',
      'hombros',
      'triceps',
      'dorsales',
      'espalda-media',
      'lumbares',
      'abdominales',
      'gluteos',
      'cuadriceps',
      'isquiotibiales',
    ];
    for (const musculo of grupos) {
      const hay = ejercicios.some(
        (e) => e.tipo === 'fuerza' && e.material[0] === 'peso-corporal' && e.musculosPrincipales.includes(musculo),
      );
      expect(hay, musculo).toBe(true);
    }
  });

  it('cada grupo muscular tiene ejercicios de fuerza de nivel principiante', () => {
    for (const musculo of MUSCULOS) {
      const hay = ejercicios.some(
        (e) => e.tipo === 'fuerza' && e.nivel === 'principiante' && e.musculosPrincipales.includes(musculo),
      );
      expect(hay, musculo).toBe(true);
    }
  });

  it('el material habitual está bien representado', () => {
    const habitual: readonly Material[] = [
      'peso-corporal',
      'mancuernas',
      'barra',
      'maquina',
      'polea',
      'bandas',
      'kettlebell',
    ];
    for (const material of habitual) {
      const cuantos = ejercicios.filter((e) => e.material[0] === material).length;
      expect(cuantos, material).toBeGreaterThanOrEqual(8);
    }
  });

  it('todos los materiales de la lista se usan en algún ejercicio', () => {
    for (const material of MATERIALES) {
      expect(
        ejercicios.some((e) => e.material.includes(material)),
        material,
      ).toBe(true);
    }
  });

  it('incluye movilidad, estiramientos y cardio básicos', () => {
    expect(ejercicios.filter((e) => e.tipo === 'movilidad').length).toBeGreaterThanOrEqual(8);
    expect(ejercicios.filter((e) => e.tipo === 'estiramiento').length).toBeGreaterThanOrEqual(10);
    expect(ejercicios.filter((e) => e.tipo === 'cardio').length).toBeGreaterThanOrEqual(4);
  });

  it('cubre todos los patrones de movimiento', () => {
    const patrones = new Set(ejercicios.map((e) => e.patron));
    for (const patron of [
      'empuje-horizontal',
      'empuje-vertical',
      'traccion-horizontal',
      'traccion-vertical',
      'dominante-rodilla',
      'dominante-cadera',
      'nucleo',
    ] as const) {
      expect(patrones.has(patron), patron).toBe(true);
    }
  });
});

describe('coherencia de la clasificación', () => {
  it('los estiramientos y la movilidad llevan el patrón de movilidad, y al revés', () => {
    for (const e of ejercicios) {
      const esMovilidad = e.tipo === 'estiramiento' || e.tipo === 'movilidad';
      expect(esMovilidad, e.id).toBe(e.patron === 'movilidad');
    }
  });

  it('el cardio lleva el patrón de cardio', () => {
    for (const e of ejercicios.filter((x) => x.tipo === 'cardio')) expect(e.patron, e.id).toBe('cardio');
  });

  it('el peso corporal, si aparece, es el material principal', () => {
    for (const e of ejercicios) {
      if (e.material.includes('peso-corporal')) expect(e.material[0], e.id).toBe('peso-corporal');
    }
  });

  it('una red por nombre: lo que se llama "con barra", "con mancuernas"… usa ese material', () => {
    const reglas: [RegExp, Material][] = [
      [/con mancuernas?\b/i, 'mancuernas'],
      [/con barra\b(?! Z)/i, 'barra'],
      [/barra Z/i, 'barra-z'],
      [/kettlebells?/i, 'kettlebell'],
      [/en polea/i, 'polea'],
      [/con bandas?|con banda elástica/i, 'bandas'],
      [/multipower/i, 'multipower'],
      [/en máquina|máquina de/i, 'maquina'],
    ];
    for (const e of ejercicios) {
      for (const [patron, material] of reglas) {
        if (patron.test(e.nombre)) expect(e.material, `${e.id} (${e.nombre})`).toContain(material);
      }
    }
  });
});
