import { describe, expect, it } from 'vitest';
import { interpretarSalud } from './lectura';
import { agruparPorDia } from './porDias';

function dias(texto: string) {
  const resultado = interpretarSalud(texto, { hoy: '2026-12-10' });
  if (!resultado.ok) throw new Error(resultado.motivo);
  return agruparPorDia(resultado.datos);
}

describe('agruparPorDia', () => {
  it('junta todos los datos de un mismo día en una ficha', () => {
    const texto = `TANDEM-SALUD;1
peso;2026-12-08T07:31:00+01:00;72,4
pulso;2026-12-08T00:00:00+01:00;58
activas;2026-12-08T00:00:00+01:00;412,6
pasos;2026-12-08T00:00:00+01:00;8412
sueno;2026-12-07T23:30:00+01:00;2026-12-08T07:00:00+01:00;Esencial
entreno;2026-12-08T18:02:00+01:00;2026-12-08T18:50:00+01:00;Carrera;310`;
    expect(dias(texto)).toEqual([
      {
        fecha: '2026-12-08',
        pesoKg: 72.4,
        pulsoEnReposo: 58,
        caloriasActivas: 413,
        pasos: 8412,
        suenoHoras: 7.5,
        entrenamientos: [{ hora: '18:02', tipo: 'Carrera', minutos: 48, kcal: 310 }],
      },
    ]);
  });

  it('da una ficha por día, ordenadas, solo con lo que hay', () => {
    const fichas = dias('pasos;2026-12-09;5000\npeso;2026-12-07;72\npasos;2026-12-07;9000');
    expect(fichas).toEqual([
      { fecha: '2026-12-07', pesoKg: 72, pasos: 9000, entrenamientos: [] },
      { fecha: '2026-12-09', pasos: 5000, entrenamientos: [] },
    ]);
  });

  it('con varios pesos en un día se queda con el más temprano', () => {
    expect(dias('peso;2026-12-08T21:00:00+01:00;73,1\npeso;2026-12-08T07:31:00+01:00;72,4')[0]?.pesoKg).toBe(72.4);
  });

  it('señala el sueño que solo es tiempo en la cama', () => {
    const fichas = dias('sueno;2026-12-08T23:30:00+01:00;2026-12-09T07:10:00+01:00;En la cama');
    expect(fichas).toEqual([{ fecha: '2026-12-09', suenoHoras: 7.67, suenoSoloEnCama: true, entrenamientos: [] }]);
  });

  it('pone un nombre al entrenamiento que llega sin tipo y omite la hora que no hay', () => {
    const fichas = dias('entreno;2026-12-08;45 min\nentreno;2026-12-08T10:00:00+01:00;30');
    expect(fichas[0]?.entrenamientos).toEqual([
      { tipo: 'Entrenamiento', minutos: 45 },
      { hora: '10:00', tipo: 'Entrenamiento', minutos: 30 },
    ]);
  });

  it('sin datos no hay fichas', () => {
    expect(dias('TANDEM-SALUD;1')).toEqual([]);
  });
});
