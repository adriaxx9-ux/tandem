import { describe, expect, it } from 'vitest';
import { AJUSTE, ajustesEnMemoria, borrarClave, claveConFormatoPlausible, claveEnmascarada, guardarClave, hayClave, leerClave, leerClaveEnmascarada, PREFIJO_SECRETO } from './ajustes';
import { sinSecretos } from './errores';
import {
  comprobarTope,
  costeEnUsd,
  estadoDeGasto,
  estimarCoste,
  estimarTokensDeEntrada,
  fechaDeReinicio,
  guardarTope,
  leerGastoDelMes,
  mesDe,
  registrarUso,
  tokensDeImagen,
} from './gasto';
import { MAXIMO_DE_SALIDA, MODELOS, PRECIOS } from './modelos';
import { CLAVE_DE_PRUEBA, deClaude, deGemini, entornoDePrueba, errorDeClaude, HOY, volcado } from './pruebas/apoyo';
import { llamar, motivoSinIA, type PeticionSinModelo } from './servicio';
import { PROVEEDORES, USO_CERO, type Peticion } from './tipos';

const PETICION: PeticionSinModelo = {
  sistema: [{ texto: 'Eres un ayudante.', cache: true }],
  mensajes: [{ rol: 'usuario', partes: [{ tipo: 'texto', texto: 'Hola' }] }],
  maxTokensDeSalida: 1000,
};
const CAMBIO = { eurPorUsd: 1, geminiGratuito: false };

describe('clave', () => {
  it('se guarda bajo una clave que empieza por «secreto.», para que la copia de seguridad la excluya', async () => {
    const ajustes = ajustesEnMemoria();
    expect((await guardarClave(ajustes, 'claude', `  ${CLAVE_DE_PRUEBA}\n`)).ok).toBe(true);
    const donde = [...ajustes.datos.keys()];
    expect(donde).toEqual([`${PREFIJO_SECRETO}ia.clave.claude`]);
    expect(await leerClave(ajustes, 'claude')).toBe(CLAVE_DE_PRUEBA);
    // Fuera de las claves secretas no queda ni rastro.
    expect(volcado(ajustes, true)).not.toContain(CLAVE_DE_PRUEBA);
    for (const proveedor of PROVEEDORES) expect(AJUSTE.clave(proveedor).startsWith(PREFIJO_SECRETO)).toBe(true);
  });

  it.each(['', 'corta', 'con espacios dentro de la clave larga', 'x'.repeat(401), 'clave-con-ñ-y-más-de-veinte-letras'])('no guarda una clave con mal formato (%s)', async (mala) => {
    const ajustes = ajustesEnMemoria();
    expect(claveConFormatoPlausible(mala)).toBe(false);
    expect((await guardarClave(ajustes, 'gemini', mala)).ok).toBe(false);
    expect(ajustes.datos.size).toBe(0);
  });

  it('se enseña enmascarada y se puede borrar', async () => {
    const ajustes = ajustesEnMemoria();
    await guardarClave(ajustes, 'claude', CLAVE_DE_PRUEBA);
    expect(claveEnmascarada(CLAVE_DE_PRUEBA)).toBe('••••6789');
    expect(await leerClaveEnmascarada(ajustes, 'claude')).toBe('••••6789');
    await borrarClave(ajustes, 'claude');
    expect(await hayClave(ajustes, 'claude')).toBe(false);
    expect(volcado(ajustes)).not.toContain(CLAVE_DE_PRUEBA);
  });

  it('`sinSecretos` tacha la clave en cualquier texto', () => {
    expect(sinSecretos(`error con ${CLAVE_DE_PRUEBA} y otra vez ${CLAVE_DE_PRUEBA}`, [CLAVE_DE_PRUEBA])).toBe('error con [clave] y otra vez [clave]');
    expect(sinSecretos('x'.repeat(500), [CLAVE_DE_PRUEBA]).length).toBeLessThanOrEqual(201);
  });
});

describe('coste de una petición', () => {
  it('Claude Haiku: entrada, salida y caché, cada una a su precio', () => {
    // 1.000.000 de cada tipo: 0,10 + 0,125 + 0,01 + 0,50 dólares.
    const millon = { entrada: 1_000_000, escrituraDeCache: 0, lecturaDeCache: 0, salida: 0 };
    expect(costeEnUsd('claude-haiku-5-5', { ...USO_CERO, entrada: 50_000 })).toBeCloseTo(0.005, 10);
    expect(costeEnUsd('claude-haiku-5-5', { ...USO_CERO, salida: 50_000 })).toBeCloseTo(0.025, 10);
    expect(costeEnUsd('claude-haiku-5-5', { ...USO_CERO, escrituraDeCache: 50_000 })).toBeCloseTo(0.00625, 10);
    expect(costeEnUsd('claude-haiku-5-5', { ...USO_CERO, lecturaDeCache: 50_000 })).toBeCloseTo(0.0005, 10);
    // Con más de 100.000 tokens de entrada, toda la petición pasa al tramo caro.
    expect(costeEnUsd('claude-haiku-5-5', millon)).toBeCloseTo(0.5, 10);
    expect(costeEnUsd('claude-haiku-5-5', { entrada: 60_000, escrituraDeCache: 0, lecturaDeCache: 50_000, salida: 1000 })).toBeCloseTo((60_000 * 0.5 + 50_000 * 0.05 + 1000 * 2.5) / 1e6, 10);
  });

  it('una petición típica de chat cuesta lo que dice la tabla', () => {
    // 2.000 de entrada y 300 de salida en Haiku: 0,0002 + 0,00015 dólares.
    expect(costeEnUsd('claude-haiku-5-5', { ...USO_CERO, entrada: 2000, salida: 300 })).toBeCloseTo(0.00035, 10);
    expect(costeEnUsd('gemini-3.5-flash-lite', { ...USO_CERO, entrada: 2000, salida: 300 })).toBeCloseTo(0.00135, 10);
    expect(costeEnUsd('claude-sonnet-5-5', { ...USO_CERO, entrada: 2000, salida: 300 })).toBeCloseTo(0.007, 10);
  });

  it('un modelo sin precio no se puede usar', () => {
    expect(() => costeEnUsd('modelo-inventado', USO_CERO)).toThrow(RangeError);
  });

  it('todos los modelos elegidos tienen precio y la salida cuesta más que la entrada', () => {
    for (const proveedor of PROVEEDORES) {
      for (const modelo of Object.values(MODELOS[proveedor])) {
        const precio = PRECIOS[modelo];
        expect(precio?.proveedor).toBe(proveedor);
        expect(precio!.tarifa.salida).toBeGreaterThan(precio!.tarifa.entrada);
        expect(precio!.tarifa.entrada).toBeGreaterThan(0);
      }
    }
  });

  it('tokens de una imagen según cada proveedor', () => {
    expect(tokensDeImagen('claude', 768, 576)).toBe(28 * 21);
    expect(tokensDeImagen('claude', 768, 768)).toBe(784);
    expect(tokensDeImagen('gemini', 384, 300)).toBe(258);
    expect(tokensDeImagen('gemini', 768, 576)).toBe(258);
    expect(tokensDeImagen('gemini', 1024, 768)).toBe(516);
    expect(() => tokensDeImagen('claude', 0, 100)).toThrow(RangeError);
  });

  it('la estimación previa nunca se queda corta: el máximo cubre la respuesta más larga', () => {
    const peticion: Peticion = { ...PETICION, modelo: 'claude-haiku-5-5' };
    const estimacion = estimarCoste(peticion, 'claude', CAMBIO);
    expect(estimacion.tokensDeEntrada).toBe(estimarTokensDeEntrada(peticion, 'claude'));
    expect(estimacion.maximoEur).toBeGreaterThan(estimacion.esperadoEur);
    const peor = costeEnUsd('claude-haiku-5-5', { entrada: 0, escrituraDeCache: estimacion.tokensDeEntrada, lecturaDeCache: 0, salida: 1000 });
    expect(estimacion.maximoEur).toBeCloseTo(peor, 10);
    // Con el recuento exacto del proveedor se usa ese.
    expect(estimarCoste(peticion, 'claude', CAMBIO, 5000).tokensDeEntrada).toBe(5000);
  });

  it('Gemini gratuito cuenta 0 € solo si el usuario lo ha declarado', () => {
    const peticion: Peticion = { ...PETICION, modelo: 'gemini-3.5-flash-lite' };
    expect(estimarCoste(peticion, 'gemini', CAMBIO).maximoEur).toBeGreaterThan(0);
    expect(estimarCoste(peticion, 'gemini', { eurPorUsd: 1, geminiGratuito: true }).maximoEur).toBe(0);
    // Declararlo no hace gratis a Claude.
    expect(estimarCoste({ ...PETICION, modelo: 'claude-haiku-5-5' }, 'claude', { eurPorUsd: 1, geminiGratuito: true }).maximoEur).toBeGreaterThan(0);
  });
});

describe('contador y tope mensual', () => {
  it('fechas: mes y día de reinicio', () => {
    expect(mesDe('2026-12-09')).toBe('2026-12');
    expect(fechaDeReinicio('2026-12-09')).toBe('2027-01-01');
    expect(fechaDeReinicio('2026-02-28')).toBe('2026-03-01');
    expect(() => mesDe('9/12/2026')).toThrow(RangeError);
  });

  it('el tope tiene que ser una cifra razonable', async () => {
    const ajustes = ajustesEnMemoria();
    for (const malo of [0, -1, Number.NaN, Number.POSITIVE_INFINITY, 201]) expect((await guardarTope(ajustes, malo)).ok).toBe(false);
    expect((await guardarTope(ajustes, 3)).ok).toBe(true);
    expect((await estadoDeGasto(ajustes, HOY)).topeEur).toBe(3);
  });

  it('suma cada petición al mes en curso, avisa al 80 % y corta al llegar', async () => {
    const ajustes = ajustesEnMemoria({ [AJUSTE.topeEur]: 1 });
    // 1.000.000 de tokens de salida de Sonnet son 10 dólares: 70.000 son 0,70.
    let r = await registrarUso(ajustes, HOY, 'claude-sonnet-5-5', { ...USO_CERO, salida: 70_000 });
    expect(r.costeEur).toBeCloseTo(0.7, 10);
    expect(r.estado.aviso).toBe('ninguno');
    expect((await comprobarTope(ajustes, HOY, 0.1)).permitido).toBe(true);
    expect(await comprobarTope(ajustes, HOY, 0.5)).toEqual({ permitido: false, motivo: 'no-cabe' });

    r = await registrarUso(ajustes, HOY, 'claude-sonnet-5-5', { ...USO_CERO, salida: 10_000 });
    expect(r.estado.gastadoEur).toBeCloseTo(0.8, 10);
    expect(r.estado.aviso).toBe('cerca');
    expect(r.estado.fraccion).toBeCloseTo(0.8, 10);

    r = await registrarUso(ajustes, HOY, 'claude-sonnet-5-5', { ...USO_CERO, salida: 20_000 });
    expect(r.estado.aviso).toBe('alcanzado');
    expect(r.estado.peticiones).toBe(3);
    expect(await comprobarTope(ajustes, HOY, 0)).toEqual({ permitido: false, motivo: 'tope-alcanzado' });
  });

  it('el mes siguiente empieza de cero y el anterior se conserva', async () => {
    const ajustes = ajustesEnMemoria({ [AJUSTE.topeEur]: 1 });
    await registrarUso(ajustes, '2026-12-31', 'claude-sonnet-5-5', { ...USO_CERO, salida: 100_000 });
    expect((await estadoDeGasto(ajustes, '2026-12-31')).aviso).toBe('alcanzado');
    const enero = await estadoDeGasto(ajustes, '2027-01-01');
    expect(enero.gastadoEur).toBe(0);
    expect(enero.aviso).toBe('ninguno');
    expect((await leerGastoDelMes(ajustes, '2026-12')).eur).toBeCloseTo(1, 10);
  });

  it('sin tope fijado no se permite ninguna llamada', async () => {
    const ajustes = ajustesEnMemoria();
    expect(await comprobarTope(ajustes, HOY, 0)).toEqual({ permitido: false, motivo: 'sin-tope' });
    expect((await estadoDeGasto(ajustes, HOY)).aviso).toBe('sin-tope');
  });

  it('dos apuntes a la vez no se pisan', async () => {
    const ajustes = ajustesEnMemoria({ [AJUSTE.topeEur]: 5 });
    await Promise.all(Array.from({ length: 10 }, () => registrarUso(ajustes, HOY, 'claude-haiku-5-5', { ...USO_CERO, entrada: 1000 })));
    const gasto = await leerGastoDelMes(ajustes, '2026-12');
    expect(gasto.peticiones).toBe(10);
    expect(gasto.tokensDeEntrada).toBe(10_000);
  });

  it('un contador estropeado se lee como cero en vez de romper la app', async () => {
    const ajustes = ajustesEnMemoria({ [AJUSTE.gastoDelMes('2026-12')]: '{"eur": "mucho"}' });
    expect((await leerGastoDelMes(ajustes, '2026-12')).eur).toBe(0);
  });

  it('el cambio de moneda solo admite valores razonables', async () => {
    const ajustes = ajustesEnMemoria({ [AJUSTE.topeEur]: 5, [AJUSTE.eurPorUsd]: 0.9 });
    const r = await registrarUso(ajustes, HOY, 'claude-sonnet-5-5', { ...USO_CERO, salida: 100_000 });
    expect(r.costeEur).toBeCloseTo(0.9, 10);
    await ajustes.guardar(AJUSTE.eurPorUsd, 0.0001);
    const otra = await registrarUso(ajustes, HOY, 'claude-sonnet-5-5', { ...USO_CERO, salida: 100_000 });
    expect(otra.costeEur).toBeCloseTo(1, 10);
  });
});

describe('puerta única de las llamadas', () => {
  it('llama, apunta el gasto con los tokens devueltos y dice cuánto ha costado', async () => {
    const { entorno, llamadas } = entornoDePrueba([deClaude('Hola', { entrada: 2000, salida: 300 })]);
    const r = await llamar(entorno, 'normal', PETICION);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.respuesta.texto).toBe('Hola');
    expect(r.costeEur).toBeCloseTo(0.00035, 10);
    expect(r.gasto.gastadoEur).toBeCloseTo(0.00035, 10);
    expect(r.gasto.peticiones).toBe(1);
    expect(llamadas[0]?.cuerpo['model']).toBe('claude-haiku-5-5');
    expect(llamadas[0]?.cuerpo['max_tokens']).toBe(1000);
  });

  it('la consulta avanzada usa el modelo más capaz del proveedor elegido', async () => {
    const claude = entornoDePrueba([deClaude('x')]);
    await llamar(claude.entorno, 'avanzado', PETICION);
    expect(claude.llamadas[0]?.cuerpo['model']).toBe('claude-sonnet-5-5');
    const gemini = entornoDePrueba([deGemini('x')], { proveedor: 'gemini' });
    await llamar(gemini.entorno, 'avanzado', PETICION);
    expect(gemini.llamadas[0]?.cuerpo['model']).toBe('gemini-4-hydrogen');
  });

  it.each([
    ['sin conexión', { conexion: false }, 'sin-conexion'],
    ['sin clave', { sinClave: true }, 'sin-clave'],
    ['sin tope fijado', { topeEur: null }, 'sin-tope'],
  ] as const)('%s: no sale ninguna petición', async (_, opciones, motivo) => {
    const { entorno, llamadas } = entornoDePrueba([], opciones);
    expect(await motivoSinIA(entorno)).toBe(motivo);
    const r = await llamar(entorno, 'normal', PETICION);
    expect(r).toMatchObject({ ok: false, causa: 'sin-ia', motivo });
    expect(llamadas).toHaveLength(0);
  });

  it('con el tope alcanzado no sale ninguna petición', async () => {
    const { entorno, ajustes, llamadas } = entornoDePrueba([], { topeEur: 1 });
    await registrarUso(ajustes, HOY, 'claude-sonnet-5-5', { ...USO_CERO, salida: 100_000 });
    const r = await llamar(entorno, 'normal', PETICION);
    expect(r).toMatchObject({ ok: false, causa: 'sin-ia', motivo: 'tope-alcanzado' });
    expect(llamadas).toHaveLength(0);
  });

  it('si la petición podría pasar del tope, tampoco sale', async () => {
    const { entorno, ajustes, llamadas } = entornoDePrueba([], { topeEur: 1 });
    await registrarUso(ajustes, HOY, 'claude-sonnet-5-5', { ...USO_CERO, salida: 99_990 });
    const r = await llamar(entorno, 'avanzado', { ...PETICION, maxTokensDeSalida: MAXIMO_DE_SALIDA.avanzada });
    expect(r).toMatchObject({ ok: false, causa: 'sin-ia', motivo: 'no-cabe' });
    expect(llamadas).toHaveLength(0);
  });

  it('una respuesta inservible también se apunta, porque el proveedor la cobra', async () => {
    const { entorno } = entornoDePrueba([deClaude('no soy JSON', { entrada: 1000, salida: 100 })]);
    const r = await llamar(entorno, 'normal', { ...PETICION, esquema: { type: 'object', properties: {}, required: [], additionalProperties: false } });
    expect(r).toMatchObject({ ok: false, causa: 'error' });
    if (r.ok || r.causa !== 'error') return;
    expect(r.error.tipo).toBe('respuesta-ilegible');
    expect(r.gasto.peticiones).toBe(1);
    expect(r.gasto.gastadoEur).toBeCloseTo(0.00015, 10);
  });

  it('clave rechazada: error tipado, nada apuntado y la clave no sale en el resultado', async () => {
    const { entorno } = entornoDePrueba([errorDeClaude(401, 'authentication_error', `clave ${CLAVE_DE_PRUEBA} no válida`)]);
    const r = await llamar(entorno, 'normal', PETICION);
    expect(r).toMatchObject({ ok: false, causa: 'error' });
    if (r.ok || r.causa !== 'error') return;
    expect(r.error.tipo).toBe('clave-no-valida');
    expect(r.gasto.peticiones).toBe(0);
    expect(JSON.stringify(r) + String(r.error) + r.error.detalle).not.toContain(CLAVE_DE_PRUEBA);
  });

  it('si la red se cae a mitad, se trata como «sin conexión»', async () => {
    const { entorno } = entornoDePrueba([new TypeError('Failed to fetch')]);
    expect(await llamar(entorno, 'normal', PETICION)).toMatchObject({ ok: false, causa: 'sin-ia', motivo: 'sin-conexion' });
  });

  it('con Gemini declarado gratuito la petición sale y cuenta 0 €', async () => {
    const { entorno } = entornoDePrueba([deGemini('Hola')], { proveedor: 'gemini', ajustes: { [AJUSTE.geminiGratuito]: true } });
    const r = await llamar(entorno, 'normal', PETICION);
    expect(r).toMatchObject({ ok: true, costeEur: 0 });
    if (r.ok) expect(r.gasto.peticiones).toBe(1);
  });
});
