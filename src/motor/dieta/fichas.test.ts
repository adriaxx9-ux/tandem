import { describe, expect, it } from 'vitest';
import datos from '../../datos/alimentos/alimentos.json';
import { crearCatalogo } from '../../datos/alimentos/base';
import { PESO_MAXIMO_FIAMBRE, TODAS_LAS_FICHAS } from './fichas';
import { PLANTILLAS_DEL_DIA, plantillaDelDia } from './plantillas';

const catalogo = crearCatalogo(datos);

describe('fichas del generador', () => {
  it('todas apuntan a alimentos que existen en la base', () => {
    const faltan = TODAS_LAS_FICHAS.filter((f) => catalogo.porId(f.id) === undefined).map((f) => f.id);
    expect(faltan).toEqual([]);
  });

  it('cada rango es coherente: mínimo positivo, máximo mayor y ambos en la rejilla del paso', () => {
    for (const f of TODAS_LAS_FICHAS) {
      expect(f.min, f.id).toBeGreaterThan(0);
      expect(f.max, f.id).toBeGreaterThan(f.min);
      expect(f.paso, f.id).toBeGreaterThan(0);
      expect(((f.max - f.min) / f.paso) % 1, f.id).toBe(0);
    }
  });

  it('no hay dos fichas para el mismo alimento, papel y contexto', () => {
    const claves = TODAS_LAS_FICHAS.flatMap((f) => f.contextos.map((c) => `${f.id}|${f.papel}|${c}`));
    expect(new Set(claves).size).toBe(claves.length);
  });

  it('solo usa alimentos en el estado en que se compran, salvo dos que se compran ya cocidos', () => {
    const cocidosPermitidos = new Set(['huevo-cocido', 'edamame-cocido']);
    for (const f of TODAS_LAS_FICHAS) {
      const estado = catalogo.porId(f.id)!.estado;
      if (cocidosPermitidos.has(f.id)) continue;
      expect(['crudo', 'seco', 'conserva', 'listo', 'ahumado', 'tostado'], f.id).toContain(estado);
    }
  });

  it('las proteínas de plato llevan familia, para la variedad', () => {
    for (const f of TODAS_LAS_FICHAS) {
      if (f.papel === 'proteina') expect(f.grupo, f.id).toBeDefined();
    }
  });

  it('el generador no propone pez espada (D4), aunque se pueda registrar', () => {
    expect(TODAS_LAS_FICHAS.filter((f) => f.id.startsWith('pez-espada'))).toEqual([]);
    expect(catalogo.porId('pez-espada-crudo')).toBeDefined();
  });

  it('fiambres y ahumados pesan como mucho 0,5 al elegir (D5)', () => {
    const fiambres = TODAS_LAS_FICHAS.filter((f) => ['pavo-fiambre', 'jamon-cocido', 'salmon-ahumado'].includes(f.id));
    expect(fiambres).toHaveLength(3);
    for (const f of fiambres) expect(f.peso ?? 1, f.id).toBeLessThanOrEqual(PESO_MAXIMO_FIAMBRE);
    expect(PESO_MAXIMO_FIAMBRE).toBeLessThanOrEqual(0.5);
  });
});

describe('plantillas del día', () => {
  it('hay plantilla de 2 a 6 comidas y los porcentajes suman 100', () => {
    for (let n = 2; n <= 6; n++) {
      const plantilla = plantillaDelDia(n)!;
      expect(plantilla).toHaveLength(n);
      expect(plantilla.reduce((s, c) => s + c.pctKcal, 0)).toBe(100);
    }
  });

  it('fuera de 2 a 6, o con decimales, no hay plantilla', () => {
    expect(plantillaDelDia(1)).toBeUndefined();
    expect(plantillaDelDia(7)).toBeUndefined();
    expect(plantillaDelDia(3.5)).toBeUndefined();
  });

  it('siempre hay comida y cena, y la comida lleva proteína, hidrato, verdura y grasa', () => {
    for (const plantilla of Object.values(PLANTILLAS_DEL_DIA)) {
      const momentos = plantilla.map((c) => c.momento);
      expect(momentos).toContain('comida');
      expect(momentos).toContain('cena');
      const comida = plantilla.find((c) => c.momento === 'comida')!;
      const imprescindibles = comida.variantes[0]!.huecos.filter((h) => !h.opcional).flatMap((h) => h.papeles);
      expect(imprescindibles).toEqual(expect.arrayContaining(['proteina', 'hidrato', 'verdura', 'grasa']));
    }
  });
});
