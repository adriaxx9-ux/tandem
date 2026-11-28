import { describe, expect, it } from 'vitest';
import { esquemaPerfil } from '../../datos/perfil';
import { PERFIL_DE_PRUEBA } from '../../datos/perfilDePrueba';
import { sumarDias } from '../../ui/fecha';
import { planDePerfil } from '../Plan/planDePerfil';
import {
  PREGUNTAS,
  estaCompleta,
  preguntaDe,
  preguntasVisibles,
  primeraIncompleta,
  referenciaDelPesoDeseado,
} from './preguntas';
import { ESQUEMAS, leerRespuestas, perfilDeRespuestas, respuestasDePerfil } from './respuestas';

const HOY = '2026-11-27';
const RESPUESTAS = respuestasDePerfil(PERFIL_DE_PRUEBA);

describe('respuestas del cuestionario', () => {
  it('hay una pregunta por cada campo del perfil que se pregunta', () => {
    const preguntados = PREGUNTAS.map((pregunta) => pregunta.campo).sort();
    expect(preguntados).toEqual(Object.keys(ESQUEMAS).sort());
  });

  it('un perfil pasa a respuestas y vuelve a ser el mismo perfil', () => {
    expect(esquemaPerfil.parse(perfilDeRespuestas(RESPUESTAS))).toEqual(PERFIL_DE_PRUEBA);
  });

  it('con «mantener» no se guardan ni el peso deseado ni la fecha', () => {
    const perfil = esquemaPerfil.parse(perfilDeRespuestas({ ...RESPUESTAS, objetivoTipo: 'mantener' }));
    expect(perfil.objetivo).toEqual({ tipo: 'mantener' });
  });

  it('sin porcentaje de grasa no se guarda cómo se midió', () => {
    const perfil = esquemaPerfil.parse(perfilDeRespuestas({ ...RESPUESTAS, grasaFiable: true }));
    expect(perfil.grasaFiable).toBeUndefined();
  });

  it('al recuperar un borrador descarta lo que no vale y conserva lo demás', () => {
    const recuperadas = leerRespuestas({ ...RESPUESTAS, nombre: '   ', pesoKg: 5, sexo: 'otro', dias: [], inventado: 1 });
    expect(recuperadas.nombre).toBeUndefined();
    expect(recuperadas.pesoKg).toBeUndefined();
    expect(recuperadas.sexo).toBeUndefined();
    expect(recuperadas.dias).toBeUndefined();
    expect(recuperadas.alturaCm).toBe(PERFIL_DE_PRUEBA.alturaCm);
    expect(recuperadas.requiereProfesional).toBe(false);
    expect(leerRespuestas(null)).toEqual({});
  });
});

describe('preguntas del cuestionario', () => {
  it('con «mantener» no se preguntan el peso deseado ni la fecha', () => {
    const campos = preguntasVisibles({ objetivoTipo: 'mantener' }).map((pregunta) => pregunta.campo);
    expect(campos).not.toContain('pesoDeseadoKg');
    expect(campos).not.toContain('fechaLimite');
  });

  it('solo pregunta cómo se midió la grasa si se ha indicado un porcentaje', () => {
    const campos = (grasaPct?: number) =>
      preguntasVisibles(grasaPct === undefined ? {} : { grasaPct }).map((pregunta) => pregunta.campo);
    expect(campos()).not.toContain('grasaFiable');
    expect(campos(18)).toContain('grasaFiable');
  });

  it('el perfil de prueba tiene el cuestionario completo', () => {
    expect(primeraIncompleta(RESPUESTAS, HOY)).toBeNull();
  });

  it('no deja continuar con un plazo no saludable y sí con el plazo seguro del motor', () => {
    const plazo = preguntaDe('fechaLimite');
    const referencia = referenciaDelPesoDeseado(RESPUESTAS, HOY);
    expect(referencia).not.toBeNull();
    const semanasMinimas = referencia?.semanasMinimas ?? 0;

    const corto = { ...RESPUESTAS, fechaLimite: sumarDias(HOY, 7) };
    const seguro = { ...RESPUESTAS, fechaLimite: sumarDias(HOY, semanasMinimas * 7) };
    expect(estaCompleta(plazo, corto, HOY)).toBe(false);
    expect(estaCompleta(plazo, seguro, HOY)).toBe(true);
  });

  it('no acepta un peso deseado bajo para la altura', () => {
    const peso = preguntaDe('pesoDeseadoKg');
    expect(estaCompleta(peso, { ...RESPUESTAS, pesoDeseadoKg: 50 }, HOY)).toBe(false);
    expect(estaCompleta(peso, RESPUESTAS, HOY)).toBe(true);
  });

  it('no admite una fecha de nacimiento fuera de las edades del motor', () => {
    const nacimiento = preguntaDe('fechaNacimiento');
    expect(estaCompleta(nacimiento, { fechaNacimiento: '2015-01-01' }, HOY)).toBe(false);
    expect(estaCompleta(nacimiento, { fechaNacimiento: '1994-06-15' }, HOY)).toBe(true);
  });
});

describe('plan del perfil', () => {
  it('pide al motor el plan del perfil de prueba', () => {
    const resultado = planDePerfil(PERFIL_DE_PRUEBA, HOY);
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(resultado.objetivo).toBe('perder-grasa');
    expect(resultado.plan.calorias.kcalObjetivo).toBeGreaterThan(0);
    expect(resultado.aguaConEntrenoMl).toBeGreaterThan(resultado.plan.aguaMl);
  });

  it('no da cifras si la dieta debe pautarla un profesional', () => {
    expect(planDePerfil({ ...PERFIL_DE_PRUEBA, requiereProfesional: true }, HOY)).toEqual({
      ok: false,
      motivo: 'requiere-profesional',
    });
  });

  it('con la fecha límite ya pasada usa el ritmo recomendado en vez de fallar', () => {
    const resultado = planDePerfil(PERFIL_DE_PRUEBA, '2028-01-01');
    expect(resultado.ok).toBe(true);
  });
});
