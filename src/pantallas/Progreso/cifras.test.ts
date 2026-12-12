import { describe, expect, it } from 'vitest';
import { fechaCorta, horaDe, kg, leerCifra, litros } from './cifras';

describe('cifras escritas por el usuario', () => {
  it('admite coma o punto decimal y comprueba los límites', () => {
    expect(leerCifra('80,5', 35, 300)).toEqual({ ok: true, valor: 80.5 });
    expect(leerCifra(' 80.5 ', 35, 300)).toEqual({ ok: true, valor: 80.5 });
    expect(leerCifra('80', 35, 300)).toEqual({ ok: true, valor: 80 });
    expect(leerCifra('', 35, 300)).toEqual({ ok: false, motivo: 'vacia' });
    expect(leerCifra('ochenta', 35, 300)).toEqual({ ok: false, motivo: 'no-es-cifra' });
    expect(leerCifra('-80', 35, 300)).toEqual({ ok: false, motivo: 'no-es-cifra' });
    expect(leerCifra('8,0,5', 35, 300)).toEqual({ ok: false, motivo: 'no-es-cifra' });
    expect(leerCifra('30', 35, 300)).toEqual({ ok: false, motivo: 'fuera-de-rango' });
  });

  it('escribe pesos, litros, horas y fechas cortas en español', () => {
    expect(kg(80)).toBe('80,0');
    expect(litros(2600)).toBe('2,6');
    expect(horaDe(new Date(2027, 1, 3, 7, 5))).toBe('07:05');
    expect(fechaCorta('2027-02-03')).toBe('3 feb');
  });
});

describe('fotos', () => {
  it('se reducen al lado máximo sin deformarse y nunca se agrandan', async () => {
    const { medidasReducidas, LADO_MAXIMO_PX } = await import('./imagen');
    expect(medidasReducidas(4032, 3024, LADO_MAXIMO_PX)).toEqual({ ancho: 1600, alto: 1200 });
    expect(medidasReducidas(3024, 4032, LADO_MAXIMO_PX)).toEqual({ ancho: 1200, alto: 1600 });
    expect(medidasReducidas(800, 600, LADO_MAXIMO_PX)).toEqual({ ancho: 800, alto: 600 });
    expect(medidasReducidas(5000, 2, 320)).toEqual({ ancho: 320, alto: 1 });
  });
});
