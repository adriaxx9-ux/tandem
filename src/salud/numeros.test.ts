import { describe, expect, it } from 'vitest';
import { deducirSeparadorDecimal, leerNumero } from './numeros';

describe('leerNumero', () => {
  it('lee decimales con coma y con punto', () => {
    expect(leerNumero('72,5')).toBe(72.5);
    expect(leerNumero('72.5')).toBe(72.5);
    expect(leerNumero('58')).toBe(58);
    expect(leerNumero('0,75')).toBe(0.75);
  });

  it('ignora la unidad y los espacios de alrededor', () => {
    expect(leerNumero(' 72,5 kg ')).toBe(72.5);
    expect(leerNumero('58 lpm')).toBe(58);
    expect(leerNumero('412,63 kcal')).toBe(412.63);
  });

  it('entiende los millares cuando hay también decimales', () => {
    expect(leerNumero('1.234,5')).toBe(1234.5);
    expect(leerNumero('1,234.5')).toBe(1234.5);
    expect(leerNumero('12.345.678')).toBe(12345678);
    expect(leerNumero('1 234,5')).toBe(1234.5);
    expect(leerNumero('8 412')).toBe(8412);
  });

  it('resuelve «1.234» con el rango esperado', () => {
    // Sin rango, un solo separador es decimal.
    expect(leerNumero('1.234')).toBe(1.234);
    // Pasos: 8,412 pasos no tiene sentido como decimal si se esperan enteros grandes… pero cabe en el rango.
    expect(leerNumero('8.412', { min: 0, max: 200_000 })).toBe(8.412);
    // Peso: 72.500 como millar se sale; se queda en decimal.
    expect(leerNumero('72.500', { min: 20, max: 400 })).toBe(72.5);
    // Si como decimal se sale del rango y como millar no, es millar.
    expect(leerNumero('1.234', { min: 20, max: 15_000 })).toBe(1234);
    expect(leerNumero('2,150', { min: 20, max: 15_000 })).toBe(2150);
  });

  it('devuelve null si no hay número o está mal formado', () => {
    expect(leerNumero('')).toBeNull();
    expect(leerNumero('sin dato')).toBeNull();
    expect(leerNumero('1.23.4')).toBeNull();
    expect(leerNumero('1,2.3,4')).toBeNull();
  });

  it('conserva el signo para que el rango lo rechace', () => {
    expect(leerNumero('-3')).toBe(-3);
    expect(leerNumero('−3,5')).toBe(-3.5);
  });
});

describe('deducirSeparadorDecimal', () => {
  it('reconoce la coma decimal del español y el punto del inglés', () => {
    expect(deducirSeparadorDecimal(['72,4 kg', '58', '8.412'])).toBe(',');
    expect(deducirSeparadorDecimal(['72.45', '8,412'])).toBe('.');
    expect(deducirSeparadorDecimal(['412,6375'])).toBe(',');
  });

  it('no decide sin pistas o con pistas contradictorias', () => {
    expect(deducirSeparadorDecimal([])).toBeNull();
    expect(deducirSeparadorDecimal(['58', '8.412', '1.234,5'])).toBeNull();
    expect(deducirSeparadorDecimal(['72,4', '72.4'])).toBeNull();
  });
});

describe('leerNumero con el separador decimal conocido', () => {
  it('lee el otro signo como separador de millares', () => {
    expect(leerNumero('8.412', undefined, ',')).toBe(8412);
    expect(leerNumero('8,412', undefined, '.')).toBe(8412);
  });

  it('lee el propio signo como decimal', () => {
    expect(leerNumero('8,412', undefined, ',')).toBe(8.412);
    expect(leerNumero('8.412', undefined, '.')).toBe(8.412);
  });

  it('se corrige con el rango si la lectura preferida es imposible', () => {
    expect(leerNumero('72.500', { min: 20, max: 400 }, ',')).toBe(72.5);
  });

  it('no inventa millares donde no caben', () => {
    expect(leerNumero('72.4', undefined, ',')).toBe(72.4);
    expect(leerNumero('0.412', undefined, ',')).toBe(0.412);
  });
});
