import { describe, expect, it } from 'vitest';
import datos from '../../datos/ejercicios/ejercicios.json';
import { crearCatalogo } from '../../datos/ejercicios/base';
import { EXCLUIDOS_POR_RIESGO, SOLO_CON_EXPERIENCIA, afectaA, interpretarLimitaciones, permitidoPorRiesgo } from './limitaciones';

const catalogo = crearCatalogo(datos);
const ej = (id: string) => {
  const e = catalogo.porId(id);
  if (!e) throw new Error(`no existe ${id}`);
  return e;
};

describe('interpretar limitaciones', () => {
  it('reconoce las zonas del cuestionario', () => {
    const r = interpretarLimitaciones(['Hombro', 'Codo', 'Muñeca', 'Cuello', 'Zona lumbar', 'Cadera', 'Rodilla', 'Tobillo']);
    expect(r.zonas).toEqual(['rodilla', 'tobillo', 'cadera', 'lumbar', 'hombro', 'codo', 'muneca', 'cuello']);
    expect(r.sinReconocer).toEqual([]);
    expect(r.salud).toEqual([]);
  });

  it('reconoce frases, plurales y sinónimos', () => {
    expect(interpretarLimitaciones(['rodillas']).zonas).toEqual(['rodilla']);
    expect(interpretarLimitaciones(['hernia discal']).zonas).toEqual(['lumbar']);
    expect(interpretarLimitaciones(['lumbago']).zonas).toEqual(['lumbar']);
    expect(interpretarLimitaciones(['epicondilitis']).zonas).toEqual(['codo']);
    expect(interpretarLimitaciones(['cervicales']).zonas).toEqual(['cuello']);
  });

  it('las palabras de salud se marcan aparte, también junto a una zona', () => {
    const r = interpretarLimitaciones(['me duele la rodilla derecha', 'hipertensión']);
    expect(r.zonas).toEqual(['rodilla']);
    expect(r.salud).toEqual(['me duele la rodilla derecha', 'hipertensión']);
  });

  it('las palabras cortas no encuentran otras más largas: "piernas" no es "pie"', () => {
    const r = interpretarLimitaciones(['piernas']);
    expect(r.zonas).toEqual([]);
    expect(r.sinReconocer).toEqual(['piernas']);
    expect(interpretarLimitaciones(['pies planos']).zonas).toEqual(['tobillo']);
  });

  it('"ninguna" no es una limitación; lo desconocido se devuelve aparte', () => {
    expect(interpretarLimitaciones(['Ninguna', 'nada'])).toEqual({ zonas: [], salud: [], sinReconocer: [] });
    expect(interpretarLimitaciones(['zarzaparrilla']).sinReconocer).toEqual(['zarzaparrilla']);
  });
});

describe('qué excluye cada zona', () => {
  it('rodilla: sentadillas, zancadas, prensa, extensiones, curl femoral y saltos', () => {
    for (const id of ['sentadilla-barra', 'sentadilla-sin-peso', 'prensa', 'zancadas-mancuernas', 'extension-cuadriceps', 'curl-femoral-tumbado', 'salto-cajon', 'bici-estatica']) {
      expect(afectaA('rodilla', ej(id)), id).toBe(true);
    }
    for (const id of ['press-banca-mancuernas', 'remo-polea-baja', 'puente-gluteos', 'hip-thrust-barra']) expect(afectaA('rodilla', ej(id)), id).toBe(false);
  });

  it('hombro: press por encima de la cabeza, tracciones verticales, aislamientos de hombro y press con barra', () => {
    for (const id of ['press-militar-barra', 'press-hombro-mancuernas', 'elevaciones-laterales', 'jalon-agarre-ancho', 'dominadas', 'press-banca-barra', 'fondos-maquina', 'aperturas-mancuernas', 'face-pull']) {
      expect(afectaA('hombro', ej(id)), id).toBe(true);
    }
    for (const id of ['press-banca-mancuernas', 'press-pecho-maquina', 'remo-polea-baja', 'sentadilla-goblet']) expect(afectaA('hombro', ej(id)), id).toBe(false);
  });

  it('lumbar: todo lo que carga la zona lumbar, aunque sea como secundario, y las bisagras', () => {
    for (const id of ['peso-muerto', 'peso-muerto-rumano', 'sentadilla-barra', 'sentadilla-mancuernas', 'remo-barra', 'hiperextensiones', 'puente-gluteos', 'giro-ruso', 'rueda-abdominal', 'remo-ergometro']) {
      expect(afectaA('lumbar', ej(id)), id).toBe(true);
    }
    for (const id of ['prensa', 'press-pecho-maquina', 'remo-polea-baja', 'plancha', 'curl-femoral-tumbado']) expect(afectaA('lumbar', ej(id)), id).toBe(false);
  });

  it('muñeca: flexiones y apoyos en las manos', () => {
    for (const id of ['flexiones', 'flexiones-cerradas', 'curl-muneca-barra', 'press-banca-barra']) expect(afectaA('muneca', ej(id)), id).toBe(true);
    expect(afectaA('muneca', ej('press-pecho-maquina'))).toBe(false);
  });
});

describe('riesgo', () => {
  it('los excluidos y los de experiencia existen en la base', () => {
    for (const id of [...EXCLUIDOS_POR_RIESGO, ...SOLO_CON_EXPERIENCIA]) expect(catalogo.porId(id), id).toBeDefined();
  });

  it('los excluidos nunca; los exigentes solo desde intermedio y sin modo prudente', () => {
    expect(permitidoPorRiesgo(ej('flexiones-pino'), 'avanzado', false)).toBe(false);
    expect(permitidoPorRiesgo(ej('peso-muerto'), 'principiante', false)).toBe(false);
    expect(permitidoPorRiesgo(ej('peso-muerto'), 'intermedio', false)).toBe(true);
    expect(permitidoPorRiesgo(ej('peso-muerto'), 'avanzado', true)).toBe(false);
    expect(permitidoPorRiesgo(ej('prensa'), 'principiante', true)).toBe(true);
  });
});
