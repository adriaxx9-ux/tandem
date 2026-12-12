import { describe, expect, it } from 'vitest';
import { generarIcs } from './ics';
import { AVISOS_POR_DEFECTO, DURACION_COMIDA_MIN, eventosDeLaSemana } from './semana';

const SESIONES = [
  { fecha: '2026-12-16', hora: '18:30', duracionMin: 50, titulo: 'Pierna', ejercicios: ['Sentadilla', ' ', 'Peso muerto rumano'] },
  { fecha: '2026-12-14', hora: '18:00', duracionMin: 60, titulo: 'Torso' },
];

describe('eventosDeLaSemana', () => {
  it('convierte cada sesión en un evento con aviso de 30 minutos', () => {
    const eventos = eventosDeLaSemana({ sesiones: SESIONES });
    expect(eventos).toHaveLength(2);
    expect(eventos[0]).toEqual({
      id: 'entreno-2026-12-14-1',
      tipo: 'entreno',
      titulo: 'Entrenamiento: Torso',
      fecha: '2026-12-14',
      hora: '18:00',
      duracionMin: 60,
      notas: undefined,
      avisoMinAntes: AVISOS_POR_DEFECTO.entreno,
    });
    expect(eventos[1]?.notas).toBe('· Sentadilla\n· Peso muerto rumano');
  });

  it('las comidas son opcionales y llevan su aviso y su duración', () => {
    const sin = eventosDeLaSemana({ sesiones: SESIONES });
    expect(sin.some((evento) => evento.tipo === 'comida')).toBe(false);

    const con = eventosDeLaSemana({
      sesiones: SESIONES,
      comidas: [
        { fecha: '2026-12-14', hora: '14:00', nombre: 'Comida', platos: ['Lentejas', 'Naranja'] },
        { fecha: '2026-12-14', hora: '08:00', nombre: 'Desayuno', duracionMin: 15 },
      ],
    });
    const comidas = con.filter((evento) => evento.tipo === 'comida');
    expect(comidas.map((evento) => [evento.id, evento.titulo, evento.duracionMin, evento.avisoMinAntes])).toEqual([
      ['comida-2026-12-14-1', 'Desayuno', 15, 10],
      ['comida-2026-12-14-2', 'Comida', DURACION_COMIDA_MIN, 10],
    ]);
  });

  it('añade los pesajes con aviso a la hora en punto', () => {
    const eventos = eventosDeLaSemana({ sesiones: [], pesajes: [{ fecha: '2026-12-19', hora: '07:30' }] });
    expect(eventos).toEqual([
      { id: 'pesaje-2026-12-19-1', tipo: 'pesaje', titulo: 'Pesarte', fecha: '2026-12-19', hora: '07:30', duracionMin: 10, avisoMinAntes: 0 },
    ]);
  });

  it('respeta los avisos elegidos, incluido quitarlos', () => {
    const eventos = eventosDeLaSemana({
      sesiones: SESIONES,
      comidas: [{ fecha: '2026-12-14', hora: '14:00', nombre: 'Comida' }],
      avisos: { entreno: 60, comida: null },
    });
    expect(eventos.filter((e) => e.tipo === 'entreno').every((e) => e.avisoMinAntes === 60)).toBe(true);
    expect(eventos.find((e) => e.tipo === 'comida')?.avisoMinAntes).toBeNull();
  });

  it('conserva el identificador de una sesión aunque cambie su hora', () => {
    const antes = eventosDeLaSemana({ sesiones: SESIONES });
    const despues = eventosDeLaSemana({ sesiones: SESIONES.map((sesion) => ({ ...sesion, hora: '07:00' })) });
    expect(despues.map((evento) => evento.id)).toEqual(antes.map((evento) => evento.id));
  });

  it('numera dos sesiones del mismo día sin repetir identificador', () => {
    const eventos = eventosDeLaSemana({
      sesiones: [
        { fecha: '2026-12-14', hora: '19:00', duracionMin: 30, titulo: 'Cardio' },
        { fecha: '2026-12-14', hora: '07:00', duracionMin: 45, titulo: 'Torso' },
      ],
    });
    expect(eventos.map((evento) => [evento.id, evento.titulo])).toEqual([
      ['entreno-2026-12-14-1', 'Entrenamiento: Torso'],
      ['entreno-2026-12-14-2', 'Entrenamiento: Cardio'],
    ]);
  });

  it('produce eventos que el generador acepta', () => {
    const eventos = eventosDeLaSemana({
      sesiones: SESIONES,
      comidas: [{ fecha: '2026-12-14', hora: '14:00', nombre: 'Comida', platos: ['Arroz, pollo; ensalada'] }],
      pesajes: [{ fecha: '2026-12-19', hora: '07:30' }],
    });
    const resultado = generarIcs(eventos, { generadoEl: new Date('2026-12-11T10:00:00Z') });
    expect(resultado.ok && resultado.eventos).toBe(4);
  });

  it('deja que el generador rechace una sesión con la hora mal escrita', () => {
    const eventos = eventosDeLaSemana({ sesiones: [{ fecha: '2026-12-14', hora: '25:00', duracionMin: 60, titulo: 'Torso' }] });
    expect(generarIcs(eventos, { generadoEl: new Date('2026-12-11T10:00:00Z') })).toMatchObject({
      ok: false,
      errores: [{ indice: 0, motivo: 'hora-no-valida' }],
    });
  });
});
