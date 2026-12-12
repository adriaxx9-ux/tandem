import { describe, expect, it } from 'vitest';
import { TEXTOS_DE_SEGURIDAD } from '../../motor/progreso';
import type { ResumenDeHoy } from '../../motor/progreso';
import { copiaPospuesta, notasDeHoy, primerDato, textoDelPesaje, tituloDelPlan } from './hoy';
import { textoDeAgua, textoDeQuedan } from './textosDelDia';

const SIN_AVISOS: Pick<ResumenDeHoy, 'avisos' | 'revision' | 'copia'> = {
  avisos: [],
  revision: { toca: false, diasDesdeLaUltima: 2, faltaPesaje: false },
  copia: { toca: false, diasDesdeLaUltima: 3 },
};

describe('Hoy', () => {
  it('el encabezado del plan dice cuál rige', () => {
    expect(tituloDelPlan({ estado: 'vigente' }, false)).toBe('Tu plan de partida');
    expect(tituloDelPlan({ estado: 'vigente' }, true)).toBe('Tu plan actual');
    expect(tituloDelPlan({ estado: 'mantener-hasta-pesarse' }, false)).toBe('Tu plan para mantenerte');
    expect(tituloDelPlan({ estado: 'mantener-tras-parada' }, true)).toBe('Tu plan para mantenerte');
    expect(tituloDelPlan({ estado: 'sin-plan' }, false)).toBeNull();
  });

  it('los avisos de pesaje son los textos del motor, sin cambiar una coma (P7)', () => {
    expect(textoDelPesaje('falta-pesaje')).toBe(TEXTOS_DE_SEGURIDAD['pesaje-semanal'].texto);
    expect(textoDelPesaje('plan-de-mantener-hasta-pesarse')).toBe(TEXTOS_DE_SEGURIDAD['plan-de-mantener-hasta-pesarse'].texto);
    expect(textoDelPesaje(null)).toBeNull();
    expect(textoDelPesaje('plan-de-mantener-hasta-pesarse', false)).toBe(TEXTOS_DE_SEGURIDAD['plan-de-mantener-sin-pesajes'].texto);
    expect(textoDelPesaje('falta-pesaje', false)).toBe(TEXTOS_DE_SEGURIDAD['pesaje-semanal'].texto);
  });

  it('tras una parada por IMC avisa de que no se vuelve a planificar una pérdida (P6)', () => {
    const [nota] = notasDeHoy({ estado: 'mantener-tras-parada' }, SIN_AVISOS);
    expect(nota).toMatchObject({ id: 'parada', variante: 'seguridad', accion: 'repetir' });
    expect(nota!.textos).toEqual([TEXTOS_DE_SEGURIDAD['parada-imc-18-5'].texto, TEXTOS_DE_SEGURIDAD['parada-sin-volver-a-perder'].texto]);
  });

  it('recuerda la revisión y la copia, en ese orden', () => {
    const notas = notasDeHoy(
      { estado: 'vigente' },
      { avisos: ['toca-revision', 'toca-copia'], revision: { toca: true, diasDesdeLaUltima: 8, faltaPesaje: true }, copia: { toca: true, diasDesdeLaUltima: 20 } },
    );
    expect(notas.map((n) => n.id)).toEqual(['revision', 'copia']);
    expect(notas[0]!.textos[0]).toContain('antes registra tu peso');
    expect(notas[1]!.titulo).toBe('Toca guardar una copia');
    expect(notas[1]!.textos[0]).toContain('Hace 20 días de la última.');
    const [nunca] = notasDeHoy({ estado: 'vigente' }, { ...SIN_AVISOS, avisos: ['toca-copia'], copia: { toca: true, diasDesdeLaUltima: null } });
    expect(nunca!.titulo).toBe('Aún no tienes copia de seguridad');
    expect(notasDeHoy({ estado: 'vigente' }, SIN_AVISOS)).toEqual([]);
  });

  it('«Recordar mañana» calla el recordatorio de la copia solo hasta el día siguiente', () => {
    expect(copiaPospuesta('2027-02-02', '2027-02-01')).toBe(true);
    expect(copiaPospuesta('2027-02-02', '2027-02-02')).toBe(false);
    expect(copiaPospuesta(undefined, '2027-02-01')).toBe(false);
    expect(copiaPospuesta('mañana', '2027-02-01')).toBe(false);
  });

  it('el primer dato es la fecha más antigua que se conoce', () => {
    expect(primerDato(['2027-02-10', undefined, '2027-01-05'])).toBe('2027-01-05');
    expect(primerDato([undefined])).toBeUndefined();
  });

  it('nunca dice «te has pasado»: lo que queda o el agua, en español', () => {
    expect(textoDeQuedan(1234.4, false)).toBe('Te quedan 1234 kcal hoy.');
    expect(textoDeQuedan(800, true)).toBe('Te quedan ≈ 800 kcal hoy.');
    expect(textoDeAgua(600, 2600)).toBe('Agua: te faltan 0,6 L de 2,6 L.');
    expect(textoDeAgua(0, 2600)).toBe('Agua del día cumplida.');
  });
});
