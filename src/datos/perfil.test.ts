import { describe, expect, it } from 'vitest';
import { datosFisicosDe, edadEnFecha, esquemaFecha, esquemaPerfil, type Perfil } from './perfil';
import { PERFIL_DE_PRUEBA } from './perfilDePrueba';

describe('fechas', () => {
  it('acepta fechas reales y rechaza las que no existen', () => {
    expect(esquemaFecha.safeParse('2026-02-28').success).toBe(true);
    expect(esquemaFecha.safeParse('2024-02-29').success).toBe(true);
    expect(esquemaFecha.safeParse('2026-02-30').success).toBe(false);
    expect(esquemaFecha.safeParse('2026-13-01').success).toBe(false);
    expect(esquemaFecha.safeParse('28/02/2026').success).toBe(false);
  });
});

describe('edad', () => {
  it('el día antes del cumpleaños todavía no ha cumplido', () => {
    expect(edadEnFecha('1994-06-15', '2026-06-14')).toBe(31);
  });

  it('el día del cumpleaños ya ha cumplido', () => {
    expect(edadEnFecha('1994-06-15', '2026-06-15')).toBe(32);
  });

  it('a final de año', () => {
    expect(edadEnFecha('1994-06-15', '2026-12-31')).toBe(32);
    expect(edadEnFecha('1994-12-31', '2026-01-01')).toBe(31);
  });
});

describe('esquema del perfil', () => {
  it('acepta un perfil completo', () => {
    expect(esquemaPerfil.safeParse(PERFIL_DE_PRUEBA).success).toBe(true);
  });

  it('acepta un perfil sin los datos opcionales', () => {
    const sinOpcionales: Perfil = { ...PERFIL_DE_PRUEBA, objetivo: { tipo: 'mantener' } };
    expect(esquemaPerfil.safeParse(sinOpcionales).success).toBe(true);
  });

  it('rechaza datos físicos fuera de los límites del motor', () => {
    expect(esquemaPerfil.safeParse({ ...PERFIL_DE_PRUEBA, pesoKg: 20 }).success).toBe(false);
    expect(esquemaPerfil.safeParse({ ...PERFIL_DE_PRUEBA, alturaCm: 260 }).success).toBe(false);
    expect(esquemaPerfil.safeParse({ ...PERFIL_DE_PRUEBA, grasaPct: 80 }).success).toBe(false);
  });

  it('rechaza valores que no están en las listas', () => {
    expect(esquemaPerfil.safeParse({ ...PERFIL_DE_PRUEBA, sexo: 'otro' }).success).toBe(false);
    expect(esquemaPerfil.safeParse({ ...PERFIL_DE_PRUEBA, actividad: 'extremo' }).success).toBe(false);
    const sinDias = { ...PERFIL_DE_PRUEBA, entreno: { ...PERFIL_DE_PRUEBA.entreno, dias: [] } };
    expect(esquemaPerfil.safeParse(sinDias).success).toBe(false);
  });

  it('rechaza un perfil al que le falta un tramo', () => {
    const { comida: _comida, ...sinComida } = PERFIL_DE_PRUEBA;
    expect(esquemaPerfil.safeParse(sinComida).success).toBe(false);
  });
});

describe('datos para el motor', () => {
  it('calcula la edad del día y no inventa el porcentaje de grasa', () => {
    expect(datosFisicosDe(PERFIL_DE_PRUEBA, '2026-11-27')).toEqual({
      sexo: 'hombre',
      edad: 32,
      pesoKg: 80,
      alturaCm: 180,
    });
  });

  it('pasa el porcentaje de grasa cuando existe', () => {
    expect(datosFisicosDe({ ...PERFIL_DE_PRUEBA, grasaPct: 18 }, '2026-11-27').grasaPct).toBe(18);
  });

  it('pasa si la medición de grasa es fiable, y no lo da por hecho si no se ha dicho', () => {
    const sinDecir = datosFisicosDe({ ...PERFIL_DE_PRUEBA, grasaPct: 18 }, '2026-11-27');
    expect(sinDecir.grasaMedidaFiable).toBeUndefined();
    const fiable = datosFisicosDe({ ...PERFIL_DE_PRUEBA, grasaPct: 18, grasaFiable: true }, '2026-11-27');
    expect(fiable.grasaMedidaFiable).toBe(true);
  });
});

describe('preguntas de seguridad', () => {
  it('un perfil sin la respuesta sobre situaciones que requieren un profesional no es válido', () => {
    const { requiereProfesional: _respuesta, ...sinRespuesta } = PERFIL_DE_PRUEBA;
    expect(esquemaPerfil.safeParse(sinRespuesta).success).toBe(false);
  });

  it('un perfil sin la respuesta sobre salud delicada tampoco', () => {
    const { saludDelicada: _respuesta, ...sinRespuesta } = PERFIL_DE_PRUEBA;
    expect(esquemaPerfil.safeParse(sinRespuesta).success).toBe(false);
  });
});
