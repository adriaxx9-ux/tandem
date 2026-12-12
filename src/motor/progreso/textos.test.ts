import { describe, expect, it } from 'vitest';
import referencias from '../../../docs/referencias.md?raw';
import { ORDEN_DE_AVISOS_DE_REVISION, type AvisoDeRevision } from './revision';
import {
  rellenarTexto,
  TEXTOS_DE_SEGURIDAD,
  textoDeAvisoDePesaje,
  textoDeAvisoDeRevision,
  textoDeParada,
  type IdDeTexto,
} from './textos';

/** El apartado 22 de docs/referencias.md: ahí están los textos del revisor. */
const apartado22 = referencias.slice(referencias.indexOf('## 22.'));

describe('textos de seguridad', () => {
  it('los del revisor están tal cual en el apartado 22 de docs/referencias.md', () => {
    expect(apartado22.length).toBeGreaterThan(1000);
    for (const [id, { texto, origen }] of Object.entries(TEXTOS_DE_SEGURIDAD)) {
      if (origen !== 'revisor') continue;
      // «consulta a tu médico» va en minúscula y sin punto dentro de una frase del revisor.
      const enMinuscula = texto.charAt(0).toLowerCase() + texto.slice(1).replace(/\.$/, '');
      const literal = apartado22.includes(`«${texto}»`) || apartado22.includes(`«${enMinuscula}»`);
      expect(literal, id).toBe(true);
    }
  });

  it('cada texto declara exactamente los huecos que tiene', () => {
    for (const [id, { texto, huecos }] of Object.entries(TEXTOS_DE_SEGURIDAD)) {
      const encontrados = [...texto.matchAll(/\{([^}]+)\}/g)].map((m) => m[1]);
      expect(encontrados, id).toEqual([...huecos]);
    }
  });

  it('todo aviso de la revisión, de pesaje y de parada por IMC tiene texto', () => {
    const ejemplos: AvisoDeRevision[] = [
      { id: 'ritmo-por-encima-del-maximo', ritmoPctSemana: 1.2, maximoPctSemana: 1 },
      { id: 'ritmo-rapido-por-confirmar', ritmoPctSemana: 1.2, maximoPctSemana: 1 },
      { id: 'sin-margen-para-aflojar', repetido: false },
      { id: 'sin-avance' },
      { id: 'perdida-no-buscada' },
      { id: 'perdida-no-buscada-acumulada', pct: 6, pesoDeReferenciaKg: 80, desde: '2026-08-14', pesoActualKg: 75.2, dias: 119, meses: 4 },
    ];
    expect(new Set(ejemplos.map((a) => a.id))).toEqual(new Set(ORDEN_DE_AVISOS_DE_REVISION));
    for (const aviso of ejemplos) expect(TEXTOS_DE_SEGURIDAD).toHaveProperty(textoDeAvisoDeRevision(aviso));
    expect(textoDeAvisoDeRevision({ id: 'sin-margen-para-aflojar', repetido: false })).toBe('sin-margen-para-aflojar');
    expect(textoDeAvisoDeRevision({ id: 'sin-margen-para-aflojar', repetido: true })).toBe('sin-margen-para-aflojar-repetido');
    expect(textoDeAvisoDePesaje('falta-pesaje')).toBe('pesaje-semanal');
    expect(textoDeAvisoDePesaje('plan-de-mantener-hasta-pesarse')).toBe('plan-de-mantener-hasta-pesarse');
    expect(textoDeParada('perder-con-peso-bajo')).toBe('parada-imc-18-5');
    expect(textoDeParada('peso-muy-bajo')).toBe('parada-imc-16');
    expect(textoDeParada('requiere-profesional')).toBeNull();
  });

  it('rellena los huecos', () => {
    expect(rellenarTexto('perdida-no-buscada-acumulada', { pct: '6,1', meses: '4 meses' })).toBe(
      'Has perdido un 6,1 % de tu peso en 4 meses sin buscarlo. Conviene que lo consultes con tu médico, sobre todo si no sabes por qué, o si notas cansancio, falta de apetito u otros síntomas.',
    );
    expect(rellenarTexto('hoy-por-encima')).toBe('Hoy vas por encima. Mañana, tu plan de siempre.');
  });

  it('un texto de seguridad nunca sale a medias ni con huecos que no son suyos', () => {
    expect(() => rellenarTexto('ritmo-por-encima-del-maximo', { ritmo: '1,2', máximo: '1' })).toThrow(RangeError);
    expect(() => rellenarTexto('sin-avance', { kcal: '2000' })).toThrow(RangeError);
  });

  it('ningún texto culpa, celebra comer menos ni amenaza con perder la racha (P8)', () => {
    const prohibidas = [/te has pasado/i, /vas a perder/i, /enhorabuena/i, /bien hecho/i, /quemar/i];
    for (const [id, { texto }] of Object.entries(TEXTOS_DE_SEGURIDAD) as [IdDeTexto, { texto: string }][]) {
      for (const p of prohibidas) expect(p.test(texto), `${id}: ${p}`).toBe(false);
    }
  });
});
