import { describe, expect, it } from 'vitest';
import * as datos from '../../datos/ejercicios/tipos';
import { interpretarMaterial, redondearAbajo, siguientePeso } from './material';
import { DIAS, MATERIALES, MUSCULOS, NIVELES, PATRONES } from './tipos';
import { DIAS as DIAS_DEL_PERFIL } from '../../datos/perfil';

describe('listas del motor y de la base', () => {
  it('son idénticas (el motor no importa la capa de datos)', () => {
    expect(MUSCULOS).toEqual(datos.MUSCULOS);
    expect(MATERIALES).toEqual(datos.MATERIALES);
    expect(NIVELES).toEqual(datos.NIVELES);
    expect(PATRONES).toEqual(datos.PATRONES);
    expect(DIAS).toEqual(DIAS_DEL_PERFIL);
  });
});

describe('interpretar el material', () => {
  it('reconoce las sugerencias del cuestionario', () => {
    const r = interpretarMaterial('casa', ['Mancuernas', 'Barra y discos', 'Banco', 'Máquinas', 'Poleas', 'Bandas elásticas', 'Barra de dominadas', 'Pesa rusa', 'Esterilla']);
    expect(r.sinReconocer).toEqual([]);
    expect(r.disponible).toEqual(
      expect.arrayContaining(['peso-corporal', 'mancuernas', 'barra', 'discos', 'banco', 'maquina', 'polea', 'bandas', 'barra-dominadas', 'kettlebell']),
    );
  });

  it('"barra de dominadas" no cuenta como barra de pesas', () => {
    const r = interpretarMaterial('casa', ['barra de dominadas']);
    expect(r.disponible).toEqual(['peso-corporal', 'barra-dominadas']);
  });

  it('sin material solo queda el peso corporal', () => {
    expect(interpretarMaterial('aire-libre', []).disponible).toEqual(['peso-corporal']);
    expect(interpretarMaterial('casa', ['Esterilla']).disponible).toEqual(['peso-corporal']);
  });

  it('en el gimnasio se da por hecho todo el material', () => {
    expect(interpretarMaterial('gimnasio', []).disponible).toEqual([...MATERIALES]);
  });

  it('devuelve aparte lo que no reconoce', () => {
    expect(interpretarMaterial('casa', ['TRX', 'mancuernas']).sinReconocer).toEqual(['TRX']);
  });
});

describe('redondeo de cargas', () => {
  it('siempre hacia abajo, al salto de cada material', () => {
    expect(redondearAbajo('barra', 52)).toBe(50);
    expect(redondearAbajo('barra', 52.5)).toBe(52.5);
    expect(redondearAbajo('mancuernas', 7.6)).toBe(7);
    expect(redondearAbajo('mancuernas', 13)).toBe(12);
    expect(redondearAbajo('kettlebell', 15)).toBe(12);
    expect(redondearAbajo('maquina', 62.2)).toBe(60);
    expect(redondearAbajo('polea', 11)).toBe(10);
  });

  it('sin peso posible por debajo devuelve undefined', () => {
    expect(redondearAbajo('maquina', 4)).toBeUndefined();
    expect(redondearAbajo('mancuernas', 0.5)).toBeUndefined();
    expect(redondearAbajo('barra', 0)).toBeUndefined();
  });

  it('el siguiente peso es el salto mínimo', () => {
    expect(siguientePeso('barra', 50)).toBe(52.5);
    expect(siguientePeso('mancuernas', 9)).toBe(10);
    expect(siguientePeso('mancuernas', 10)).toBe(12);
    expect(siguientePeso('kettlebell', 16)).toBe(20);
    expect(siguientePeso('maquina', 60)).toBe(65);
    expect(siguientePeso('mancuernas', 17)).toBe(18);
  });
});
