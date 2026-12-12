import { describe, expect, it } from 'vitest';
import { cambioDeMedidas, LIMITES_DE_MEDIDA_CM, MEDIDAS, validarMedidas, type RegistroDeMedidas } from './medidas';

describe('validación de medidas', () => {
  it('un registro normal no tiene errores', () => {
    expect(validarMedidas({ fecha: '2026-12-01', cintura: 88, cadera: 100, pecho: 102, brazo: 34, muslo: 58 })).toEqual([]);
  });

  it('basta con una medida', () => {
    expect(validarMedidas({ fecha: '2026-12-01', cintura: 88 })).toEqual([]);
  });

  it('sin ninguna medida no vale', () => {
    expect(validarMedidas({ fecha: '2026-12-01' })).toEqual([{ campo: 'fecha', motivo: 'sin-medidas' }]);
  });

  it('marca cada dato fuera de rango', () => {
    expect(validarMedidas({ fecha: '2026-12-01', cintura: 8.8, brazo: 340, muslo: Number.NaN })).toEqual([
      { campo: 'cintura', motivo: 'por-debajo-del-minimo' },
      { campo: 'brazo', motivo: 'por-encima-del-maximo' },
      { campo: 'muslo', motivo: 'no-es-un-numero' },
    ]);
  });

  it('los límites entran en el rango', () => {
    for (const medida of MEDIDAS) {
      const { min, max } = LIMITES_DE_MEDIDA_CM[medida];
      expect(validarMedidas({ fecha: '2026-12-01', [medida]: min })).toEqual([]);
      expect(validarMedidas({ fecha: '2026-12-01', [medida]: max })).toEqual([]);
      expect(validarMedidas({ fecha: '2026-12-01', [medida]: min - 0.1 })).toHaveLength(1);
      expect(validarMedidas({ fecha: '2026-12-01', [medida]: max + 0.1 })).toHaveLength(1);
    }
  });

  it('la fecha tiene que existir', () => {
    expect(validarMedidas({ fecha: '2026-02-30', cintura: 88 })).toEqual([{ campo: 'fecha', motivo: 'fecha-no-valida' }]);
  });
});

describe('cambio de medidas entre dos fechas', () => {
  const registros: RegistroDeMedidas[] = [
    { fecha: '2026-10-01', cintura: 95, cadera: 104 },
    { fecha: '2026-11-01', cintura: 92, brazo: 34 },
    { fecha: '2026-12-01', cintura: 90, cadera: 103.5, brazo: 34.5 },
  ];

  it('de la primera medición del intervalo a la última', () => {
    const r = cambioDeMedidas(registros, '2026-10-01', '2026-12-11');
    if (!r.ok) throw new Error('sin cambios');
    expect(r.cambios.cintura).toEqual({
      inicial: { fecha: '2026-10-01', cm: 95 },
      final: { fecha: '2026-12-01', cm: 90 },
      cambioCm: -5,
      // −5 / 95 × 100 = −5,26 %.
      cambioPct: (-5 / 95) * 100,
      dias: 61,
      dentroDelMargen: false,
    });
    expect(r.cambios.brazo?.cambioCm).toBeCloseTo(0.5, 9);
    expect(r.cambios.brazo?.inicial.fecha).toBe('2026-11-01');
    expect(r.descartados).toEqual([]);
  });

  it('un cambio de hasta 1 cm puede ser solo la cinta', () => {
    const r = cambioDeMedidas(registros, '2026-10-01', '2026-12-11');
    if (!r.ok) throw new Error('sin cambios');
    expect(r.cambios.cadera?.cambioCm).toBeCloseTo(-0.5, 9);
    expect(r.cambios.cadera?.dentroDelMargen).toBe(true);
    expect(r.cambios.brazo?.dentroDelMargen).toBe(true);
  });

  it('las medidas con una sola medición en el intervalo no salen', () => {
    const r = cambioDeMedidas(registros, '2026-10-01', '2026-12-11');
    if (!r.ok) throw new Error('sin cambios');
    expect(Object.keys(r.cambios).sort()).toEqual(['brazo', 'cadera', 'cintura']);
    const corto = cambioDeMedidas(registros, '2026-10-15', '2026-12-11');
    if (!corto.ok) throw new Error('sin cambios');
    expect(Object.keys(corto.cambios).sort()).toEqual(['brazo', 'cintura']);
    expect(corto.cambios.cintura?.cambioCm).toBe(-2);
  });

  it('el intervalo incluye los dos extremos', () => {
    const r = cambioDeMedidas(registros, '2026-11-01', '2026-12-01');
    if (!r.ok) throw new Error('sin cambios');
    expect(r.cambios.cintura?.cambioCm).toBe(-2);
  });

  it('sin dos mediciones de ninguna medida, faltan medidas', () => {
    expect(cambioDeMedidas(registros, '2026-11-15', '2026-12-11')).toEqual({ ok: false, motivo: 'faltan-medidas', descartados: [] });
    expect(cambioDeMedidas([], '2026-10-01', '2026-12-11')).toEqual({ ok: false, motivo: 'faltan-medidas', descartados: [] });
  });

  it('aparta los registros con datos imposibles', () => {
    const errata: RegistroDeMedidas = { fecha: '2026-11-15', cintura: 9.1 };
    const r = cambioDeMedidas([...registros, errata], '2026-10-01', '2026-12-11');
    if (!r.ok) throw new Error('sin cambios');
    expect(r.descartados).toEqual([errata]);
    expect(r.cambios.cintura?.cambioCm).toBe(-5);
  });

  it('da igual el orden; con dos registros el mismo día vale el último', () => {
    const r = cambioDeMedidas(
      [
        { fecha: '2026-12-01', cintura: 91 },
        { fecha: '2026-10-01', cintura: 95 },
        { fecha: '2026-12-01', cintura: 90 },
      ],
      '2026-10-01',
      '2026-12-11',
    );
    if (!r.ok) throw new Error('sin cambios');
    expect(r.cambios.cintura?.final).toEqual({ fecha: '2026-12-01', cm: 90 });
  });

  it('un intervalo al revés no vale', () => {
    expect(cambioDeMedidas(registros, '2026-12-11', '2026-10-01')).toEqual({ ok: false, motivo: 'intervalo-no-valido' });
    expect(() => cambioDeMedidas(registros, 'ayer', '2026-10-01')).toThrow(RangeError);
  });
});
