import { describe, expect, it } from 'vitest';
import { interpretarSalud } from './lectura';
import type { DatosDeSalud, ResultadoDeSalud } from './lectura';

const HOY = '2026-12-10';

function leer(texto: string, hoy = HOY): Extract<ResultadoDeSalud, { ok: true }> {
  const resultado = interpretarSalud(texto, { hoy });
  if (!resultado.ok) throw new Error(`No se leyó: ${resultado.motivo}`);
  return resultado;
}

function datos(texto: string): DatosDeSalud {
  return leer(texto).datos;
}

/** Lo que entregaría el atajo con reloj: todas las métricas, varios días. */
const COMPLETO = `TANDEM-SALUD;1
peso;2026-12-08T07:31:00+01:00;72,4
peso;2026-12-09T07:28:00+01:00;72,1
pulso;2026-12-08T00:00:00+01:00;58
pulso;2026-12-09T00:00:00+01:00;57
activas;2026-12-08T00:00:00+01:00;412,6
activas;2026-12-09T00:00:00+01:00;530
pasos;2026-12-08T00:00:00+01:00;8412
sueno;2026-12-07T23:40:00+01:00;2026-12-08T07:05:00+01:00;En la cama
sueno;2026-12-07T23:52:00+01:00;2026-12-08T01:30:00+01:00;Esencial
sueno;2026-12-08T01:30:00+01:00;2026-12-08T02:15:00+01:00;Profundo
sueno;2026-12-08T02:15:00+01:00;2026-12-08T02:25:00+01:00;Despierto
sueno;2026-12-08T02:25:00+01:00;2026-12-08T06:55:00+01:00;REM
entreno;2026-12-08T18:02:00+01:00;2026-12-08T18:50:00+01:00;Entrenamiento de fuerza tradicional;310
`;

describe('interpretarSalud: lectura normal', () => {
  it('lee todas las métricas del ejemplo completo', () => {
    const resultado = leer(COMPLETO);
    expect(resultado.sinDatos).toEqual([]);
    expect(resultado.descartadas).toEqual([]);
    expect(resultado.lineasValidas).toBe(13);
    expect(resultado.datos.peso).toEqual([
      { fecha: '2026-12-08', hora: '07:31', kg: 72.4 },
      { fecha: '2026-12-09', hora: '07:28', kg: 72.1 },
    ]);
    expect(resultado.datos.pulso).toEqual([
      { fecha: '2026-12-08', lpm: 58 },
      { fecha: '2026-12-09', lpm: 57 },
    ]);
    expect(resultado.datos.activas).toEqual([
      { fecha: '2026-12-08', kcal: 413 },
      { fecha: '2026-12-09', kcal: 530 },
    ]);
    expect(resultado.datos.pasos).toEqual([{ fecha: '2026-12-08', pasos: 8412 }]);
    expect(resultado.datos.entrenos).toEqual([
      { fecha: '2026-12-08', hora: '18:02', minutos: 48, tipo: 'Entrenamiento de fuerza tradicional', kcal: 310 },
    ]);
  });

  it('suma el sueño por fases sin contar el rato despierto ni el tiempo en la cama', () => {
    // 98 + 45 + 270 minutos dormido; los 10 despierto no cuentan; «En la cama» (445) se ignora al haber fases.
    expect(datos(COMPLETO).sueno).toEqual([{ fecha: '2026-12-08', minutos: 413, precision: 'dormido' }]);
  });

  it('funciona sin cabecera, con líneas vacías, comentarios y espacios', () => {
    const texto = '\n  # mis datos\n\n peso ; 2026-12-08T07:31:00+01:00 ; 72,4 kg \r\n\r\n';
    expect(datos(texto).peso).toEqual([{ fecha: '2026-12-08', hora: '07:31', kg: 72.4 }]);
  });

  it('acepta mayúsculas, tildes y sinónimos en la primera palabra', () => {
    const texto = 'PESO;2026-12-08;72\nSueño;2026-12-07T23:00:00+01:00;2026-12-08T07:00:00+01:00\nEntrenamiento;2026-12-08T10:00:00+01:00;30 min\nWeight;2026-12-09;71,8';
    const leido = datos(texto);
    expect(leido.peso).toHaveLength(2);
    expect(leido.sueno).toEqual([{ fecha: '2026-12-08', minutos: 480, precision: 'dormido' }]);
    expect(leido.entrenos).toEqual([{ fecha: '2026-12-08', hora: '10:00', minutos: 30, tipo: '' }]);
  });
});

describe('interpretarSalud: datos que faltan', () => {
  it('sin reloj: solo peso y tiempo en la cama, y dice qué falta', () => {
    const texto = `TANDEM-SALUD;1
peso;2026-12-09T07:28:00+01:00;72,1
sueno;2026-12-08T23:30:00+01:00;2026-12-09T07:00:00+01:00;En la cama`;
    const resultado = leer(texto);
    expect(resultado.sinDatos).toEqual(['pulso', 'activas', 'pasos', 'entrenos']);
    expect(resultado.datos.sueno).toEqual([{ fecha: '2026-12-09', minutos: 450, precision: 'en-cama' }]);
  });

  it('una cabecera sin datos es una respuesta válida: Salud no tiene nada de esos días', () => {
    const resultado = leer('TANDEM-SALUD;1\n');
    expect(resultado.lineasValidas).toBe(0);
    expect(resultado.sinDatos).toEqual(['peso', 'pulso', 'activas', 'pasos', 'sueno', 'entrenos']);
  });

  it('descarta las líneas incompletas y explica por qué', () => {
    const texto = 'TANDEM-SALUD;1\npeso;;\npeso;2026-12-08T07:31:00+01:00;\npulso;2026-12-08\nsueno;2026-12-08T01:00:00+01:00\npeso;2026-12-09;72';
    const resultado = leer(texto);
    expect(resultado.datos.peso).toEqual([{ fecha: '2026-12-09', hora: null, kg: 72 }]);
    expect(resultado.descartadas.map((d) => [d.linea, d.motivo])).toEqual([
      [2, 'faltan-datos'],
      [3, 'faltan-datos'],
      [4, 'faltan-datos'],
      [5, 'faltan-datos'],
    ]);
  });

  it('distingue vacío, no reconocido y versión nueva', () => {
    expect(interpretarSalud('   \n\n', { hoy: HOY })).toEqual({ ok: false, motivo: 'vacio' });
    expect(interpretarSalud('Lista de la compra:\n- pan\n- leche', { hoy: HOY })).toEqual({ ok: false, motivo: 'no-reconocido' });
    expect(interpretarSalud('https://example.org/algo;con;puntos', { hoy: HOY })).toEqual({ ok: false, motivo: 'no-reconocido' });
    expect(interpretarSalud('TANDEM-SALUD;2\npeso;2026-12-08;72', { hoy: HOY })).toEqual({ ok: false, motivo: 'version-no-compatible' });
  });

  it('rechaza un texto desmesurado sin intentar leerlo', () => {
    expect(interpretarSalud('x'.repeat(2_000_001), { hoy: HOY })).toEqual({ ok: false, motivo: 'demasiado-largo' });
  });
});

describe('interpretarSalud: decimales y unidades', () => {
  it('lee coma, punto y unidad pegada al número', () => {
    const leido = datos('peso;2026-12-06;72,45\npeso;2026-12-07;72.4\npeso;2026-12-08;72,4 kg\nactivas;2026-12-08;1.234,5 kcal');
    expect(leido.peso.map((p) => p.kg)).toEqual([72.45, 72.4, 72.4]);
    expect(leido.activas).toEqual([{ fecha: '2026-12-08', kcal: 1235 }]);
  });

  it('con un iPhone en español, «8.412» son ocho mil cuatrocientos doce', () => {
    const leido = datos('peso;2026-12-08;72,4\npasos;2026-12-08;8.412\nactivas;2026-12-08;1.234\nentreno;2026-12-08T10:00:00+01:00;60;Carrera;1.050');
    expect(leido.pasos).toEqual([{ fecha: '2026-12-08', pasos: 8412 }]);
    expect(leido.activas).toEqual([{ fecha: '2026-12-08', kcal: 1234 }]);
    expect(leido.entrenos[0]?.kcal).toBe(1050);
  });

  it('con un iPhone en inglés, «8,412» son ocho mil cuatrocientos doce', () => {
    const leido = datos('peso;2026-12-08;72.4\npasos;2026-12-08;8,412');
    expect(leido.pasos).toEqual([{ fecha: '2026-12-08', pasos: 8412 }]);
  });

  it('sin pistas del idioma, un solo separador se lee como decimal', () => {
    expect(datos('activas;2026-12-09;1.234').activas).toEqual([{ fecha: '2026-12-09', kcal: 1 }]);
  });

  it('convierte libras a kilos y kilojulios a kilocalorías', () => {
    const leido = datos('peso;2026-12-08;160 lb\nactivas;2026-12-08;2092 kJ');
    expect(leido.peso[0]?.kg).toBe(72.57);
    expect(leido.activas[0]?.kcal).toBe(500);
  });

  it('descarta valores imposibles y texto donde va un número', () => {
    const texto = 'peso;2026-12-08;7240\npeso;2026-12-08;-72\npulso;2026-12-08;0\npulso;2026-12-08;sin dato\npasos;2026-12-08;900000\npeso;2026-12-09;72';
    const resultado = leer(texto);
    expect(resultado.datos.peso).toEqual([{ fecha: '2026-12-09', hora: null, kg: 72 }]);
    expect(resultado.datos.pulso).toEqual([]);
    expect(resultado.descartadas.map((d) => d.motivo)).toEqual([
      'fuera-de-rango',
      'fuera-de-rango',
      'fuera-de-rango',
      'valor-no-valido',
      'fuera-de-rango',
    ]);
  });

  it('lee «72.500» como 72,5 kilos y no como 72.500, también con pistas de que el punto separa millares', () => {
    expect(datos('peso;2026-12-08;72.500').peso[0]?.kg).toBe(72.5);
    expect(datos('pulso;2026-12-08;57,5\npeso;2026-12-08;72.500').peso[0]?.kg).toBe(72.5);
  });
});

describe('interpretarSalud: duplicados', () => {
  it('cuenta una sola vez las líneas idénticas', () => {
    const linea = 'peso;2026-12-08T07:31:00+01:00;72,4';
    const resultado = leer(`${linea}\n${linea}\n ${linea.toUpperCase()} `);
    expect(resultado.datos.peso).toHaveLength(1);
    expect(resultado.lineasValidas).toBe(1);
    expect(resultado.repetidas).toBe(2);
  });

  it('con dos pesos en el mismo minuto se queda con el último', () => {
    const leido = datos('peso;2026-12-08T07:31:00+01:00;72,4\npeso;2026-12-08T07:31:30+01:00;72,6');
    expect(leido.peso).toEqual([{ fecha: '2026-12-08', hora: '07:31', kg: 72.6 }]);
  });

  it('conserva dos pesos distintos del mismo día, ordenados', () => {
    const leido = datos('peso;2026-12-08T21:00:00+01:00;73,1\npeso;2026-12-08T07:31:00+01:00;72,4');
    expect(leido.peso.map((p) => [p.hora, p.kg])).toEqual([
      ['07:31', 72.4],
      ['21:00', 73.1],
    ]);
  });

  it('suma las calorías activas de un día si llegan en varias muestras, sin repetir la misma', () => {
    const texto = 'activas;2026-12-08T09:00:00+01:00;100,4\nactivas;2026-12-08T13:00:00+01:00;200,4\nactivas;2026-12-08T13:00:00+01:00;200,4\nactivas;2026-12-08T19:00:00+01:00;50';
    expect(datos(texto).activas).toEqual([{ fecha: '2026-12-08', kcal: 351 }]);
  });

  it('hace la media del pulso en reposo si hay varias muestras el mismo día', () => {
    expect(datos('pulso;2026-12-08T03:00:00+01:00;56\npulso;2026-12-08T15:00:00+01:00;59').pulso).toEqual([{ fecha: '2026-12-08', lpm: 58 }]);
  });

  it('no cuenta dos veces el sueño que dos aparatos registran a la vez', () => {
    const texto = `sueno;2026-12-07T23:00:00+01:00;2026-12-08T03:00:00+01:00;Dormido
sueno;2026-12-08T02:00:00+01:00;2026-12-08T07:00:00+01:00;Asleep
sueno;2026-12-08T04:00:00+01:00;2026-12-08T05:00:00+01:00;Core`;
    expect(datos(texto).sueno).toEqual([{ fecha: '2026-12-08', minutos: 480, precision: 'dormido' }]);
  });

  it('no repite un entrenamiento que llega dos veces con distinto nombre', () => {
    const texto = 'entreno;2026-12-08T18:02:00+01:00;2026-12-08T18:50:00+01:00;Fuerza\nentreno;2026-12-08T18:02:00+01:00;48:00;Traditional Strength Training';
    expect(datos(texto).entrenos).toEqual([{ fecha: '2026-12-08', hora: '18:02', minutos: 48, tipo: 'Fuerza' }]);
  });
});

describe('interpretarSalud: fechas', () => {
  it('descarta fechas que no existen o que no se entienden', () => {
    const resultado = leer('peso;2026-02-30;72\npeso;ayer;72\npeso;2026-12-08;72');
    expect(resultado.datos.peso).toHaveLength(1);
    expect(resultado.descartadas.map((d) => d.motivo)).toEqual(['fecha-no-valida', 'fecha-no-valida']);
  });

  it('descarta lo que viene con fecha posterior a hoy', () => {
    const resultado = leer('peso;2026-12-10T23:59:00+01:00;72\npeso;2026-12-11T00:01:00+01:00;71');
    expect(resultado.datos.peso).toEqual([{ fecha: '2026-12-10', hora: '23:59', kg: 72 }]);
    expect(resultado.descartadas[0]?.motivo).toBe('fecha-futura');
  });

  it('entiende las fechas del iPhone en español si el atajo no usa ISO', () => {
    const leido = datos('peso;8 dic 2026, 7:31;72,4\npeso;9/12/2026 7:28;72,1');
    expect(leido.peso).toEqual([
      { fecha: '2026-12-08', hora: '07:31', kg: 72.4 },
      { fecha: '2026-12-09', hora: '07:28', kg: 72.1 },
    ]);
  });

  it('acepta la fecha y el valor cambiados de sitio', () => {
    expect(datos('peso;72,4;2026-12-08T07:31:00+01:00').peso).toEqual([{ fecha: '2026-12-08', hora: '07:31', kg: 72.4 }]);
  });

  it('asigna el día por la hora escrita, no por la hora universal', () => {
    // Las 00:20 en Madrid son las 23:20 del día anterior en hora universal: el dato es del día 8.
    expect(datos('peso;2026-12-08T00:20:00+01:00;72').peso[0]?.fecha).toBe('2026-12-08');
  });

  it('atribuye la noche al día en que se despierta, también si se acuesta pasada la medianoche', () => {
    const texto = `sueno;2026-12-08T00:30:00+01:00;2026-12-08T07:30:00+01:00;Dormido
sueno;2026-12-08T23:00:00+01:00;2026-12-08T23:50:00+01:00;Dormido
sueno;2026-12-08T23:50:00+01:00;2026-12-09T06:50:00+01:00;Dormido`;
    expect(datos(texto).sueno).toEqual([
      { fecha: '2026-12-08', minutos: 420, precision: 'dormido' },
      { fecha: '2026-12-09', minutos: 470, precision: 'dormido' },
    ]);
  });

  it('cuenta una siesta en el día en que se echa', () => {
    expect(datos('sueno;2026-12-08T16:00:00+01:00;2026-12-08T16:40:00+01:00;Dormido').sueno).toEqual([
      { fecha: '2026-12-08', minutos: 40, precision: 'dormido' },
    ]);
  });

  it('deja para la próxima vez la noche que aún no ha terminado', () => {
    const resultado = leer('sueno;2026-12-10T22:30:00+01:00;2026-12-10T23:10:00+01:00;Dormido');
    expect(resultado.datos.sueno).toEqual([]);
    expect(resultado.descartadas).toEqual([]);
  });

  it('mide bien una noche con cambio de hora gracias al desfase', () => {
    // Madrid, 25 de octubre de 2026: a las 03:00 vuelven a ser las 02:00. De 23:00 a 07:00 son 9 horas.
    const texto = 'sueno;2026-10-24T23:00:00+02:00;2026-10-25T07:00:00+01:00;Dormido';
    expect(interpretarSalud(texto, { hoy: '2026-10-25' })).toMatchObject({ datos: { sueno: [{ fecha: '2026-10-25', minutos: 540 }] } });
  });

  it('descarta tramos al revés o de más de un día', () => {
    const texto = 'sueno;2026-12-08T07:00:00+01:00;2026-12-07T23:00:00+01:00;Dormido\nsueno;2026-12-06T07:00:00+01:00;2026-12-08T07:00:00+01:00;Dormido\nentreno;2026-12-08T18:00:00+01:00;0';
    expect(leer(`TANDEM-SALUD;1\n${texto}`).descartadas.map((d) => d.motivo)).toEqual([
      'duracion-no-valida',
      'duracion-no-valida',
      'duracion-no-valida',
    ]);
  });
});

describe('interpretarSalud: líneas que no son suyas', () => {
  it('descarta tipos desconocidos sin perder el resto', () => {
    const resultado = leer('glucosa;2026-12-08;95\npeso;2026-12-08;72');
    expect(resultado.datos.peso).toHaveLength(1);
    expect(resultado.descartadas).toEqual([{ linea: 1, motivo: 'tipo-desconocido', texto: 'glucosa;2026-12-08;95' }]);
  });

  it('no guarda más de 50 descartes ni textos largos', () => {
    const basura = Array.from({ length: 80 }, (_, i) => `cosa${i};${'x'.repeat(200)}`).join('\n');
    const resultado = leer(`peso;2026-12-08;72\n${basura}`);
    expect(resultado.descartadas).toHaveLength(50);
    expect(resultado.descartadas[0]?.texto.length).toBe(80);
  });
});
