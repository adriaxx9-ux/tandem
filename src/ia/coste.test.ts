/**
 * Medición del coste de un uso típico. Sin clave no hay tokens reales: la red simulada
 * devuelve el uso que saldría de contar la petición con la misma regla que usa la app
 * (2,5 caracteres por token más 300 fijos) y de aplicar la caché como la documenta Claude
 * (primera petición: escritura; siguientes con el mismo prefijo: lectura). Las cifras que
 * salen de aquí son las que cita docs/ia.md, y hay que contrastarlas con una clave real.
 */
import { describe, expect, it } from 'vitest';
import { MODO_AVANZADO } from './expertos/avanzada';
import { enviarMensaje, MODO_NORMAL, prepararPeticionDeChat, type PeticionDeChat } from './expertos/chat';
import { mantenerMemoria } from './expertos/memoria';
import { peticionDeFoto } from './foto';
import { estadoDeGasto, estimarCoste, estimarTokensDeTexto, SALIDA_ESPERADA_TOKENS } from './gasto';
import { MODELOS } from './modelos';
import { cuerpoDeClaude, cuerpoDeGemini, entornoDePrueba, HOY, respuestaHttp } from './pruebas/apoyo';
import { datosDePrueba, entornoDeAcciones } from './pruebas/planes';
import type { Buscar, Proveedor } from './tipos';

const PREGUNTAS = [
  '¿Qué me queda por comer hoy?',
  'No me apetece el arroz de la comida. ¿Qué pongo en su lugar?',
  'Vale, la patata me va bien. ¿Y si ceno fuera el viernes?',
  'Esta semana he dormido regular y voy con hambre por las tardes.',
  '¿Puedo cambiar la merienda por algo que no haya que preparar?',
  'Mañana tengo poco tiempo para cocinar.',
  '¿Cómo voy de proteína esta semana?',
  'El sábado tengo una comida familiar, ¿cómo lo encajo?',
  '¿Me conviene desayunar más fuerte los días de entreno?',
  'Gracias. ¿Algo que deba vigilar la semana que viene?',
] as const;

/** Respuesta de unas 90 palabras, como pide la guía de voz para un mensaje normal. */
const RESPUESTA = {
  mensaje:
    'Te quedan la merienda y la cena. Si el arroz se te hace pesado, la patata encaja igual en esa comida y no cambia el total del día. Para las tardes con hambre, adelanta la merienda media hora y bebe agua antes: a veces es sed. El viernes puedes cenar fuera sin problema; elige un plato con proteína y verdura y sigue con el plan al día siguiente, sin compensar. Si quieres, te propongo el cambio del arroz y lo dejas aplicado con un toque.',
  propuestas: [{ tipo: 'cambiar-alimento', dia: HOY, comida: 'comida', de: 'arroz', a: 'patata', motivo: '', cantidad: 0 }],
  derivar: 'no',
  pasar_a: 'nadie',
  recordar: [],
};

/** Red que contesta con un uso de tokens calculado a partir de lo que recibe. */
function redQueCuenta(proveedor: Proveedor): Buscar {
  let prefijoEnCache = '';
  return async (_url, opciones) => {
    const cuerpo = JSON.parse(String(opciones.body)) as Record<string, unknown>;
    const esChat = JSON.stringify(cuerpo).includes('pasar_a');
    const contenido = esChat ? RESPUESTA : 'Prefiere la patata al arroz, cena fuera algunos viernes y pasa hambre por las tardes cuando duerme mal.';
    // La salida incluye el razonamiento del modelo, que no se ve: se toma la salida esperada de la app.
    const salida = Math.max(SALIDA_ESPERADA_TOKENS, estimarTokensDeTexto(JSON.stringify(contenido)));
    if (proveedor === 'gemini') {
      return respuestaHttp(200, cuerpoDeGemini(contenido, { entrada: 300 + estimarTokensDeTexto(JSON.stringify(cuerpo)), salida }));
    }
    const sistema = (cuerpo['system'] ?? []) as { text: string; cache_control?: unknown }[];
    const ultimoConCache = sistema.map((b) => b.cache_control !== undefined).lastIndexOf(true);
    const prefijo = sistema.slice(0, ultimoConCache + 1).map((b) => b.text).join('\n');
    const resto = JSON.stringify([sistema.slice(ultimoConCache + 1), cuerpo['messages'], cuerpo['output_config']]);
    const tokensDelPrefijo = estimarTokensDeTexto(prefijo);
    const acierto = prefijo !== '' && prefijo === prefijoEnCache;
    prefijoEnCache = prefijo;
    return respuestaHttp(
      200,
      cuerpoDeClaude(contenido, {
        entrada: 300 + estimarTokensDeTexto(resto),
        salida,
        escrituraDeCache: acierto ? 0 : tokensDelPrefijo,
        lecturaDeCache: acierto ? tokensDelPrefijo : 0,
      }),
    );
  };
}

async function conversacionTipica(proveedor: Proveedor): Promise<{ porMensaje: number[]; totalEur: number; peticiones: number }> {
  const { entorno, almacen } = entornoDePrueba([], { proveedor });
  entorno.buscar = redQueCuenta(proveedor);
  const base = { experto: 'nuria', datos: datosDePrueba(HOY), acciones: entornoDeAcciones() } as const;
  const porMensaje: number[] = [];
  for (const texto of PREGUNTAS) {
    const r = await enviarMensaje(entorno, { ...base, texto });
    if (r.tipo !== 'respuesta') throw new Error(`Se esperaba una respuesta y es ${r.tipo}`);
    porMensaje.push(r.costeEur);
    await mantenerMemoria(entorno, almacen, 'nuria');
  }
  const gasto = await estadoDeGasto(entorno.ajustes, HOY);
  return { porMensaje, totalEur: gasto.gastadoEur, peticiones: gasto.peticiones };
}

describe('coste de un uso típico (estimado por código, sin clave real)', () => {
  it('Claude Haiku 5.5: una conversación de diez mensajes cuesta menos de un céntimo', async () => {
    const { porMensaje, totalEur, peticiones } = await conversacionTipica('claude');
    // Diez mensajes y un resumen de memoria.
    expect(peticiones).toBe(11);
    // El primero escribe la caché; los demás la leen y salen más baratos.
    expect(porMensaje[0]).toBeGreaterThan(porMensaje[1]!);
    expect(porMensaje[0]).toBeCloseTo(0.0008, 4);
    expect(porMensaje[1]).toBeCloseTo(0.0004, 4);
    // Medido con esta simulación: 0,0053 € la conversación entera.
    expect(totalEur).toBeGreaterThan(0.004);
    expect(totalEur).toBeLessThan(0.007);
  });

  it('Gemini 3.5 Flash-Lite de pago: la misma conversación, unos tres céntimos', async () => {
    const { porMensaje, totalEur } = await conversacionTipica('gemini');
    expect(porMensaje[0]).toBeGreaterThan(0.002);
    expect(porMensaje[0]).toBeLessThan(0.004);
    // Medido con esta simulación: 0,031 € la conversación entera.
    expect(totalEur).toBeGreaterThan(0.025);
    expect(totalEur).toBeLessThan(0.04);
  });

  it('con el nivel gratuito de Gemini declarado, el contador no suma euros', async () => {
    const { entorno } = entornoDePrueba([], { proveedor: 'gemini', ajustes: { 'ia.gemini.gratuito': true } });
    entorno.buscar = redQueCuenta('gemini');
    const r = await enviarMensaje(entorno, { experto: 'nuria', texto: PREGUNTAS[0], datos: datosDePrueba(HOY), acciones: entornoDeAcciones() });
    expect(r).toMatchObject({ tipo: 'respuesta', costeEur: 0 });
    const gasto = await estadoDeGasto(entorno.ajustes, HOY);
    expect(gasto.gastadoEur).toBe(0);
    expect(gasto.peticiones).toBe(1);
  });

  it('lo que se avisa antes de enviar: máximo por mensaje, por foto y por consulta avanzada', async () => {
    const { entorno } = entornoDePrueba([]);
    const cambio = { eurPorUsd: 1, geminiGratuito: false };
    const peticion: PeticionDeChat = { experto: 'nuria', texto: PREGUNTAS[3], datos: datosDePrueba(HOY), acciones: entornoDeAcciones() };
    const normal = (await prepararPeticionDeChat(entorno, peticion, MODO_NORMAL))!.peticion;
    const avanzada = (await prepararPeticionDeChat(entorno, peticion, MODO_AVANZADO))!.peticion;
    const foto = peticionDeFoto({ mime: 'image/jpeg', base64: 'QUJD', anchoPx: 768, altoPx: 576 });
    const coste = (p: typeof normal, proveedor: Proveedor, uso: 'normal' | 'avanzado') => estimarCoste({ ...p, modelo: MODELOS[proveedor][uso] }, proveedor, cambio);

    // Mensaje de chat: como mucho 0,2 céntimos con Claude y 0,7 con Gemini.
    expect(coste(normal, 'claude', 'normal').maximoEur).toBeLessThan(0.002);
    expect(coste(normal, 'gemini', 'normal').maximoEur).toBeLessThan(0.007);
    // Foto del plato: como mucho 0,13 céntimos con Claude y 0,6 con Gemini.
    expect(coste(foto, 'claude', 'normal').maximoEur).toBeLessThan(0.0013);
    expect(coste(foto, 'gemini', 'normal').maximoEur).toBeLessThan(0.006);
    // Consulta avanzada: como mucho 10 céntimos con Claude Sonnet 5.5 y 7 con Gemini 4 Hydrogen.
    expect(coste(avanzada, 'claude', 'avanzado').maximoEur).toBeLessThan(0.1);
    expect(coste(avanzada, 'gemini', 'avanzado').maximoEur).toBeLessThan(0.07);
    expect(coste(avanzada, 'claude', 'avanzado').esperadoEur).toBeLessThan(0.02);
  });

  it('con un tope de 2 € al mes caben más de mil mensajes de chat con Claude', async () => {
    const { porMensaje } = await conversacionTipica('claude');
    const medio = porMensaje.reduce((a, b) => a + b, 0) / porMensaje.length;
    expect(Math.floor(2 / medio)).toBeGreaterThan(1000);
  });
});
