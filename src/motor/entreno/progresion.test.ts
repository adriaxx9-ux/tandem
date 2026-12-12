import { describe, expect, it } from 'vitest';
import datos from '../../datos/ejercicios/ejercicios.json';
import { crearCatalogo } from '../../datos/ejercicios/base';
import { crearAzar } from '../dieta/azar';
import { DIAS_SIN_CIFRA, SEMANAS_SIN_SESION_PARA_REINICIAR, TOPE_DE_SUBIDA } from './prescripcion';
import { evaluarRegistro, semanaDelBloqueSegunLoHecho, siguienteSemanaDelBloque, sugerirCarga, type Prescripcion } from './progresion';
import type { RegistroDeEjercicio } from './tipos';

const catalogo = crearCatalogo(datos);
const ej = (id: string) => catalogo.porId(id)!;

const PRES: Prescripcion = { medida: 'repeticiones', minimo: 6, maximo: 10, rir: 2, descarga: false };

function registro(ejercicioId: string, kg: number | null, repeticiones: number[], extra: Partial<RegistroDeEjercicio> = {}): RegistroDeEjercicio {
  return {
    fecha: '2026-11-30',
    ejercicioId,
    seriesPrevistas: repeticiones.length,
    minimo: 6,
    maximo: 10,
    rirObjetivo: 2,
    descarga: false,
    series: repeticiones.map((r) => ({ kg, repeticiones: r })),
    ...extra,
  };
}

const sugerir = (id: string, registros: RegistroDeEjercicio[], fecha = '2026-12-02', pres = PRES, perfil: 'intermedio' | 'prudente' = 'intermedio') =>
  sugerirCarga({ ejercicio: ej(id), prescripcion: pres, perfil, registros, fecha });

describe('carga sugerida a partir de la sesión anterior', () => {
  it('todas las series en lo alto del rango: sube el salto mínimo (barra, 50 → 52,5 kg)', () => {
    const s = sugerir('sentadilla-barra', [registro('sentadilla-barra', 50, [10, 10, 10])]);
    expect(s).toEqual({ carga: { tipo: 'kg', kg: 52.5, motivo: 'subir' }, objetivo: 6 });
  });

  it('si el salto mínimo pasa del 10 %, no sube (mancuernas de 10 a 12 kg es un 20 %)', () => {
    const s = sugerir('press-banca-mancuernas', [registro('press-banca-mancuernas', 10, [10, 10, 10])]);
    expect(s).toEqual({ carga: { tipo: 'kg', kg: 10, motivo: 'tope-de-subida' }, objetivo: 10 });
  });

  it('en modo prudente el tope es el 5 %: barra de 40 kg no sube a 42,5 (6,25 %)', () => {
    const dos = [registro('sentadilla-barra', 40, [10, 10, 10], { fecha: '2026-11-27' }), registro('sentadilla-barra', 40, [10, 10, 10])];
    const s = sugerir('sentadilla-barra', dos, '2026-12-02', PRES, 'prudente');
    expect(s.carga).toEqual({ tipo: 'kg', kg: 40, motivo: 'tope-de-subida' });
  });

  it('principiante y prudente: sube solo tras dos sesiones seguidas en lo alto con la misma carga (E11)', () => {
    for (const perfil of ['principiante', 'prudente'] as const) {
      const una = sugerirCarga({ ejercicio: ej('prensa'), prescripcion: PRES, perfil, registros: [registro('prensa', 50, [10, 10, 10])], fecha: '2026-12-02' });
      expect(una).toEqual({ carga: { tipo: 'kg', kg: 50, motivo: 'confirmar-subida' }, objetivo: 10 });
      const conOtraCarga = [registro('prensa', 45, [10, 10, 10], { fecha: '2026-11-27' }), registro('prensa', 50, [10, 10, 10])];
      expect(sugerirCarga({ ejercicio: ej('prensa'), prescripcion: PRES, perfil, registros: conOtraCarga, fecha: '2026-12-02' }).carga).toMatchObject({ motivo: 'confirmar-subida' });
      const noEnTope = [registro('prensa', 50, [10, 9, 10], { fecha: '2026-11-27' }), registro('prensa', 50, [10, 10, 10])];
      expect(sugerirCarga({ ejercicio: ej('prensa'), prescripcion: PRES, perfil, registros: noEnTope, fecha: '2026-12-02' }).carga).toMatchObject({ motivo: 'confirmar-subida' });
    }
    const dos = [registro('prensa', 100, [10, 10, 10], { fecha: '2026-11-27' }), registro('prensa', 100, [10, 10, 10])];
    expect(sugerirCarga({ ejercicio: ej('prensa'), prescripcion: PRES, perfil: 'principiante', registros: dos, fecha: '2026-12-02' }).carga).toEqual({ tipo: 'kg', kg: 105, motivo: 'subir' });
    // Intermedio: basta una.
    expect(sugerir('prensa', [registro('prensa', 100, [10, 10, 10])]).carga).toMatchObject({ kg: 105, motivo: 'subir' });
  });

  it('con 56 días o más sin registrar, o con una prueba así de antigua, no hay cifra (E8)', () => {
    const r = [registro('sentadilla-barra', 60, [10, 10, 10], { fecha: '2026-05-01' })];
    expect(sugerir('sentadilla-barra', r, '2026-11-23')).toEqual({ carga: { tipo: 'por-elegir', rirMinimo: 3, paron: true }, objetivo: 6 });
    // 55 días: aún se retoma con el 80 %.
    expect(sugerir('sentadilla-barra', [registro('sentadilla-barra', 60, [10, 10, 10], { fecha: '2026-10-07' })], '2026-12-01').carga).toMatchObject({ tipo: 'kg', motivo: 'retomar' });
    const desdePrueba = (fechaPrueba: string) =>
      sugerirCarga({
        ejercicio: ej('press-pecho-maquina'),
        prescripcion: { ...PRES, rir: 3 },
        perfil: 'intermedio',
        referencia: { ejercicioId: 'press-pecho-maquina', fecha: fechaPrueba, e1rmKg: 80 },
        fecha: '2026-11-23',
      });
    expect(desdePrueba('2026-01-22').carga).toEqual({ tipo: 'por-elegir', rirMinimo: 3, paron: true });
    expect(desdePrueba('2026-11-22').carga).toMatchObject({ tipo: 'kg', motivo: 'desde-prueba' });
  });

  it('si quedó más cerca del fallo de lo previsto, no cuenta como "en lo alto"', () => {
    const r = registro('sentadilla-barra', 50, [10, 10, 10]);
    const conRir = { ...r, series: r.series.map((s) => ({ ...s, rir: 0 })) };
    expect(sugerir('sentadilla-barra', [conRir]).carga).toMatchObject({ kg: 50, motivo: 'mantener' });
  });

  it('dentro del rango: misma carga y una repetición más que la peor serie', () => {
    expect(sugerir('sentadilla-barra', [registro('sentadilla-barra', 50, [8, 8, 7])])).toEqual({
      carga: { tipo: 'kg', kg: 50, motivo: 'mantener' },
      objetivo: 8,
    });
  });

  it('la mitad o más de las series por debajo del mínimo: baja un 10 % (50 → 45 kg)', () => {
    expect(sugerir('sentadilla-barra', [registro('sentadilla-barra', 50, [6, 5, 4])])).toEqual({
      carga: { tipo: 'kg', kg: 45, motivo: 'bajar' },
      objetivo: 6,
    });
  });

  it('sesión incompleta: se repite la misma carga', () => {
    const r = registro('sentadilla-barra', 50, [10, 10], { seriesPrevistas: 3 });
    expect(sugerir('sentadilla-barra', [r]).carga).toEqual({ tipo: 'kg', kg: 50, motivo: 'repetir' });
  });

  it('tras 14 días sin hacerlo se retoma con un 10 % menos; tras 28, con un 20 % menos', () => {
    const r = registro('sentadilla-barra', 50, [10, 10, 10]);
    expect(sugerir('sentadilla-barra', [r], '2026-12-14').carga).toEqual({ tipo: 'kg', kg: 45, motivo: 'retomar' });
    expect(sugerir('sentadilla-barra', [r], '2026-12-28').carga).toEqual({ tipo: 'kg', kg: 40, motivo: 'retomar' });
    expect(sugerir('sentadilla-barra', [r], '2026-12-13').carga).toMatchObject({ motivo: 'subir' });
  });

  it('en descarga: un 10 % menos de la última semana de carga, aunque la última fuera de descarga', () => {
    const carga = registro('sentadilla-barra', 50, [10, 10, 10], { fecha: '2026-11-23' });
    const descarga = registro('sentadilla-barra', 45, [10], { fecha: '2026-11-30', descarga: true, seriesPrevistas: 1 });
    expect(sugerir('sentadilla-barra', [carga, descarga], '2026-12-02', { ...PRES, descarga: true }).carga).toEqual({ tipo: 'kg', kg: 45, motivo: 'descarga' });
    // Tras la descarga se parte de la última semana de carga (50 kg, en lo alto del rango).
    expect(sugerir('sentadilla-barra', [carga, descarga], '2026-12-07').carga).toEqual({ tipo: 'kg', kg: 52.5, motivo: 'subir' });
  });

  it('sin registros ni prueba: carga a elegir con al menos 3 repeticiones en reserva', () => {
    expect(sugerir('sentadilla-barra', [])).toEqual({ carga: { tipo: 'por-elegir', rirMinimo: 3 }, objetivo: 6 });
  });

  it('peso corporal: progresa por repeticiones y, en lo alto del rango, sugiere una variante más difícil', () => {
    const p: Prescripcion = { medida: 'repeticiones', minimo: 5, maximo: 20, rir: 2, descarga: false };
    const base = { minimo: 5, maximo: 20 };
    expect(sugerir('flexiones', [registro('flexiones', null, [12, 11, 10], base)], '2026-12-02', p)).toEqual({ carga: { tipo: 'peso-corporal' }, objetivo: 11 });
    expect(sugerir('flexiones', [registro('flexiones', null, [20, 20, 20], base)], '2026-12-02', p)).toEqual({
      carga: { tipo: 'peso-corporal' },
      objetivo: 20,
      subirDificultad: true,
    });
  });

  it('isométricos: 5 segundos más por sesión', () => {
    const p: Prescripcion = { medida: 'segundos', minimo: 20, maximo: 60, rir: 2, descarga: false };
    expect(sugerir('plancha', [registro('plancha', null, [30, 32], { minimo: 20, maximo: 60 })], '2026-12-02', p).objetivo).toBe(35);
  });
});

describe('garantía: ninguna subida pasa del tope', () => {
  it('en 3000 registros al azar, la carga nunca supera la última por más del tope del perfil', () => {
    const azar = crearAzar(99);
    const ids = ['sentadilla-barra', 'press-banca-mancuernas', 'prensa', 'remo-polea-baja', 'sentadilla-goblet', 'curl-mancuernas', 'press-banca-multipower'];
    for (let i = 0; i < 3000; i++) {
      const id = ids[Math.floor(azar.siguiente() * ids.length)]!;
      const kg = Math.round(1 + azar.siguiente() * 150);
      const reps = Array.from({ length: 1 + Math.floor(azar.siguiente() * 5) }, () => Math.floor(azar.siguiente() * 14));
      const perfil = azar.siguiente() < 0.3 ? 'prudente' : 'intermedio';
      const s = sugerir(id, [registro(id, kg, reps)], '2026-12-02', PRES, perfil);
      if (s.carga.tipo === 'kg') expect(s.carga.kg).toBeLessThanOrEqual(kg * (1 + TOPE_DE_SUBIDA[perfil]) + 1e-9);
    }
  });
});

describe('evaluar un registro', () => {
  it('cuenta las series hechas y la menor carga', () => {
    const r: RegistroDeEjercicio = {
      ...registro('sentadilla-barra', 50, [10, 9, 0]),
      series: [
        { kg: 50, repeticiones: 10 },
        { kg: 47.5, repeticiones: 9 },
        { kg: 50, repeticiones: 0 },
      ],
    };
    expect(evaluarRegistro(r)).toEqual({ incompleta: true, enTope: false, pocas: false, peor: 9, kg: 47.5 });
  });
});

describe('semana del bloque', () => {
  it('avanza al cumplir; tras la descarga empieza un bloque nuevo', () => {
    expect(siguienteSemanaDelBloque(0, { previstas: 3, hechas: 3 })).toEqual({ semanaDelBloque: 1, nuevoBloque: false, repetida: false });
    expect(siguienteSemanaDelBloque(2, { previstas: 3, hechas: 2 })).toEqual({ semanaDelBloque: 3, nuevoBloque: false, repetida: false });
    expect(siguienteSemanaDelBloque(3, { previstas: 3, hechas: 1 })).toEqual({ semanaDelBloque: 0, nuevoBloque: true, repetida: false });
  });

  it('sin sesiones registradas el bloque nunca avanza, tampoco desde la descarga (E6)', () => {
    for (let s = 0; s < 4; s++) {
      expect(siguienteSemanaDelBloque(s, { previstas: 3, hechas: 0 })).toEqual({ semanaDelBloque: s, nuevoBloque: false, repetida: true });
      expect(siguienteSemanaDelBloque(s, { previstas: 0, hechas: 0 }).semanaDelBloque).toBe(s);
    }
    expect(semanaDelBloqueSegunLoHecho([])).toEqual({ semanaDelBloque: 0, bloques: 0 });
    expect(semanaDelBloqueSegunLoHecho(Array.from({ length: 30 }, () => ({ previstas: 3, hechas: 0 })))).toEqual({ semanaDelBloque: 0, bloques: 0 });
    const cumplidas = Array.from({ length: 5 }, () => ({ previstas: 3, hechas: 3 }));
    expect(semanaDelBloqueSegunLoHecho(cumplidas)).toEqual({ semanaDelBloque: 1, bloques: 1 });
  });

  it('garantía en 2000 historiales al azar: las semanas sin registros nunca hacen avanzar el bloque', () => {
    const azar = crearAzar(56);
    let conParonLargo = 0;
    for (let i = 0; i < 2000; i++) {
      // La mitad de los historiales, con muchas semanas vacías para que haya parones largos.
      const vacias = i % 2 === 0 ? 0.4 : 0.85;
      const semanas = Array.from({ length: 1 + Math.floor(azar.siguiente() * (i % 2 === 0 ? 12 : 30)) }, () => {
        const previstas = Math.floor(azar.siguiente() * 7);
        return { previstas, hechas: azar.siguiente() < vacias ? 0 : Math.floor(azar.siguiente() * (previstas + 1)) };
      });
      // Una semana sin sesiones nunca avanza: deja el bloque donde estaba o lo devuelve a la semana 0 (RE16).
      let seguidas = 0;
      let paronLargo = false;
      semanas.forEach((s, n) => {
        seguidas = s.hechas > 0 ? 0 : seguidas + 1;
        if (seguidas >= SEMANAS_SIN_SESION_PARA_REINICIAR) paronLargo = true;
        if (s.hechas > 0) return;
        const antes = semanaDelBloqueSegunLoHecho(semanas.slice(0, n));
        const despues = semanaDelBloqueSegunLoHecho(semanas.slice(0, n + 1));
        expect(despues.bloques).toBe(antes.bloques);
        expect([antes.semanaDelBloque, 0]).toContain(despues.semanaDelBloque);
        if (seguidas >= SEMANAS_SIN_SESION_PARA_REINICIAR) expect(despues.semanaDelBloque).toBe(0);
      });
      const conHechas = semanas.filter((s) => s.hechas > 0);
      // Sin parones largos, las semanas vacías no cambian nada.
      if (paronLargo) conParonLargo++;
      else expect(semanaDelBloqueSegunLoHecho(semanas)).toEqual(semanaDelBloqueSegunLoHecho(conHechas));
      if (conHechas.length === 0) expect(semanaDelBloqueSegunLoHecho(semanas).semanaDelBloque).toBe(0);
    }
    expect(conParonLargo).toBeGreaterThan(100);
  });

  it('tras 8 semanas seguidas sin ninguna sesión, el bloque vuelve a la semana 0 con los mismos ejercicios (RE16)', () => {
    expect(SEMANAS_SIN_SESION_PARA_REINICIAR).toBe(DIAS_SIN_CIFRA / 7);
    const hecha = { previstas: 3, hechas: 3 };
    const vacia = { previstas: 3, hechas: 0 };
    const vacias = (n: number) => Array.from({ length: n }, () => vacia);
    // Dos semanas hechas: toca la semana 2. Siete vacías no cambian nada; la octava reinicia.
    expect(semanaDelBloqueSegunLoHecho([hecha, hecha, ...vacias(7)])).toEqual({ semanaDelBloque: 2, bloques: 0 });
    expect(semanaDelBloqueSegunLoHecho([hecha, hecha, ...vacias(8)])).toEqual({ semanaDelBloque: 0, bloques: 0 });
    expect(semanaDelBloqueSegunLoHecho([hecha, hecha, ...vacias(20)])).toEqual({ semanaDelBloque: 0, bloques: 0 });
    // Después del parón se avanza desde la semana 0; los bloques terminados antes se conservan.
    expect(semanaDelBloqueSegunLoHecho([hecha, hecha, ...vacias(8), hecha])).toEqual({ semanaDelBloque: 1, bloques: 0 });
    expect(semanaDelBloqueSegunLoHecho([hecha, hecha, hecha, hecha, hecha, hecha, hecha, ...vacias(9)])).toEqual({ semanaDelBloque: 0, bloques: 1 });
    // Un parón corto en la descarga no reinicia nada.
    expect(semanaDelBloqueSegunLoHecho([hecha, hecha, hecha, ...vacias(3)])).toEqual({ semanaDelBloque: 3, bloques: 0 });
  });

  it('con menos de la mitad hecha se repite la semana, sin acumular lo perdido', () => {
    expect(siguienteSemanaDelBloque(1, { previstas: 3, hechas: 1 })).toEqual({ semanaDelBloque: 1, nuevoBloque: false, repetida: true });
    expect(siguienteSemanaDelBloque(1, { previstas: 4, hechas: 2 })).toMatchObject({ semanaDelBloque: 2 });
  });
});
