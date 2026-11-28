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
} from './entrenoDePerfil';
import { seriesDeLaSesion, seriesQueQuedan, siguientePosicion } from './sesionEnCurso';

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
  it('sin fecha de inicio del objetivo, cuenta semanas desde el lunes de referencia', () => {
    // Del lunes 5 de enero al lunes 23 de noviembre de 2026 van 46 semanas: 11 bloques (44) y 2 semanas más.
    expect(bloqueDeHoy(PERFIL_DE_PRUEBA, HOY)).toEqual({
      inicio: '2026-11-09',
      semanaDelBloque: 2,
      fechaLunes: '2026-11-23',
      diaDeHoy: 'sab',
    });
    expect(bloqueDeHoy(PERFIL_DE_PRUEBA, LUNES_DE_REFERENCIA).semanaDelBloque).toBe(0);
  });

  it('con fecha de inicio, el bloque empieza el lunes de esa semana y la cuarta es la de descarga', () => {
    const perfil: Perfil = { ...PERFIL_DE_PRUEBA, objetivo: { ...PERFIL_DE_PRUEBA.objetivo, fechaInicio: '2026-11-25' } };
    expect(bloqueDeHoy(perfil, HOY)).toMatchObject({ inicio: '2026-11-23', semanaDelBloque: 0 });
    expect(bloqueDeHoy(perfil, '2026-12-14')).toMatchObject({ inicio: '2026-11-23', semanaDelBloque: 3 });
    expect(bloqueDeHoy(perfil, '2026-12-21')).toMatchObject({ inicio: '2026-12-21', semanaDelBloque: 0 });
  });

  it('la semilla es la fecha de inicio del bloque escrita como número', () => {
    expect(semillaDelBloque('2026-11-09')).toBe(20261109);
  });
});

describe('plan del perfil de prueba', () => {
  it('da un plan que cumple las garantías del motor', () => {
    const plan = planDe(PERFIL_DE_PRUEBA);
    expect(problemasDeLaSemana(plan.contexto, plan.semana)).toEqual([]);
    expect(plan.semana.semilla).toBe(20261109);
    expect(plan.semana.semanaDelBloque).toBe(2);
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

  it('dentro de un bloque se conservan los ejercicios, y la descarga baja las series', () => {
    const perfil: Perfil = { ...PERFIL_DE_PRUEBA, objetivo: { ...PERFIL_DE_PRUEBA.objetivo, fechaInicio: '2026-11-25' } };
    const carga = planDe(perfil, '2026-11-25');
    const descarga = planDe(perfil, '2026-12-16');
    expect(descarga.semana.descarga).toBe(true);
    const ids = (p: typeof carga) => p.semana.sesiones.flatMap((s) => s.ejercicios.map((e) => e.ejercicioId));
    expect(ids(descarga)).toEqual(ids(carga));
    const series = (p: typeof carga) => p.semana.sesiones.reduce((n, s) => n + seriesDeLaSesion(s), 0);
    expect(series(descarga)).toBeLessThan(series(carga));
    expect(problemasDeLaSemana(descarga.contexto, descarga.semana)).toEqual([]);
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
    expect(r).toEqual({ ok: false, motivo: 'sin-ejercicios', detalle: expect.any(String), sinReconocer: { material: ['TRX'], limitaciones: ['zarzaparrilla'] } });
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
