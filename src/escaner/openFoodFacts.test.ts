import { beforeEach, describe, expect, it } from 'vitest';
import { CAMPOS_PEDIDOS, IDENTIFICACION_DE_LA_APP, buscarProducto, olvidarBusquedas, urlDeProducto } from './openFoodFacts';
import { NO_ENCONTRADO, NUTELLA } from './respuestasDeEjemplo';

interface Llamada {
  url: string;
  opciones: RequestInit | undefined;
}

/** Un `fetch` de mentira que apunta lo que se le pide y contesta lo que se le diga. */
function servidor(contestar: (llamada: Llamada, numero: number) => Response | Promise<Response>) {
  const llamadas: Llamada[] = [];
  const buscar = (async (entrada: RequestInfo | URL, opciones?: RequestInit) => {
    const llamada = { url: String(entrada), opciones };
    llamadas.push(llamada);
    return contestar(llamada, llamadas.length);
  }) as typeof fetch;
  return { buscar, llamadas };
}

const json = (texto: string, estado = 200) => new Response(texto, { status: estado, headers: { 'Content-Type': 'application/json' } });

beforeEach(() => olvidarBusquedas());

describe('urlDeProducto', () => {
  it('pide solo los campos que se usan, al servidor de Open Food Facts', () => {
    const url = new URL(urlDeProducto('3017620422003'));
    expect(url.origin).toBe('https://world.openfoodfacts.org');
    expect(url.pathname).toBe('/api/v2/product/3017620422003');
    expect(url.searchParams.get('fields')?.split(',')).toEqual([...CAMPOS_PEDIDOS]);
    expect([...url.searchParams.keys()]).toEqual(['fields']);
  });
});

describe('buscarProducto', () => {
  it('busca el código y devuelve el producto convertido', async () => {
    const { buscar, llamadas } = servidor(() => json(NUTELLA));
    const resultado = await buscarProducto('3017620422003', { fetch: buscar });
    expect(resultado).toMatchObject({ estado: 'completo', alimento: { nombre: 'Nutella', codigoDeBarras: '3017620422003' } });
    expect(llamadas).toHaveLength(1);
    expect(llamadas[0]?.url).toBe(urlDeProducto('3017620422003'));
  });

  it('no envía cookies, ni la dirección de la app, ni nada más que el código', async () => {
    const { buscar, llamadas } = servidor(() => json(NUTELLA));
    await buscarProducto('3017620422003', { fetch: buscar });
    const opciones = llamadas[0]?.opciones;
    expect(opciones?.method).toBe('GET');
    expect(opciones?.credentials).toBe('omit');
    expect(opciones?.referrerPolicy).toBe('no-referrer');
    expect(opciones?.body).toBeUndefined();
    expect(opciones?.headers).toEqual({ 'User-Agent': IDENTIFICACION_DE_LA_APP });
    expect(IDENTIFICACION_DE_LA_APP).not.toMatch(/@/);
  });

  it('no llama al servidor con un código mal escrito', async () => {
    const { buscar, llamadas } = servidor(() => json(NUTELLA));
    expect(await buscarProducto('3017620422004', { fetch: buscar })).toEqual({ estado: 'codigo-no-valido', motivo: 'digito-de-control' });
    expect(await buscarProducto('abc', { fetch: buscar })).toEqual({ estado: 'codigo-no-valido', motivo: 'no-son-cifras' });
    expect(llamadas).toHaveLength(0);
  });

  it('normaliza el código antes de buscar: un UPC-A se pide como EAN-13', async () => {
    const { buscar, llamadas } = servidor(() => json(NO_ENCONTRADO, 404));
    await buscarProducto('0360-0029-1452', { fetch: buscar });
    expect(llamadas[0]?.url).toContain('/api/v2/product/0036000291452?');
  });

  it('entiende el 404 con cuerpo de «no encontrado»', async () => {
    const { buscar } = servidor(() => json(NO_ENCONTRADO, 404));
    expect(await buscarProducto('8480000109064', { fetch: buscar })).toEqual({ estado: 'no-encontrado' });
  });

  it('no repite en la misma sesión una búsqueda ya hecha', async () => {
    const { buscar, llamadas } = servidor(() => json(NUTELLA));
    await buscarProducto('3017620422003', { fetch: buscar });
    await buscarProducto('3017620422003', { fetch: buscar });
    await buscarProducto(' 3017620422003 ', { fetch: buscar });
    expect(llamadas).toHaveLength(1);
  });

  it('avisa del límite del servicio y de sus errores sin guardarlos', async () => {
    const limite = servidor(() => new Response('', { status: 429 }));
    expect(await buscarProducto('3017620422003', { fetch: limite.buscar })).toEqual({ estado: 'limite' });
    const caido = servidor(() => new Response('', { status: 503 }));
    expect(await buscarProducto('3017620422003', { fetch: caido.buscar })).toEqual({ estado: 'error-del-servicio' });
    const bien = servidor(() => json(NUTELLA));
    expect((await buscarProducto('3017620422003', { fetch: bien.buscar })).estado).toBe('completo');
  });

  it('una respuesta que no es JSON no se da por buena', async () => {
    const { buscar } = servidor(() => new Response('<html>mantenimiento</html>', { status: 200 }));
    expect(await buscarProducto('3017620422003', { fetch: buscar })).toEqual({ estado: 'respuesta-no-valida' });
  });

  it('si falla la petición con cabecera propia, la repite sin ella', async () => {
    const { buscar, llamadas } = servidor((_llamada, numero) => {
      if (numero === 1) throw new TypeError('Load failed');
      return json(NUTELLA);
    });
    const resultado = await buscarProducto('3017620422003', { fetch: buscar });
    expect(resultado.estado).toBe('completo');
    expect(llamadas).toHaveLength(2);
    expect(llamadas[1]?.opciones?.headers).toBeUndefined();
  });

  it('sin red devuelve «sin conexión»', async () => {
    const { buscar } = servidor(() => {
      throw new TypeError('Load failed');
    });
    expect(await buscarProducto('3017620422003', { fetch: buscar })).toEqual({ estado: 'sin-conexion' });
  });

  it('se frena sola antes de llegar al límite de 15 consultas por minuto', async () => {
    const { buscar, llamadas } = servidor(() => json(NO_ENCONTRADO, 404));
    let reloj = 1_000_000;
    const ahora = () => reloj;
    // Trece códigos EAN-8 distintos y válidos.
    const codigos = ['96385074', '12345670', '11111115', '22222220', '33333335', '44444440', '55555555', '66666660', '77777775', '88888880', '99999995', '10000007', '20000004'];
    for (const codigo of codigos.slice(0, 12)) {
      expect((await buscarProducto(codigo, { fetch: buscar, ahora })).estado).toBe('no-encontrado');
      reloj += 1000;
    }
    expect(await buscarProducto(codigos[12] ?? '', { fetch: buscar, ahora })).toEqual({ estado: 'limite' });
    expect(llamadas).toHaveLength(12);
    // Pasado un minuto, vuelve a dejar buscar.
    reloj += 60_000;
    expect((await buscarProducto(codigos[12] ?? '', { fetch: buscar, ahora })).estado).toBe('no-encontrado');
  });

  it('se puede cancelar al cerrar el escáner', async () => {
    const control = new AbortController();
    const buscar = ((_entrada: RequestInfo | URL, opciones?: RequestInit) =>
      new Promise<Response>((_resolver, rechazar) => {
        opciones?.signal?.addEventListener('abort', () => rechazar(new DOMException('Aborted', 'AbortError')));
      })) as typeof fetch;
    const pendiente = buscarProducto('3017620422003', { fetch: buscar, senal: control.signal });
    control.abort();
    expect(await pendiente).toEqual({ estado: 'sin-conexion' });
  });
});
