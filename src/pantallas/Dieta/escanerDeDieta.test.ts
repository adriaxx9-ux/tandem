import { describe, expect, it } from 'vitest';
import { esquemaAlimentoPropio } from '../../datos/dieta/esquemas';
// En las pruebas sí se usa el escáner entero; la pantalla solo importa sus tipos.
import { convertirProducto } from '../../escaner/conversion';
import { CEREALES, CHOCOLATINA, FICHA_VACIA, NAPOLITANAS, NUTELLA, REFRESCO } from '../../escaner/respuestasDeEjemplo';
import type { ProductoEscaneado } from '../../escaner/tipos';
import { alergenosAGuardar, alergiasDelProducto, alimentoPropioDelEscaneado, leerCifraDeEtiqueta, leerEtiqueta } from './escanerDeDieta';

const HOY = '2026-12-12';

function completo(json: string): Extract<ProductoEscaneado, { estado: 'completo' }> {
  const p = convertirProducto(JSON.parse(json));
  if (p.estado !== 'completo') throw new Error(`Se esperaba un producto completo: ${p.estado}`);
  return p;
}

describe('alergias del perfil frente a un producto escaneado', () => {
  it('avisa si declara un alérgeno del perfil, también como trazas', () => {
    const cereales = completo(CEREALES);
    expect(alergiasDelProducto(['frutos-secos'], { nombre: cereales.alimento.nombre, alergenos: cereales.alergenos })).toEqual({
      estado: 'choca',
      alergias: ['frutos-secos'],
    });
    // La leche solo va en trazas («puede contener»): también avisa.
    expect(alergiasDelProducto(['leche'], { alergenos: cereales.alergenos })).toEqual({ estado: 'choca', alergias: ['leche'] });
    // Escrita a mano, como en el cuestionario.
    expect(alergiasDelProducto(['lactosa', 'cacahuetes'], { alergenos: completo(CHOCOLATINA).alergenos })).toEqual({
      estado: 'choca',
      alergias: ['lactosa', 'cacahuetes'],
    });
  });

  it('si declara sus alérgenos y ninguno coincide, no avisa', () => {
    expect(alergiasDelProducto(['huevo'], { alergenos: completo(NAPOLITANAS).alergenos })).toEqual({ estado: 'sin-choque' });
  });

  it('si no declara ninguno o no hay datos, no se puede asegurar nada', () => {
    const refresco = completo(REFRESCO);
    expect(refresco.alergenos.estado).not.toBe('declarados');
    expect(alergiasDelProducto(['huevo'], { alergenos: refresco.alergenos })).toEqual({ estado: 'sin-saber' });
    const vacia = convertirProducto(JSON.parse(FICHA_VACIA));
    if (vacia.estado !== 'incompleto') throw new Error('Se esperaba incompleto');
    expect(alergiasDelProducto(['huevo'], { alergenos: vacia.alergenos })).toEqual({ estado: 'sin-saber' });
  });

  it('sin alergias en el perfil, no hay nada que decir', () => {
    expect(alergiasDelProducto([], { alergenos: completo(CEREALES).alergenos })).toEqual({ estado: 'sin-alergias' });
  });
});

describe('guardar el producto como alimento propio', () => {
  it('un producto completo de Open Food Facts cumple el esquema de la capa de datos', () => {
    for (const json of [NUTELLA, CEREALES, REFRESCO, CHOCOLATINA, NAPOLITANAS]) {
      const alimento = alimentoPropioDelEscaneado(completo(json).alimento, HOY);
      const valido = esquemaAlimentoPropio.safeParse(alimento);
      expect(valido.success, valido.success ? '' : valido.error.message).toBe(true);
      expect(alimento.obtenido).toBe(HOY);
    }
  });

  it('los alérgenos que se guardan: los declarados, ninguno si no declara, sin el campo si no se sabe', () => {
    expect(alergenosAGuardar(completo(CEREALES).alergenos)).toEqual(expect.arrayContaining(['gluten', 'frutos-secos', 'leche']));
    expect(alergenosAGuardar(undefined)).toBeUndefined();
    expect(alergenosAGuardar({ estado: 'sin-datos', contiene: [], trazas: [], otros: [] })).toBeUndefined();
    expect(alergenosAGuardar({ estado: 'ninguno-declarado', contiene: [], trazas: [], otros: [] })).toEqual([]);
  });
});


describe('añadir a mano con la etiqueta', () => {
  const etiqueta = { nombre: 'Pan de la panadería', kcal: '250', proteina: '8,5', grasa: '1,2', carbohidratos: '50' };

  it('con todo bien, da un alimento propio válido escrito por el usuario', () => {
    const r = leerEtiqueta(etiqueta, { hoy: HOY, codigoDeBarras: '8480000109064' });
    if (!r.ok) throw new Error(JSON.stringify(r.errores));
    expect(r.alimento).toMatchObject({ origen: 'usuario', codigoDeBarras: '8480000109064', por100g: { kcal: 250, proteinaG: 8.5, grasaG: 1.2, carbohidratosG: 50 } });
    expect(esquemaAlimentoPropio.safeParse(r.alimento).success).toBe(true);
    // Sin datos de alérgenos, el campo no va (no se sabe).
    expect('alergenos' in r.alimento).toBe(false);
  });

  it('señala cada dato que falta o no puede ser', () => {
    const r = leerEtiqueta({ nombre: ' ', kcal: '1000', proteina: 'mucha', grasa: '', carbohidratos: '20' }, { hoy: HOY });
    expect(r).toEqual({ ok: false, errores: { nombre: 'vacio', kcal: 'fuera-de-rango', proteina: 'no-es-cifra', grasa: 'vacio' } });
  });

  it('los macros no pueden sumar más de 101 g por 100 g', () => {
    expect(leerEtiqueta({ ...etiqueta, proteina: '40', grasa: '40', carbohidratos: '40' }, { hoy: HOY })).toEqual({ ok: false, errores: { carbohidratos: 'macros-de-mas' } });
  });

  it('una cifra de la etiqueta puede ser 0', () => {
    expect(leerCifraDeEtiqueta('0', 100)).toEqual({ ok: true, valor: 0 });
    expect(leerCifraDeEtiqueta('0,5', 100)).toEqual({ ok: true, valor: 0.5 });
    expect(leerCifraDeEtiqueta('100,1', 100)).toEqual({ ok: false, motivo: 'fuera-de-rango' });
  });
});
