import { describe, expect, it } from 'vitest';
import datos from '../../datos/alimentos/alimentos.json';
import { crearCatalogo } from '../../datos/alimentos/base';
import {
  FRACCION_MAXIMA_PENDIENTE,
  FRACCION_MINIMA_PENDIENTE,
  equivalentes,
  problemasDelCambio,
  reajustarDia,
  sustituirAlimento,
  sustituirComida,
} from './cambios';
import { problemasDeFrecuencia } from './frecuencias';
import { problemasDelDia } from './garantias';
import { generarDia, generarPlanMensual, prepararDieta, type ContextoDeDieta } from './generador';
import { fuera, intervalosDeComida } from './tolerancia';
import type { DiaDeDieta, ObjetivoDiario, PreferenciasDeComida } from './tipos';

const catalogo = crearCatalogo(datos);

const PREFERENCIAS: PreferenciasDeComida = {
  alergias: ['kiwi'],
  dieta: 'omnivora',
  comidasAlDia: 4,
  gustan: [],
  noGustan: ['brócoli'],
  presupuesto: 'medio',
  minutosDeCocina: 30,
};
const OBJETIVO: ObjetivoDiario = { kcal: 2200, proteinaG: 150, grasaG: 61, carbohidratosG: 263, kcalMinimo: 1500 };

function preparar(preferencias: Partial<PreferenciasDeComida> = {}, objetivo = OBJETIVO): ContextoDeDieta {
  const r = prepararDieta({ catalogo, preferencias: { ...PREFERENCIAS, ...preferencias }, objetivo });
  if (!r.ok) throw new Error(r.motivo);
  return r.contexto;
}

function dia(contexto: ContextoDeDieta, semilla: number): DiaDeDieta {
  const r = generarDia(contexto, { semilla });
  if (!r.ok) throw new Error(r.motivo);
  return r.dia;
}

const contexto = preparar();

describe('sustituir un alimento', () => {
  it('todos los equivalentes propuestos mantienen la comida y el día dentro de la tolerancia', { timeout: 60_000 }, () => {
    let cambios = 0;
    for (const semilla of [1, 2, 3, 4]) {
      const d = dia(contexto, semilla);
      d.comidas.forEach((comida, m) => {
        comida.componentes.forEach((componente, c) => {
          const lista = equivalentes(contexto, d, { comida: m, componente: c });
          if (!Array.isArray(lista)) throw new Error(lista.motivo);
          for (const { alimentoId } of lista.slice(0, 4)) {
            const r = sustituirAlimento(contexto, d, { comida: m, componente: c, alimentoId });
            expect(r.ok, `${componente.alimentoId} → ${alimentoId}`).toBe(true);
            if (!r.ok) continue;
            cambios++;
            expect(problemasDelDia(contexto, r.dia)).toEqual([]);
            expect(fuera(r.dia.comidas[m]!.totales, intervalosDeComida(comida.totales))).toEqual([]);
            expect(r.dia.comidas[m]!.componentes.some((x) => x.alimentoId === alimentoId)).toBe(true);
            expect(r.dia.comidas[m]!.componentes.some((x) => x.alimentoId === componente.alimentoId)).toBe(false);
          }
        });
      });
    }
    expect(cambios).toBeGreaterThan(50);
  });

  it('los equivalentes tienen el mismo papel y nunca un alimento prohibido', () => {
    const d = dia(contexto, 7);
    const m = d.comidas.findIndex((c) => c.momento === 'comida');
    const c = d.comidas[m]!.componentes.findIndex((x) => x.papel === 'proteina' && x.contexto === 'principal');
    const lista = equivalentes(contexto, d, { comida: m, componente: c });
    if (!Array.isArray(lista)) throw new Error(lista.motivo);
    expect(lista.length).toBeGreaterThan(5);
    for (const { alimentoId } of lista) {
      expect(contexto.despensa.ficha(alimentoId, 'proteina', 'principal')).toBeDefined();
      expect(alimentoId).not.toContain('kiwi');
    }
  });

  it('rechaza lo prohibido, lo que no es equivalente y lo que no existe, sin tocar el día', () => {
    const d = dia(contexto, 3);
    const m = d.comidas.findIndex((c) => c.momento === 'comida');
    const fruta = d.comidas[m]!.componentes.findIndex((x) => x.papel === 'fruta');
    const proteina = d.comidas[m]!.componentes.findIndex((x) => x.papel === 'proteina' && x.contexto === 'principal');
    expect(sustituirAlimento(contexto, d, { comida: m, componente: fruta, alimentoId: 'kiwi' })).toMatchObject({
      ok: false,
      motivo: 'alimento-no-permitido',
    });
    expect(sustituirAlimento(contexto, d, { comida: m, componente: proteina, alimentoId: 'brocoli-crudo' })).toMatchObject({
      ok: false,
      motivo: 'alimento-no-permitido',
    });
    expect(sustituirAlimento(contexto, d, { comida: m, componente: proteina, alimentoId: 'platano' })).toMatchObject({
      ok: false,
      motivo: 'alimento-no-equivalente',
    });
    expect(sustituirAlimento(contexto, d, { comida: m, componente: proteina, alimentoId: 'no-existe' })).toMatchObject({
      ok: false,
      motivo: 'alimento-desconocido',
    });
    expect(sustituirAlimento(contexto, d, { comida: 99, componente: 0, alimentoId: 'platano' })).toMatchObject({
      ok: false,
      motivo: 'posicion-no-valida',
    });
  });

  it('cambiar un alimento por sí mismo deja el día igual', () => {
    const d = dia(contexto, 2);
    const c = d.comidas[0]!.componentes[0]!;
    expect(sustituirAlimento(contexto, d, { comida: 0, componente: 0, alimentoId: c.alimentoId })).toEqual({ ok: true, dia: d });
  });
});

describe('cambios y límites de salud de la semana (D5, D6, D8)', () => {
  const plan = generarPlanMensual(contexto, { semilla: 11 });
  if (!plan.ok) throw new Error(plan.motivo);
  const dias = plan.plan.semanas.flatMap((s) => s.dias);

  it('con el resto del plan como entorno, ningún cambio de alimento rompe los límites de 7 días ni la fruta y verdura', { timeout: 120_000 }, () => {
    let cambios = 0;
    for (const indice of [3, 10, 17]) {
      const d = dias[indice]!;
      d.comidas.forEach((comida, m) => {
        comida.componentes.forEach((componente, c) => {
          if (componente.papel !== 'proteina' && componente.papel !== 'verdura' && componente.papel !== 'fruta') return;
          const lista = equivalentes(contexto, d, { comida: m, componente: c }, dias);
          if (!Array.isArray(lista)) throw new Error(lista.motivo);
          for (const { alimentoId } of lista) {
            const r = sustituirAlimento(contexto, d, { comida: m, componente: c, alimentoId }, dias);
            if (!r.ok) throw new Error(`${alimentoId}: ${r.motivo}`);
            cambios++;
            expect(problemasDelDia(contexto, r.dia)).toEqual([]);
            const nuevos = dias.map((x) => (x.indice === indice ? r.dia : x));
            expect(problemasDeFrecuencia(nuevos), `${componente.alimentoId} → ${alimentoId}`).toEqual([]);
          }
        });
      });
    }
    expect(cambios).toBeGreaterThan(20);
  });

  it('no deja meter una cuarta carne roja en 7 días, pero sí otras proteínas', () => {
    const esRoja = (id: string) => /^(ternera|cerdo|cordero)-/.test(id);
    const sinRoja = (x: DiaDeDieta) => !x.comidas.some((c) => c.componentes.some((y) => esRoja(y.alimentoId)));
    const d = dias.find((x) => x.indice >= 3 && sinRoja(x))!;
    // Los tres días de antes, sin carne roja salvo tres platos de 100 g que se añaden a mano.
    const conRoja = (x: DiaDeDieta, cuantas: number): DiaDeDieta => ({
      ...x,
      comidas: x.comidas.map((c, k) => ({
        ...c,
        componentes: [
          ...c.componentes.filter((y) => !esRoja(y.alimentoId)),
          ...(k < cuantas ? [{ ...c.componentes[0]!, alimentoId: 'ternera-filete-crudo', gramos: 100, papel: 'proteina' as const, contexto: 'principal' as const }] : []),
        ],
      })),
    });
    const entorno = [conRoja(dias[d.indice - 3]!, 2), conRoja(dias[d.indice - 2]!, 1), conRoja(dias[d.indice - 1]!, 0)];
    expect(problemasDeFrecuencia([...entorno, d])).toEqual([]);
    const m = d.comidas.findIndex((c) => c.momento === 'comida');
    const c = d.comidas[m]!.componentes.findIndex((x) => x.papel === 'proteina' && x.contexto === 'principal');
    for (const alimentoId of ['ternera-filete-crudo', 'cerdo-lomo-crudo']) {
      expect(sustituirAlimento(contexto, d, { comida: m, componente: c, alimentoId }, entorno), alimentoId).toMatchObject({
        ok: false,
        motivo: 'cambio-no-cuadra',
      });
      // Sin el entorno, el mismo cambio sí cabe (solo se mira el propio día).
      expect(sustituirAlimento(contexto, d, { comida: m, componente: c, alimentoId }).ok, alimentoId).toBe(true);
    }
    const lista = equivalentes(contexto, d, { comida: m, componente: c }, entorno);
    if (!Array.isArray(lista)) throw new Error(lista.motivo);
    expect(lista.length).toBeGreaterThan(3);
    expect(lista.some((x) => esRoja(x.alimentoId))).toBe(false);
  });

  it('huevo como plato: un cambio no pasa de los 2 recomendados salvo que se pida, y nunca del techo de 7 (D10)', () => {
    const esHuevo = (y: { alimentoId: string; contexto: string }) => y.alimentoId === 'huevo-crudo' && y.contexto === 'principal';
    const posicionDe = (x: DiaDeDieta) => {
      const m = x.comidas.findIndex((c) => c.momento === 'comida');
      return { comida: m, componente: x.comidas[m]!.componentes.findIndex((y) => y.papel === 'proteina' && y.contexto === 'principal') };
    };
    // Un día sin huevo de plato en el que cambiar la proteína de la comida por huevo cuadra.
    const d = dias.find(
      (x) =>
        x.indice >= 3 &&
        !x.comidas.some((c) => c.componentes.some(esHuevo)) &&
        sustituirAlimento(contexto, x, { ...posicionDe(x), alimentoId: 'huevo-crudo' }).ok,
    )!;
    const posicion = posicionDe(d);
    const cambio = { ...posicion, alimentoId: 'huevo-crudo' };
    // Los tres días de antes, con los platos de huevo de 100 g que se indiquen, añadidos a mano.
    const conHuevos = (x: DiaDeDieta, cuantos: number): DiaDeDieta => ({
      ...x,
      comidas: x.comidas.map((c, k) => ({
        ...c,
        componentes: [
          ...c.componentes.filter((y) => !esHuevo(y)),
          ...(k < cuantos ? [{ ...c.componentes[0]!, alimentoId: 'huevo-crudo', gramos: 100, papel: 'proteina' as const, contexto: 'principal' as const }] : []),
        ],
      })),
    });
    const antes = (a: number, b: number, c: number) => [conHuevos(dias[d.indice - 3]!, a), conHuevos(dias[d.indice - 2]!, b), conHuevos(dias[d.indice - 1]!, c)];
    const ofreceHuevo = (entorno: DiaDeDieta[], limites?: { blandosCeden: boolean }) => {
      const lista = equivalentes(contexto, d, posicion, entorno, limites);
      if (!Array.isArray(lista)) throw new Error(lista.motivo);
      return lista.some((x) => x.alimentoId === 'huevo-crudo');
    };

    const CEDEN = { blandosCeden: true };
    // Con 2 platos en los días de antes, el tercero pasa de lo recomendado: por defecto no cabe
    // ni se ofrece. Solo cabe si quien llama deja ceder los límites blandos.
    const dos = antes(1, 1, 0);
    expect(sustituirAlimento(contexto, d, cambio, dos)).toMatchObject({ ok: false, motivo: 'cambio-no-cuadra' });
    expect(ofreceHuevo(dos)).toBe(false);
    expect(sustituirAlimento(contexto, d, cambio, dos, CEDEN).ok).toBe(true);
    expect(ofreceHuevo(dos, CEDEN)).toBe(true);
    // Con 1, el segundo cabe sin pedir nada.
    expect(sustituirAlimento(contexto, d, cambio, antes(1, 0, 0)).ok).toBe(true);

    // Dejándolos ceder: con 6 platos, el séptimo aún cabe; con 7, el octavo no cabe de ninguna manera.
    expect(sustituirAlimento(contexto, d, cambio, antes(3, 2, 1), CEDEN).ok).toBe(true);
    const siete = antes(3, 2, 2);
    expect(sustituirAlimento(contexto, d, cambio, siete, CEDEN)).toMatchObject({ ok: false, motivo: 'cambio-no-cuadra' });
    expect(ofreceHuevo(siete, CEDEN)).toBe(false);
  });

  it('al cambiar una comida entera no sale un tercer plato de huevo en 7 días (D10)', { timeout: 120_000 }, () => {
    const esHuevo = (y: { alimentoId: string; contexto: string }) => y.alimentoId === 'huevo-crudo' && y.contexto === 'principal';
    const huevosEn7 = (lista: DiaDeDieta[]) => problemasDeFrecuencia(lista, { incluirBlandos: true });
    expect(huevosEn7(dias)).toEqual([]);
    let cambios = 0;
    let conHuevo = 0;
    for (const d of dias) {
      const m = d.comidas.findIndex((c) => c.momento === 'cena');
      for (let semilla = 1; semilla <= 6; semilla++) {
        const r = sustituirComida(contexto, d, { comida: m, semilla, anteriores: dias.slice(Math.max(0, d.indice - 7), d.indice), entorno: dias });
        if (!r.ok) continue;
        cambios++;
        if (r.dia.comidas[m]!.componentes.some(esHuevo)) conHuevo++;
        expect(huevosEn7(dias.map((x) => (x.indice === d.indice ? r.dia : x))), `día ${d.indice}, semilla ${semilla}`).toEqual([]);
      }
    }
    expect(cambios).toBeGreaterThan(50);
    // La prueba no es vacía: el huevo sigue saliendo cuando cabe.
    expect(conHuevo).toBeGreaterThan(0);
  });

  it('problemasDelCambio señala un día con menos de 400 g de fruta y verdura', () => {
    const d = dias[0]!;
    const sinFruta: DiaDeDieta = { ...d, comidas: d.comidas.map((c) => ({ ...c, componentes: c.componentes.filter((x) => x.papel !== 'fruta') })) };
    expect(problemasDelCambio(d, dias)).toEqual([]);
    expect(problemasDelCambio(sinFruta, dias)).toContain('fruta y verdura por debajo del mínimo');
  });
});

describe('sustituir una comida entera', () => {
  it('da otra comida con las mismas cifras dentro de la tolerancia, en todas las comidas y varias semillas', { timeout: 60_000 }, () => {
    for (const semilla of [1, 2, 3, 4, 5]) {
      const d = dia(contexto, semilla);
      d.comidas.forEach((comida, m) => {
        const r = sustituirComida(contexto, d, { comida: m, semilla: semilla * 31 });
        expect(r.ok, `${comida.momento}`).toBe(true);
        if (!r.ok) return;
        expect(problemasDelDia(contexto, r.dia)).toEqual([]);
        expect(fuera(r.dia.comidas[m]!.totales, intervalosDeComida(comida.totales))).toEqual([]);
        // Las demás comidas no cambian.
        r.dia.comidas.forEach((otra, k) => {
          if (k !== m) expect(otra).toEqual(d.comidas[k]);
        });
        // La proteína principal (o el primer alimento) cambia cuando hay alternativa.
        const antes = comida.componentes.map((x) => x.alimentoId);
        const despues = r.dia.comidas[m]!.componentes.map((x) => x.alimentoId);
        expect(despues).not.toEqual(antes);
      });
    }
  });

  it('misma semilla, misma comida nueva', () => {
    const d = dia(contexto, 6);
    expect(sustituirComida(contexto, d, { comida: 1, semilla: 5 })).toEqual(sustituirComida(contexto, d, { comida: 1, semilla: 5 }));
  });
});

describe('reajustar el día con lo comido de verdad', () => {
  it('si en el desayuno se come un 20 % más de lo previsto, el resto baja y el día sigue dentro', () => {
    const d = dia(contexto, 4);
    const desayuno = d.comidas[0]!;
    const comido = desayuno.componentes.map((c) => ({ alimentoId: c.alimentoId, gramos: Math.round(c.gramos * 1.2) }));
    const r = reajustarDia(contexto, d, { comido: [{ comida: 0, alimentos: comido }] });
    if (!r.ok) throw new Error(r.motivo);
    expect(r.dentroDeTolerancia).toBe(true);
    expect(r.avisos).toEqual([]);
    expect(problemasDelDia(contexto, r.dia)).toEqual([]);
    expect(r.dia.comidas[0]!.componentes.every((c) => c.registrado)).toBe(true);
    const pendientesAntes = d.comidas.slice(1).reduce((s, c) => s + c.totales.kcal, 0);
    const pendientesDespues = r.dia.comidas.slice(1).reduce((s, c) => s + c.totales.kcal, 0);
    expect(pendientesDespues).toBeLessThan(pendientesAntes);
  });

  it('con un exceso enorme, lo pendiente no baja del 60 % y se avisa de que el día queda por encima', () => {
    const d = dia(contexto, 5);
    // 400 g de crema de cacahuete: unas 2400 kcal en la comida.
    const m = d.comidas.findIndex((c) => c.momento === 'comida');
    const r = reajustarDia(contexto, d, { comido: [{ comida: m, alimentos: [{ alimentoId: 'crema-de-cacahuete', gramos: 400 }] }], hechas: [0] });
    if (!r.ok) throw new Error(r.motivo);
    expect(r.dentroDeTolerancia).toBe(false);
    expect(r.avisos).toContain('por-encima-del-objetivo');
    r.dia.comidas.forEach((comida, k) => {
      if (k <= m) return;
      expect(comida.totales.kcal).toBeGreaterThanOrEqual(d.comidas[k]!.totales.kcal * FRACCION_MINIMA_PENDIENTE - 1e-9);
    });
    // El desayuno se marcó como hecho: no cambia.
    expect(r.dia.comidas[0]).toEqual(d.comidas[0]);
  });

  it('si se salta una comida, lo pendiente sube como mucho un 40 %', () => {
    const d = dia(contexto, 8);
    const r = reajustarDia(contexto, d, { comido: [{ comida: 0, alimentos: [] }] });
    if (!r.ok) throw new Error(r.motivo);
    r.dia.comidas.forEach((comida, k) => {
      if (k === 0) return;
      expect(comida.totales.kcal).toBeLessThanOrEqual(d.comidas[k]!.totales.kcal * FRACCION_MAXIMA_PENDIENTE + 1e-9);
      expect(comida.totales.kcal).toBeGreaterThanOrEqual(d.comidas[k]!.totales.kcal * FRACCION_MINIMA_PENDIENTE - 1e-9);
    });
    expect(problemasDelDia(contexto, r.dia)).toEqual([]);
  });

  it('garantías en muchos registros: cantidades dentro de sus límites y comidas pendientes entre el 60 % y el 140 %', { timeout: 60_000 }, () => {
    for (const semilla of [11, 12, 13, 14, 15, 16]) {
      const d = dia(contexto, semilla);
      for (const factor of [0, 0.5, 1.3, 2]) {
        const comido = d.comidas[0]!.componentes.map((c) => ({ alimentoId: c.alimentoId, gramos: Math.max(1, Math.round(c.gramos * factor)) }));
        const r = reajustarDia(contexto, d, { comido: [{ comida: 0, alimentos: factor === 0 ? [] : comido }] });
        if (!r.ok) throw new Error(r.motivo);
        const problemas = problemasDelDia(contexto, r.dia).filter((p) => !p.startsWith('día fuera'));
        expect(problemas).toEqual([]);
        for (let k = 1; k < d.comidas.length; k++) {
          const t = r.dia.comidas[k]!.totales.kcal;
          const plan = d.comidas[k]!.totales.kcal;
          expect(t).toBeGreaterThanOrEqual(plan * FRACCION_MINIMA_PENDIENTE - 1e-9);
          expect(t).toBeLessThanOrEqual(plan * FRACCION_MAXIMA_PENDIENTE + 1e-9);
        }
      }
    }
  });

  it('sin comidas pendientes solo recalcula los totales', () => {
    const d = dia(contexto, 9);
    const r = reajustarDia(contexto, d, { comido: [], hechas: d.comidas.map((_, i) => i) });
    if (!r.ok) throw new Error(r.motivo);
    expect(r.avisos).toEqual(['sin-comidas-pendientes']);
    expect(r.dia).toEqual(d);
    expect(r.dentroDeTolerancia).toBe(true);
  });

  it('rechaza gramos imposibles y alimentos que no existen', () => {
    const d = dia(contexto, 10);
    expect(reajustarDia(contexto, d, { comido: [{ comida: 0, alimentos: [{ alimentoId: 'platano', gramos: -5 }] }] })).toMatchObject({
      ok: false,
      motivo: 'registro-no-valido',
    });
    expect(reajustarDia(contexto, d, { comido: [{ comida: 0, alimentos: [{ alimentoId: 'platano', gramos: Number.NaN }] }] })).toMatchObject({
      ok: false,
      motivo: 'registro-no-valido',
    });
    expect(reajustarDia(contexto, d, { comido: [{ comida: 0, alimentos: [{ alimentoId: 'pizza', gramos: 100 }] }] })).toMatchObject({
      ok: false,
      motivo: 'alimento-desconocido',
    });
    expect(reajustarDia(contexto, d, { comido: [{ comida: 9, alimentos: [] }] })).toMatchObject({ ok: false, motivo: 'posicion-no-valida' });
  });

  it('lo registrado no se sustituye ni deja sustituir su comida', () => {
    const d = dia(contexto, 12);
    const r = reajustarDia(contexto, d, { comido: [{ comida: 0, alimentos: [{ alimentoId: 'platano', gramos: 120 }] }] });
    if (!r.ok) throw new Error(r.motivo);
    expect(sustituirAlimento(contexto, r.dia, { comida: 0, componente: 0, alimentoId: 'manzana-con-piel' })).toMatchObject({
      ok: false,
      motivo: 'posicion-no-valida',
    });
    expect(sustituirComida(contexto, r.dia, { comida: 0, semilla: 1 })).toMatchObject({ ok: false, motivo: 'posicion-no-valida' });
  });
});
