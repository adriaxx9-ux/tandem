import { beforeAll, describe, expect, it } from 'vitest';
import { cargarCatalogo, type CatalogoDeEjercicios } from '../../datos/ejercicios/base';
import type { Perfil } from '../../datos/perfil';
import { PERFIL_DE_PRUEBA } from '../../datos/perfilDePrueba';
import { problemasDeLaSemana } from '../../motor/entreno';
import {
  LUNES_DE_REFERENCIA,
  bloqueDeHoy,
  cambiarEnLaSemana,
  entrenoDePerfil,
  esDeFuerza,
  moverEnLaSemana,
  opcionesDeCambio,
  ordenarAvisos,
  proximaSesion,
  semillaDelBloque,
  sesionDelDia,
  type MotivoPrudente,
} from './entrenoDePerfil';
import { seriesDeLaSesion, seriesQueQuedan, siguientePosicion } from './sesionEnCurso';
import { textoDePlanIncompleto, textoSinPlan, textosDeAvisos } from './textosDeEntreno';

let catalogo: CatalogoDeEjercicios;

beforeAll(async () => {
  catalogo = await cargarCatalogo();
});

const HOY = '2026-11-28';

function conEntreno(cambio: Partial<Perfil['entreno']>, resto: Partial<Perfil> = {}): Perfil {
  return { ...PERFIL_DE_PRUEBA, ...resto, entreno: { ...PERFIL_DE_PRUEBA.entreno, ...cambio } };
}

function planDe(perfil: Perfil, hoy = HOY) {
  const r = entrenoDePerfil(perfil, hoy, catalogo);
  if (!r.ok) throw new Error(`Sin plan: ${JSON.stringify(r)}`);
  return r;
}

describe('bloque de cuatro semanas y semilla', () => {
  it('la primera vez es la semana 0 y, sin sesiones registradas, no avanza aunque pase el tiempo (E6)', () => {
    expect(bloqueDeHoy(PERFIL_DE_PRUEBA, HOY)).toEqual({
      inicio: LUNES_DE_REFERENCIA,
      bloques: 0,
      semanaDelBloque: 0,
      fechaLunes: '2026-11-23',
      diaDeHoy: 'sab',
    });
    for (const dia of ['2026-11-23', '2026-12-14', '2027-03-01']) expect(bloqueDeHoy(PERFIL_DE_PRUEBA, dia).semanaDelBloque).toBe(0);
  });

  it('con semanas hechas avanza como dice el motor, y la cuarta es la de descarga', () => {
    const perfil: Perfil = { ...PERFIL_DE_PRUEBA, objetivo: { ...PERFIL_DE_PRUEBA.objetivo, fechaInicio: '2026-11-25' } };
    const hecha = { previstas: 3, hechas: 3 };
    expect(bloqueDeHoy(perfil, HOY)).toMatchObject({ inicio: '2026-11-23', semanaDelBloque: 0 });
    expect(bloqueDeHoy(perfil, '2026-12-14', [hecha, hecha, hecha])).toMatchObject({ semanaDelBloque: 3, bloques: 0 });
    expect(bloqueDeHoy(perfil, '2026-12-21', [hecha, hecha, hecha, hecha])).toMatchObject({ semanaDelBloque: 0, bloques: 1 });
    expect(bloqueDeHoy(perfil, '2026-12-21', [hecha, { previstas: 3, hechas: 0 }, hecha])).toMatchObject({ semanaDelBloque: 2 });
  });

  it('la semilla es el lunes de inicio escrito como número, más los bloques terminados', () => {
    expect(semillaDelBloque('2026-11-09')).toBe(20261109);
    expect(semillaDelBloque('2026-11-09', 2)).toBe(20261111);
  });
});

describe('plan del perfil de prueba', () => {
  it('da un plan que cumple las garantías del motor', () => {
    const plan = planDe(PERFIL_DE_PRUEBA);
    expect(problemasDeLaSemana(plan.contexto, plan.semana)).toEqual([]);
    expect(plan.semana.semilla).toBe(20260105);
    expect(plan.semana.semanaDelBloque).toBe(0);
    expect(plan.semana.fechaLunes).toBe('2026-11-23');
    // Lunes, miércoles y viernes de fuerza, como pide el perfil.
    expect(plan.semana.sesiones.filter(esDeFuerza).map((s) => s.dia)).toEqual(['lun', 'mie', 'vie']);
    // Sin prueba de nivel ni registros, ninguna carga en kilos: todas a elegir o sin kilos.
    const cargas = plan.semana.sesiones.flatMap((s) => s.ejercicios.map((e) => e.carga.tipo));
    expect(cargas).not.toContain('kg');
    expect(cargas).toContain('por-elegir');
    expect(ordenarAvisos(plan.semana.avisos).cargasProvisionales).toBeGreaterThan(0);
  });

  it('la misma entrada da el mismo plan, y otro día de la misma semana también', () => {
    const a = planDe(PERFIL_DE_PRUEBA);
    const b = planDe(PERFIL_DE_PRUEBA);
    const lunes = planDe(PERFIL_DE_PRUEBA, '2026-11-23');
    expect(b.semana).toEqual(a.semana);
    expect(lunes.semana).toEqual(a.semana);
    expect(lunes.bloque.diaDeHoy).toBe('lun');
  });

  it('sin registros, semanas después el plan es el mismo: no se adelanta ni cambia de ejercicios', () => {
    const perfil: Perfil = { ...PERFIL_DE_PRUEBA, objetivo: { ...PERFIL_DE_PRUEBA.objetivo, fechaInicio: '2026-11-25' } };
    const antes = planDe(perfil, '2026-11-25');
    const despues = planDe(perfil, '2026-12-16');
    expect(despues.semana.descarga).toBe(false);
    expect(despues.semana.semanaDelBloque).toBe(0);
    const ids = (p: typeof antes) => p.semana.sesiones.flatMap((s) => s.ejercicios.map((e) => e.ejercicioId));
    expect(ids(despues)).toEqual(ids(antes));
    const series = (p: typeof antes) => p.semana.sesiones.reduce((n, s) => n + seriesDeLaSesion(s), 0);
    expect(series(despues)).toBe(series(antes));
    expect(problemasDeLaSemana(despues.contexto, despues.semana)).toEqual([]);
  });

  it('las cargas a elegir dan un solo margen por serie (E4)', () => {
    const plan = planDe(PERFIL_DE_PRUEBA);
    for (const e of plan.semana.sesiones.flatMap((s) => s.ejercicios)) {
      if (e.carga.tipo === 'por-elegir') expect(e.carga.rirMinimo).toBe(e.rir);
    }
  });
});

describe('textos de seguridad (TE1, TE2, TE4)', () => {
  it('sin plan por una limitación de profesional, se dice cuál y que el ejercicio también necesita criterio profesional', () => {
    const r = entrenoDePerfil(conEntreno({ limitaciones: ['embarazada de 5 meses'] }), HOY, catalogo);
    expect(r).toMatchObject({ ok: false, motivo: 'requiere-profesional', limitacionesDeProfesional: ['embarazada de 5 meses'] });
    if (r.ok) return;
    const t = textoSinPlan(r.motivo, r.limitacionesDeProfesional);
    expect(t.parrafos.join(' ')).toContain('«embarazada de 5 meses»');
    expect(t.parrafos.join(' ')).toContain('No significa que no debas moverte');
    expect(textoSinPlan('requiere-profesional').parrafos.join(' ')).toContain('también para el ejercicio');
  });

  it('con una zona limitada se enseña qué se ha quitado y que el plan no trata la lesión', () => {
    const plan = planDe(conEntreno({ limitaciones: ['rodilla'] }));
    const quitados = plan.contexto.quitadosPorZona.map((q) => ({ zona: q.zona, nombres: q.ejercicios.map((e) => e.nombre) }));
    const avisos = textosDeAvisos(ordenarAvisos(plan.semana.avisos), true, quitados);
    const profesional = avisos.find((a) => a.clave === 'profesional')?.texto ?? '';
    expect(profesional).toMatch(/Por la rodilla se han quitado \d+ ejercicios/);
    expect(profesional).toContain('El plan no trata ninguna lesión');
    expect(avisos.find((a) => a.clave === 'prudente')).toBeDefined();
  });

  it('con cargas a elegir se explica la toma de contacto y qué es el margen', () => {
    const plan = planDe(PERFIL_DE_PRUEBA);
    const cargas = textosDeAvisos(ordenarAvisos(plan.semana.avisos)).find((a) => a.clave === 'cargas')?.texto ?? '';
    expect(cargas).toContain('toma de contacto');
    expect(cargas).toContain('repeticiones que aún podrías hacer');
  });

  it('zona media y gemelos cortos por tiempo no se avisan cada semana (RE8)', () => {
    const plan = planDe(PERFIL_DE_PRUEBA);
    for (const v of ordenarAvisos(plan.semana.avisos).volumenBajo) {
      if (v.causa === 'tiempo-o-topes') expect(['abdomen', 'gemelos']).not.toContain(v.grupo);
    }
  });

  it('los motivos del modo prudente se unen en una frase bien construida, con la edad del motor', () => {
    const base = { ...ordenarAvisos([]) };
    const texto = (prudente: MotivoPrudente[]): string => textosDeAvisos({ ...base, prudente }).find((a) => a.clave === 'prudente')?.texto ?? '';
    expect(texto(['salud-delicada', 'edad'])).toMatch(/^Has indicado una enfermedad, una medicación o una lesión seria y tienes 65 años o más\. Por eso el plan va/);
    expect(texto(['edad'])).toMatch(/^Tienes 65 años o más\. Por eso/);
    expect(texto(['salud-delicada', 'edad', 'limitacion'])).toMatch(/lesión seria; tienes 65 años o más; y has indicado una zona del cuerpo con limitación\. Por eso/);
    for (const t of [texto(['salud-delicada', 'edad']), texto(['edad', 'limitacion']), texto(['limitacion', 'edad'])]) expect(t).not.toContain('por tu edad');
  });
});

describe('plan incompleto (E15)', () => {
  const SIN_MATERIAL = { lugar: 'casa' as const, material: [], limitaciones: ['rodilla'] };

  it('en casa sin material y con la rodilla limitada, el aviso va arriba con el texto del revisor y las cifras del motor', () => {
    const plan = planDe(conEntreno(SIN_MATERIAL));
    expect(problemasDeLaSemana(plan.contexto, plan.semana)).toEqual([]);
    const deFuerza = plan.semana.sesiones.filter(esDeFuerza);
    const menor = Math.min(...deFuerza.map((s) => s.ejercicios.length));
    expect(menor).toBeLessThanOrEqual(2);
    const ordenados = ordenarAvisos(plan.semana.avisos);
    expect(ordenados.planIncompleto).toMatchObject({ ejercicios: menor, sinBandasNiMancuernas: true });
    expect(ordenados.planIncompleto?.grupos.length).toBeGreaterThan(0);
    const aviso = textosDeAvisos(ordenados).find((a) => a.clave === 'incompleto');
    expect(aviso).toMatchObject({ titulo: 'Plan incompleto', seguridad: false, arriba: true });
    expect(aviso?.texto).toMatch(/^Con tu material y tus limitaciones, el plan no tiene ejercicios para /);
    expect(aviso?.texto).toContain(`Por eso hay sesiones de solo ${menor} ejercicios.`);
    expect(aviso?.texto).toContain('No es un entrenamiento completo: es lo que la app puede proponer con seguridad. Las limitaciones no se quitan para cuadrar el plan.');
    expect(aviso?.texto).toMatch(/Con unas bandas elásticas o unas mancuernas habría más ejercicios posibles\.$/);
  });

  it('el texto es el literal del revisor; la frase de las bandas solo sale si faltan bandas y mancuernas', () => {
    expect(textoDePlanIncompleto({ grupos: ['espalda', 'isquios'], ejercicios: 2, sinBandasNiMancuernas: true })).toBe(
      'Con tu material y tus limitaciones, el plan no tiene ejercicios para espalda e isquiotibiales. Por eso hay sesiones de solo 2 ejercicios. No es un entrenamiento completo: es lo que la app puede proponer con seguridad. Las limitaciones no se quitan para cuadrar el plan. Con unas bandas elásticas o unas mancuernas habría más ejercicios posibles.',
    );
    const conMancuernas = textoDePlanIncompleto({ grupos: ['cuadriceps'], ejercicios: 1, sinBandasNiMancuernas: false });
    expect(conMancuernas).toContain('Por eso hay sesiones de solo 1 ejercicio.');
    expect(conMancuernas).not.toContain('bandas');
    // Variante sin grupos (sesiones cortas solo por los minutos): texto propio, pendiente de revisión.
    const porMinutos = textoDePlanIncompleto({ grupos: [], ejercicios: 2, sinBandasNiMancuernas: false });
    expect(porMinutos).toContain('sesiones de solo 2 ejercicios');
    expect(porMinutos).toContain('No es un entrenamiento completo');
    expect(porMinutos).not.toContain('limitaciones');
  });

  it('un plan con sesiones completas no lleva el aviso', () => {
    const plan = planDe(PERFIL_DE_PRUEBA);
    expect(Math.min(...plan.semana.sesiones.filter(esDeFuerza).map((s) => s.ejercicios.length))).toBeGreaterThan(2);
    expect(ordenarAvisos(plan.semana.avisos).planIncompleto).toBeUndefined();
    expect(textosDeAvisos(ordenarAvisos(plan.semana.avisos)).some((a) => a.clave === 'incompleto')).toBe(false);
  });

  it('cambiar un ejercicio en un plan incompleto sigue cumpliendo las garantías', () => {
    const plan = planDe(conEntreno(SIN_MATERIAL));
    let cambios = 0;
    for (const sesion of plan.semana.sesiones.filter(esDeFuerza)) {
      for (let i = 0; i < sesion.ejercicios.length; i++) {
        for (const nuevo of opcionesDeCambio(plan.contexto, sesion, i)) {
          const r = cambiarEnLaSemana(plan.contexto, plan.semana, sesion.dia, i, nuevo.id);
          if (!r.ok) continue;
          cambios++;
          expect(problemasDeLaSemana(plan.contexto, r.semana), `${sesion.dia} ${i} ${nuevo.id}`).toEqual([]);
        }
      }
    }
    expect(cambios).toBeGreaterThan(0);
  });
});

describe('sin plan', () => {
  it('con una situación que requiere un profesional no hay plan', () => {
    const perfil: Perfil = { ...PERFIL_DE_PRUEBA, requiereProfesional: true, objetivo: { tipo: 'mantener' } };
    const r = entrenoDePerfil(perfil, HOY, catalogo);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.motivo).toBe('requiere-profesional');
  });

  it('con una edad fuera de los límites lo dice en lugar de fallar', () => {
    const r = entrenoDePerfil({ ...PERFIL_DE_PRUEBA, fechaNacimiento: '2020-01-01' }, HOY, catalogo);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.motivo).toBe('edad-no-valida');
  });

  it('sin ningún ejercicio de fuerza posible no hay plan, y se devuelve lo que no se ha reconocido', () => {
    const soloCardio = { ejercicios: catalogo.ejercicios.filter((e) => e.tipo !== 'fuerza') };
    const r = entrenoDePerfil(conEntreno({ material: ['TRX'], limitaciones: ['zarzaparrilla'] }), HOY, soloCardio);
    expect(r).toEqual({
      ok: false,
      motivo: 'sin-ejercicios',
      detalle: expect.any(String),
      sinReconocer: { material: ['TRX'], limitaciones: ['zarzaparrilla'] },
      limitacionesDeProfesional: [],
    });
  });

  it('una limitación que no se reconoce pone el plan en modo prudente y se devuelve para avisar', () => {
    const plan = planDe(conEntreno({ limitaciones: ['zarzaparrilla'] }));
    const avisos = ordenarAvisos(plan.semana.avisos);
    expect(plan.contexto.prudente).toBe(true);
    expect(avisos.prudente).toContain('limitacion-no-reconocida');
    expect(avisos.limitacionesSinReconocer).toEqual(['zarzaparrilla']);
    expect(avisos.consultarPorSalud).toBe(true);
  });

  it('una zona reconocida pide consultar y un material desconocido se avisa', () => {
    const plan = planDe(conEntreno({ limitaciones: ['rodilla'], lugar: 'casa', material: ['mancuernas', 'TRX'] }));
    const avisos = ordenarAvisos(plan.semana.avisos);
    expect(avisos.zonas).toEqual(['rodilla']);
    expect(avisos.materialSinReconocer).toEqual(['TRX']);
  });
});

describe('cambios en memoria', () => {
  it('cambiar un ejercicio por un equivalente mantiene las garantías', () => {
    const plan = planDe(PERFIL_DE_PRUEBA);
    const lunes = sesionDelDia(plan.semana, 'lun');
    if (!lunes) throw new Error('Sin sesión el lunes');
    const opciones = opcionesDeCambio(plan.contexto, lunes, 0);
    expect(opciones.length).toBeGreaterThan(0);
    const nuevo = opciones[0];
    if (!nuevo) throw new Error('Sin opciones');
    expect(lunes.ejercicios.map((e) => e.ejercicioId)).not.toContain(nuevo.id);
    const r = cambiarEnLaSemana(plan.contexto, plan.semana, 'lun', 0, nuevo.id);
    if (!r.ok) throw new Error(`No se ha podido cambiar: ${r.motivo}`);
    expect(sesionDelDia(r.semana, 'lun')?.ejercicios[0]?.ejercicioId).toBe(nuevo.id);
    expect(problemasDeLaSemana(plan.contexto, r.semana)).toEqual([]);
  });

  it('mover un día lleva la sesión al día nuevo, y a un día con sesión las intercambia', () => {
    const plan = planDe(PERFIL_DE_PRUEBA);
    const r = moverEnLaSemana(plan.semana, 'lun', 'mar');
    if (!r.ok) throw new Error(r.motivo);
    expect(sesionDelDia(r.semana, 'lun')).toBeUndefined();
    expect(sesionDelDia(r.semana, 'mar')?.fecha).toBe('2026-11-24');
    const cambio = moverEnLaSemana(plan.semana, 'lun', 'mie');
    if (!cambio.ok) throw new Error(cambio.motivo);
    expect(sesionDelDia(cambio.semana, 'mie')?.variante).toBe(sesionDelDia(plan.semana, 'lun')?.variante);
    expect(moverEnLaSemana(plan.semana, 'lun', 'lun').ok).toBe(false);
  });

  it('la próxima sesión de fuerza da la vuelta a la semana', () => {
    const plan = planDe(PERFIL_DE_PRUEBA);
    expect(proximaSesion(plan.semana, 'sab')?.dia).toBe('lun');
    expect(proximaSesion(plan.semana, 'lun')?.dia).toBe('mie');
  });
});

describe('avance del modo sesión', () => {
  it('recorre todas las series de todos los ejercicios y termina', () => {
    const plan = planDe(PERFIL_DE_PRUEBA);
    const sesion = sesionDelDia(plan.semana, 'lun');
    if (!sesion) throw new Error('Sin sesión');
    let pos: { ejercicio: number; serie: number } | null = { ejercicio: 0, serie: 0 };
    let pasos = 0;
    while (pos) {
      expect(seriesQueQuedan(sesion, pos)).toBe(seriesDeLaSesion(sesion) - pasos);
      pasos++;
      pos = siguientePosicion(sesion, pos);
    }
    expect(pasos).toBe(seriesDeLaSesion(sesion));
  });
});
