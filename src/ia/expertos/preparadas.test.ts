import { describe, expect, it } from 'vitest';
import type { EstadoDeGasto } from '../gasto';
import { CLAVE_DE_PRUEBA } from '../pruebas/apoyo';
import { huecosDe } from '../texto';
import {
  avisoSinIA,
  peticionesDe,
  PETICIONES_RAPIDAS,
  PRIMER_MENSAJE_SIN_IA,
  responderSinIA,
  TEXTO_BAJO_LA_FOTO,
  TEXTO_DE_FOTO_NO_RECONOCIDA,
  TEXTO_SIN_CONEXION,
  textoDeClaveMalEscrita,
  textoDeError,
  textoDeGasto,
} from './preparadas';
import { detectarSenales } from './seguridad';

const ESPACIO_DURO = String.fromCharCode(0xa0);

function gasto(parcial: Partial<EstadoDeGasto>): EstadoDeGasto {
  return { mes: '2026-12', gastadoEur: 0, peticiones: 0, topeEur: 5, fraccion: 0, aviso: 'ninguno', fechaDeReinicio: '2027-01-01', ...parcial } as EstadoDeGasto;
}

describe('peticiones rápidas', () => {
  it('están las 21 de la guía de voz, con identificador único', () => {
    expect(PETICIONES_RAPIDAS).toHaveLength(21);
    expect(new Set(PETICIONES_RAPIDAS.map((p) => p.id)).size).toBe(21);
    expect(peticionesDe('nuria').map((p) => p.experto)).toEqual([...Array(9).fill('nuria'), 'ambos', 'ambos', 'ambos']);
    expect(peticionesDe('tomas')).toHaveLength(12);
  });

  it('todas las plantillas se rellenan sin dejar una llave a la vista', () => {
    let plantillas = 0;
    for (const peticion of PETICIONES_RAPIDAS) {
      for (const [variante, plantilla] of Object.entries(peticion.respuestas)) {
        plantillas++;
        const huecos = Object.fromEntries(huecosDe(plantilla).map((h) => [h, '7']));
        const r = responderSinIA(peticion.id, variante, huecos);
        if (!r.ok) throw new Error(`${peticion.id}/${variante}: ${r.motivo}`);
        expect(r.texto, `${peticion.id}/${variante}`).not.toMatch(/[{}]|undefined|null|NaN/);
        expect(r.texto.trim()).not.toBe('');
      }
    }
    expect(plantillas).toBe(30);
  });

  it('si falta un dato no hay respuesta, y se dice cuál falta', () => {
    for (const peticion of PETICIONES_RAPIDAS) {
      for (const [variante, plantilla] of Object.entries(peticion.respuestas)) {
        const huecos = huecosDe(plantilla);
        if (huecos.length === 0) continue;
        const r = responderSinIA(peticion.id, variante, {});
        expect(r).toEqual({ ok: false, motivo: 'faltan-datos', faltan: huecos });
      }
    }
    const r = responderSinIA('que-me-queda', 'principal', { comidas_restantes: '2', lista_comidas_restantes: 'merienda y cena', kcal_restantes: '', proteina_restante_g: '55' });
    expect(r).toEqual({ ok: false, motivo: 'faltan-datos', faltan: ['kcal_restantes'] });
  });

  it('con los datos del motor, la respuesta sale con sus cifras tal cual', () => {
    const r = responderSinIA('que-me-queda', 'principal', { comidas_restantes: '2', lista_comidas_restantes: 'merienda y cena', kcal_restantes: '1005', proteina_restante_g: '55' });
    expect(r).toMatchObject({ ok: true, texto: 'Te quedan 2 comidas: merienda y cena. En total, 1005 kcal y 55 g de proteína para cerrar el día.', conAvisoDeSalud: false });
  });

  it('peticiones o variantes que no existen', () => {
    expect(responderSinIA('hackear', 'principal')).toEqual({ ok: false, motivo: 'peticion-desconocida' });
    expect(responderSinIA('agua', 'no-existe')).toEqual({ ok: false, motivo: 'variante-desconocida' });
  });

  it('ninguna respuesta preparada reprocha nada', () => {
    const textos = PETICIONES_RAPIDAS.flatMap((p) => Object.values(p.respuestas)).join(' ').toLowerCase();
    for (const reproche of ['deberías haber', 'has fallado', 'fallaste', 'culpa', 'mal hecho', 'no has cumplido', 'vergüenza', 'pereza', 'excusa']) expect(textos).not.toContain(reproche);
  });
});

describe('respuestas preparadas de salud', () => {
  it('las que hablan de salud llevan debajo el aviso del 112', () => {
    for (const [id, variante] of [
      ['me-duele', 'dolor-fuerte'],
      ['me-encuentro-mal', 'tomas'],
      ['me-encuentro-mal', 'nuria'],
      ['medicacion-o-diagnostico', 'principal'],
    ] as const) {
      const plantilla = PETICIONES_RAPIDAS.find((p) => p.id === id)!.respuestas[variante]!;
      const r = responderSinIA(id, variante, Object.fromEntries(huecosDe(plantilla).map((h) => [h, '2700'])));
      expect(r).toMatchObject({ ok: true, conAvisoDeSalud: true });
    }
    expect(responderSinIA('me-duele', 'agujetas')).toMatchObject({ ok: true, conAvisoDeSalud: false });
  });

  it('dolor fuerte: parar y que lo vea un profesional', () => {
    const r = responderSinIA('me-duele', 'dolor-fuerte');
    if (!r.ok) throw new Error(r.motivo);
    expect(r.texto).toMatch(/^Para\./);
    expect(r.texto).toContain('médico o un fisioterapeuta');
  });

  it('medicación o diagnóstico: deriva y no promete recortes', () => {
    const r = responderSinIA('medicacion-o-diagnostico', 'principal');
    if (!r.ok) throw new Error(r.motivo);
    expect(r.texto).toContain('médico o con un dietista-nutricionista colegiado');
    expect(r.texto).toContain('sin recortes ni cambios bruscos');
  });

  it('encontrarse mal: no se entrena y la dieta pasa a mantenimiento', () => {
    const tomas = responderSinIA('me-encuentro-mal', 'tomas');
    const nuria = responderSinIA('me-encuentro-mal', 'nuria', { kcal_mantenimiento: '2701' });
    if (!tomas.ok || !nuria.ok) throw new Error('faltan datos');
    expect(tomas.texto).toContain('hoy no se entrena');
    expect(nuria.texto).toContain('mantenimiento, 2701 kcal, sin recortes');
    expect(nuria.texto).toContain('habla con tu médico');
  });

  it('lo que la red de seguridad detecta tiene una petición rápida que lo cubre', () => {
    // Sin IA no hay texto libre: estas son las salidas que ofrece la pantalla.
    expect(detectarSenales('Tomo medicación o tengo un diagnóstico').derivar).toBe(true);
    expect(detectarSenales('Dolor fuerte o que no se va').senales).toContain('lesion');
    expect(detectarSenales('Me encuentro mal').senales).toContain('malestar');
  });
});

describe('avisos de la interfaz', () => {
  it('por qué no hay IA, y cuándo vuelve', () => {
    const g = gasto({});
    expect(avisoSinIA('sin-conexion', g)).toBe('Sin conexión. Nuria y Tomás responden con las peticiones rápidas.');
    expect(avisoSinIA('sin-clave', g)).toBe('Sin clave de IA. Funcionan las peticiones rápidas.');
    expect(avisoSinIA('tope-alcanzado', g)).toBe('Tope de IA alcanzado. El chat libre vuelve el 1 de enero.');
    expect(avisoSinIA('sin-tope', g)).toContain('tope de gasto');
    expect(avisoSinIA('no-cabe', g)).toContain('1 de enero');
    expect(PRIMER_MENSAJE_SIN_IA.nuria).not.toBe(PRIMER_MENSAJE_SIN_IA.tomas);
  });

  it('gasto: nada hasta el 80 %, aviso al acercarse y corte al llegar', () => {
    expect(textoDeGasto(gasto({ gastadoEur: 1, fraccion: 0.2 }))).toBeUndefined();
    expect(textoDeGasto(gasto({ topeEur: undefined, aviso: 'sin-tope' }))).toBeUndefined();
    expect(textoDeGasto(gasto({ gastadoEur: 4.2, fraccion: 0.84, aviso: 'cerca' }))).toEqual({
      titulo: `Llevas 4,20${ESPACIO_DURO}€ de 5,00${ESPACIO_DURO}€`,
      texto: 'Al llegar al tope, el chat con IA se pausa hasta el 1 de enero. Lo demás sigue igual.',
    });
    const alcanzado = textoDeGasto(gasto({ gastadoEur: 5, fraccion: 1, aviso: 'alcanzado' }));
    expect(alcanzado?.titulo).toBe('Has llegado al tope de IA del mes');
    expect(alcanzado?.texto).toContain('vuelven el 1 de enero');
  });

  it('errores: textos fijos, sin detalle técnico ni nada del proveedor', () => {
    expect(textoDeError('cancelada', 'claude')).toBeUndefined();
    expect(textoDeError('sin-conexion', 'claude')).toBe(TEXTO_SIN_CONEXION);
    expect(textoDeError('clave-no-valida', 'gemini')).toEqual({ titulo: 'La clave de IA no funciona', texto: 'Gemini la ha rechazado. Puede estar mal copiada, caducada o sin saldo.' });
    expect(textoDeError('limite', 'claude', 'tope-del-proveedor')?.titulo).toBe('Claude ha llegado a su límite');
    expect(textoDeError('limite', 'claude')?.titulo).toBe('La IA no contesta ahora');
    expect(textoDeError('respuesta-ilegible', undefined)?.texto).toContain('No es cosa tuya');
    for (const tipo of ['sin-conexion', 'clave-no-valida', 'limite', 'rechazada', 'servicio', 'respuesta-ilegible', 'peticion-no-valida'] as const) {
      const t = textoDeError(tipo, 'claude', `sk-${CLAVE_DE_PRUEBA}`);
      expect(JSON.stringify(t)).not.toContain(CLAVE_DE_PRUEBA);
      expect(JSON.stringify(t)).not.toMatch(/HTTP|401|429|500|token|JSON|API/);
    }
  });

  it('textos de la foto y de la clave', () => {
    expect(TEXTO_BAJO_LA_FOTO).toContain('Estimado a partir de la foto');
    expect(TEXTO_DE_FOTO_NO_RECONOCIDA).toContain('regístralo a mano');
    expect(textoDeClaveMalEscrita('gemini')).toBe('Esta clave no parece de Gemini. Cópiala entera y sin espacios.');
  });
});
