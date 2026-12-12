import { describe, expect, it } from 'vitest';
import { enlaceDelAtajo, prepararEnvioASalud } from './escritura';
import { ATAJO_DE_ESCRITURA, ATAJO_DE_LECTURA } from './formato';

describe('prepararEnvioASalud', () => {
  it('compone un JSON de una línea con las claves que el atajo espera', () => {
    const resultado = prepararEnvioASalud({ pesoKg: 72.4, aguaMl: 500, entreno: { minutos: 48, kcal: 310 } });
    expect(resultado).toEqual({
      ok: true,
      texto: '{"tandem":1,"peso":72.4,"agua":500,"entreno":48,"kcal":310}',
      campos: ['peso', 'agua', 'entreno', 'kcal'],
    });
  });

  it('solo incluye lo que hay que guardar', () => {
    expect(prepararEnvioASalud({ aguaMl: 250 })).toEqual({ ok: true, texto: '{"tandem":1,"agua":250}', campos: ['agua'] });
    expect(prepararEnvioASalud({ entreno: { minutos: 30 } })).toMatchObject({ texto: '{"tandem":1,"entreno":30}' });
  });

  it('escribe los decimales con punto y redondea', () => {
    const resultado = prepararEnvioASalud({ pesoKg: 72.456, aguaMl: 249.6, entreno: { minutos: 47.5 } });
    expect(resultado.ok && JSON.parse(resultado.texto)).toEqual({ tandem: 1, peso: 72.46, agua: 250, entreno: 48 });
    expect(resultado.ok && resultado.texto).not.toContain(',4');
  });

  it('no compone nada sin datos', () => {
    expect(prepararEnvioASalud({})).toEqual({ ok: false, motivo: 'vacio' });
  });

  it('rechaza datos imposibles y dice cuáles', () => {
    expect(prepararEnvioASalud({ pesoKg: 7240, aguaMl: 0, entreno: { minutos: 48, kcal: Number.NaN } })).toEqual({
      ok: false,
      motivo: 'datos-no-validos',
      campos: ['peso', 'agua', 'kcal'],
    });
    expect(prepararEnvioASalud({ entreno: { minutos: -5 } })).toMatchObject({ ok: false, campos: ['entreno'] });
  });
});

describe('enlaceDelAtajo', () => {
  it('sigue el formato de Apple para ejecutar un atajo con texto', () => {
    expect(enlaceDelAtajo(ATAJO_DE_ESCRITURA, '{"tandem":1,"agua":250}')).toBe(
      'shortcuts://run-shortcut?name=Tandem%20guardar%20en%20Salud&input=text&text=%7B%22tandem%22%3A1%2C%22agua%22%3A250%7D',
    );
  });

  it('sin texto solo ejecuta el atajo', () => {
    expect(enlaceDelAtajo(ATAJO_DE_LECTURA)).toBe('shortcuts://run-shortcut?name=Tandem%20leer%20Salud');
  });

  it('codifica tildes y símbolos del nombre', () => {
    expect(enlaceDelAtajo('Tándem & Salud')).toBe('shortcuts://run-shortcut?name=T%C3%A1ndem%20%26%20Salud');
  });
});
