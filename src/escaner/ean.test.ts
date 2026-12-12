import { describe, expect, it } from 'vitest';
import { digitoDeControl, normalizarCodigo } from './ean';

describe('digitoDeControl', () => {
  it('calcula el dígito GS1 de códigos conocidos', () => {
    expect(digitoDeControl('301762042200')).toBe(3);
    expect(digitoDeControl('841001430768')).toBe(2);
    expect(digitoDeControl('9638507')).toBe(4);
    expect(digitoDeControl('03600029145')).toBe(2);
  });
});

describe('normalizarCodigo', () => {
  it('acepta EAN-13 y EAN-8 correctos', () => {
    expect(normalizarCodigo('3017620422003')).toEqual({ ok: true, codigo: '3017620422003', tipo: 'ean-13' });
    expect(normalizarCodigo('96385074')).toEqual({ ok: true, codigo: '96385074', tipo: 'ean-8' });
  });

  it('convierte un UPC-A de 12 cifras en su EAN-13', () => {
    expect(normalizarCodigo('036000291452')).toEqual({ ok: true, codigo: '0036000291452', tipo: 'ean-13' });
    // El mismo producto leído ya como EAN-13 da el mismo código.
    expect(normalizarCodigo('0036000291452')).toEqual({ ok: true, codigo: '0036000291452', tipo: 'ean-13' });
  });

  it('acepta un GTIN-14', () => {
    expect(normalizarCodigo('10036000291459')).toEqual({ ok: true, codigo: '10036000291459', tipo: 'gtin-14' });
  });

  it('quita espacios y guiones al escribirlo a mano', () => {
    expect(normalizarCodigo(' 3 017620 422003 ')).toMatchObject({ ok: true, codigo: '3017620422003' });
    expect(normalizarCodigo('8410014-307682')).toMatchObject({ ok: true, codigo: '8410014307682' });
  });

  it('rechaza una cifra cambiada o dos cifras bailadas', () => {
    expect(normalizarCodigo('3017620422004')).toEqual({ ok: false, motivo: 'digito-de-control' });
    expect(normalizarCodigo('3017620422030')).toEqual({ ok: false, motivo: 'digito-de-control' });
  });

  it('explica por qué no vale', () => {
    expect(normalizarCodigo('   ')).toEqual({ ok: false, motivo: 'vacio' });
    expect(normalizarCodigo('30176A0422003')).toEqual({ ok: false, motivo: 'no-son-cifras' });
    expect(normalizarCodigo('12345')).toEqual({ ok: false, motivo: 'longitud' });
    expect(normalizarCodigo('301762042200312')).toEqual({ ok: false, motivo: 'longitud' });
    expect(normalizarCodigo('0000000000000')).toEqual({ ok: false, motivo: 'digito-de-control' });
  });
});
