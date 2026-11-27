import { describe, expect, it } from 'vitest';
import { exigirDatosValidos, validarDatosFisicos } from './validacion';

const valido = { sexo: 'mujer', edad: 34, pesoKg: 62, alturaCm: 166 } as const;

describe('validación de datos físicos', () => {
  it('unos datos normales no dan errores', () => {
    expect(validarDatosFisicos(valido)).toEqual([]);
    expect(validarDatosFisicos({ ...valido, grasaPct: 24 })).toEqual([]);
  });

  it('los extremos del rango se aceptan', () => {
    expect(validarDatosFisicos({ sexo: 'hombre', edad: 18, pesoKg: 35, alturaCm: 120, grasaPct: 3 })).toEqual([]);
    expect(validarDatosFisicos({ sexo: 'hombre', edad: 90, pesoKg: 300, alturaCm: 230, grasaPct: 60 })).toEqual([]);
  });

  it('menores de 18 años: fuera de rango', () => {
    expect(validarDatosFisicos({ ...valido, edad: 17 })).toEqual([{ campo: 'edad', motivo: 'por-debajo-del-minimo' }]);
  });

  it('señala cada dato imposible con su motivo', () => {
    const errores = validarDatosFisicos({ sexo: 'hombre', edad: 30, pesoKg: Number.NaN, alturaCm: 260, grasaPct: 70 });
    expect(errores).toEqual([
      { campo: 'pesoKg', motivo: 'no-es-un-numero' },
      { campo: 'alturaCm', motivo: 'por-encima-del-maximo' },
      { campo: 'grasaPct', motivo: 'por-encima-del-maximo' },
    ]);
  });

  it('exigir datos válidos corta con el primer error', () => {
    expect(() => exigirDatosValidos(valido)).not.toThrow();
    expect(() => exigirDatosValidos({ ...valido, pesoKg: 20 })).toThrow(/pesoKg/);
  });
});
