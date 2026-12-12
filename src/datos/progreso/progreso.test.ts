import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { cambioDeMedidas, entradaVigente, ORDEN_DE_AVISOS_DE_REVISION, pesosPorDia, validarMedidas, type EntradaDeRevision } from '../../motor/progreso';
import { aBase64, deBase64 } from '../base64';
import { BaseTandem } from '../bd';
import { borrarFotos } from '../borrado';
import { MEDIDAS_DE_PRUEBA, PESAJE_DE_PRUEBA, REVISION_DE_PRUEBA, imagenDePrueba, imagenPngDePrueba } from '../datosDePrueba';
import { AVISOS_DE_REVISION, BYTES_MAXIMOS_POR_FOTO, BYTES_MAXIMOS_POR_MINIATURA, tipoDeImagenDe } from './esquemas';
import { borrarFoto, corregirFoto, guardarFoto, leerFotos, leerFotosEntre, leerImagenDeFoto, resumenDeFotos } from './fotos';
import { borrarMedidas, guardarMedidas, leerMedidas, leerMedidasDelDia, leerMedidasEntre, medidasParaElMotor, serieDeMedida } from './medidas';
import { borrarPesaje, corregirPesaje, leerPesajes, leerPesajesEntre, leerUltimoPesaje, pesosParaElMotor, registrarPesaje } from './pesajes';
import { borrarRevision, leerAjusteDePlanVigente, leerAvisosAnteriores, leerRevisionDelPeriodo, leerRevisiones, leerRevisionesEntre, registrarRevision } from './revisiones';

let contador = 0;
function baseNueva(): BaseTandem {
  contador += 1;
  return new BaseTandem(`progreso-${contador}`);
}

const AHORA = new Date('2026-12-09T10:00:00.000Z');
const bytesDe = (b: ArrayBuffer): number[] => Array.from(new Uint8Array(b));

describe('pesajes', () => {
  it('registra, ordena por día y hora, corrige y borra', async () => {
    const base = baseNueva();
    const tarde = await registrarPesaje({ fecha: '2026-12-09', hora: '21:00', pesoKg: 80.1 }, base);
    const manana = await registrarPesaje(PESAJE_DE_PRUEBA, base);
    const antes = await registrarPesaje({ fecha: '2026-12-02', pesoKg: 80, grasaPct: 18.5 }, base);
    if (!tarde.ok || !manana.ok || !antes.ok) throw new Error('sin pesajes');

    expect((await leerPesajes(base)).map((p) => [p.fecha, p.hora, p.pesoKg])).toEqual([
      ['2026-12-02', undefined, 80],
      ['2026-12-09', '07:40', 79.4],
      ['2026-12-09', '21:00', 80.1],
    ]);
    expect((await leerUltimoPesaje(base))?.pesoKg).toBe(80.1);
    expect(await leerPesajesEntre('2026-12-03', '2026-12-31', base)).toHaveLength(2);
    expect(await leerPesajesEntre('2026-12-31', '2026-12-03', base)).toEqual([]);
    await expect(leerPesajesEntre('ayer', '2026-12-03', base)).rejects.toThrow(RangeError);

    const corregido = await corregirPesaje(tarde.valor.id, { fecha: '2026-12-09', hora: '21:00', pesoKg: 79.9 }, base);
    expect(corregido.ok && corregido.valor).toEqual({ id: tarde.valor.id, fecha: '2026-12-09', hora: '21:00', pesoKg: 79.9 });
    expect(await corregirPesaje(999, PESAJE_DE_PRUEBA, base)).toEqual({ ok: false, motivo: 'no-existe' });
    expect((await borrarPesaje(antes.valor.id, base)).ok).toBe(true);
    expect(await borrarPesaje(antes.valor.id, base)).toEqual({ ok: false, motivo: 'no-existe' });
    expect(await leerPesajes(base)).toHaveLength(2);
  });

  it('pesos imposibles no se guardan (los mismos límites que el peso del perfil)', async () => {
    const base = baseNueva();
    const malos: unknown[] = [
      { fecha: '2026-12-09', pesoKg: 20 },
      { fecha: '2026-12-09', pesoKg: 400 },
      { fecha: '2026-12-09', pesoKg: '80' },
      { fecha: '2026-12-09', pesoKg: Number.NaN },
      { fecha: '2026-02-30', pesoKg: 80 },
      { fecha: '2026-12-09', hora: '25:00', pesoKg: 80 },
      { fecha: '2026-12-09', pesoKg: 80, grasaPct: 90 },
      { pesoKg: 80 },
    ];
    for (const [i, malo] of malos.entries()) expect(await registrarPesaje(malo, base), `caso ${i}`).toMatchObject({ ok: false, motivo: 'datos-no-validos' });
    expect(await base.pesajes.count()).toBe(0);
  });

  it('el peso de Salud solo cuenta los días sin pesaje a mano, y el motor de progreso acepta la lista tal cual', () => {
    const pesos = pesosParaElMotor(
      [
        { fecha: '2026-12-09', pesoKg: 79.4 },
        { fecha: '2026-12-07', pesoKg: 80 },
      ],
      [
        { fecha: '2026-12-08', pesoKg: 79.8 },
        { fecha: '2026-12-09', pesoKg: 79.5 }, // ese día hay uno a mano: el de Salud no entra
        { fecha: '2026-12-06' }, // día de Salud sin peso
      ],
    );
    expect(pesos).toEqual([
      { fecha: '2026-12-07', pesoKg: 80, origen: 'manual' },
      { fecha: '2026-12-08', pesoKg: 79.8, origen: 'salud' },
      { fecha: '2026-12-09', pesoKg: 79.4, origen: 'manual' },
    ]);
    const delMotor = pesosPorDia(pesos, '2026-12-09');
    expect(delMotor.descartados).toEqual([]);
    expect(delMotor.dias.map((d) => [d.fecha, d.pesoKg])).toEqual([
      ['2026-12-07', 80],
      ['2026-12-08', 79.8],
      ['2026-12-09', 79.4],
    ]);
    expect(pesosParaElMotor([])).toEqual([]);
  });
});

describe('medidas corporales', () => {
  it('un juego por día: guardarlo otra vez lo sustituye; series por zona', async () => {
    const base = baseNueva();
    expect((await guardarMedidas(MEDIDAS_DE_PRUEBA, base)).ok).toBe(true);
    expect((await guardarMedidas({ fecha: '2026-11-09', cm: { cintura: 86, brazo: 34 }, nota: 'Por la mañana' }, base)).ok).toBe(true);
    expect((await guardarMedidas({ fecha: '2026-12-09', cm: { cintura: 84, cadera: 98 } }, base)).ok).toBe(true);
    expect(await base.medidas.count()).toBe(2);
    expect(await leerMedidasDelDia('2026-12-09', base)).toEqual({ fecha: '2026-12-09', cm: { cintura: 84, cadera: 98 } });
    expect(await leerMedidasDelDia('2026-12-10', base)).toBeNull();

    const todas = await leerMedidas(base);
    expect(todas.map((m) => m.fecha)).toEqual(['2026-11-09', '2026-12-09']);
    expect(serieDeMedida(todas, 'cintura')).toEqual([
      { fecha: '2026-11-09', cm: 86 },
      { fecha: '2026-12-09', cm: 84 },
    ]);
    expect(serieDeMedida(todas, 'brazo')).toEqual([{ fecha: '2026-11-09', cm: 34 }]);
    expect(serieDeMedida(todas, 'cuello')).toEqual([]);
    expect(await leerMedidasEntre('2026-12-01', '2026-12-31', base)).toHaveLength(1);

    expect((await borrarMedidas('2026-11-09', base)).ok).toBe(true);
    expect(await borrarMedidas('2026-11-09', base)).toEqual({ ok: false, motivo: 'no-existe' });
  });

  it('lo guardado tiene la forma que pide el motor de progreso', async () => {
    const base = baseNueva();
    await guardarMedidas({ fecha: '2026-11-09', cm: { cintura: 86, cuello: 38 } }, base);
    await guardarMedidas({ fecha: '2026-12-09', cm: { cintura: 84 } }, base);
    const registros = medidasParaElMotor(await leerMedidas(base));
    expect(registros).toEqual([
      { fecha: '2026-11-09', cintura: 86, cuello: 38 },
      { fecha: '2026-12-09', cintura: 84 },
    ]);
    for (const r of registros) expect(validarMedidas(r)).toEqual([]);
    const cambio = cambioDeMedidas(registros, '2026-11-01', '2026-12-31');
    expect(cambio.ok && cambio.cambios.cintura?.cambioCm).toBeCloseTo(-2, 10);
  });

  it('medidas imposibles no se guardan', async () => {
    const base = baseNueva();
    const malas: unknown[] = [
      { fecha: '2026-12-09', cm: {} },
      { fecha: '2026-12-09', cm: { cintura: 5 } },
      { fecha: '2026-12-09', cm: { cintura: 900 } },
      { fecha: '2026-12-09', cm: { oreja: 12 } },
      { fecha: '2026-12-09', cm: { cintura: '84' } },
      { fecha: '9 de diciembre', cm: { cintura: 84 } },
    ];
    for (const [i, mala] of malas.entries()) expect(await guardarMedidas(mala, base), `caso ${i}`).toMatchObject({ ok: false, motivo: 'datos-no-validos' });
    expect(await base.medidas.count()).toBe(0);
  });
});

describe('fotos de progreso', () => {
  const foto = (extra: Record<string, unknown> = {}) => ({ fecha: '2026-12-09', vista: 'frente', ancho: 1200, alto: 1600, imagen: imagenDePrueba(5000, 1), ...extra });

  it('guarda la ficha y la imagen; el formato y el tamaño salen de la propia imagen', async () => {
    const base = baseNueva();
    const jpeg = await guardarFoto(foto({ miniatura: imagenDePrueba(200, 2), nota: 'Tras un mes' }), AHORA, base);
    const png = await guardarFoto(foto({ vista: 'perfil', imagen: imagenPngDePrueba(300) }), AHORA, base);
    if (!jpeg.ok || !png.ok) throw new Error('sin fotos');
    expect(jpeg.valor).toMatchObject({ fecha: '2026-12-09', vista: 'frente', tipo: 'image/jpeg', bytes: 5000, ancho: 1200, alto: 1600, nota: 'Tras un mes', creada: AHORA.toISOString() });
    expect(png.valor).toMatchObject({ tipo: 'image/png', bytes: 300 });
    // La ficha no lleva la imagen grande: listar no carga las fotos en memoria.
    expect(jpeg.valor).not.toHaveProperty('imagen');
    expect((await leerFotos(base)).map((f) => [f.id, f.vista])).toEqual([
      [jpeg.valor.id, 'frente'],
      [png.valor.id, 'perfil'],
    ]);

    const leida = await leerImagenDeFoto(jpeg.valor.id, base);
    expect(leida?.tipo).toBe('image/jpeg');
    expect(bytesDe(leida!.imagen)).toEqual(bytesDe(imagenDePrueba(5000, 1)));
    expect(await leerImagenDeFoto(999, base)).toBeNull();
    expect(await resumenDeFotos(base)).toEqual({ fotos: 2, bytes: 5300 });
    expect(await leerFotosEntre('2026-12-10', '2026-12-31', base)).toEqual([]);
  });

  it('corregir cambia el día, la vista o la nota, nunca la imagen; borrar quita las dos partes', async () => {
    const base = baseNueva();
    const guardada = await guardarFoto(foto({ nota: 'Quitar esta nota' }), AHORA, base);
    if (!guardada.ok) throw new Error('sin foto');
    const id = guardada.valor.id;
    const corregida = await corregirFoto(id, { fecha: '2026-12-08', vista: 'espalda' }, base);
    expect(corregida.ok && corregida.valor).toMatchObject({ id, fecha: '2026-12-08', vista: 'espalda', bytes: 5000, tipo: 'image/jpeg' });
    expect(corregida.ok && corregida.valor).not.toHaveProperty('nota');
    expect(bytesDe((await leerImagenDeFoto(id, base))!.imagen)).toEqual(bytesDe(imagenDePrueba(5000, 1)));
    expect(await corregirFoto(999, { fecha: '2026-12-08', vista: 'espalda' }, base)).toEqual({ ok: false, motivo: 'no-existe' });
    expect(await corregirFoto(id, { fecha: '2026-12-08', vista: 'de lado' }, base)).toMatchObject({ ok: false, motivo: 'datos-no-validos' });

    expect((await borrarFoto(id, base)).ok).toBe(true);
    expect(await borrarFoto(id, base)).toEqual({ ok: false, motivo: 'no-existe' });
    expect(await base.fotos.count()).toBe(0);
    expect(await base.imagenesDeFoto.count()).toBe(0);
  });

  it('no entra lo que no es una imagen, ni una imagen demasiado grande', async () => {
    const base = baseNueva();
    const texto = new TextEncoder().encode('<script>alert(1)</script> esto no es una foto').buffer;
    const malas: unknown[] = [
      foto({ imagen: texto }),
      foto({ imagen: new ArrayBuffer(0) }),
      foto({ imagen: imagenDePrueba(BYTES_MAXIMOS_POR_FOTO + 1) }),
      foto({ imagen: 'data:image/jpeg;base64,AAAA' }),
      foto({ imagen: new Uint8Array([0xff, 0xd8, 0xff]) }), // una vista, no los bytes
      foto({ miniatura: imagenDePrueba(BYTES_MAXIMOS_POR_MINIATURA + 1) }),
      foto({ miniatura: texto }),
      foto({ vista: 'selfie' }),
      foto({ ancho: 0 }),
      foto({ fecha: '2026-13-01' }),
    ];
    for (const [i, mala] of malas.entries()) expect(await guardarFoto(mala, AHORA, base), `caso ${i}`).toMatchObject({ ok: false, motivo: 'datos-no-validos' });
    expect(await base.fotos.count()).toBe(0);
    expect(await base.imagenesDeFoto.count()).toBe(0);
    // Justo en el tope sí entra.
    expect((await guardarFoto(foto({ imagen: imagenDePrueba(BYTES_MAXIMOS_POR_FOTO) }), AHORA, base)).ok).toBe(true);
  });

  it('el formato se reconoce por el contenido: JPEG, PNG y WebP', () => {
    expect(tipoDeImagenDe(imagenDePrueba())).toBe('image/jpeg');
    expect(tipoDeImagenDe(imagenPngDePrueba())).toBe('image/png');
    const webp = new Uint8Array(20);
    webp.set([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
    expect(tipoDeImagenDe(webp.buffer)).toBe('image/webp');
    expect(tipoDeImagenDe(new Uint8Array([0x47, 0x49, 0x46, 0x38]).buffer)).toBeNull(); // GIF
    expect(tipoDeImagenDe(new ArrayBuffer(0))).toBeNull();
    expect(tipoDeImagenDe(new Uint8Array([0x52, 0x49, 0x46, 0x46]).buffer)).toBeNull(); // RIFF cortado
  });

  it('borrar todas las fotos no toca nada más', async () => {
    const base = baseNueva();
    await guardarFoto(foto(), AHORA, base);
    await guardarFoto(foto({ vista: 'espalda' }), AHORA, base);
    await registrarPesaje(PESAJE_DE_PRUEBA, base);
    expect(await borrarFotos(base)).toBe(2);
    expect(await borrarFotos(base)).toBe(0);
    expect(await resumenDeFotos(base)).toEqual({ fotos: 0, bytes: 0 });
    expect(await base.imagenesDeFoto.count()).toBe(0);
    expect(await base.pesajes.count()).toBe(1);
  });
});

describe('bytes a texto y vuelta (las fotos dentro del archivo de copia)', () => {
  it('ida y vuelta exacta, también con todos los valores de byte y con tamaños que no son múltiplo de 3', () => {
    for (const largo of [0, 1, 2, 3, 4, 255, 256, 70_000]) {
      const original = new Uint8Array(largo);
      for (let i = 0; i < largo; i++) original[i] = (i * 31 + 7) % 256;
      const vuelta = deBase64(aBase64(original.buffer));
      expect(vuelta, `largo ${largo}`).not.toBeNull();
      expect(new Uint8Array(vuelta!).length, `largo ${largo}`).toBe(largo);
      const leidos = new Uint8Array(vuelta!);
      expect(original.every((b, i) => leidos[i] === b), `largo ${largo}`).toBe(true);
    }
    expect(aBase64(new Uint8Array([0xff, 0xd8, 0xff]).buffer)).toBe('/9j/');
  });

  it('un texto que no es base64 no da bytes', () => {
    expect(deBase64('esto no es base64 !!')).toBeNull();
  });
});

describe('revisiones', () => {
  it('quedan todas, aceptadas y rechazadas; una por experto, tipo y periodo', async () => {
    const base = baseNueva();
    const aceptada = await registrarRevision(REVISION_DE_PRUEBA, base);
    expect(aceptada.ok).toBe(true);
    // Responder otra vez la misma no la duplica ni la cambia.
    expect(await registrarRevision({ ...REVISION_DE_PRUEBA, estado: 'rechazada', ajusteDePlan: undefined }, base)).toEqual({ ok: false, motivo: 'ya-existe' });
    // El otro experto, el mismo periodo: es otra revisión.
    const deTomas = await registrarRevision(
      { experto: 'tomas', tipo: 'semanal', desde: '2026-11-30', hasta: '2026-12-06', fecha: '2026-12-07', respondida: '2026-12-07T09:05:00.000Z', estado: 'rechazada', avisos: [], nota: 'Prefiero seguir igual' },
      base,
    );
    expect(deTomas.ok).toBe(true);
    // El mismo experto y el mismo primer día, pero mensual: también es otra.
    expect((await registrarRevision({ ...REVISION_DE_PRUEBA, tipo: 'mensual', hasta: '2026-12-27', ajusteDePlan: undefined, respondida: '2026-12-28T09:00:00.000Z', fecha: '2026-12-28' }, base)).ok).toBe(true);

    expect((await leerRevisiones(base)).map((r) => [r.experto, r.tipo, r.estado])).toEqual([
      ['nuria', 'semanal', 'aceptada'],
      ['tomas', 'semanal', 'rechazada'],
      ['nuria', 'mensual', 'aceptada'],
    ]);
    expect(await leerRevisionDelPeriodo('nuria', 'semanal', '2026-11-30', base)).toMatchObject({ estado: 'aceptada', detalle: REVISION_DE_PRUEBA.detalle });
    expect(await leerRevisionDelPeriodo('tomas', 'mensual', '2026-11-30', base)).toBeNull();
    expect(await leerRevisionesEntre('2026-12-01', '2026-12-07', base)).toHaveLength(2);

    if (!deTomas.ok) throw new Error('sin revisión');
    expect((await borrarRevision(deTomas.valor.id, base)).ok).toBe(true);
    expect(await borrarRevision(deTomas.valor.id, base)).toEqual({ ok: false, motivo: 'no-existe' });
  });

  it('el ajuste vigente es el de la última revisión aceptada que recalculó el plan, y el motor lo aplica', async () => {
    const base = baseNueva();
    expect(await leerAjusteDePlanVigente(base)).toBeNull();
    await registrarRevision(REVISION_DE_PRUEBA, base);
    // Una rechazada posterior no cambia el ajuste vigente.
    await registrarRevision({ experto: 'nuria', tipo: 'semanal', desde: '2026-12-07', hasta: '2026-12-13', fecha: '2026-12-14', respondida: '2026-12-14T09:00:00.000Z', estado: 'rechazada', avisos: [] }, base);
    const vigente = await leerAjusteDePlanVigente(base);
    expect(vigente).toEqual({ ajuste: REVISION_DE_PRUEBA.ajusteDePlan, respondida: '2026-12-07T09:00:00.000Z' });

    // Una aceptada más reciente lo sustituye.
    await registrarRevision(
      { experto: 'nuria', tipo: 'semanal', desde: '2026-12-14', hasta: '2026-12-20', fecha: '2026-12-21', respondida: '2026-12-21T09:00:00.000Z', estado: 'aceptada', avisos: [], ajusteDePlan: { fecha: '2026-12-21', pesoKg: 79.1 } },
      base,
    );
    const nuevo = await leerAjusteDePlanVigente(base);
    expect(nuevo?.ajuste).toEqual({ fecha: '2026-12-21', pesoKg: 79.1 });

    // Lo guardado es justo lo que pide el motor: el plan vigente se calcula con ese peso.
    const entrada = { sexo: 'hombre', edad: 32, objetivo: 'perder-grasa', fisicos: { pesoKg: 82, alturaCm: 178 } } as unknown as Parameters<typeof entradaVigente>[0];
    expect(entradaVigente(entrada, nuevo!.ajuste).fisicos.pesoKg).toBe(79.1);
  });

  it('revisiones imposibles no se guardan', async () => {
    const base = baseNueva();
    const r = REVISION_DE_PRUEBA;
    const malas: unknown[] = [
      { ...r, experto: 'pepe' },
      { ...r, tipo: 'diaria' },
      { ...r, estado: 'pendiente' },
      { ...r, desde: '2026-12-10' }, // empieza después de acabar
      { ...r, estado: 'rechazada' }, // rechazada y con ajuste del plan
      { ...r, ajusteDePlan: { fecha: '2026-12-07', pesoKg: 10 } },
      { ...r, ajusteDePlan: { fecha: '2026-12-07', pesoKg: 80, ritmoPctSemana: 0 } },
      { ...r, respondida: 'el lunes' },
      { ...r, detalle: { texto: 'x'.repeat(30_000) } },
      { ...r, detalle: { fecha: new Date() } },
      { ...r, avisos: undefined }, // sin decir qué avisos hubo (aunque no hubiera ninguno, se dice: [])
      { ...r, avisos: ['vas-muy-bien'] }, // un aviso que el motor no tiene
      { ...r, avisos: ['sin-avance', 'sin-avance'] },
      { ...r, avisos: [{ id: 'sin-avance' }] }, // el aviso entero en vez de su identificador
    ];
    for (const [i, mala] of malas.entries()) expect(await registrarRevision(mala, base), `caso ${i}`).toMatchObject({ ok: false, motivo: 'datos-no-validos' });
    expect(await base.revisiones.count()).toBe(0);
  });

  it('los avisos que puede guardar una revisión son justo los del motor de progreso', () => {
    expect([...AVISOS_DE_REVISION].sort()).toEqual([...ORDEN_DE_AVISOS_DE_REVISION].sort());
  });

  it('guarda los avisos de cada revisión, aceptada o rechazada, y da al motor los de la anterior', async () => {
    const base = baseNueva();
    const nuria = { experto: 'nuria', tipo: 'semanal', estado: 'rechazada' } as const;
    // Semana 1 (la de prueba): aceptada, con un aviso de ritmo.
    await registrarRevision(REVISION_DE_PRUEBA, base);
    // Semana 2: rechazada, pero el aviso sigue contando.
    const rechazada = await registrarRevision(
      { ...nuria, desde: '2026-12-07', hasta: '2026-12-13', fecha: '2026-12-14', respondida: '2026-12-14T09:00:00.000Z', avisos: ['sin-margen-para-aflojar', 'sin-avance'] },
      base,
    );
    expect(rechazada.ok && rechazada.valor.avisos).toEqual(['sin-margen-para-aflojar', 'sin-avance']);
    // Lo de Tomás y la mensual de Nuria no se mezclan con la semanal de Nuria.
    await registrarRevision({ ...nuria, experto: 'tomas', desde: '2026-12-14', hasta: '2026-12-20', fecha: '2026-12-21', respondida: '2026-12-21T09:00:00.000Z', avisos: ['sin-avance'] }, base);
    await registrarRevision({ ...nuria, tipo: 'mensual', desde: '2026-11-09', hasta: '2026-12-06', fecha: '2026-12-07', respondida: '2026-12-07T10:00:00.000Z', avisos: [] }, base);

    // Para revisar la semana 3, los de la semana 2 (aunque se rechazara).
    const paraLaSemana3: EntradaDeRevision['avisosAnteriores'] = await leerAvisosAnteriores('nuria', 'semanal', '2026-12-14', base);
    expect(paraLaSemana3).toEqual(['sin-margen-para-aflojar', 'sin-avance']);
    // Para la semana 2 (por ejemplo, si se vuelve a calcular antes de responderla), los de la 1.
    expect(await leerAvisosAnteriores('nuria', 'semanal', '2026-12-07', base)).toEqual(['ritmo-por-encima-del-maximo']);
    // Más adelante, sin revisiones en medio, la última que haya.
    expect(await leerAvisosAnteriores('nuria', 'semanal', '2027-01-04', base)).toEqual(['sin-margen-para-aflojar', 'sin-avance']);
    // Sin revisión anterior, ninguno.
    expect(await leerAvisosAnteriores('nuria', 'semanal', '2026-11-30', base)).toEqual([]);
    expect(await leerAvisosAnteriores('tomas', 'mensual', '2027-01-04', base)).toEqual([]);
    expect(await leerAvisosAnteriores('tomas', 'semanal', '2026-12-28', base)).toEqual(['sin-avance']);
    await expect(leerAvisosAnteriores('nuria', 'semanal', 'mañana', base)).rejects.toThrow(RangeError);
  });
});
