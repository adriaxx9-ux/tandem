import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import {
  ajustarPorRecuperacion,
  generarSemana,
  prepararEntreno,
  protocoloDePrueba,
  semaforoDe,
  semanaDelBloqueSegunLoHecho,
  valorarPrueba,
  type ContextoDeEntreno,
  type OpcionesDeSemana,
  type PersonaDeEntreno,
  type PreferenciasDeEntreno,
  type ResultadosDePrueba,
  type SemanaDeEntreno,
  type SesionDeEntreno,
  type ValoracionDePrueba,
} from '../../motor/entreno';
import { BaseTandem } from '../bd';
import { CHEQUEO_DE_PRUEBA, PRUEBA_DE_NIVEL_DE_PRUEBA, SEMANA_DE_ENTRENO_DE_PRUEBA, SESION_EN_CURSO_DE_PRUEBA, SESION_HECHA_DE_PRUEBA } from '../datosDePrueba';
import datos from '../ejercicios/ejercicios.json';
import { crearCatalogo } from '../ejercicios/base';
import { PERFIL_DE_PRUEBA } from '../perfilDePrueba';
import { borrarChequeo, estadoDelDiaDe, guardarChequeo, leerChequeo, leerChequeosEntre } from './chequeo';
import { esquemaSemanaDeEntreno, esquemaSesionHecha, esquemaValoracionDePrueba, ID_DE_SESION_EN_CURSO, type AvanceDeSesion, type FilaSesionEnCurso } from './esquemas';
import { borrarSemanaDeEntreno, guardarSemanaDeEntreno, leerSemanaAnterior, leerSemanaDeEntreno, leerSemanasDeEntrenoEntre } from './plan';
import { borrarPruebaDeNivel, guardarPruebaDeNivel, leerPruebasDeNivel, leerUltimaPruebaDeNivel } from './prueba';
import { avanceInicial, descartarSesionEnCurso, empezarSesion, guardarAvanceDeSesion, leerSesionEnCurso, sesionHechaDe, terminarSesion } from './sesionEnCurso';
import { borrarSesion, corregirSesion, cumplimientoPorSemana, historialDe, leerSesiones, leerSesionesDelDia, leerSesionesEntre, registrarSesion } from './sesiones';

let contador = 0;
function baseNueva(): BaseTandem {
  contador += 1;
  return new BaseTandem(`entreno-${contador}`);
}

const catalogo = crearCatalogo(datos);
const PERSONA: PersonaDeEntreno = { edad: 32, pesoKg: 80, saludDelicada: false, requiereProfesional: false };
const PREFERENCIAS: PreferenciasDeEntreno = PERFIL_DE_PRUEBA.entreno;
const LUNES = '2026-12-07';
const AHORA = new Date('2026-12-07T08:00:00.000Z');

function contexto(preferencias: Partial<PreferenciasDeEntreno> = {}, persona: Partial<PersonaDeEntreno> = {}, valoracion?: ValoracionDePrueba): ContextoDeEntreno {
  const r = prepararEntreno({ catalogo, preferencias: { ...PREFERENCIAS, ...preferencias }, persona: { ...PERSONA, ...persona }, ...(valoracion ? { valoracion } : {}) });
  if (!r.ok) throw new Error(`${r.motivo} ${r.detalle ?? ''}`);
  return r.contexto;
}

function semanaDelMotor(ctx: ContextoDeEntreno, opciones: Partial<OpcionesDeSemana> = {}): SemanaDeEntreno {
  const r = generarSemana(ctx, { semilla: 20261123, semanaDelBloque: 0, fechaLunes: LUNES, ...opciones });
  if (!r.ok) throw new Error(r.motivo);
  return r.semana;
}

function filaDe(semana: SemanaDeEntreno, extra: Record<string, unknown> = {}) {
  return { fechaLunes: semana.fechaLunes, inicio: '2026-11-23', semilla: semana.semilla, bloques: 0, semanaDelBloque: semana.semanaDelBloque, generador: 1, semana, ...extra };
}

function primeraSesion(semana: SemanaDeEntreno): SesionDeEntreno {
  const sesion = semana.sesiones.find((s) => s.ejercicios.length > 0);
  if (!sesion) throw new Error('la semana no tiene sesiones de fuerza');
  return sesion;
}

describe('el plan del motor se guarda sin perder nada', () => {
  const casos: { nombre: string; preferencias?: Partial<PreferenciasDeEntreno>; persona?: Partial<PersonaDeEntreno>; opciones?: Partial<OpcionesDeSemana> }[] = [
    { nombre: 'gimnasio, intermedio' },
    { nombre: 'semana de descarga', opciones: { semanaDelBloque: 3 } },
    { nombre: 'casa, principiante, con limitaciones y un texto raro', preferencias: { experiencia: 'principiante', lugar: 'casa', material: ['mancuernas', 'algo raro'], limitaciones: ['rodilla', 'no sé qué'] } },
    { nombre: 'salud delicada (modo prudente)', persona: { saludDelicada: true } },
    { nombre: 'seis días, avanzado', preferencias: { experiencia: 'avanzado', dias: ['lun', 'mar', 'mie', 'jue', 'vie', 'sab'], minutosPorSesion: 90 } },
    { nombre: 'aire libre, sin material, 15 minutos', preferencias: { lugar: 'aire-libre', material: [], minutosPorSesion: 15, preferencias: ['correr'] } },
    { nombre: 'casa sin material, dos días seguidos', preferencias: { lugar: 'casa', material: [], dias: ['sab', 'dom'], minutosPorSesion: 30 } },
  ];
  const avisosVistos = new Set<string>();

  for (const caso of casos) {
    it(`${caso.nombre}: lo validado es idéntico a lo que dio el motor`, () => {
      const semana = semanaDelMotor(contexto(caso.preferencias, caso.persona), caso.opciones);
      for (const a of semana.avisos) avisosVistos.add(a.tipo);
      const validada = esquemaSemanaDeEntreno.safeParse(semana);
      expect(validada.error?.issues).toBeUndefined();
      // Ni un campo de menos (el esquema quita lo que no conoce) ni un valor cambiado.
      expect(validada.data).toEqual(semana);
    });
  }

  it('entre todos los casos salen avisos de varios tipos, así que el esquema de avisos se pone a prueba de verdad', () => {
    expect(avisosVistos.size).toBeGreaterThanOrEqual(3);
  });
});

describe('plan de entrenamiento guardado', () => {
  it('guarda la semana, la lee igual y sirve como «anterior» para generar la siguiente', async () => {
    const base = baseNueva();
    const ctx = contexto();
    const semana = semanaDelMotor(ctx);
    const guardada = await guardarSemanaDeEntreno(filaDe(semana), AHORA, base);
    expect(guardada.ok).toBe(true);

    const leida = await leerSemanaDeEntreno(LUNES, base);
    expect(leida).toMatchObject({ fechaLunes: LUNES, inicio: '2026-11-23', semilla: 20261123, semanaDelBloque: 0, generador: 1, creada: AHORA.toISOString() });
    expect(leida!.semana).toEqual(semana);

    expect(await leerSemanaAnterior(LUNES, base)).toBeNull();
    expect((await leerSemanaAnterior('2026-12-14', base))?.fechaLunes).toBe(LUNES);
    const siguiente = generarSemana(ctx, { semilla: 20261123, semanaDelBloque: 1, fechaLunes: '2026-12-14', anterior: leida!.semana });
    expect(siguiente.ok).toBe(true);
    if (!siguiente.ok) return;
    // Con la semana anterior leída de la base, el motor conserva los mismos ejercicios.
    const ids = (s: SemanaDeEntreno) => s.sesiones.flatMap((x) => x.ejercicios.map((e) => e.ejercicioId)).sort();
    expect(ids(siguiente.semana)).toEqual(ids(semana));
  });

  it('volver a guardar la misma semana (tras cambiar un ejercicio) la sustituye y conserva cuándo se creó', async () => {
    const base = baseNueva();
    await guardarSemanaDeEntreno(SEMANA_DE_ENTRENO_DE_PRUEBA, AHORA, base);
    const cambiada = structuredClone(SEMANA_DE_ENTRENO_DE_PRUEBA);
    cambiada.semana.sesiones[0]!.ejercicios[0]!.ejercicioId = 'flexiones';
    const despues = new Date('2026-12-08T19:00:00.000Z');
    const r = await guardarSemanaDeEntreno(cambiada, despues, base);
    expect(r.ok && r.valor).toMatchObject({ creada: AHORA.toISOString(), actualizada: despues.toISOString() });
    expect(await base.semanasDeEntreno.count()).toBe(1);
    expect((await leerSemanaDeEntreno(LUNES, base))!.semana.sesiones[0]!.ejercicios[0]!.ejercicioId).toBe('flexiones');
  });

  it('consulta por rango y borrado', async () => {
    const base = baseNueva();
    for (const lunes of ['2026-11-30', LUNES, '2026-12-14']) {
      const fila = structuredClone(SEMANA_DE_ENTRENO_DE_PRUEBA);
      fila.fechaLunes = lunes;
      fila.semana.fechaLunes = lunes;
      expect((await guardarSemanaDeEntreno(fila, AHORA, base)).ok, lunes).toBe(true);
    }
    expect((await leerSemanasDeEntrenoEntre('2026-12-01', '2026-12-31', base)).map((s) => s.fechaLunes)).toEqual([LUNES, '2026-12-14']);
    expect(await leerSemanasDeEntrenoEntre('2026-12-31', '2026-12-01', base)).toEqual([]);
    expect((await borrarSemanaDeEntreno(LUNES, base)).ok).toBe(true);
    expect(await borrarSemanaDeEntreno(LUNES, base)).toEqual({ ok: false, motivo: 'no-existe' });
    expect((await leerSemanaAnterior('2026-12-14', base))?.fechaLunes).toBe('2026-11-30');
  });

  it('semanas imposibles no se guardan', async () => {
    const base = baseNueva();
    const s = SEMANA_DE_ENTRENO_DE_PRUEBA;
    const { pecho: _pecho, ...sinPecho } = s.semana.volumen;
    const malas: unknown[] = [
      { ...s, fechaLunes: '2026-12-08', semana: { ...s.semana, fechaLunes: '2026-12-08' } }, // martes
      { ...s, semana: { ...s.semana, fechaLunes: undefined } },
      { ...s, semilla: 5 },
      { ...s, semanaDelBloque: 2 },
      { ...s, semanaDelBloque: 4, semana: { ...s.semana, semanaDelBloque: 4 } },
      { ...s, inicio: '2026-12-14' },
      { ...s, generador: 0 },
      { ...s, semana: { ...s.semana, volumen: sinPecho } },
      { ...s, semana: { ...s.semana, avisos: [{ tipo: 'aviso-inventado' }] } },
      { ...s, semana: { ...s.semana, sesiones: [{ ...s.semana.sesiones[0]!, tipo: 'yoga' }] } },
      { ...s, semana: { ...s.semana, sesiones: [{ ...s.semana.sesiones[0]!, ejercicios: [{ ...s.semana.sesiones[0]!.ejercicios[0]!, carga: { tipo: 'kg', kg: -5, motivo: 'subir' } }] }] } },
      { ...s, semana: { ...s.semana, sesiones: [{ ...s.semana.sesiones[0]!, ejercicios: [{ ...s.semana.sesiones[0]!.ejercicios[0]!, carga: { tipo: 'kg', kg: 20, motivo: 'porque sí' } }] }] } },
    ];
    for (const [i, mala] of malas.entries()) {
      const r = await guardarSemanaDeEntreno(mala, AHORA, base);
      expect(r.ok, `caso ${i}`).toBe(false);
    }
    expect(await base.semanasDeEntreno.count()).toBe(0);
  });
});

describe('prueba de nivel', () => {
  it('la prueba del motor se guarda, y la valoración leída sirve para preparar el plan con cargas de partida', async () => {
    const base = baseNueva();
    const p = protocoloDePrueba({ catalogo, preferencias: PREFERENCIAS, persona: PERSONA });
    if (!p.ok) throw new Error(p.motivo);
    const resultados: ResultadosDePrueba = {
      fecha: '2026-11-30',
      fuerza: p.protocolo.fuerza.map((f) =>
        f.medida === 'carga' ? { ejercicioId: f.ejercicioId, kg: 30, repeticiones: 8, rir: 2 } : f.medida === 'segundos' ? { ejercicioId: f.ejercicioId, segundos: 40 } : { ejercicioId: f.ejercicioId, repeticiones: 12, rir: 2 },
      ),
      resistencia: { minutos: 15 },
      movilidad: p.protocolo.movilidad.map((id, i) => ({ id, resultado: i === 0 ? ('limitada' as const) : ('bien' as const) })),
    };
    const v = valorarPrueba({ catalogo, resultados, nivelDeclarado: PREFERENCIAS.experiencia, pesoKg: PERSONA.pesoKg, prudente: p.contexto.prudente });
    if (!v.ok) throw new Error(v.motivo);
    // Nada de la valoración del motor se pierde al validarla.
    expect(esquemaValoracionDePrueba.parse(v.valoracion)).toEqual(v.valoracion);

    const guardada = await guardarPruebaDeNivel(
      { fecha: '2026-11-30', nivelDeclarado: PREFERENCIAS.experiencia, pesoKg: PERSONA.pesoKg, prudente: p.contexto.prudente, resultados, valoracion: v.valoracion, creada: '2026-11-30T18:00:00.000Z' },
      base,
    );
    expect(guardada.ok).toBe(true);
    const ultima = await leerUltimaPruebaDeNivel(base);
    expect(ultima?.resultados).toEqual(resultados);
    expect(ultima?.valoracion).toEqual(v.valoracion);

    const semana = semanaDelMotor(contexto({}, {}, ultima!.valoracion));
    const cargas = semana.sesiones.flatMap((s) => s.ejercicios.map((e) => e.carga));
    expect(cargas.some((c) => c.tipo === 'kg' && c.motivo === 'desde-prueba')).toBe(true);
  });

  it('se guardan todas y la vigente es la más reciente; borrar', async () => {
    const base = baseNueva();
    expect(await leerUltimaPruebaDeNivel(base)).toBeNull();
    const posterior = structuredClone(PRUEBA_DE_NIVEL_DE_PRUEBA);
    posterior.fecha = posterior.resultados.fecha = posterior.valoracion.fecha = '2027-01-25';
    const b = await guardarPruebaDeNivel(posterior, base);
    const a = await guardarPruebaDeNivel(PRUEBA_DE_NIVEL_DE_PRUEBA, base);
    expect((await leerPruebasDeNivel(base)).map((x) => x.fecha)).toEqual(['2026-11-30', '2027-01-25']);
    expect((await leerUltimaPruebaDeNivel(base))?.fecha).toBe('2027-01-25');
    if (!a.ok || !b.ok) throw new Error('sin pruebas');
    expect((await borrarPruebaDeNivel(b.valor.id, base)).ok).toBe(true);
    expect(await borrarPruebaDeNivel(b.valor.id, base)).toEqual({ ok: false, motivo: 'no-existe' });
    expect((await leerUltimaPruebaDeNivel(base))?.fecha).toBe('2026-11-30');
  });

  it('pruebas imposibles no se guardan', async () => {
    const base = baseNueva();
    const p = PRUEBA_DE_NIVEL_DE_PRUEBA;
    const malas: unknown[] = [
      { ...p, fecha: '2026-12-01' }, // no coincide con resultados ni valoración
      { ...p, pesoKg: 10 },
      { ...p, nivelDeclarado: 'experto' },
      { ...p, resultados: { ...p.resultados, fuerza: [{ ejercicioId: 'plancha', segundos: -3 }] } },
      { ...p, resultados: { ...p.resultados, movilidad: [{ id: 'espagat', resultado: 'bien' }] } },
      { ...p, valoracion: { ...p.valoracion, zonasConMolestia: ['oreja'] } },
      { ...p, valoracion: { ...p.valoracion, nivel: undefined } },
    ];
    for (const [i, mala] of malas.entries()) expect((await guardarPruebaDeNivel(mala, base)).ok, `caso ${i}`).toBe(false);
    expect(await base.pruebasDeNivel.count()).toBe(0);
  });
});

describe('sesión en curso y sesión hecha', () => {
  /** El avance tras hacer todas las series de todos los ejercicios con 20 kg (donde hay kilos) y lo máximo del rango. */
  function avanceCompleto(sesion: SesionDeEntreno, fecha: string): AvanceDeSesion {
    const inicial = avanceInicial(sesion, fecha, new Date(`${fecha}T18:00:00.000Z`));
    return {
      ...inicial,
      actualizada: `${fecha}T18:45:00.000Z`,
      fase: 'serie',
      posicion: { ejercicio: sesion.ejercicios.length - 1, serie: Math.max(0, sesion.ejercicios.at(-1)!.series - 1) },
      hechos: sesion.ejercicios.map((e) => ({
        series: Array.from({ length: e.series }, () => ({ kg: e.carga.tipo === 'kg' || e.carga.tipo === 'por-elegir' ? 20 : null, repeticiones: e.maximo, rir: e.rir })),
      })),
    };
  }

  it('empezar, guardar tras cada serie, cerrar la app, seguir y terminar: queda una sesión hecha y nada en curso', async () => {
    const base = baseNueva();
    const sesion = primeraSesion(semanaDelMotor(contexto()));
    const inicial = avanceInicial(sesion, LUNES, new Date('2026-12-07T18:00:00.000Z'), 'reducir');
    expect(inicial.hechos).toHaveLength(sesion.ejercicios.length);
    expect(inicial.fase).toBe(sesion.calentamiento.length > 0 ? 'calentamiento' : 'serie');
    expect((await empezarSesion(inicial, base)).ok).toBe(true);
    // Con una a medias no se empieza otra.
    expect(await empezarSesion(inicial, base)).toEqual({ ok: false, motivo: 'ya-existe' });

    const trasUnaSerie: AvanceDeSesion = {
      ...inicial,
      actualizada: '2026-12-07T18:06:00.000Z',
      fase: 'descanso',
      finDelDescanso: '2026-12-07T18:08:00.000Z',
      posicion: { ejercicio: 0, serie: 1 },
      hechos: inicial.hechos.map((h, i) => (i === 0 ? { series: [{ kg: 20, repeticiones: 10, rir: 2 }] } : h)),
    };
    expect((await guardarAvanceDeSesion(trasUnaSerie, base)).ok).toBe(true);

    // «Se cierra la app»: otra conexión a la misma base encuentra la sesión tal como quedó.
    const otraVez = new BaseTandem(base.name);
    const leida = await leerSesionEnCurso(otraVez);
    expect(leida).toEqual({ estado: 'ok', sesion: { ...trasUnaSerie, id: ID_DE_SESION_EN_CURSO } });
    otraVez.close();

    const completo = { ...avanceCompleto(sesion, LUNES), semaforo: 'reducir' as const };
    await guardarAvanceDeSesion(completo, base);
    const hecha = await terminarSesion(
      { terminada: '2026-12-07T18:50:00.000Z', completa: true, valoracion: 4, ...(sesion.cardio ? { minutosDeCardio: 8 } : {}), molestias: [{ tipo: 'agujetas', grupo: 'pecho' }] },
      base,
    );
    expect(hecha.ok).toBe(true);
    if (!hecha.ok) return;
    expect(hecha.valor).toMatchObject({ fecha: LUNES, dia: sesion.dia, tipo: sesion.tipo, descarga: false, completa: true, valoracion: 4, semaforo: 'reducir', empezada: '2026-12-07T18:00:00.000Z' });
    expect(hecha.valor.ejercicios.map((e) => [e.ejercicioId, e.seriesPrevistas, e.series.length])).toEqual(sesion.ejercicios.map((e) => [e.ejercicioId, e.series, e.series]));
    expect(hecha.valor.ejercicios[0]).toMatchObject({ minimo: sesion.ejercicios[0]!.minimo, maximo: sesion.ejercicios[0]!.maximo, rirObjetivo: sesion.ejercicios[0]!.rir, cargaPrevista: sesion.ejercicios[0]!.carga });
    expect(await leerSesionEnCurso(base)).toEqual({ estado: 'ninguna' });
    expect(await leerSesionesDelDia(LUNES, base)).toEqual([hecha.valor]);
  });

  it('el historial que sale de las sesiones hechas es el que pide el motor: con él sugiere kilos en vez de «a elegir»', async () => {
    const base = baseNueva();
    const ctx = contexto();
    const semana = semanaDelMotor(ctx);
    const sesion = primeraSesion(semana);
    const conCargaPorElegir = sesion.ejercicios.filter((e) => e.carga.tipo === 'por-elegir').map((e) => e.ejercicioId);
    expect(conCargaPorElegir.length).toBeGreaterThan(0);

    await empezarSesion(avanceCompleto(sesion, LUNES), base);
    const hecha = await terminarSesion({ terminada: '2026-12-07T18:50:00.000Z', completa: true }, base);
    if (!hecha.ok) throw new Error(JSON.stringify(hecha));

    const historial = historialDe(await leerSesiones(base));
    expect(historial).toHaveLength(sesion.ejercicios.length);
    expect(historial[0]).toEqual({
      fecha: LUNES,
      ejercicioId: sesion.ejercicios[0]!.ejercicioId,
      seriesPrevistas: sesion.ejercicios[0]!.series,
      minimo: sesion.ejercicios[0]!.minimo,
      maximo: sesion.ejercicios[0]!.maximo,
      rirObjetivo: sesion.ejercicios[0]!.rir,
      descarga: false,
      series: hecha.valor.ejercicios[0]!.series.map((s) => ({ kg: s.kg, repeticiones: s.repeticiones, rir: s.rir })),
    });

    const siguiente = generarSemana(ctx, { semilla: 20261123, semanaDelBloque: 1, fechaLunes: '2026-12-14', historial, anterior: semana });
    if (!siguiente.ok) throw new Error(siguiente.motivo);
    const cargaDe = new Map(siguiente.semana.sesiones.flatMap((s) => s.ejercicios.map((e) => [e.ejercicioId, e.carga] as const)));
    for (const id of conCargaPorElegir) {
      // Lo registrado es la referencia: el motor ya no pide elegir la carga a ciegas.
      expect(cargaDe.get(id)?.tipo, id).toBe('kg');
    }
  });

  it('los ejercicios saltados o sin series no entran en el historial', () => {
    const historial = historialDe([SESION_HECHA_DE_PRUEBA]);
    expect(historial.map((h) => h.ejercicioId)).toEqual(['press-banca-mancuernas']);
    // Sin la nota de la serie: el motor solo pide kilos, repeticiones y margen.
    expect(historial[0]!.series[1]).toEqual({ kg: 20, repeticiones: 10, rir: 2 });
    const sinNada = { ...SESION_HECHA_DE_PRUEBA, ejercicios: [{ ...SESION_HECHA_DE_PRUEBA.ejercicios[0]!, series: [] }] };
    expect(historialDe([sinNada])).toEqual([]);
  });

  it('terminar antes de tiempo guarda lo hecho hasta ese momento, con lo saltado marcado', async () => {
    const base = baseNueva();
    await empezarSesion({ ...SESION_EN_CURSO_DE_PRUEBA, hechos: [{ series: [{ kg: 18, repeticiones: 10 }] }, { series: [], saltado: true, nota: 'Sin tiempo' }] }, base);
    const hecha = await terminarSesion({ terminada: '2026-12-09T09:50:00.000Z', completa: false, nota: 'Tuve que irme' }, base);
    expect(hecha.ok && hecha.valor).toMatchObject({ completa: false, nota: 'Tuve que irme', molestias: [] });
    expect(hecha.ok && hecha.valor.ejercicios[1]).toMatchObject({ ejercicioId: 'plancha', saltado: true, nota: 'Sin tiempo', series: [] });
    // No se apuntó el cardio: no se da por hecho.
    expect(hecha.ok && hecha.valor.cardio).toBeUndefined();
  });

  it('si el cierre no vale, o lo guardado no se entiende, no se toca nada', async () => {
    const base = baseNueva();
    expect(await terminarSesion({ terminada: '2026-12-09T10:00:00.000Z', completa: true }, base)).toEqual({ ok: false, motivo: 'no-existe' });
    expect(await guardarAvanceDeSesion(SESION_EN_CURSO_DE_PRUEBA, base)).toEqual({ ok: false, motivo: 'no-existe' });

    await empezarSesion(SESION_EN_CURSO_DE_PRUEBA, base);
    expect(await terminarSesion({ terminada: 'luego', completa: true }, base)).toMatchObject({ ok: false, motivo: 'datos-no-validos' });
    expect(await terminarSesion({ terminada: '2026-12-09T10:00:00.000Z', completa: true, valoracion: 9 }, base)).toMatchObject({ ok: false, motivo: 'datos-no-validos' });
    // Terminada antes de empezar: el cierre tiene buena forma, pero la sesión resultante no vale.
    expect(await terminarSesion({ terminada: '2026-12-09T09:00:00.000Z', completa: true }, base)).toMatchObject({ ok: false, motivo: 'datos-no-validos' });
    expect((await leerSesionEnCurso(base)).estado).toBe('ok');
    expect(await base.sesionesHechas.count()).toBe(0);

    // Algo guardado con otra forma (otra versión de la app): se avisa, no se borra solo, y se puede descartar.
    await base.sesionEnCurso.put({ id: ID_DE_SESION_EN_CURSO, algo: 'raro' } as unknown as FilaSesionEnCurso);
    expect(await leerSesionEnCurso(base)).toEqual({ estado: 'no-valida' });
    expect(await terminarSesion({ terminada: '2026-12-09T10:00:00.000Z', completa: true }, base)).toMatchObject({ ok: false, motivo: 'datos-no-validos' });
    expect(await base.sesionEnCurso.count()).toBe(1);
    expect(await descartarSesionEnCurso(base)).toBe(true);
    expect(await descartarSesionEnCurso(base)).toBe(false);
    expect(await leerSesionEnCurso(base)).toEqual({ estado: 'ninguna' });
  });

  it('avances imposibles no se guardan', async () => {
    const base = baseNueva();
    const s = SESION_EN_CURSO_DE_PRUEBA;
    const malos: unknown[] = [
      { ...s, hechos: [{ series: [] }] }, // falta un ejercicio
      { ...s, posicion: { ejercicio: 5, serie: 0 } },
      { ...s, fase: 'salir' },
      { ...s, actualizada: '2026-12-09T09:00:00.000Z' },
      { ...s, sesion: { ...s.sesion, tipo: 'descanso' } },
      { ...s, hechos: [{ series: [{ kg: 18, repeticiones: -1 }] }, { series: [] }] },
      { ...s, hechos: [{ series: [{ kg: 5000, repeticiones: 10 }] }, { series: [] }] },
      { ...s, hechos: [{ series: [{ kg: 18, repeticiones: 10, rir: 50 }] }, { series: [] }] },
    ];
    for (const [i, malo] of malos.entries()) expect((await empezarSesion(malo, base)).ok, `caso ${i}`).toBe(false);
    expect(await base.sesionEnCurso.count()).toBe(0);
  });

  it('sesionHechaDe da siempre algo que cumple el esquema de sesión hecha', () => {
    const hecha = sesionHechaDe(SESION_EN_CURSO_DE_PRUEBA, { terminada: '2026-12-09T10:00:00.000Z', completa: true, minutosDeCardio: 10 });
    expect(esquemaSesionHecha.safeParse(hecha).success).toBe(true);
    expect(hecha.cardio).toEqual({ modalidad: 'andar', minutos: 10 });
  });

  it('registrar, corregir, consultar y borrar sesiones hechas', async () => {
    const base = baseNueva();
    const lunes = await registrarSesion(SESION_HECHA_DE_PRUEBA, base);
    const viernes = await registrarSesion({ ...SESION_HECHA_DE_PRUEBA, fecha: '2026-12-11', dia: 'vie', empezada: '2026-12-11T18:00:00.000Z', terminada: '2026-12-11T19:00:00.000Z' }, base);
    if (!lunes.ok || !viernes.ok) throw new Error('sin sesiones');
    expect((await leerSesionesEntre('2026-12-07', '2026-12-13', base)).map((s) => s.fecha)).toEqual(['2026-12-07', '2026-12-11']);
    expect(await leerSesionesEntre('2026-12-08', '2026-12-10', base)).toEqual([]);
    expect(await leerSesionesDelDia('2026-12-11', base)).toHaveLength(1);
    await expect(leerSesionesDelDia('11/12/2026', base)).rejects.toThrow(RangeError);

    const corregida = await corregirSesion(lunes.valor.id, { ...SESION_HECHA_DE_PRUEBA, valoracion: 2 }, base);
    expect(corregida.ok && corregida.valor.valoracion).toBe(2);
    expect(await corregirSesion(999, SESION_HECHA_DE_PRUEBA, base)).toEqual({ ok: false, motivo: 'no-existe' });
    expect((await borrarSesion(viernes.valor.id, base)).ok).toBe(true);
    expect(await borrarSesion(viernes.valor.id, base)).toEqual({ ok: false, motivo: 'no-existe' });
    expect(await leerSesiones(base)).toHaveLength(1);
  });

  it('sesiones hechas imposibles no se guardan', async () => {
    const base = baseNueva();
    const s = SESION_HECHA_DE_PRUEBA;
    const malas: unknown[] = [
      { ...s, terminada: '2026-12-07T17:00:00.000Z' },
      { ...s, tipo: 'descanso' },
      { ...s, fecha: '2026-12-32' },
      { ...s, valoracion: 0 },
      { ...s, molestias: [{ tipo: 'agujetas' }] }, // sin decir dónde
      { ...s, molestias: [{ tipo: 'picor', zona: 'codo' }] },
      { ...s, ejercicios: [{ ...s.ejercicios[0]!, series: [{ kg: 'veinte', repeticiones: 10 }] }] },
      { ...s, ejercicios: [{ ...s.ejercicios[0]!, seriesPrevistas: 2.5 }] },
    ];
    for (const [i, mala] of malas.entries()) expect((await registrarSesion(mala, base)).ok, `caso ${i}`).toBe(false);
    expect(await base.sesionesHechas.count()).toBe(0);
  });

  it('lo cumplido cada semana es lo que el motor pide para saber qué semana del bloque toca', () => {
    const semana = (lunes: string) => ({ fechaLunes: lunes, semana: SEMANA_DE_ENTRENO_DE_PRUEBA.semana });
    // Dos sesiones previstas por semana. Semana 1: las dos hechas. Semana 2: ninguna. Semana 3: una.
    const cumplimiento = cumplimientoPorSemana(
      [semana('2026-12-14'), semana('2026-12-07'), semana('2026-12-21')],
      [{ fecha: '2026-12-07' }, { fecha: '2026-12-13' }, { fecha: '2026-12-27' }, { fecha: '2026-11-30' }],
    );
    expect(cumplimiento).toEqual([
      { fechaLunes: '2026-12-07', previstas: 2, hechas: 2 },
      { fechaLunes: '2026-12-14', previstas: 2, hechas: 0 },
      { fechaLunes: '2026-12-21', previstas: 2, hechas: 1 },
    ]);
    // El motor: avanza tras la primera, repite la segunda (nada hecho) y avanza tras la tercera.
    expect(semanaDelBloqueSegunLoHecho(cumplimiento)).toEqual({ semanaDelBloque: 2, bloques: 0 });
  });
});

describe('chequeo de recuperación del día', () => {
  it('uno por día: guardar otra vez lo corrige; el motor recibe sueño y energía', async () => {
    const base = baseNueva();
    expect(await leerChequeo('2026-12-09', base)).toBeNull();
    expect((await guardarChequeo(CHEQUEO_DE_PRUEBA, base)).ok).toBe(true);
    const leido = await leerChequeo('2026-12-09', base);
    expect(leido).toEqual(CHEQUEO_DE_PRUEBA);
    const estado = estadoDelDiaDe(leido);
    expect(estado).toEqual({ horasDeSueno: 6, energia: 2 });
    expect(semaforoDe(estado)).toEqual({ semaforo: 'reducir', motivos: ['sueno', 'energia'] });

    // El motor ajusta la sesión con ese estado.
    const ctx = contexto();
    const sesion = primeraSesion(semanaDelMotor(ctx));
    const ajustada = ajustarPorRecuperacion(ctx, sesion, estado);
    expect(ajustada.semaforo).toBe('reducir');
    expect(ajustada.sesion.ejercicios[0]!.series).toBeLessThanOrEqual(sesion.ejercicios[0]!.series);

    await guardarChequeo({ ...CHEQUEO_DE_PRUEBA, horasDeSueno: 8, energia: 4, molestias: [] }, base);
    expect(await base.chequeos.count()).toBe(1);
    expect(semaforoDe(estadoDelDiaDe(await leerChequeo('2026-12-09', base))).semaforo).toBe('normal');
  });

  it('«Ahora no» se recuerda sin respuestas; sin chequeo el motor no ajusta nada', async () => {
    const base = baseNueva();
    const apartado = { fecha: '2026-12-10', molestias: [], apartado: true, actualizado: '2026-12-10T07:00:00.000Z' };
    expect((await guardarChequeo(apartado, base)).ok).toBe(true);
    expect(estadoDelDiaDe(await leerChequeo('2026-12-10', base))).toEqual({});
    expect(estadoDelDiaDe(null)).toEqual({});
    expect(semaforoDe({}).semaforo).toBe('normal');
    await guardarChequeo(CHEQUEO_DE_PRUEBA, base);
    expect((await leerChequeosEntre('2026-12-01', '2026-12-31', base)).map((c) => c.fecha)).toEqual(['2026-12-09', '2026-12-10']);
    expect((await borrarChequeo('2026-12-10', base)).ok).toBe(true);
    expect(await borrarChequeo('2026-12-10', base)).toEqual({ ok: false, motivo: 'no-existe' });
  });

  it('chequeos imposibles no se guardan', async () => {
    const base = baseNueva();
    const c = CHEQUEO_DE_PRUEBA;
    const malos: unknown[] = [
      { ...c, horasDeSueno: 30 },
      { ...c, energia: 0 },
      { ...c, energia: 3.5 },
      { ...c, sensaciones: 6 },
      { ...c, apartado: true }, // apartado y con respuestas
      { fecha: c.fecha, molestias: [], actualizado: c.actualizado }, // sin nada
      { fecha: c.fecha, origenDelSueno: 'salud', energia: 3, molestias: [], actualizado: c.actualizado },
      { ...c, molestias: [{ tipo: 'dolor', zona: 'oreja' }] },
      { ...c, fecha: 'hoy' },
    ];
    for (const [i, malo] of malos.entries()) expect((await guardarChequeo(malo, base)).ok, `caso ${i}`).toBe(false);
    expect(await base.chequeos.count()).toBe(0);
  });
});
