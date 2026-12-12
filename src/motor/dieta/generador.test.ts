import { describe, expect, it } from 'vitest';
import datos from '../../datos/alimentos/alimentos.json';
import { crearCatalogo } from '../../datos/alimentos/base';
import { ALERGENOS } from '../../datos/perfil';
import { calcularPlanBase, type EntradaDePlan } from '../plan';
import { crearAzar } from './azar';
import { problemasDeFrecuencia } from './frecuencias';
import { problemasDelDia, problemasDelPlan } from './garantias';
import {
  cabeEnLimites,
  conFrutaYVerduraMinima,
  conProteinaMinima,
  elegirAlimento,
  generarDia,
  generarPlanMensual,
  generarSemana,
  prepararDieta,
  sumarDias,
  type ContextoDeDieta,
} from './generador';
import { objetivoDiarioDesdePlan } from './index';
import { coincide, normalizar } from './texto';
import type { Componente, DiaDeDieta, ObjetivoDiario, PlanMensualDeDieta, PreferenciasDeComida } from './tipos';

const catalogo = crearCatalogo(datos);

const PREFERENCIAS_BASE: PreferenciasDeComida = {
  alergias: [],
  dieta: 'omnivora',
  comidasAlDia: 4,
  gustan: [],
  noGustan: [],
  presupuesto: 'medio',
  minutosDeCocina: 30,
};

const OBJETIVO_BASE: ObjetivoDiario = { kcal: 2200, proteinaG: 150, grasaG: 61, carbohidratosG: 263, kcalMinimo: 1500 };

function preparar(preferencias: Partial<PreferenciasDeComida> = {}, objetivo: ObjetivoDiario = OBJETIVO_BASE): ContextoDeDieta {
  const r = prepararDieta({ catalogo, preferencias: { ...PREFERENCIAS_BASE, ...preferencias }, objetivo });
  if (!r.ok) throw new Error(`${r.motivo} ${r.detalle ?? ''}`);
  return r.contexto;
}

function diasDe(plan: PlanMensualDeDieta): DiaDeDieta[] {
  return plan.semanas.flatMap((s) => s.dias);
}

/* --- Perfiles variados, con cifras reales del motor --- */

const FISICOS: EntradaDePlan[] = [
  { fisicos: { sexo: 'mujer', edad: 30, pesoKg: 60, alturaCm: 165 }, actividad: 'ligero', objetivo: 'perder-grasa', saludDelicada: false, requiereProfesional: false },
  { fisicos: { sexo: 'hombre', edad: 35, pesoKg: 85, alturaCm: 180 }, actividad: 'moderado', objetivo: 'perder-grasa', saludDelicada: false, requiereProfesional: false },
  { fisicos: { sexo: 'hombre', edad: 25, pesoKg: 70, alturaCm: 175 }, actividad: 'alto', objetivo: 'ganar-musculo', saludDelicada: false, requiereProfesional: false },
  { fisicos: { sexo: 'mujer', edad: 55, pesoKg: 70, alturaCm: 160 }, actividad: 'sedentario', objetivo: 'mantener', saludDelicada: false, requiereProfesional: false },
  { fisicos: { sexo: 'hombre', edad: 45, pesoKg: 110, alturaCm: 178 }, actividad: 'ligero', objetivo: 'perder-grasa', saludDelicada: true, requiereProfesional: false },
  { fisicos: { sexo: 'mujer', edad: 70, pesoKg: 58, alturaCm: 158 }, actividad: 'sedentario', objetivo: 'mantener', saludDelicada: false, requiereProfesional: false },
  { fisicos: { sexo: 'hombre', edad: 22, pesoKg: 95, alturaCm: 190 }, actividad: 'muy-alto', objetivo: 'ganar-musculo', saludDelicada: false, requiereProfesional: false },
];

const DIETAS = ['omnivora', 'pescetariana', 'vegetariana', 'vegana'] as const;
const ALERGIAS: string[][] = [[], ['gluten'], ['leche', 'huevo'], ['kiwi', 'marisco'], ['frutos-secos', 'soja'], ['pescado', 'melocotón']];
const NO_GUSTAN: string[][] = [[], ['brócoli', 'pescado azul'], ['legumbres'], ['champiñones', 'berenjena', 'casquería']];
const GUSTAN: string[][] = [[], ['pollo', 'arroz'], ['pescado', 'yogur'], ['legumbres', 'frutos secos']];
const PRESUPUESTOS = ['ajustado', 'medio', 'holgado'] as const;
const MINUTOS = [10, 30, 60];

interface Caso {
  preferencias: PreferenciasDeComida;
  objetivo: ObjetivoDiario;
}

function objetivoDe(entrada: EntradaDePlan): ObjetivoDiario {
  const plan = calcularPlanBase(entrada);
  if (!plan.ok) throw new Error('perfil de prueba sin plan');
  return objetivoDiarioDesdePlan(plan.plan, entrada.fisicos.sexo);
}

/** Combinaciones elegidas con un azar fijo: siempre las mismas, sin correlación entre dimensiones. */
function casos(cuantos: number): Caso[] {
  const azar = crearAzar(2026);
  const uno = <T,>(lista: readonly T[]): T => lista[Math.floor(azar.siguiente() * lista.length)]!;
  return Array.from({ length: cuantos }, () => ({
    objetivo: objetivoDe(uno(FISICOS)),
    preferencias: {
      alergias: uno(ALERGIAS),
      dieta: uno(DIETAS),
      comidasAlDia: uno([2, 3, 4, 5, 6]),
      gustan: uno(GUSTAN),
      noGustan: uno(NO_GUSTAN),
      presupuesto: uno(PRESUPUESTOS),
      minutosDeCocina: uno(MINUTOS),
    },
  }));
}

/** Perfiles habituales que deben tener plan siempre. */
function casosHabituales(): Caso[] {
  const lista: Caso[] = [];
  for (const entrada of FISICOS) {
    for (const comidasAlDia of [3, 4, 5]) {
      lista.push({ objetivo: objetivoDe(entrada), preferencias: { ...PREFERENCIAS_BASE, comidasAlDia } });
    }
  }
  for (const entrada of FISICOS.slice(0, 4)) {
    for (const alergias of ALERGIAS.slice(1)) {
      lista.push({ objetivo: objetivoDe(entrada), preferencias: { ...PREFERENCIAS_BASE, alergias } });
    }
    for (const dieta of ['pescetariana', 'vegetariana'] as const) {
      for (const comidasAlDia of [3, 4, 5]) {
        lista.push({ objetivo: objetivoDe(entrada), preferencias: { ...PREFERENCIAS_BASE, dieta, comidasAlDia } });
      }
    }
  }
  return lista;
}

/** Comprobaciones independientes de las del motor: alérgenos por identificador y por nombre, dieta y "no me gusta". */
function comprobarRestricciones(dia: DiaDeDieta, preferencias: PreferenciasDeComida): string[] {
  const problemas: string[] = [];
  const alergenos = new Set<string>(preferencias.alergias.filter((a) => (ALERGENOS as readonly string[]).includes(a)));
  const textos = preferencias.alergias.filter((a) => !alergenos.has(a)).map(normalizar);
  for (const c of dia.comidas.flatMap((x) => x.componentes)) {
    const a = catalogo.porId(c.alimentoId)!;
    if (a.alergenos.some((x) => alergenos.has(x))) problemas.push(`${a.id} lleva un alérgeno indicado`);
    if (textos.some((t) => normalizar(a.nombre).includes(t))) problemas.push(`${a.id} contiene en el nombre una alergia escrita`);
    if (!a.dietas.includes(preferencias.dieta as never)) problemas.push(`${a.id} no es ${preferencias.dieta}`);
    if (preferencias.noGustan.some((t) => coincide(a, t))) problemas.push(`${a.id} no le gusta`);
  }
  return problemas;
}

describe('garantías recorriendo muchos perfiles y semillas', () => {
  const lista = casos(80);
  const resultados = lista.map((caso, i) => {
    const preparada = prepararDieta({ catalogo, ...caso });
    if (!preparada.ok) return { caso, preparada, plan: undefined };
    return { caso, preparada, plan: generarPlanMensual(preparada.contexto, { semilla: 1000 + i, fechaInicio: '2026-12-07' }) };
  });

  it('ningún día rompe una restricción, sale de la tolerancia o de los límites de cantidad', () => {
    let dias = 0;
    for (const { caso, preparada, plan } of resultados) {
      if (!preparada.ok || !plan?.ok) continue;
      // Límites de cada 7 días (carne roja, fiambres, atún y bonito), fruta y verdura y grasa mínima.
      expect(problemasDelPlan(preparada.contexto, diasDe(plan.plan)), JSON.stringify(caso.preferencias)).toEqual([]);
      expect(comprobarSalud(diasDe(plan.plan), preparada.contexto)).toEqual([]);
      for (const dia of diasDe(plan.plan)) {
        dias++;
        expect(problemasDelDia(preparada.contexto, dia), JSON.stringify(caso.preferencias)).toEqual([]);
        expect(comprobarRestricciones(dia, caso.preferencias)).toEqual([]);
        // Las calorías nunca pasan del objetivo más el 3 % ni bajan del mínimo calórico.
        expect(dia.totales.kcal).toBeLessThanOrEqual(caso.objetivo.kcal * 1.03 + 1e-9);
        expect(dia.totales.kcal).toBeGreaterThanOrEqual((caso.objetivo.kcalMinimo ?? 0) - 1e-9);
      }
    }
    expect(dias).toBeGreaterThan(1000);
  });

  it('los casos sin plan devuelven un motivo y no lanzan', () => {
    const motivos = new Set(['catalogo-insuficiente', 'objetivo-no-cuadra', 'variedad-insuficiente']);
    for (const { preparada, plan } of resultados) {
      if (!preparada.ok) expect(motivos.has(preparada.motivo)).toBe(true);
      else if (!plan!.ok) expect(motivos.has(plan!.motivo)).toBe(true);
    }
  });

  it('con combinaciones al azar, incluidas las muy restrictivas, la mayoría tiene plan', () => {
    const conPlan = resultados.filter((r) => r.preparada.ok && r.plan?.ok);
    expect(conPlan.length / resultados.length).toBeGreaterThanOrEqual(UMBRAL_DE_EXITO_AL_AZAR);
  });
});

/**
 * Parte mínima de combinaciones al azar con plan. Medido tras el techo del huevo (D10): 55 de
 * 80 (69 %); antes, 57. Los que no tienen plan son sobre todo veganos o vegetarianos sin
 * lácteos ni huevo con mucha proteína, objetivos de más de 4000 kcal en pocas comidas y, desde
 * D10, los dos vegetarianos sin legumbres ni soja a los que antes se daban 14 platos de huevo
 * por semana: ese plan no debía enseñarse (docs/referencias.md, apartado 20).
 */
const UMBRAL_DE_EXITO_AL_AZAR = 0.65;

describe('perfiles habituales', () => {
  it('todos tienen plan mensual y cumplen las garantías', { timeout: 60_000 }, () => {
    const sinPlan: string[] = [];
    casosHabituales().forEach((caso, i) => {
      const preparada = prepararDieta({ catalogo, ...caso });
      const plan = preparada.ok ? generarPlanMensual(preparada.contexto, { semilla: i + 1 }) : preparada;
      if (!preparada.ok || !plan.ok) {
        sinPlan.push(`${JSON.stringify(caso)} → ${JSON.stringify(plan)}`);
        return;
      }
      const dias = diasDe((plan as { plan: PlanMensualDeDieta }).plan);
      expect(problemasDelPlan(preparada.contexto, dias)).toEqual([]);
      expect(comprobarSalud(dias, preparada.contexto)).toEqual([]);
      // En los perfiles habituales siempre hay alternativa al huevo: el límite blando se cumple.
      expect(problemasDeFrecuencia(dias, { incluirBlandos: true })).toEqual([]);
      for (const dia of dias) {
        expect(problemasDelDia(preparada.contexto, dia)).toEqual([]);
        expect(comprobarRestricciones(dia, caso.preferencias)).toEqual([]);
      }
    });
    expect(sinPlan).toEqual([]);
  });
});

/**
 * Comprobaciones de salud independientes de las del motor (docs/referencias.md, 17), escritas
 * con los identificadores a mano para no fiarse de frecuencias.ts:
 * - D4: nunca pez espada.
 * - D5: fiambre o ahumado, como mucho 1 vez en cualquier tramo de 7 días.
 * - D6: carne roja, como mucho 3 platos y 700 g en crudo en cualquier tramo de 7 días.
 * - R4: atún y bonito, como mucho 3 veces en 7 días; al menos 2 platos de legumbre y 2 de
 *   pescado en cada semana del plan si la despensa los tiene.
 * - D7: grasa del día no por debajo de max(90 % del objetivo, min(objetivo, 20 % de las kcal)).
 * - D8: al menos 400 g de fruta y verdura al día.
 * - D10 (apartado 20): huevo como plato, como mucho 7 veces en cualquier tramo de 7 días.
 */
function comprobarSalud(dias: DiaDeDieta[], contexto: ContextoDeDieta): string[] {
  const problemas: string[] = [];
  const todos = (ds: DiaDeDieta[]) => ds.flatMap((d) => d.comidas.flatMap((c) => c.componentes));
  const empieza = (prefijos: string[]) => (id: string) => prefijos.some((p) => id.startsWith(p));
  const esRoja = empieza(['ternera-', 'cerdo-', 'cordero-']);
  const esFiambre = empieza(['pavo-fiambre', 'jamon-cocido', 'salmon-ahumado']);
  const esAtun = empieza(['atun-', 'bonito-']);
  for (let i = 0; i < dias.length; i++) {
    const tramo = todos(dias.slice(Math.max(0, i - 6), i + 1));
    const rojas = tramo.filter((c) => esRoja(c.alimentoId));
    if (rojas.length > 3) problemas.push(`día ${i}: ${rojas.length} platos de carne roja en 7 días`);
    if (rojas.reduce((s, c) => s + c.gramos, 0) > 700 + 1e-6) problemas.push(`día ${i}: más de 700 g de carne roja en 7 días`);
    if (tramo.filter((c) => esFiambre(c.alimentoId)).length > 1) problemas.push(`día ${i}: más de un fiambre o ahumado en 7 días`);
    if (tramo.filter((c) => esAtun(c.alimentoId)).length > 3) problemas.push(`día ${i}: más de 3 veces atún o bonito en 7 días`);
    const huevos = tramo.filter((c) => c.alimentoId === 'huevo-crudo' && c.contexto === 'principal').length;
    if (huevos > 7) problemas.push(`día ${i}: ${huevos} platos de huevo en 7 días`);
  }
  for (const d of dias) {
    const componentes = todos([d]);
    if (componentes.some((c) => c.alimentoId.startsWith('pez-espada'))) problemas.push(`día ${d.indice}: pez espada`);
    const fv = componentes.filter((c) => c.papel === 'fruta' || c.papel === 'verdura').reduce((s, c) => s + c.gramos, 0);
    if (fv < 400 - 1e-9) problemas.push(`día ${d.indice}: ${fv} g de fruta y verdura`);
    const suelo = Math.max(d.objetivo.grasaG * 0.9, Math.min(d.objetivo.grasaG, (d.objetivo.kcal * 0.2) / 9));
    if (d.totales.grasaG < suelo - 1e-9) problemas.push(`día ${d.indice}: grasa ${d.totales.grasaG} g bajo el suelo ${suelo} g`);
  }
  const grupo = (id: string) => contexto.despensa.ficha(id, 'proteina', 'principal')?.ficha.grupo;
  const hay = new Set(contexto.despensa.candidatos('proteina', { contexto: 'principal' }).map((c) => c.ficha.grupo));
  for (let s = 0; s * 7 < dias.length; s++) {
    const platos = todos(dias.slice(s * 7, s * 7 + 7)).filter((c) => c.papel === 'proteina' && c.contexto === 'principal').map((c) => grupo(c.alimentoId));
    if (hay.has('legumbre') && platos.filter((g) => g === 'legumbre').length < 2) problemas.push(`semana ${s + 1}: menos de 2 platos de legumbre`);
    if ((hay.has('pescado-blanco') || hay.has('pescado-azul')) && platos.filter((g) => g === 'pescado-blanco' || g === 'pescado-azul').length < 2) {
      problemas.push(`semana ${s + 1}: menos de 2 platos de pescado`);
    }
  }
  return problemas;
}

describe('piezas de los cambios de la revisión científica', () => {
  it('proteína mínima por comida: sube desayuno, comida y cena quitándosela a las demás, sin cambiar el día (R1)', () => {
    const t = (proteinaG: number) => ({ kcal: 0, proteinaG, grasaG: 0, carbohidratosG: 0 });
    const r = conProteinaMinima([t(10), t(50), t(15), t(45)], [true, true, false, true], 20);
    // Faltan 10 g en el desayuno; se quitan en proporción a lo que cada una tiene por encima de su suelo (30, 15 y 25 g).
    expect(r.map((x) => x.proteinaG)).toEqual([20, expect.closeTo(50 - 300 / 70, 6), expect.closeTo(15 - 150 / 70, 6), expect.closeTo(45 - 250 / 70, 6)]);
    expect(r.reduce((s, x) => s + x.proteinaG, 0)).toBeCloseTo(120, 9);
    // Si no hay proteína para todas, no se toca nada.
    expect(conProteinaMinima([t(10), t(10)], [true, true], 20).map((x) => x.proteinaG)).toEqual([10, 10]);
  });

  it('fruta y verdura mínima: sube primero la verdura y falla si no cabe (D8)', () => {
    const v = (min: number, max: number) => ({ porGramo: { kcal: 0, proteinaG: 0, grasaG: 0, carbohidratosG: 0 }, min, max, paso: 10, opcional: false, inicial: min, referencia: min, terminos: [0] });
    const r = conFrutaYVerduraMinima([v(100, 300), v(80, 250), v(100, 300)], ['verdura', 'fruta', 'verdura'], 0)!;
    expect(r.map((x) => x.min)).toEqual([160, 80, 160]);
    expect(conFrutaYVerduraMinima([v(100, 150), v(80, 100)], ['verdura', 'fruta'], 0)).toBeNull();
    // Lo que ya hay cuenta.
    expect(conFrutaYVerduraMinima([v(100, 300)], ['verdura'], 350)!.map((x) => x.min)).toEqual([100]);
  });
});

describe('techo del huevo como plato (docs/referencias.md, apartado 20, D10)', () => {
  const CERO = { kcal: 0, proteinaG: 0, grasaG: 0, carbohidratosG: 0 };
  const huevoDePlato: Componente = { alimentoId: 'huevo-crudo', nombre: 'Huevo', papel: 'proteina', contexto: 'principal', gramos: 100, aporte: CERO };
  /** Días anteriores con tantos platos de huevo como se indique para cada uno. */
  const historial = (...platosPorDia: number[]): DiaDeDieta[] =>
    platosPorDia.map((platos, indice) => ({
      indice,
      comidas: [{ momento: 'comida', componentes: Array.from({ length: platos }, () => huevoDePlato), totales: CERO, objetivo: CERO }],
      totales: CERO,
      objetivo: OBJETIVO_BASE,
    }));
  // Vegetariana sin legumbres ni soja: el huevo es la única proteína de plato que queda.
  const soloHuevo: Partial<PreferenciasDeComida> = { dieta: 'vegetariana', noGustan: ['legumbres'] };
  const hueco = { papeles: ['proteina'], contexto: 'principal' } as const;

  it('el perfil del revisor se queda solo con el huevo como proteína de plato', () => {
    const { despensa } = preparar(soloHuevo);
    expect(despensa.candidatos('proteina', { contexto: 'principal' }).map((c) => c.ficha.id)).toEqual(['huevo-crudo']);
  });

  it('el tercer plato en 7 días pasa de lo recomendado pero cabe; el octavo no cabe nunca', () => {
    const { despensa } = preparar();
    const huevo = despensa.ficha('huevo-crudo', 'proteina', 'principal')!;
    const pollo = despensa.ficha('pollo-pechuga-cruda', 'proteina', 'principal')!;
    const conDos = cabeEnLimites(despensa, historial(1, 1), []);
    expect(conDos(huevo, 'principal', true)).toBe(false);
    expect(conDos(huevo, 'principal', false)).toBe(true);
    const conSeis = cabeEnLimites(despensa, historial(2, 1, 1, 1, 1), []);
    expect(conSeis(huevo, 'principal', false)).toBe(true);
    // Lo ya elegido hoy también cuenta: con 6 de antes y 1 de hoy, el siguiente sería el octavo.
    const conSieteContandoHoy = cabeEnLimites(despensa, historial(2, 1, 1, 1, 1), [{ alimentoId: 'huevo-crudo', papel: 'proteina', contexto: 'principal' }]);
    expect(conSieteContandoHoy(huevo, 'principal', false)).toBe(false);
    const conSiete = cabeEnLimites(despensa, historial(2, 1, 1, 1, 1, 1), []);
    expect(conSiete(huevo, 'principal', false)).toBe(false);
    // Solo se cuentan los 6 días anteriores: un plato de hace 7 días ya no pesa.
    expect(cabeEnLimites(despensa, historial(1, 2, 1, 1, 1, 1, 0), [])(huevo, 'principal', false)).toBe(true);
    // A lo demás no le afecta.
    expect(conSiete(pollo, 'principal', false)).toBe(true);
    expect(conSiete(pollo, 'principal', true)).toBe(true);
  });

  it('si solo queda el huevo, lo recomendado cede hasta el séptimo plato y después el hueco se queda vacío', () => {
    const { despensa } = preparar(soloHuevo);
    const elegir = (dias: DiaDeDieta[]) => elegirAlimento(despensa, 'proteina', hueco, { hoy: [], dias }, crearAzar(1))?.ficha.id;
    expect(elegir(historial(1, 1, 1))).toBe('huevo-crudo');
    expect(elegir(historial(2, 1, 1, 1, 1))).toBe('huevo-crudo');
    expect(elegir(historial(2, 1, 1, 1, 1, 1))).toBeUndefined();
  });

  it('si hay otra proteína, el tercer plato de huevo en 7 días no se propone', () => {
    const { despensa } = preparar();
    for (let semilla = 1; semilla <= 50; semilla++) {
      const elegido = elegirAlimento(despensa, 'proteina', hueco, { hoy: [], dias: historial(1, 1) }, crearAzar(semilla));
      expect(elegido?.ficha.id).not.toBe('huevo-crudo');
    }
  });

  it('con ese techo, quien solo tiene el huevo se queda sin plan: «faltan alimentos», no 14 platos por semana', () => {
    for (const preferencias of [soloHuevo, { dieta: 'vegetariana', alergias: ['legumbres'] } as const]) {
      for (const comidasAlDia of [3, 4, 5]) {
        for (const semilla of [1, 2, 3]) {
          const r = generarPlanMensual(preparar({ ...preferencias, comidasAlDia }), { semilla });
          expect(r, JSON.stringify(preferencias)).toMatchObject({ ok: false, motivo: 'variedad-insuficiente' });
        }
      }
    }
    // Y un solo día suelto sí sale: el fallo es de la semana, no de las cifras.
    expect(generarDia(preparar(soloHuevo), { semilla: 1 }).ok).toBe(true);
  });
});

describe('reproducible y variado', () => {
  const contexto = preparar();

  it('misma entrada y semilla, mismo plan', () => {
    const a = generarPlanMensual(contexto, { semilla: 42, fechaInicio: '2026-12-07' });
    const b = generarPlanMensual(preparar(), { semilla: 42, fechaInicio: '2026-12-07' });
    expect(a).toEqual(b);
  });

  it('semillas distintas, planes distintos', () => {
    const huellas = [1, 2, 3, 4, 5].map((semilla) => {
      const r = generarPlanMensual(contexto, { semilla });
      if (!r.ok) throw new Error(r.motivo);
      return JSON.stringify(diasDe(r.plan).map((d) => d.comidas.map((c) => c.componentes.map((x) => x.alimentoId))));
    });
    expect(new Set(huellas).size).toBe(5);
  });

  it('reglas de variedad con el catálogo completo', () => {
    const r = generarPlanMensual(contexto, { semilla: 9 });
    if (!r.ok) throw new Error(r.motivo);
    const dias = diasDe(r.plan);
    const proteinas = dias.map((d) =>
      d.comidas.flatMap((c) => c.componentes.filter((x) => x.papel === 'proteina' && x.contexto === 'principal')),
    );
    const grupo = (id: string) => contexto.despensa.ficha(id, 'proteina', 'principal')!.ficha.grupo;
    for (const [i, delDia] of proteinas.entries()) {
      // Comida y cena con familias de proteína distintas.
      expect(new Set(delDia.map((x) => grupo(x.alimentoId))).size, `día ${i}`).toBe(delDia.length);
      // La misma proteína no tres días seguidos.
      if (i >= 2) {
        for (const x of delDia) {
          const enLosDos = [proteinas[i - 1]!, proteinas[i - 2]!].every((d) => d.some((y) => y.alimentoId === x.alimentoId));
          expect(enLosDos, `día ${i}: ${x.alimentoId}`).toBe(false);
        }
      }
      // Cada familia, como mucho 3 veces en 7 días seguidos.
      const ventana = proteinas.slice(Math.max(0, i - 6), i + 1).flat();
      const cuenta = new Map<string, number>();
      for (const x of ventana) cuenta.set(grupo(x.alimentoId)!, (cuenta.get(grupo(x.alimentoId)!) ?? 0) + 1);
      expect(Math.max(...cuenta.values()), `día ${i}`).toBeLessThanOrEqual(3);
    }
    // En un mes salen al menos 10 proteínas de plato distintas.
    expect(new Set(proteinas.flat().map((x) => x.alimentoId)).size).toBeGreaterThanOrEqual(10);
  });

  it('lo que gusta sale más a menudo', () => {
    const cuenta = (ctx: ContextoDeDieta) => {
      let n = 0;
      for (let semilla = 1; semilla <= 3; semilla++) {
        const r = generarPlanMensual(ctx, { semilla });
        if (!r.ok) throw new Error(r.motivo);
        n += diasDe(r.plan).flatMap((d) => d.comidas.flatMap((c) => c.componentes)).filter((c) => c.alimentoId.startsWith('salmon')).length;
      }
      return n;
    };
    expect(cuenta(preparar({ gustan: ['salmón'] }))).toBeGreaterThan(cuenta(preparar()));
  });
});

describe('estructura del plan', () => {
  it('un mes son 4 semanas de 7 días con fechas seguidas e índices de 0 a 27', () => {
    const r = generarPlanMensual(preparar(), { semilla: 3, fechaInicio: '2026-12-28' });
    if (!r.ok) throw new Error(r.motivo);
    const dias = diasDe(r.plan);
    expect(r.plan.semanas).toHaveLength(4);
    expect(dias).toHaveLength(28);
    expect(dias.map((d) => d.indice)).toEqual(Array.from({ length: 28 }, (_, i) => i));
    expect(dias[0]!.fecha).toBe('2026-12-28');
    expect(dias[4]!.fecha).toBe('2027-01-01');
    expect(dias[27]!.fecha).toBe('2027-01-24');
  });

  it('las comidas del día siguen la plantilla', () => {
    const r = generarDia(preparar({ comidasAlDia: 5 }), { semilla: 1 });
    if (!r.ok) throw new Error(r.motivo);
    expect(r.dia.comidas.map((c) => c.momento)).toEqual(['desayuno', 'media-manana', 'comida', 'merienda', 'cena']);
  });

  it('los totales salen de sumar el campo kcal de la base, gramo a gramo', () => {
    const r = generarDia(preparar(), { semilla: 5 });
    if (!r.ok) throw new Error(r.motivo);
    let kcal = 0;
    let proteina = 0;
    for (const c of r.dia.comidas.flatMap((x) => x.componentes)) {
      const a = catalogo.porId(c.alimentoId)!;
      kcal += (a.kcal * c.gramos) / 100;
      proteina += (a.proteinaG * c.gramos) / 100;
    }
    expect(r.dia.totales.kcal).toBeCloseTo(kcal, 6);
    expect(r.dia.totales.proteinaG).toBeCloseTo(proteina, 6);
  });

  it('la semana suma sus días y da la media', () => {
    const r = generarSemana(preparar(), { semilla: 8 });
    if (!r.ok) throw new Error(r.motivo);
    const kcal = r.semana.dias.reduce((s, d) => s + d.totales.kcal, 0);
    expect(r.semana.totales.kcal).toBeCloseTo(kcal, 6);
    expect(r.semana.mediaDiaria.kcal).toBeCloseTo(kcal / 7, 6);
  });

  it('sumar días cruza meses y años bisiestos', () => {
    expect(sumarDias('2028-02-28', 1)).toBe('2028-02-29');
    expect(sumarDias('2027-02-28', 1)).toBe('2027-03-01');
    expect(sumarDias('2026-12-31', 1)).toBe('2027-01-01');
  });
});

describe('casos sin solución', () => {
  it('objetivo no válido', () => {
    for (const objetivo of [
      { ...OBJETIVO_BASE, kcal: 0 },
      { ...OBJETIVO_BASE, proteinaG: Number.NaN },
      { ...OBJETIVO_BASE, kcal: 1400, kcalMinimo: 1500 },
    ]) {
      const r = prepararDieta({ catalogo, preferencias: PREFERENCIAS_BASE, objetivo });
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.motivo).toBe('objetivo-no-valido');
    }
  });

  it('comidas al día fuera de 2 a 6', () => {
    const r = prepararDieta({ catalogo, preferencias: { ...PREFERENCIAS_BASE, comidasAlDia: 7 }, objetivo: OBJETIVO_BASE });
    expect(r).toEqual({ ok: false, motivo: 'comidas-al-dia-no-validas' });
  });

  it('sin fruta no hay postre de la comida: catálogo insuficiente', () => {
    const r = prepararDieta({ catalogo, preferencias: { ...PREFERENCIAS_BASE, noGustan: ['fruta'] }, objetivo: OBJETIVO_BASE });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.motivo).toBe('catalogo-insuficiente');
  });

  it('vegano sin soja ni legumbres: no queda proteína de plato', () => {
    const r = prepararDieta({
      catalogo,
      preferencias: { ...PREFERENCIAS_BASE, dieta: 'vegana', alergias: ['soja'], noGustan: ['legumbres'] },
      objetivo: OBJETIVO_BASE,
    });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.motivo).toBe('catalogo-insuficiente');
      expect(r.detalle).toContain('proteina');
    }
  });

  it('un catálogo vacío no lanza', () => {
    const r = prepararDieta({ catalogo: { alimentos: [] }, preferencias: PREFERENCIAS_BASE, objetivo: OBJETIVO_BASE });
    expect(r.ok).toBe(false);
  });

  it('300 g de proteína en 1500 kcal: el objetivo no cuadra', () => {
    const r = generarPlanMensual(preparar({}, { kcal: 1500, proteinaG: 300, grasaG: 20, carbohidratosG: 130, kcalMinimo: 1200 }), { semilla: 1 });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.motivo).toBe('objetivo-no-cuadra');
  });

  it('fecha que no existe', () => {
    expect(generarPlanMensual(preparar(), { semilla: 1, fechaInicio: '2026-02-30' })).toEqual({ ok: false, motivo: 'fecha-no-valida' });
  });
});

describe('rendimiento', () => {
  it('un mes de un perfil normal se genera en poco tiempo', () => {
    const contexto = preparar({ comidasAlDia: 5 });
    const inicio = performance.now();
    const r = generarPlanMensual(contexto, { semilla: 77 });
    const ms = performance.now() - inicio;
    expect(r.ok).toBe(true);
    // Medido en el PC de desarrollo: unos 50 ms. El tope es holgado para un móvil más lento.
    expect(ms).toBeLessThan(1500);
  });
});
