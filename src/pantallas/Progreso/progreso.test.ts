import { describe, expect, it } from 'vitest';
import type { Perfil } from '../../datos/perfil';
import { PERFIL_DE_PRUEBA } from '../../datos/perfilDePrueba';
import { revisionSemanal, TEXTOS_DE_SEGURIDAD } from '../../motor/progreso';
import type { AvisoDeRevision, Pesaje } from '../../motor/progreso';
import { tendenciaDePeso } from '../../motor/progreso';
import { planDePerfil } from '../Plan/planDePerfil';
import { diaDelPlanDeDieta, diasRegistrados, fechasConSesionPrevista, fechasEntre } from './constancia';
import { posicionDeFecha, posicionDePeso, serieDelGrafico } from './serieDelGrafico';
import { ajusteVigente, entradaBaseDePerfil, planQueRigeDePerfil } from './planQueRigeDePerfil';
import {
  detalleGuardado,
  estadoDeLaRevision,
  frasesDeAvisos,
  perfilAlMantener,
  periodoDeRevision,
  revisionAGuardar,
  ultimaRevisionQueCuenta,
} from './revisionDeLaSemana';

/* Datos inventados: no corresponden a ninguna persona real. */

/** El mismo perfil y los mismos pesajes que la prueba de extremo a extremo (e2e/hoy-progreso.spec.ts). */
const INICIO = '2027-02-01';
const PERFIL: Perfil = { ...PERFIL_DE_PRUEBA, objetivo: { tipo: 'perder-grasa', pesoDeseadoKg: 70, fechaInicio: INICIO } };
const PESAJES_RAPIDOS: Pesaje[] = [
  { fecha: '2027-02-01', pesoKg: 80 },
  { fecha: '2027-02-04', pesoKg: 79.4 },
  { fecha: '2027-02-08', pesoKg: 78.6 },
  { fecha: '2027-02-11', pesoKg: 78 },
  { fecha: '2027-02-15', pesoKg: 77.3 },
  { fecha: '2027-02-18', pesoKg: 76.8 },
  { fecha: '2027-02-22', pesoKg: 76.1 },
];
const HOY = '2027-02-22';

describe('plan que rige a partir del perfil', () => {
  it('sin pesajes ni revisiones, y con el objetivo recién fijado, es el mismo plan que planDePerfil', () => {
    const perfil: Perfil = { ...PERFIL, objetivo: { ...PERFIL.objetivo, fechaInicio: HOY } };
    const { rige, resumen } = planQueRigeDePerfil({ perfil, hoy: HOY, pesajes: [] });
    expect(rige.estado).toBe('vigente');
    expect(resumen).toEqual(planDePerfil(perfil, HOY));
  });

  it('con el plazo del perfil, la entrada lleva el mismo ritmo que usa planDePerfil', () => {
    const perfil: Perfil = { ...PERFIL_DE_PRUEBA, objetivo: { ...PERFIL_DE_PRUEBA.objetivo, fechaInicio: '2026-12-01' } };
    const { resumen } = planQueRigeDePerfil({ perfil, hoy: '2026-12-10', pesajes: [{ fecha: '2026-12-09', pesoKg: 80 }] });
    expect(resumen).toEqual(planDePerfil(perfil, '2026-12-10'));
    expect(entradaBaseDePerfil(perfil, '2026-12-10').ritmoPctSemana).toBeGreaterThan(0);
  });

  it('perdiendo y 28 días sin pesarse, enseña el plan de mantener (P7)', () => {
    const { rige, resumen } = planQueRigeDePerfil({ perfil: PERFIL, hoy: '2027-03-15', pesajes: [] });
    expect(rige.estado).toBe('mantener-hasta-pesarse');
    expect(rige.avisos).toContain('plan-de-mantener-hasta-pesarse');
    expect(resumen.ok && resumen.objetivo).toBe('mantener');
  });

  it('descarta el ajuste de una revisión si el perfil cambió después', () => {
    const leido = { ajuste: { fecha: '2027-02-22', pesoKg: 77 }, respondida: '2027-02-22T09:00:00.000Z' };
    expect(ajusteVigente(leido, '2027-02-20T09:00:00.000Z')).toEqual(leido.ajuste);
    expect(ajusteVigente(leido, '2027-02-23T09:00:00.000Z')).toBeUndefined();
    expect(ajusteVigente(null, undefined)).toBeUndefined();
  });
});

describe('revisión semanal', () => {
  const base = entradaBaseDePerfil(PERFIL, HOY);

  it('los pesajes de la prueba de extremo a extremo dan una propuesta por ritmo excesivo', () => {
    const r = revisionSemanal({ hoy: HOY, base, pesajes: PESAJES_RAPIDOS, inicioDelObjetivo: INICIO });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.revision.motivo).toBe('ritmo-por-encima-del-maximo');
    expect(r.revision.hayCambios).toBe(true);
    expect(r.revision.despues.calorias.kcalObjetivo).toBeGreaterThan(r.revision.antes!.calorias.kcalObjetivo);
    expect(r.avisos.map((a) => a.id)).toContain('ritmo-por-encima-del-maximo');
  });

  it('toca a los 7 días del inicio y no antes', () => {
    const comun = { hayPlan: true, objetivo: PERFIL.objetivo, ultima: undefined, ultimoPesaje: '2027-02-07' };
    expect(estadoDeLaRevision({ ...comun, hoy: '2027-02-07' }).toca).toBe(false);
    expect(estadoDeLaRevision({ ...comun, hoy: '2027-02-08' }).toca).toBe(true);
    expect(estadoDeLaRevision({ ...comun, hoy: '2027-02-08', ultima: '2027-02-05' }).toca).toBe(false);
  });

  it('la última revisión no cuenta si el objetivo se fijó después', () => {
    const revisiones = [
      { experto: 'nuria', tipo: 'semanal', fecha: '2027-02-08' },
      { experto: 'nuria', tipo: 'semanal', fecha: '2027-02-15' },
      { experto: 'tomas', tipo: 'semanal', fecha: '2027-02-20' },
    ];
    expect(ultimaRevisionQueCuenta(revisiones, INICIO)).toBe('2027-02-15');
    expect(ultimaRevisionQueCuenta(revisiones, '2027-02-16')).toBeUndefined();
    expect(ultimaRevisionQueCuenta([], INICIO)).toBeUndefined();
  });

  it('escribe el aviso de ritmo con las cifras en español y las calorías de la propuesta', () => {
    const avisos: AvisoDeRevision[] = [
      { id: 'sin-avance' },
      { id: 'ritmo-por-encima-del-maximo', ritmoPctSemana: 1.537, maximoPctSemana: 1 },
    ];
    const frases = frasesDeAvisos(avisos, 'perder-grasa', 2685);
    expect(frases.map((f) => f.id)).toEqual(['ritmo-por-encima-del-maximo', 'sin-avance']);
    expect(frases[0]!.texto).toBe(
      'Estás perdiendo peso más deprisa de lo que la app admite (1,5 % por semana; el máximo es 1 %). Te proponemos comer más: 2685 kcal al día. No es un fallo tuyo: el cálculo de partida es una estimación.',
    );
    expect(frases[0]!.grave).toBe(true);
    expect(frases[1]).toEqual({ id: 'sin-avance', texto: TEXTOS_DE_SEGURIDAD['sin-avance'].texto, grave: false });
  });

  it('no deja que el ritmo parezca dentro del máximo al redondear', () => {
    const [frase] = frasesDeAvisos([{ id: 'ritmo-por-encima-del-maximo', ritmoPctSemana: 1.04, maximoPctSemana: 1 }], 'perder-grasa', 2400);
    expect(frase!.texto).toContain('(1,04 % por semana; el máximo es 1 %)');
  });

  it('escribe la pérdida acumulada con los meses y su unidad', () => {
    const aviso: AvisoDeRevision = { id: 'perdida-no-buscada-acumulada', pct: 5.6, pesoDeReferenciaKg: 80, desde: '2026-09-01', pesoActualKg: 75.5, dias: 150, meses: 5 };
    const [frase] = frasesDeAvisos([aviso], 'mantener', null);
    expect(frase!.texto).toContain('Has perdido un 6 % de tu peso en 5 meses sin buscarlo.');
    const [unMes] = frasesDeAvisos([{ ...aviso, meses: 1 }], 'mantener', null);
    expect(unMes!.texto).toContain('en 1 mes sin buscarlo');
  });

  it('una propuesta rechazada guarda sus avisos y ningún ajuste (P9)', () => {
    const r = revisionSemanal({ hoy: HOY, base, pesajes: PESAJES_RAPIDOS, inicioDelObjetivo: INICIO });
    const ahora = new Date('2027-02-22T10:00:00Z');
    const rechazada = revisionAGuardar({ resultado: r, respuesta: 'rechazada', objetivo: 'perder-grasa', hoy: HOY, ahora });
    expect(rechazada).toMatchObject({ experto: 'nuria', tipo: 'semanal', desde: '2027-02-16', hasta: HOY, fecha: HOY, estado: 'rechazada' });
    expect(rechazada.ajusteDePlan).toBeUndefined();
    expect(rechazada.avisos).toContain('ritmo-por-encima-del-maximo');
    const aceptada = revisionAGuardar({ resultado: r, respuesta: 'aceptada', objetivo: 'perder-grasa', hoy: HOY, ahora });
    expect(aceptada.ajusteDePlan).toEqual(r.ok ? r.revision.ajuste : undefined);
    // Lo guardado se vuelve a leer igual, para enseñar los avisos tras responder.
    expect(detalleGuardado(JSON.parse(JSON.stringify(rechazada.detalle)))).toEqual(rechazada.detalle);
  });

  it('no se inventa nada de un detalle que no se entiende', () => {
    expect(detalleGuardado(null)).toBeNull();
    expect(detalleGuardado({ version: 2 })).toBeNull();
    const leido = detalleGuardado({
      version: 1,
      objetivo: 'perder-grasa',
      kcalAntes: 2300,
      kcalPropuesta: 'mucho',
      resultado: 'propuesta',
      avisos: [{ id: 'sin-avance' }, { id: 'ritmo-por-encima-del-maximo' }, { id: 'otro' }],
    });
    expect(leido).toEqual({ version: 1, objetivo: 'perder-grasa', kcalAntes: 2300, kcalPropuesta: null, resultado: 'propuesta', avisos: [{ id: 'sin-avance' }] });
  });

  it('el periodo revisado son los siete días que acaban hoy', () => {
    expect(periodoDeRevision('2027-03-01')).toEqual({ desde: '2027-02-23', hasta: '2027-03-01' });
  });

  it('al pasar a mantener, el perfil queda fijado hoy con el peso de la revisión', () => {
    const nuevo = perfilAlMantener(PERFIL, '2027-05-01', 70);
    expect(nuevo?.objetivo).toEqual({ tipo: 'mantener', fechaInicio: '2027-05-01' });
    expect(nuevo?.pesoKg).toBe(70);
    expect(nuevo?.nombre).toBe(PERFIL.nombre);
  });
});

describe('gráfico de peso', () => {
  it('recorta al rango, incluye el objetivo y pone como mucho cuatro marcas', () => {
    const t = tendenciaDePeso(PESAJES_RAPIDOS, HOY);
    if (!t.ok) throw new Error('sin tendencia');
    const serie = serieDelGrafico(t.tendencia, '4-semanas', HOY, 70);
    expect(serie).not.toBeNull();
    expect(serie!.puntos).toHaveLength(PESAJES_RAPIDOS.length);
    expect(serie!.minKg).toBeLessThanOrEqual(70);
    expect(serie!.maxKg).toBeGreaterThanOrEqual(80);
    expect(serie!.marcasKg.length).toBeLessThanOrEqual(4);
    expect(posicionDeFecha(serie!, HOY)).toBe(1);
    expect(posicionDePeso(serie!, serie!.minKg)).toBe(0);
    expect(serieDelGrafico(t.tendencia, '4-semanas', '2027-06-30', null)).toBeNull();
  });

  it('con un solo pesaje deja margen arriba y abajo', () => {
    const t = tendenciaDePeso([{ fecha: HOY, pesoKg: 80 }], HOY);
    if (!t.ok) throw new Error('sin tendencia');
    const serie = serieDelGrafico(t.tendencia, 'todo', HOY, null)!;
    expect(serie.minKg).toBeLessThan(80);
    expect(serie.maxKg).toBeGreaterThan(80);
  });
});

describe('constancia', () => {
  it('prepara un día por fecha, con el plan que lo cubría, el agua y la vida real', () => {
    const objetivo = { kcal: 2300, proteinaG: 160, grasaG: 64, carbohidratosG: 270, kcalMinimo: 1500 };
    const planes = [
      { id: 1, inicio: '2027-01-25', dias: Array.from({ length: 28 }, () => ({ objetivo, comidas: [1, 2, 3] })) },
      { id: 2, inicio: '2027-02-02', dias: Array.from({ length: 28 }, () => ({ objetivo: { ...objetivo, kcal: 2200 }, comidas: [1, 2, 3, 4] })) },
    ];
    expect(diaDelPlanDeDieta(planes, '2027-02-01')?.comidas).toBe(3);
    expect(diaDelPlanDeDieta(planes, '2027-02-03')?.objetivo.kcal).toBe(2200);
    expect(diaDelPlanDeDieta(planes, '2027-01-01')).toBeNull();

    const previstas = fechasConSesionPrevista([
      { fechaLunes: '2027-02-01', sesiones: [{ dia: 'lun', tipo: 'completo' }, { dia: 'mar', tipo: 'descanso' }, { dia: 'mie', fecha: '2027-02-03', tipo: 'cardio' }] },
    ]);
    expect([...previstas].sort()).toEqual(['2027-02-01', '2027-02-03']);

    const dias = diasRegistrados({
      desde: '2027-02-01',
      hasta: '2027-02-04',
      comidas: [{ fecha: '2027-02-01', comida: 0, estado: 'segun-plan', consumido: { kcal: 500, proteinaG: 30, grasaG: 10, carbohidratosG: 60 } }],
      aguaPorDia: new Map([['2027-02-02', 1500]]),
      planesDeDieta: planes,
      sesionesPrevistas: previstas,
      sesionesHechas: new Set(['2027-02-01']),
      vidaReal: [
        { tipo: 'enfermedad', desde: '2027-02-03', hasta: null },
        { tipo: 'dia-saltado', desde: '2027-02-04', hasta: '2027-02-04' },
      ],
      agua: { descanso: 2600, conEntreno: 3100 },
    });
    expect(dias.map((d) => d.fecha)).toEqual(fechasEntre('2027-02-01', '2027-02-04'));
    expect(dias[0]).toMatchObject({ comidasPrevistas: 3, aguaObjetivoMl: 3100, sesion: { prevista: true, hecha: true } });
    expect(dias[0]!.comidas).toHaveLength(1);
    expect(dias[1]).toMatchObject({ aguaMl: 1500, aguaObjetivoMl: 2600, sesion: { prevista: false, hecha: false } });
    expect(dias[2]!.sesion).toEqual({ prevista: true, hecha: false, descansoPor: 'enfermedad' });
    expect(dias[3]!.saltado).toBe(true);
  });
});
