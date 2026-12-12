import { describe, expect, it } from 'vitest';
import { escaparTexto, generarIcs, nombreDeArchivoIcs, plegarLinea } from './ics';
import type { EventoDeCalendario } from './ics';

const GENERADO = new Date('2026-12-11T19:30:05Z');

const SESION: EventoDeCalendario = {
  id: 'entreno-2026-12-14-1',
  tipo: 'entreno',
  titulo: 'Entrenamiento: Torso',
  fecha: '2026-12-14',
  hora: '18:00',
  duracionMin: 60,
  notas: 'Press de banca\nRemo con barra',
  avisoMinAntes: 30,
};

function generar(eventos: EventoDeCalendario[]): string {
  const resultado = generarIcs(eventos, { generadoEl: GENERADO });
  if (!resultado.ok) throw new Error(`No se generó: ${resultado.motivo}`);
  return resultado.texto;
}

/** Deshace el plegado de líneas (RFC 5545, 3.1) y devuelve las líneas lógicas. */
function desplegar(texto: string): string[] {
  return texto
    .replace(/\r\n[ \t]/g, '')
    .split('\r\n')
    .filter((linea) => linea !== '');
}

function octetos(texto: string): number {
  return new TextEncoder().encode(texto).length;
}

describe('generarIcs: estructura', () => {
  it('envuelve los eventos en un calendario con versión e identificador de producto', () => {
    const lineas = desplegar(generar([SESION]));
    expect(lineas[0]).toBe('BEGIN:VCALENDAR');
    expect(lineas).toContain('VERSION:2.0');
    expect(lineas).toContain('PRODID:-//Tandem//Plan semanal//ES');
    expect(lineas).toContain('CALSCALE:GREGORIAN');
    expect(lineas.at(-1)).toBe('END:VCALENDAR');
  });

  it('termina todas las líneas en CRLF y no deja saltos de línea sueltos', () => {
    const texto = generar([SESION]);
    expect(texto.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(texto.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
  });

  it('escribe el evento con sus propiedades obligatorias', () => {
    const lineas = desplegar(generar([SESION]));
    expect(lineas).toContain('BEGIN:VEVENT');
    expect(lineas).toContain('UID:entreno-2026-12-14-1@tandem.invalid');
    expect(lineas).toContain('DTSTAMP:20261211T193005Z');
    expect(lineas).toContain('SUMMARY:Entrenamiento: Torso');
    expect(lineas).toContain('CATEGORIES:Entrenamiento');
    expect(lineas).toContain('END:VEVENT');
  });

  it('cuenta tantos eventos como recibe y los ordena por día y hora', () => {
    const cena: EventoDeCalendario = { id: 'comida-2026-12-14-2', tipo: 'comida', titulo: 'Cena', fecha: '2026-12-14', hora: '21:00', duracionMin: 30 };
    const desayuno: EventoDeCalendario = { ...cena, id: 'comida-2026-12-14-1', titulo: 'Desayuno', hora: '08:00' };
    const resultado = generarIcs([cena, SESION, desayuno], { generadoEl: GENERADO });
    expect(resultado.ok && resultado.eventos).toBe(3);
    const titulos = desplegar(resultado.ok ? resultado.texto : '').filter((linea) => linea.startsWith('SUMMARY:'));
    expect(titulos).toEqual(['SUMMARY:Desayuno', 'SUMMARY:Entrenamiento: Torso', 'SUMMARY:Cena']);
  });

  it('da el mismo texto con los mismos datos', () => {
    expect(generar([SESION])).toBe(generar([SESION]));
  });
});

describe('generarIcs: horas', () => {
  it('usa hora local flotante: sin Z y sin TZID', () => {
    const lineas = desplegar(generar([SESION]));
    expect(lineas).toContain('DTSTART:20261214T180000');
    expect(lineas).toContain('DTEND:20261214T190000');
    expect(lineas.some((linea) => linea.includes('TZID'))).toBe(false);
  });

  it('pasa de día cuando el evento acaba después de medianoche', () => {
    const lineas = desplegar(generar([{ ...SESION, hora: '23:30', duracionMin: 45 }]));
    expect(lineas).toContain('DTSTART:20261214T233000');
    expect(lineas).toContain('DTEND:20261215T001500');
  });

  it('pasa de año y respeta los bisiestos', () => {
    const finDeAnio = desplegar(generar([{ ...SESION, fecha: '2026-12-31', hora: '23:30', duracionMin: 60 }]));
    expect(finDeAnio).toContain('DTEND:20270101T003000');
    const bisiesto = desplegar(generar([{ ...SESION, fecha: '2028-02-28', hora: '23:30', duracionMin: 60 }]));
    expect(bisiesto).toContain('DTEND:20280229T003000');
  });

  it('no depende del cambio de hora: el 28 de marzo de 2027 a las 02:30 se escribe tal cual', () => {
    const lineas = desplegar(generar([{ ...SESION, fecha: '2027-03-28', hora: '02:30', duracionMin: 30 }]));
    expect(lineas).toContain('DTSTART:20270328T023000');
    expect(lineas).toContain('DTEND:20270328T030000');
  });
});

describe('generarIcs: aviso previo', () => {
  it('añade una alarma visible con la antelación pedida', () => {
    const lineas = desplegar(generar([SESION]));
    const inicio = lineas.indexOf('BEGIN:VALARM');
    expect(lineas.slice(inicio, inicio + 5)).toEqual([
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'DESCRIPTION:Entrenamiento: Torso',
      'TRIGGER:-PT30M',
      'END:VALARM',
    ]);
  });

  it('escribe horas y días enteros en la antelación', () => {
    expect(desplegar(generar([{ ...SESION, avisoMinAntes: 90 }]))).toContain('TRIGGER:-PT1H30M');
    expect(desplegar(generar([{ ...SESION, avisoMinAntes: 1440 }]))).toContain('TRIGGER:-P1D');
    expect(desplegar(generar([{ ...SESION, avisoMinAntes: 1500 }]))).toContain('TRIGGER:-P1DT1H');
  });

  it('avisa a la hora en punto con antelación cero', () => {
    expect(desplegar(generar([{ ...SESION, avisoMinAntes: 0 }]))).toContain('TRIGGER:PT0M');
  });

  it('no pone alarma si no se pide', () => {
    expect(generar([{ ...SESION, avisoMinAntes: null }])).not.toContain('VALARM');
    expect(generar([{ ...SESION, avisoMinAntes: undefined }])).not.toContain('VALARM');
  });
});

describe('generarIcs: texto', () => {
  it('escapa comas, puntos y coma, barras y saltos de línea', () => {
    const lineas = desplegar(generar([{ ...SESION, titulo: 'Pierna; glúteo, y core \\ fin', notas: 'Uno\r\nDos\nTres' }]));
    expect(lineas).toContain('SUMMARY:Pierna\; glúteo\\, y core \\\\ fin');
    expect(lineas).toContain('DESCRIPTION:Uno\\nDos\\nTres');
  });

  it('omite la descripción cuando no hay notas', () => {
    for (const notas of ['   ', undefined]) {
      const lineas = desplegar(generar([{ ...SESION, notas, avisoMinAntes: null }]));
      expect(lineas.some((linea) => linea.startsWith('DESCRIPTION'))).toBe(false);
    }
  });

  it('pliega las líneas largas a 75 octetos sin partir letras con tilde ni emojis', () => {
    const notas = 'Sentadilla búlgara con mancuernas, zancadas atrás y elevación de talones 💪 '.repeat(6);
    const texto = generar([{ ...SESION, notas }]);
    const fisicas = texto.split('\r\n');
    for (const linea of fisicas) expect(octetos(linea)).toBeLessThanOrEqual(75);
    // Al desplegar se recupera el texto completo, sin caracteres rotos.
    const descripcion = desplegar(texto).find((linea) => linea.startsWith('DESCRIPTION:Sentadilla'));
    expect(descripcion).toBe(`DESCRIPTION:${escaparTexto(notas.trim())}`);
    expect(texto).not.toContain('�');
  });

  it('plegarLinea deja intacta una línea corta y marca las continuaciones con un espacio', () => {
    expect(plegarLinea('SUMMARY:Corta')).toEqual(['SUMMARY:Corta']);
    const trozos = plegarLinea('X'.repeat(160));
    expect(trozos.map((trozo) => trozo.length)).toEqual([75, 75, 12]);
    expect(trozos[1]?.startsWith(' ')).toBe(true);
  });
});

describe('generarIcs: datos imposibles', () => {
  it('no genera nada sin eventos', () => {
    expect(generarIcs([], { generadoEl: GENERADO })).toEqual({ ok: false, motivo: 'sin-eventos' });
  });

  it('rechaza una fecha de generación rota', () => {
    expect(generarIcs([SESION], { generadoEl: new Date('no es fecha') })).toEqual({
      ok: false,
      motivo: 'fecha-de-generacion-no-valida',
    });
  });

  it('señala cada dato imposible con la posición del evento', () => {
    const resultado = generarIcs(
      [
        SESION,
        { ...SESION, id: 'otro', fecha: '2026-02-30' },
        { ...SESION, id: 'hora', hora: '24:00' },
        { ...SESION, id: 'dur', duracionMin: 0 },
        { ...SESION, id: 'aviso', avisoMinAntes: -5 },
        { ...SESION, id: 'vacio', titulo: '  ' },
        { ...SESION, id: 'con espacios' },
        { ...SESION },
      ],
      { generadoEl: GENERADO },
    );
    expect(resultado).toEqual({
      ok: false,
      motivo: 'eventos-no-validos',
      errores: [
        { indice: 1, motivo: 'fecha-no-valida' },
        { indice: 2, motivo: 'hora-no-valida' },
        { indice: 3, motivo: 'duracion-no-valida' },
        { indice: 4, motivo: 'aviso-no-valido' },
        { indice: 5, motivo: 'titulo-vacio' },
        { indice: 6, motivo: 'id-no-valido' },
        { indice: 7, motivo: 'id-repetido' },
      ],
    });
  });

  it('rechaza formatos de fecha y hora que no son los acordados', () => {
    const fecha = generarIcs([{ ...SESION, fecha: '14/12/2026' }], { generadoEl: GENERADO });
    const hora = generarIcs([{ ...SESION, hora: '6:00' }], { generadoEl: GENERADO });
    expect(fecha.ok).toBe(false);
    expect(hora.ok).toBe(false);
  });
});

describe('nombreDeArchivoIcs', () => {
  it('lleva el primer día de la semana', () => {
    expect(nombreDeArchivoIcs('2026-12-14')).toBe('tandem-semana-2026-12-14.ics');
  });

  it('usa un nombre fijo si la fecha no vale', () => {
    expect(nombreDeArchivoIcs('mañana')).toBe('tandem.ics');
  });
});
