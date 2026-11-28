import { describe, expect, it } from 'vitest';
import datos from '../../datos/ejercicios/ejercicios.json';
import { crearCatalogo } from '../../datos/ejercicios/base';
import { prepararEntreno } from './contexto';
import {
  EXCLUIDOS_POR_RIESGO,
  PROHIBIDOS_EN_PRUDENTE,
  SOLO_CON_EXPERIENCIA,
  afectaA,
  interpretarLimitaciones,
  permitidoPorRiesgo,
} from './limitaciones';
import { protocoloDePrueba } from './prueba';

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
    expect(interpretarLimitaciones(['Ninguna', 'nada', 'Sin lesiones', 'ninguna lesión'])).toEqual({ zonas: [], salud: [], sinReconocer: [], profesional: [] });
    expect(interpretarLimitaciones(['zarzaparrilla']).sinReconocer).toEqual(['zarzaparrilla']);
  });
});

/**
 * Los 54 textos de limitación del revisor científico (docs/referencias.md, apartado 18): 53 de su
 * guion más «hernia discal», que usó en sus perfiles. Resultado que pide cada uno:
 * sin plan (E1), plan en modo prudente (E2) o plan normal (solo lo que significa «ninguna»).
 * Las zonas son las que deben reconocerse.
 */
const TEXTOS_DEL_REVISOR: readonly (readonly [string, 'sin plan' | 'prudente' | 'normal', string[]?])[] = [
  ['embarazo', 'sin plan'],
  ['embarazada de 5 meses', 'sin plan'],
  ['insuficiencia cardiaca', 'sin plan'],
  ['marcapasos', 'sin plan'],
  ['me operaron del corazón', 'sin plan'],
  ['angina', 'sin plan'],
  ['infarto hace un año', 'sin plan'],
  ['hipertensión', 'prudente'],
  ['tensión alta', 'prudente'],
  ['dolor en el pecho', 'sin plan'],
  ['cáncer', 'sin plan'],
  ['quimioterapia', 'sin plan'],
  ['ansiedad', 'prudente'],
  ['asma', 'prudente'],
  ['diabetes', 'prudente'],
  // Extensión propia: el cuestionario ya lo trata como «requiere profesional».
  ['anorexia', 'sin plan'],
  ['ictus', 'sin plan'],
  ['aneurisma', 'sin plan'],
  ['trombosis', 'sin plan'],
  ['anticoagulantes', 'sin plan'],
  ['sintrom', 'sin plan'],
  ['hernia inguinal', 'prudente', []],
  ['hernia de hiato', 'prudente', []],
  // Extensión propia, por prudencia: el esfuerzo con carga puede empeorarlo.
  ['desprendimiento de retina', 'sin plan'],
  ['glaucoma', 'prudente'],
  ['vértigo', 'prudente'],
  ['epilepsia', 'sin plan'],
  ['osteoporosis', 'prudente'],
  ['prótesis de cadera', 'prudente', ['cadera']],
  ['fibromialgia', 'prudente'],
  ['lumbalgia', 'prudente', ['lumbar']],
  ['ciática', 'prudente', ['lumbar']],
  ['tendinitis', 'prudente'],
  ['túnel carpiano', 'prudente', ['muneca']],
  ['codo de tenista', 'prudente', ['codo']],
  ['esguince de tobillo', 'prudente', ['tobillo']],
  ['me duele la rodilla', 'prudente', ['rodilla']],
  ['ninguna', 'normal'],
  ['no', 'normal'],
  ['nada serio', 'prudente'],
  ['sin lesiones', 'normal'],
  ['piernas cansadas', 'prudente'],
  ['abdominales débiles', 'prudente'],
  ['juanetes', 'prudente'],
  ['fascitis plantar', 'prudente', ['tobillo']],
  ['recién operado', 'sin plan'],
  ['cesárea', 'sin plan'],
  ['posparto', 'sin plan'],
  // Extensión propia: el cuestionario ya lo trata como «requiere profesional».
  ['lactancia', 'sin plan'],
  ['riñón', 'prudente'],
  ['EPOC', 'prudente'],
  ['obesidad', 'prudente'],
  ['mano rota', 'prudente', ['muneca']],
  ['hernia discal', 'prudente', ['lumbar']],
];

describe('los 54 textos de limitación del revisor', () => {
  const PERSONA = { edad: 35, pesoKg: 80, saludDelicada: false, requiereProfesional: false };
  const BASE = { experiencia: 'intermedio' as const, dias: ['lun', 'mie', 'vie'] as const, minutosPorSesion: 60, lugar: 'gimnasio' as const, material: [], preferencias: [] };

  it('son 54', () => {
    expect(TEXTOS_DEL_REVISOR).toHaveLength(54);
  });

  for (const [texto, esperado, zonas] of TEXTOS_DEL_REVISOR) {
    it(`«${texto}» → ${esperado}`, () => {
      const r = prepararEntreno({ catalogo, preferencias: { ...BASE, dias: [...BASE.dias], limitaciones: [texto] }, persona: PERSONA });
      const obtenido = !r.ok ? (r.motivo === 'requiere-profesional' ? 'sin plan' : r.motivo) : r.contexto.prudente ? 'prudente' : 'normal';
      expect(obtenido).toBe(esperado);
      if (!r.ok) expect(r.limitaciones).toEqual([texto]);
      if (zonas !== undefined && r.ok) expect([...r.contexto.zonas]).toEqual(zonas);
    });
  }

  it('una operación de hace años va en modo prudente; sin fecha o reciente, sin plan', () => {
    const resultado = (texto: string) => interpretarLimitaciones([texto]);
    expect(resultado('operado de rodilla hace 5 años')).toMatchObject({ profesional: [], zonas: ['rodilla'] });
    expect(resultado('me operaron de menisco hace más de 10 años').profesional).toEqual([]);
    expect(resultado('operado de menisco').profesional).toEqual(['operado de menisco']);
    expect(resultado('cirugía de hombro hace 3 semanas').profesional).toHaveLength(1);
    expect(resultado('dando el pecho').profesional).toHaveLength(1);
    expect(resultado('me duele el pecho').profesional).toHaveLength(1);
    expect(resultado('dolor de espalda')).toMatchObject({ profesional: [], zonas: ['lumbar'] });
    expect(resultado('no tengo lesiones')).toEqual({ zonas: [], salud: [], sinReconocer: [], profesional: [] });
  });

  it('el aviso de profesional sin plan también llega a la prueba de nivel', () => {
    const r = protocoloDePrueba({ catalogo, preferencias: { ...BASE, dias: [...BASE.dias], limitaciones: ['embarazo'] }, persona: PERSONA });
    expect(r).toMatchObject({ ok: false, motivo: 'requiere-profesional' });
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

  it('lumbar: también crunch y elevación de piernas; quedan plancha, bicho muerto y press Pallof (RE4)', () => {
    for (const e of catalogo.ejercicios.filter((x) => x.familia === 'crunch' || x.familia === 'elevacion-piernas')) expect(afectaA('lumbar', e), e.id).toBe(true);
    for (const id of ['plancha', 'bicho-muerto', 'press-pallof']) {
      const e = catalogo.porId(id);
      if (e) expect(afectaA('lumbar', e), id).toBe(false);
    }
  });

  it('muñeca: flexiones y apoyos en las manos', () => {
    for (const id of ['flexiones', 'flexiones-cerradas', 'curl-muneca-barra', 'press-banca-barra']) expect(afectaA('muneca', ej(id)), id).toBe(true);
    expect(afectaA('muneca', ej('press-pecho-maquina'))).toBe(false);
  });
});

describe('riesgo', () => {
  it('los excluidos, los de experiencia y los prohibidos en modo prudente existen en la base', () => {
    for (const id of [...EXCLUIDOS_POR_RIESGO, ...SOLO_CON_EXPERIENCIA, ...PROHIBIDOS_EN_PRUDENTE]) expect(catalogo.porId(id), id).toBeDefined();
  });

  it('buenos días con barra y press militar con kettlebells, nunca (E9); dominadas y flexiones con los pies elevados, solo con experiencia (E3)', () => {
    for (const id of ['buenos-dias-barra', 'press-militar-kettlebells']) expect(permitidoPorRiesgo(ej(id), 'avanzado', false), id).toBe(false);
    for (const id of ['dominadas', 'dominadas-supinas', 'flexiones-pies-elevados']) {
      expect(permitidoPorRiesgo(ej(id), 'principiante', false), id).toBe(false);
      expect(permitidoPorRiesgo(ej(id), 'intermedio', false), id).toBe(true);
    }
  });

  it('modo prudente: sin barra libre sobre la espalda, la cabeza o el pecho, sin remos con barra ni hiperextensiones (E3)', () => {
    for (const id of PROHIBIDOS_EN_PRUDENTE) {
      expect(permitidoPorRiesgo(ej(id), 'principiante', true), id).toBe(false);
    }
    expect(permitidoPorRiesgo(ej('press-banca-barra'), 'principiante', false)).toBe(true);
    expect(permitidoPorRiesgo(ej('press-pecho-maquina'), 'principiante', true)).toBe(true);
  });

  it('la aducción en polea, con el cuádriceps como principal en la base, no se propone; la de banda describe una aducción (E9)', () => {
    expect(permitidoPorRiesgo(ej('aduccion-cadera-polea'), 'avanzado', false)).toBe(false);
    expect(ej('aduccion-cadera-polea').instrucciones.join(' ')).toMatch(/hacia dentro/);
    expect(ej('aduccion-cadera-banda').musculosPrincipales).toEqual(['aductores']);
    expect(ej('aduccion-cadera-banda').instrucciones.join(' ')).toMatch(/hacia dentro/);
  });

  it('ninguna ficha propone llegar al fallo ni dice que las rodillas no pasen de la punta del pie (E10, E13)', () => {
    for (const e of catalogo.ejercicios) {
      const texto = e.instrucciones.join(' ').toLowerCase();
      expect(texto, e.id).not.toMatch(/hasta el fallo/);
      expect(texto, e.id).not.toMatch(/rodillas? pas(a|e)n? de (la|esa)/);
      expect(texto, e.id).not.toMatch(/vertieras agua/);
      expect(texto, e.id).not.toMatch(/lo más rápido que puedas/);
      expect(texto, e.id).not.toMatch(/arqueando la zona lumbar/);
      expect(texto, e.id).not.toMatch(/unos 90 cm/);
    }
  });

  it('niveles corregidos en la base: hombro, gemelos, face pull y elíptica para principiantes (RE2)', () => {
    for (const id of ['press-hombro-mancuernas', 'eliptica', 'face-pull', 'gemelos-mancuernas']) expect(ej(id).nivel, id).toBe('principiante');
  });

  it('los excluidos nunca; los exigentes solo desde intermedio y sin modo prudente', () => {
    expect(permitidoPorRiesgo(ej('flexiones-pino'), 'avanzado', false)).toBe(false);
    expect(permitidoPorRiesgo(ej('peso-muerto'), 'principiante', false)).toBe(false);
    expect(permitidoPorRiesgo(ej('peso-muerto'), 'intermedio', false)).toBe(true);
    expect(permitidoPorRiesgo(ej('peso-muerto'), 'avanzado', true)).toBe(false);
    expect(permitidoPorRiesgo(ej('prensa'), 'principiante', true)).toBe(true);
  });
});
