import { describe, expect, it } from 'vitest';
import { ErrorDeIA, esErrorDeIA } from '../errores';
import {
  CLAVE_DE_PRUEBA,
  cuerpoDeClaude,
  cuerpoDeGemini,
  deClaude,
  deGemini,
  errorDeClaude,
  errorDeGemini,
  redSimulada,
  respuestaHttp,
} from '../pruebas/apoyo';
import type { Peticion } from '../tipos';
import { crearConectorDeClaude, cuerpoParaClaude, URL_DE_CLAUDE, URL_DE_RECUENTO_DE_CLAUDE } from './claude';
import { crearConectorDeGemini, cuerpoParaGemini, URL_DE_GEMINI } from './gemini';
import { crearConector } from './index';

const PETICION: Peticion = {
  modelo: 'claude-haiku-5-5',
  sistema: [{ texto: 'Instrucciones fijas', cache: true }, { texto: 'Datos del día', cache: true }, { texto: 'Nota suelta' }],
  mensajes: [
    { rol: 'usuario', partes: [{ tipo: 'texto', texto: 'Hola' }] },
    { rol: 'experto', partes: [{ tipo: 'texto', texto: 'Dime' }] },
    {
      rol: 'usuario',
      partes: [
        { tipo: 'texto', texto: '¿Qué hay en el plato?' },
        { tipo: 'imagen', mime: 'image/jpeg', base64: 'AAAA', anchoPx: 768, altoPx: 576 },
      ],
    },
  ],
  maxTokensDeSalida: 1024,
  esquema: { type: 'object', properties: { ok: { type: 'boolean' } }, required: ['ok'], additionalProperties: false },
  esfuerzo: 'bajo',
};
const SIN_ESQUEMA: Peticion = { modelo: 'claude-haiku-5-5', sistema: [], mensajes: [{ rol: 'usuario', partes: [{ tipo: 'texto', texto: 'Hola' }] }], maxTokensDeSalida: 100 };

async function fallo(promesa: Promise<unknown>): Promise<ErrorDeIA> {
  try {
    await promesa;
  } catch (e) {
    if (esErrorDeIA(e)) return e;
    throw e;
  }
  throw new Error('Se esperaba un error');
}

const sinEspera = async (): Promise<void> => undefined;

describe('conector de Claude: lo que se envía', () => {
  it('monta el cuerpo como pide la API de mensajes', () => {
    const cuerpo = cuerpoParaClaude(PETICION);
    expect(cuerpo['model']).toBe('claude-haiku-5-5');
    expect(cuerpo['max_tokens']).toBe(1024);
    expect(cuerpo['system']).toEqual([
      { type: 'text', text: 'Instrucciones fijas', cache_control: { type: 'ephemeral' } },
      { type: 'text', text: 'Datos del día', cache_control: { type: 'ephemeral' } },
      { type: 'text', text: 'Nota suelta' },
    ]);
    expect(cuerpo['output_config']).toEqual({ effort: 'low', format: { type: 'json_schema', schema: PETICION.esquema } });
    const mensajes = cuerpo['messages'] as { role: string; content: { type: string }[] }[];
    expect(mensajes.map((m) => m.role)).toEqual(['user', 'assistant', 'user']);
    // La imagen va antes que el texto.
    expect(mensajes[2]?.content).toEqual([
      { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: 'AAAA' } },
      { type: 'text', text: '¿Qué hay en el plato?' },
    ]);
  });

  it('no envía parámetros que el modelo rechaza ni configuración vacía', () => {
    const cuerpo = cuerpoParaClaude(SIN_ESQUEMA);
    for (const prohibido of ['temperature', 'top_p', 'top_k', 'thinking', 'budget_tokens', 'output_config', 'system']) {
      expect(cuerpo).not.toHaveProperty(prohibido);
    }
  });

  it('la clave viaja solo en su cabecera, con las cabeceras de versión y de navegador', async () => {
    const red = redSimulada([deClaude({ ok: true })]);
    await crearConectorDeClaude({ clave: CLAVE_DE_PRUEBA, buscar: red.buscar }).generar(PETICION);
    const [llamada] = red.llamadas;
    expect(llamada?.url).toBe(URL_DE_CLAUDE);
    expect(llamada?.url).not.toContain(CLAVE_DE_PRUEBA);
    expect(llamada?.cabeceras['x-api-key']).toBe(CLAVE_DE_PRUEBA);
    expect(llamada?.cabeceras['anthropic-version']).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(llamada?.cabeceras['anthropic-dangerous-direct-browser-access']).toBe('true');
    expect(JSON.stringify(llamada?.cuerpo)).not.toContain(CLAVE_DE_PRUEBA);
  });
});

describe('conector de Claude: lo que vuelve', () => {
  it('devuelve el JSON y el uso de tokens, con la caché aparte', async () => {
    const red = redSimulada([deClaude({ ok: true }, { entrada: 120, salida: 45, escrituraDeCache: 900, lecturaDeCache: 300 })]);
    const r = await crearConectorDeClaude({ clave: CLAVE_DE_PRUEBA, buscar: red.buscar }).generar(PETICION);
    expect(r.json).toEqual({ ok: true });
    expect(r.uso).toEqual({ entrada: 120, salida: 45, escrituraDeCache: 900, lecturaDeCache: 300 });
    expect(r.modelo).toBe('claude-haiku-5-5');
  });

  it('se salta los bloques de razonamiento y lee solo el texto', async () => {
    const cuerpo = cuerpoDeClaude('', {}, { content: [{ type: 'thinking', thinking: 'pienso…' }, { type: 'text', text: '{"ok":' }, { type: 'text', text: 'false}' }] });
    const red = redSimulada([respuestaHttp(200, cuerpo)]);
    const r = await crearConectorDeClaude({ clave: CLAVE_DE_PRUEBA, buscar: red.buscar }).generar(PETICION);
    expect(r.json).toEqual({ ok: false });
  });

  it.each([
    ['no es JSON', 'esto no es JSON', 'json-mal-formado'],
    ['JSON a medias', '{"ok": tr', 'json-mal-formado'],
  ])('respuesta del modelo ilegible (%s): error tipado y con el uso, porque se cobra igual', async (_, texto, codigo) => {
    const red = redSimulada([deClaude(texto, { entrada: 50, salida: 7 })]);
    const e = await fallo(crearConectorDeClaude({ clave: CLAVE_DE_PRUEBA, buscar: red.buscar }).generar(PETICION));
    expect(e.tipo).toBe('respuesta-ilegible');
    expect(e.codigo).toBe(codigo);
    expect(e.uso).toMatchObject({ entrada: 50, salida: 7 });
  });

  it('respuesta cortada por el máximo de tokens: ilegible, no JSON a medias', async () => {
    const red = redSimulada([deClaude('{"ok": true}', {}, { stop_reason: 'max_tokens' })]);
    const e = await fallo(crearConectorDeClaude({ clave: CLAVE_DE_PRUEBA, buscar: red.buscar }).generar(PETICION));
    expect([e.tipo, e.codigo]).toEqual(['respuesta-ilegible', 'cortada']);
  });

  it('negativa del modelo: error «rechazada»', async () => {
    const red = redSimulada([deClaude('', {}, { stop_reason: 'refusal', content: [] })]);
    const e = await fallo(crearConectorDeClaude({ clave: CLAVE_DE_PRUEBA, buscar: red.buscar }).generar(PETICION));
    expect(e.tipo).toBe('rechazada');
  });

  it.each([
    ['cuerpo que no es JSON', respuestaHttp(200, '<html>Mantenimiento</html>'), 'no-es-json'],
    ['JSON con otra forma', respuestaHttp(200, { hola: 'mundo' }), 'forma-inesperada'],
    ['uso de tokens negativo', respuestaHttp(200, cuerpoDeClaude('x', { entrada: -5 })), 'forma-inesperada'],
  ])('respuesta HTTP inesperada (%s): ilegible', async (_, respuesta, codigo) => {
    const red = redSimulada([respuesta]);
    const e = await fallo(crearConectorDeClaude({ clave: CLAVE_DE_PRUEBA, buscar: red.buscar }).generar(PETICION));
    expect([e.tipo, e.codigo]).toEqual(['respuesta-ilegible', codigo]);
  });

  it('texto vacío sin esquema: ilegible', async () => {
    const red = redSimulada([deClaude('   ')]);
    const e = await fallo(crearConectorDeClaude({ clave: CLAVE_DE_PRUEBA, buscar: red.buscar }).generar(SIN_ESQUEMA));
    expect([e.tipo, e.codigo]).toEqual(['respuesta-ilegible', 'vacia']);
  });
});

describe('conector de Claude: errores del proveedor', () => {
  it.each([
    [401, 'authentication_error', 'clave-no-valida', undefined],
    [402, 'billing_error', 'clave-no-valida', 'sin-saldo'],
    [403, 'permission_error', 'clave-no-valida', 'sin-permiso'],
    [404, 'not_found_error', 'peticion-no-valida', 'modelo-no-disponible'],
    [413, 'request_too_large', 'peticion-no-valida', 'demasiado-grande'],
    [400, 'invalid_request_error', 'peticion-no-valida', undefined],
  ])('HTTP %i (%s) → %s', async (estado, tipo, esperado, codigo) => {
    const red = redSimulada([errorDeClaude(estado, tipo, 'detalle')]);
    const e = await fallo(crearConectorDeClaude({ clave: CLAVE_DE_PRUEBA, buscar: red.buscar }).generar(PETICION));
    expect(e.tipo).toBe(esperado);
    expect(e.codigo).toBe(codigo);
    expect(e.estadoHttp).toBe(estado);
    expect(red.llamadas).toHaveLength(1);
  });

  it('límite por minuto: reintenta una vez respetando la espera indicada', async () => {
    const esperas: number[] = [];
    const red = redSimulada([errorDeClaude(429, 'rate_limit_error', 'despacio', undefined, { 'retry-after': '3' }), deClaude({ ok: true })]);
    const conector = crearConectorDeClaude({ clave: CLAVE_DE_PRUEBA, buscar: red.buscar, esperar: async (ms) => void esperas.push(ms) });
    expect((await conector.generar(PETICION)).json).toEqual({ ok: true });
    expect(esperas).toEqual([3000]);
    expect(red.llamadas).toHaveLength(2);
  });

  it('dos fallos seguidos: no hay tercer intento', async () => {
    const red = redSimulada([errorDeClaude(529, 'overloaded_error', 'x'), errorDeClaude(529, 'overloaded_error', 'x')]);
    const e = await fallo(crearConectorDeClaude({ clave: CLAVE_DE_PRUEBA, buscar: red.buscar, esperar: sinEspera }).generar(PETICION));
    expect(e.tipo).toBe('servicio');
    expect(red.llamadas).toHaveLength(2);
  });

  it.each([
    ['el proveedor dice que no se reintente', { 'x-should-retry': 'false' }],
    ['la espera pedida es demasiado larga', { 'retry-after': '120' }],
  ])('no reintenta si %s', async (_, cabeceras) => {
    const red = redSimulada([errorDeClaude(429, 'rate_limit_error', 'x', undefined, cabeceras)]);
    const e = await fallo(crearConectorDeClaude({ clave: CLAVE_DE_PRUEBA, buscar: red.buscar, esperar: sinEspera }).generar(PETICION));
    expect(e.tipo).toBe('limite');
    expect(red.llamadas).toHaveLength(1);
  });

  it('tope de gasto fijado en el proveedor: límite con su código, sin reintento', async () => {
    const red = redSimulada([errorDeClaude(429, 'rate_limit_error', 'x', { error_code: 'enforced_spend_limit_reached' })]);
    const e = await fallo(crearConectorDeClaude({ clave: CLAVE_DE_PRUEBA, buscar: red.buscar, esperar: sinEspera }).generar(PETICION));
    expect([e.tipo, e.codigo]).toEqual(['limite', 'tope-del-proveedor']);
    expect(red.llamadas).toHaveLength(1);
  });

  it('sin red: «sin-conexion»', async () => {
    const red = redSimulada([new TypeError('Failed to fetch')]);
    const e = await fallo(crearConectorDeClaude({ clave: CLAVE_DE_PRUEBA, buscar: red.buscar }).generar(PETICION));
    expect(e.tipo).toBe('sin-conexion');
  });

  it('cuenta que bloquea las llamadas desde el navegador: no se confunde con una clave mal escrita', async () => {
    const red = redSimulada([errorDeClaude(401, 'authentication_error', 'CORS requests are not allowed for this Organization because of its settings')]);
    const e = await fallo(crearConectorDeClaude({ clave: CLAVE_DE_PRUEBA, buscar: red.buscar }).generar(PETICION));
    expect(e.tipo).toBe('clave-no-valida');
    expect(e.codigo).toBe('navegador-bloqueado');
    expect(red.llamadas).toHaveLength(1);
  });

  it('la clave no aparece en ningún error, ni aunque el proveedor o el navegador la repitan', async () => {
    const red = redSimulada([
      errorDeClaude(401, 'authentication_error', `invalid x-api-key: ${CLAVE_DE_PRUEBA}`),
      new TypeError(`No se pudo conectar con cabecera x-api-key=${CLAVE_DE_PRUEBA}`),
    ]);
    const conector = crearConectorDeClaude({ clave: CLAVE_DE_PRUEBA, buscar: red.buscar });
    for (const e of [await fallo(conector.generar(PETICION)), await fallo(conector.generar(PETICION))]) {
      const todo = [e.message, e.detalle, e.codigo, e.stack, JSON.stringify(e), String(e)].join(' ');
      expect(todo).not.toContain(CLAVE_DE_PRUEBA);
      expect(e.detalle).toContain('[clave]');
      // El mensaje del error es solo su tipo: nada del proveedor puede acabar en un registro.
      expect(e.message).toBe(e.tipo);
    }
  });

  it('cancelar la petición da «cancelada»', async () => {
    const control = new AbortController();
    control.abort();
    const red = redSimulada([new DOMException('Aborted', 'AbortError')]);
    const e = await fallo(crearConectorDeClaude({ clave: CLAVE_DE_PRUEBA, buscar: red.buscar }).generar({ ...PETICION, senal: control.signal }));
    expect(e.tipo).toBe('cancelada');
  });

  it('recuento de tokens: usa su propia dirección y no manda max_tokens ni formato', async () => {
    const red = redSimulada([respuestaHttp(200, { input_tokens: 1234 })]);
    const conector = crearConectorDeClaude({ clave: CLAVE_DE_PRUEBA, buscar: red.buscar });
    expect(await conector.contarTokens?.(PETICION)).toBe(1234);
    expect(red.llamadas[0]?.url).toBe(URL_DE_RECUENTO_DE_CLAUDE);
    expect(red.llamadas[0]?.cuerpo).not.toHaveProperty('max_tokens');
    expect(red.llamadas[0]?.cuerpo).not.toHaveProperty('output_config');
  });
});

describe('conector de Gemini', () => {
  const peticion: Peticion = { ...PETICION, modelo: 'gemini-3.5-flash-lite' };

  it('monta el cuerpo como pide la API de interacciones, sin guardar nada en Google', () => {
    const cuerpo = cuerpoParaGemini(peticion);
    expect(cuerpo['model']).toBe('gemini-3.5-flash-lite');
    expect(cuerpo['store']).toBe(false);
    expect(cuerpo['system_instruction']).toBe('Instrucciones fijas\n\nDatos del día\n\nNota suelta');
    expect(cuerpo['generation_config']).toEqual({ max_output_tokens: 1024 });
    expect(cuerpo['response_format']).toEqual({ type: 'text', mime_type: 'application/json', schema: peticion.esquema });
    const pasos = cuerpo['input'] as { type: string; content: unknown[] }[];
    expect(pasos.map((p) => p.type)).toEqual(['user_input', 'model_output', 'user_input']);
    expect(pasos[2]?.content).toContainEqual({ type: 'image', data: 'AAAA', mime_type: 'image/jpeg' });
  });

  it('la clave viaja en una cabecera, nunca en la dirección', async () => {
    const red = redSimulada([deGemini({ ok: true })]);
    await crearConectorDeGemini({ clave: CLAVE_DE_PRUEBA, buscar: red.buscar }).generar(peticion);
    const [llamada] = red.llamadas;
    expect(llamada?.url).toBe(URL_DE_GEMINI);
    expect(llamada?.url).not.toContain('key=');
    expect(llamada?.cabeceras['x-goog-api-key']).toBe(CLAVE_DE_PRUEBA);
    expect(JSON.stringify(llamada?.cuerpo)).not.toContain(CLAVE_DE_PRUEBA);
  });

  it('suma el razonamiento a la salida, que es como se cobra', async () => {
    const red = redSimulada([deGemini({ ok: true }, { entrada: 400, salida: 60, razonamiento: 140 })]);
    const r = await crearConectorDeGemini({ clave: CLAVE_DE_PRUEBA, buscar: red.buscar }).generar(peticion);
    expect(r.json).toEqual({ ok: true });
    expect(r.uso).toEqual({ entrada: 400, salida: 200, escrituraDeCache: 0, lecturaDeCache: 0 });
  });

  it.each([
    [401, 'authentication', 'clave-no-valida', undefined],
    [403, 'permission_denied', 'clave-no-valida', 'sin-permiso'],
    [429, 'quota_exceeded', 'limite', 'cuota-diaria'],
    [404, 'model_not_found', 'peticion-no-valida', 'modelo-no-disponible'],
    [400, 'safety', 'rechazada', undefined],
    [400, 'invalid_request', 'peticion-no-valida', undefined],
  ])('HTTP %i (%s) → %s', async (estado, codigoDeGemini, esperado, codigo) => {
    const red = redSimulada([errorDeGemini(estado, codigoDeGemini, `fallo con ${CLAVE_DE_PRUEBA}`)]);
    const e = await fallo(crearConectorDeGemini({ clave: CLAVE_DE_PRUEBA, buscar: red.buscar, esperar: sinEspera }).generar(peticion));
    expect(e.tipo).toBe(esperado);
    expect(e.codigo).toBe(codigo);
    expect(JSON.stringify(e) + e.detalle).not.toContain(CLAVE_DE_PRUEBA);
    expect(red.llamadas).toHaveLength(1);
  });

  it('servicio caído: reintenta una vez', async () => {
    const red = redSimulada([errorDeGemini(503, 'service_unavailable', 'x'), deGemini({ ok: true })]);
    const r = await crearConectorDeGemini({ clave: CLAVE_DE_PRUEBA, buscar: red.buscar, esperar: sinEspera }).generar(peticion);
    expect(r.json).toEqual({ ok: true });
  });

  it.each([
    ['sin texto', cuerpoDeGemini(''), 'respuesta-ilegible', 'vacia'],
    ['interacción fallida', cuerpoDeGemini('{"ok":true}', {}, { status: 'failed' }), 'servicio', 'interaccion-fallida'],
    ['respuesta incompleta', cuerpoDeGemini('{"ok":tr', {}, { status: 'incomplete' }), 'respuesta-ilegible', 'cortada'],
    ['JSON mal formado', cuerpoDeGemini('{ok}'), 'respuesta-ilegible', 'json-mal-formado'],
    ['bloqueada por sus normas', cuerpoDeGemini('', {}, { error: { code: 'prohibited_content' } }), 'rechazada', undefined],
  ])('respuesta inservible (%s)', async (_, cuerpo, tipo, codigo) => {
    const red = redSimulada([respuestaHttp(200, cuerpo)]);
    const e = await fallo(crearConectorDeGemini({ clave: CLAVE_DE_PRUEBA, buscar: red.buscar }).generar(peticion));
    expect([e.tipo, e.codigo]).toEqual([tipo, codigo]);
  });
});

describe('elegir conector', () => {
  it('devuelve el del proveedor pedido', () => {
    expect(crearConector('claude', { clave: CLAVE_DE_PRUEBA }).proveedor).toBe('claude');
    expect(crearConector('gemini', { clave: CLAVE_DE_PRUEBA }).proveedor).toBe('gemini');
  });
});
