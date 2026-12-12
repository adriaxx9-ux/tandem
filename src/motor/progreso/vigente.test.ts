import { describe, expect, it } from 'vitest';
import { calcularPlanBase, type EntradaDePlan } from '../plan';
import { sumarDias } from './fechas';
import type { Pesaje } from './peso';
import { entradaVigente, type AjusteDeRevision } from './revision';
import { entradaDeMantener } from './salvaguardas';
import { planQueRige } from './vigente';

const HOY = '2026-12-11';
const hace = (dias: number): string => sumarDias(HOY, -dias);

const base: EntradaDePlan = {
  fisicos: { sexo: 'hombre', edad: 30, pesoKg: 80, alturaCm: 180 },
  actividad: 'moderado',
  objetivo: 'perder-grasa',
  saludDelicada: false,
  requiereProfesional: false,
};
const mujer: EntradaDePlan = { ...base, fisicos: { sexo: 'mujer', edad: 30, pesoKg: 52, alturaCm: 165 } };

describe('el plan que rige', () => {
  it('lo normal: el del perfil con la última revisión aceptada', () => {
    const ajuste: AjusteDeRevision = { fecha: hace(3), pesoKg: 78, ritmoPctSemana: 0.3, ritmoDesde: hace(3) };
    const r = planQueRige({ hoy: HOY, base, ajuste, pesajes: [{ fecha: hace(2), pesoKg: 78 }], inicioDelObjetivo: hace(40) });
    expect(r.estado).toBe('vigente');
    expect(r.entrada).toEqual(entradaVigente(base, ajuste));
    expect(r.plan).toEqual(calcularPlanBase(entradaVigente(base, ajuste)));
    expect(r.avisos).toEqual([]);
    expect(r.parada).toBeNull();
  });

  it('perdiendo, a los 14 días sin pesaje: el mismo plan con aviso fijo (P7)', () => {
    const r = planQueRige({ hoy: HOY, base, pesajes: [{ fecha: hace(20), pesoKg: 79 }], inicioDelObjetivo: hace(40) });
    expect(r.estado).toBe('vigente');
    expect(r.entrada).toBe(base);
    expect(r.avisos).toEqual(['falta-pesaje']);
    expect(r.pesaje).toEqual({ diasSinPesaje: 20, aviso: 'falta-pesaje' });
  });

  it('perdiendo, a los 28 días sin pesaje: el plan de mantener hasta que haya un pesaje (P7)', () => {
    const ajuste: AjusteDeRevision = { fecha: hace(35), pesoKg: 78 };
    const r = planQueRige({ hoy: HOY, base, ajuste, pesajes: [{ fecha: hace(30), pesoKg: 78 }], inicioDelObjetivo: hace(60) });
    expect(r.estado).toBe('mantener-hasta-pesarse');
    expect(r.entrada).toEqual(entradaDeMantener(entradaVigente(base, ajuste)));
    expect(r.plan).toEqual(calcularPlanBase(r.entrada));
    expect(r.plan.ok && r.plan.plan.calorias.ajusteDiarioKcal).toBe(0);
    expect(r.avisos).toEqual(['plan-de-mantener-hasta-pesarse']);
    // En cuanto hay un pesaje, vuelve el plan de pérdida.
    const conPesaje = planQueRige({ hoy: HOY, base, ajuste, pesajes: [{ fecha: hace(30), pesoKg: 78 }, { fecha: HOY, pesoKg: 77.6 }], inicioDelObjetivo: hace(60) });
    expect(conPesaje.estado).toBe('vigente');
  });

  it('sin pesajes ni fecha de inicio, el de mantener; con el cuestionario reciente, el de siempre', () => {
    expect(planQueRige({ hoy: HOY, base, pesajes: [] }).estado).toBe('mantener-hasta-pesarse');
    expect(planQueRige({ hoy: HOY, base, pesajes: [], inicioDelObjetivo: hace(3) }).estado).toBe('vigente');
  });

  it('al mantener, no pesarse no cambia el plan', () => {
    const mantener: EntradaDePlan = { ...base, objetivo: 'mantener' };
    const r = planQueRige({ hoy: HOY, base: mantener, pesajes: [{ fecha: hace(90), pesoKg: 80 }] });
    expect(r.estado).toBe('vigente');
    expect(r.avisos).toEqual([]);
  });

  it('tras una parada por IMC perdiendo, el de mantener aunque el peso vuelva a subir (P6)', () => {
    const pesajes: Pesaje[] = [
      { fecha: hace(28), pesoKg: 52 },
      { fecha: hace(21), pesoKg: 51.5 },
      { fecha: hace(14), pesoKg: 50.2 },
      { fecha: hace(7), pesoKg: 51 },
      { fecha: hace(0), pesoKg: 51.2 },
    ];
    const r = planQueRige({ hoy: HOY, base: mujer, pesajes, inicioDelObjetivo: hace(30) });
    expect(r.estado).toBe('mantener-tras-parada');
    expect(r.parada).toEqual({ fecha: hace(14), motivo: 'perder-con-peso-bajo', pesoKg: 50.2 });
    expect(r.entrada.objetivo).toBe('mantener');
    // Con la tendencia de hoy (50,825 kg), redondeada.
    expect(r.entrada.fisicos.pesoKg).toBe(50.8);
    expect(r.avisos).toEqual(['parada-por-imc']);
    // Tras repetir el cuestionario, vuelve a haber plan de pérdida.
    expect(planQueRige({ hoy: HOY, base: mujer, pesajes, inicioDelObjetivo: hace(5) }).estado).toBe('vigente');
  });

  it('la parada salta con el pesaje, sin esperar a la revisión semanal (P1)', () => {
    const r = planQueRige({ hoy: HOY, base: mujer, pesajes: [{ fecha: hace(1), pesoKg: 50.1 }], inicioDelObjetivo: hace(20) });
    expect(r.estado).toBe('mantener-tras-parada');
  });

  it('con IMC por debajo de 16 no hay plan, con cualquier objetivo', () => {
    const pesajes = [{ fecha: hace(1), pesoKg: 43 }];
    for (const objetivo of ['perder-grasa', 'mantener', 'ganar-musculo'] as const) {
      const r = planQueRige({ hoy: HOY, base: { ...mujer, objetivo }, pesajes, inicioDelObjetivo: hace(20) });
      expect(r.estado).toBe('sin-plan');
      expect(r.plan).toEqual({ ok: false, motivo: 'peso-muy-bajo' });
    }
  });

  it('si el plan del perfil no se puede calcular, no se sustituye por el de mantener', () => {
    const profesional = planQueRige({ hoy: HOY, base: { ...base, requiereProfesional: true }, pesajes: [] });
    expect(profesional.estado).toBe('sin-plan');
    expect(profesional.plan).toEqual({ ok: false, motivo: 'requiere-profesional' });
    const deseadoBajo = planQueRige({ hoy: HOY, base: { ...mujer, pesoDeseadoKg: 48 }, pesajes: [{ fecha: hace(40), pesoKg: 52 }] });
    expect(deseadoBajo.estado).toBe('sin-plan');
    expect(deseadoBajo.plan).toEqual({ ok: false, motivo: 'peso-deseado-bajo' });
  });

  it('la fecha de hoy tiene que existir', () => {
    expect(() => planQueRige({ hoy: 'mañana', base, pesajes: [] })).toThrow(RangeError);
  });
});
