/**
 * El almacén de la memoria de los expertos sobre IndexedDB (con fake-indexeddb): que se comporta
 * como el almacén en memoria de src/ia/ (la referencia), que solo escribe lo que cambia, que no
 * guarda nada que no sea válido ni descarta en silencio lo guardado, y que todo viaja en la copia
 * de seguridad.
 */
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import {
  almacenEnMemoria,
  anadirNotas,
  borrarNota,
  conMensajes,
  conversacionVacia,
  guardarPregunta,
  MAXIMO_DE_MENSAJES_GUARDADOS,
  quitarPregunta,
  type AlmacenDeIA,
  type Conversacion,
  type MensajeGuardado,
  type RevisionGuardada,
} from '../../ia/expertos/memoria';
import { BaseTandem } from '../bd';
import { crearCopia, leerCopia, restaurarCopia, seSabriaRestaurar, serializarCopia } from '../copia';
import {
  AHORA_DE_PRUEBA,
  CLAVE_DE_REVISION_COMENTADA_DE_PRUEBA,
  CONVERSACION_CON_NURIA_DE_PRUEBA,
  CONVERSACION_CON_TOMAS_DE_PRUEBA,
  contenidoDe,
  NOTAS_DE_PRUEBA,
  PENDIENTES_DE_PRUEBA,
  REVISION_COMENTADA_DE_PRUEBA,
} from '../datosDePrueba';
import { crearAlmacenDeIA, ErrorDeAlmacenDeIA } from './almacen';
import { LONGITUD_MAXIMA_DE_MENSAJE, type FilaMensajeDeIA } from './esquemas';

let contador = 0;
function baseNueva(): BaseTandem {
  contador += 1;
  return new BaseTandem(`almacen-ia-${contador}`);
}

function nuevo(): { base: BaseTandem; almacen: AlmacenDeIA } {
  const base = baseNueva();
  return { base, almacen: crearAlmacenDeIA(base) };
}

/** Un instante distinto para cada número, para que los mensajes no sean todos iguales. */
function instante(n: number): string {
  return new Date(Date.UTC(2026, 11, 9, 9, 0, 0) + n * 1000).toISOString();
}

function mensaje(n: number, rol: MensajeGuardado['rol'] = n % 2 === 0 ? 'usuario' : 'experto'): MensajeGuardado {
  return { rol, texto: `${rol === 'usuario' ? 'Pregunta' : 'Respuesta'} ${n}`, fecha: instante(n) };
}

function conversacionDe(experto: Conversacion['experto'], desde: number, cuantos: number, extra: Partial<Conversacion> = {}): Conversacion {
  return { experto, mensajes: Array.from({ length: cuantos }, (_, i) => mensaje(desde + i)), resumen: '', resumidos: 0, ...extra };
}

async function idsDe(base: BaseTandem, experto: Conversacion['experto']): Promise<number[]> {
  return (await base.mensajesDeIA.where('experto').equals(experto).toArray()).map((f) => f.id).sort((a, b) => a - b);
}

/** Cuenta las filas creadas, cambiadas y borradas en la tabla de mensajes. */
function contarEscrituras(base: BaseTandem): { creadas: number; cambiadas: number; borradas: number; reiniciar: () => void } {
  const cuenta = {
    creadas: 0,
    cambiadas: 0,
    borradas: 0,
    reiniciar() {
      cuenta.creadas = 0;
      cuenta.cambiadas = 0;
      cuenta.borradas = 0;
    },
  };
  base.mensajesDeIA.hook('creating', () => {
    cuenta.creadas += 1;
  });
  base.mensajesDeIA.hook('updating', () => {
    cuenta.cambiadas += 1;
  });
  base.mensajesDeIA.hook('deleting', () => {
    cuenta.borradas += 1;
  });
  return cuenta;
}

/** Generador de números pseudoaleatorios con semilla (las pruebas salen siempre igual). */
function azar(semilla: number): (hasta: number) => number {
  let estado = semilla >>> 0;
  return (hasta) => {
    estado = (Math.imul(estado, 1_664_525) + 1_013_904_223) >>> 0;
    return estado % hasta;
  };
}

describe('conversaciones', () => {
  it('una base nueva no tiene nada: ni conversaciones, ni notas, ni pendientes, ni revisiones', async () => {
    const { almacen } = nuevo();
    expect(await almacen.leerConversacion('nuria')).toBeUndefined();
    expect(await almacen.leerConversacion('tomas')).toBeUndefined();
    expect(await almacen.leerNotas()).toEqual([]);
    expect(await almacen.leerPendientes()).toEqual([]);
    expect(await almacen.leerRevision(CLAVE_DE_REVISION_COMENTADA_DE_PRUEBA)).toBeUndefined();
  });

  it('guarda y lee cada conversación con todo lo que puede llevar un mensaje: un mensaje por fila', async () => {
    const { base, almacen } = nuevo();
    await almacen.guardarConversacion(CONVERSACION_CON_NURIA_DE_PRUEBA);
    await almacen.guardarConversacion(CONVERSACION_CON_TOMAS_DE_PRUEBA);
    expect(await almacen.leerConversacion('nuria')).toEqual(CONVERSACION_CON_NURIA_DE_PRUEBA);
    expect(await almacen.leerConversacion('tomas')).toEqual(CONVERSACION_CON_TOMAS_DE_PRUEBA);
    expect(await base.mensajesDeIA.count()).toBe(4);
    expect((await base.memoriaDeIA.toArray()).map((f) => f.clave).sort()).toEqual(['nuria', 'tomas']);
  });

  it('lo leído y lo entregado son copias: tocarlos después no cambia lo guardado', async () => {
    const { almacen } = nuevo();
    const entregada = structuredClone(CONVERSACION_CON_NURIA_DE_PRUEBA);
    await almacen.guardarConversacion(entregada);
    entregada.mensajes[1]!.propuestas![0]!.decision = 'descartada';
    entregada.mensajes.push(mensaje(9));
    const leida = await almacen.leerConversacion('nuria');
    expect(leida).toEqual(CONVERSACION_CON_NURIA_DE_PRUEBA);
    leida!.mensajes.push(mensaje(10));
    leida!.resumen = 'colado';
    expect(await almacen.leerConversacion('nuria')).toEqual(CONVERSACION_CON_NURIA_DE_PRUEBA);
  });

  it('una conversación vacía existe (no es lo mismo que no tenerla); borrarla la quita entera y no toca la del otro experto', async () => {
    const { base, almacen } = nuevo();
    await almacen.guardarConversacion(conversacionVacia('tomas'));
    expect(await almacen.leerConversacion('tomas')).toEqual(conversacionVacia('tomas'));
    await almacen.guardarConversacion(CONVERSACION_CON_NURIA_DE_PRUEBA);
    await almacen.guardarConversacion(conversacionDe('tomas', 0, 6, { resumen: 'Algo', resumidos: 2 }));

    await almacen.borrarConversacion('tomas');

    expect(await almacen.leerConversacion('tomas')).toBeUndefined();
    expect(await idsDe(base, 'tomas')).toEqual([]);
    expect(await base.memoriaDeIA.get('tomas')).toBeUndefined();
    expect(await almacen.leerConversacion('nuria')).toEqual(CONVERSACION_CON_NURIA_DE_PRUEBA);
    // Borrar lo que no existe no falla.
    await almacen.borrarConversacion('tomas');
  });

  it('guardar dos mensajes nuevos solo añade dos filas: las anteriores no se reescriben', async () => {
    const { base, almacen } = nuevo();
    const escrituras = contarEscrituras(base);
    const inicial = conversacionDe('nuria', 0, 10);
    await almacen.guardarConversacion(inicial);
    const idsAntes = await idsDe(base, 'nuria');
    escrituras.reiniciar();

    const siguiente = conMensajes(inicial, [mensaje(10), mensaje(11)]);
    await almacen.guardarConversacion(siguiente);

    expect(escrituras).toMatchObject({ creadas: 2, cambiadas: 0, borradas: 0 });
    const idsDespues = await idsDe(base, 'nuria');
    expect(idsDespues.slice(0, 10)).toEqual(idsAntes);
    expect(Math.min(...idsDespues.slice(10))).toBeGreaterThan(Math.max(...idsAntes));
    expect(await almacen.leerConversacion('nuria')).toEqual(siguiente);
  });

  it('al pasar del máximo guardado se van los más antiguos: dos fuera y dos dentro, el resto no se toca', async () => {
    const { base, almacen } = nuevo();
    const escrituras = contarEscrituras(base);
    const llena = conMensajes(conversacionVacia('nuria'), Array.from({ length: MAXIMO_DE_MENSAJES_GUARDADOS }, (_, i) => mensaje(i)));
    await almacen.guardarConversacion({ ...llena, resumen: 'Resumen', resumidos: 50 });
    const idsAntes = await idsDe(base, 'nuria');
    escrituras.reiniciar();

    const siguiente = conMensajes({ ...llena, resumen: 'Resumen', resumidos: 50 }, [mensaje(500), mensaje(501)]);
    expect(siguiente.mensajes).toHaveLength(MAXIMO_DE_MENSAJES_GUARDADOS);
    expect(siguiente.resumidos).toBe(48);
    await almacen.guardarConversacion(siguiente);

    expect(escrituras).toMatchObject({ creadas: 2, cambiadas: 0, borradas: 2 });
    expect((await idsDe(base, 'nuria')).slice(0, -2)).toEqual(idsAntes.slice(2));
    expect(await almacen.leerConversacion('nuria')).toEqual(siguiente);
  });

  it('apuntar la decisión sobre una propuesta reescribe solo ese mensaje', async () => {
    const { base, almacen } = nuevo();
    const escrituras = contarEscrituras(base);
    await almacen.guardarConversacion(conMensajes(CONVERSACION_CON_NURIA_DE_PRUEBA, [mensaje(20), mensaje(21)]));
    const idsAntes = await idsDe(base, 'nuria');
    escrituras.reiniciar();

    // Como hace `anotarDecision` en src/ia/expertos/chat.ts: lee, cambia la propuesta y guarda la conversación entera.
    const leida = (await almacen.leerConversacion('nuria'))!;
    leida.mensajes[1]!.propuestas![0]!.decision = 'descartada';
    await almacen.guardarConversacion(leida);

    expect(escrituras).toMatchObject({ creadas: 0, cambiadas: 1, borradas: 0 });
    expect(await idsDe(base, 'nuria')).toEqual(idsAntes);
    expect((await almacen.leerConversacion('nuria'))!.mensajes[1]!.propuestas![0]!.decision).toBe('descartada');
  });

  it('guardar otra vez la misma conversación no escribe ningún mensaje', async () => {
    const { base, almacen } = nuevo();
    const escrituras = contarEscrituras(base);
    await almacen.guardarConversacion(CONVERSACION_CON_NURIA_DE_PRUEBA);
    escrituras.reiniciar();
    await almacen.guardarConversacion((await almacen.leerConversacion('nuria'))!);
    expect(escrituras).toMatchObject({ creadas: 0, cambiadas: 0, borradas: 0 });
  });

  it('cualquier cambio de la conversación se guarda tal cual, igual que en el almacén de referencia (300 cambios al azar)', async () => {
    const { base, almacen } = nuevo();
    const referencia = almacenEnMemoria();
    const n = azar(20261212);
    let numero = 0;
    const actual: Record<Conversacion['experto'], Conversacion> = { nuria: conversacionVacia('nuria'), tomas: conversacionVacia('tomas') };
    for (let paso = 0; paso < 300; paso++) {
      const experto = n(2) === 0 ? 'nuria' : 'tomas';
      const c = structuredClone(actual[experto]);
      switch (n(7)) {
        case 0: // añadir unos cuantos, como el chat
        case 1:
          c.mensajes.push(...Array.from({ length: 1 + n(3) }, () => mensaje(numero++)));
          break;
        case 2: // quitar los más antiguos
          c.mensajes.splice(0, n(4));
          break;
        case 3: // cambiar uno cualquiera
          if (c.mensajes.length > 0) c.mensajes[n(c.mensajes.length)]!.texto = `Cambiado ${numero++}`;
          break;
        case 4: // quitar uno del medio
          if (c.mensajes.length > 0) c.mensajes.splice(n(c.mensajes.length), 1);
          break;
        case 5: // todo nuevo, más corto o más largo
          c.mensajes = Array.from({ length: n(8) }, () => mensaje(numero++));
          break;
        case 6: // repetir un mensaje que ya está (dos iguales seguidos)
          if (c.mensajes.length > 0) c.mensajes.push(structuredClone(c.mensajes[c.mensajes.length - 1]!));
          break;
      }
      c.resumen = n(3) === 0 ? `Resumen ${paso}` : c.resumen;
      c.resumidos = Math.min(c.resumidos + n(2), c.mensajes.length);
      actual[experto] = c;
      await almacen.guardarConversacion(c);
      await referencia.guardarConversacion(c);
      expect(await almacen.leerConversacion(experto), `paso ${paso}`).toEqual(await referencia.leerConversacion(experto));
    }
    for (const experto of ['nuria', 'tomas'] as const) expect(await almacen.leerConversacion(experto)).toEqual(actual[experto]);
    // Ninguna fila suelta: las que hay son justo las de las dos conversaciones.
    expect(await base.mensajesDeIA.count()).toBe(actual.nuria.mensajes.length + actual.tomas.mensajes.length);
  });
});

describe('notas, preguntas pendientes y revisiones comentadas', () => {
  it('las notas y las preguntas se guardan y se leen enteras; con una lista vacía se vacían', async () => {
    const { almacen } = nuevo();
    await almacen.guardarNotas(NOTAS_DE_PRUEBA);
    await almacen.guardarPendientes(PENDIENTES_DE_PRUEBA);
    expect(await almacen.leerNotas()).toEqual(NOTAS_DE_PRUEBA);
    expect(await almacen.leerPendientes()).toEqual(PENDIENTES_DE_PRUEBA);
    const leidas = await almacen.leerNotas();
    leidas.push({ texto: 'Colada', experto: 'nuria', fecha: instante(1) });
    expect(await almacen.leerNotas()).toEqual(NOTAS_DE_PRUEBA);
    await almacen.guardarNotas([]);
    expect(await almacen.leerNotas()).toEqual([]);
    expect(await almacen.leerPendientes()).toEqual(PENDIENTES_DE_PRUEBA);
  });

  it('las funciones de src/ia/ que usan el cuaderno y las preguntas dan lo mismo que con el almacén de referencia', async () => {
    const { almacen } = nuevo();
    const referencia = almacenEnMemoria();
    for (const a of [almacen, referencia]) {
      await anadirNotas(a, 'nuria', ['  Prefiere cenar pronto ', 'prefiere CENAR pronto', 'Come 1.800 kcal'], instante(1));
      await anadirNotas(a, 'tomas', ['Entrena por la mañana'], instante(2));
      await borrarNota(a, 0);
      await guardarPregunta(a, 'nuria', '¿Puedo tomar <b>café</b>?', instante(3));
      await guardarPregunta(a, 'tomas', '¿Hago cardio hoy?', instante(4));
      await quitarPregunta(a, 0);
    }
    expect(await almacen.leerNotas()).toEqual(await referencia.leerNotas());
    expect(await almacen.leerPendientes()).toEqual(await referencia.leerPendientes());
    expect((await almacen.leerNotas()).map((x) => x.texto)).toEqual(['Entrena por la mañana']);
  });

  it('una revisión comentada se guarda por su clave; guardarla otra vez la sustituye; las demás no cambian', async () => {
    const { base, almacen } = nuevo();
    const sinIA: RevisionGuardada = { ...REVISION_COMENTADA_DE_PRUEBA, comentario: '', porque: '', origen: 'plantilla-sin-ia' };
    await almacen.guardarRevision(CLAVE_DE_REVISION_COMENTADA_DE_PRUEBA, sinIA);
    const deNuria: RevisionGuardada = { ...REVISION_COMENTADA_DE_PRUEBA, experto: 'nuria' };
    await almacen.guardarRevision('nuria:semanal:2026-11-30', deNuria);
    expect(await almacen.leerRevision(CLAVE_DE_REVISION_COMENTADA_DE_PRUEBA)).toEqual(sinIA);

    // Vuelve la IA: la plantilla se sustituye por el comentario.
    await almacen.guardarRevision(CLAVE_DE_REVISION_COMENTADA_DE_PRUEBA, REVISION_COMENTADA_DE_PRUEBA);
    expect(await almacen.leerRevision(CLAVE_DE_REVISION_COMENTADA_DE_PRUEBA)).toEqual(REVISION_COMENTADA_DE_PRUEBA);
    expect(await almacen.leerRevision('nuria:semanal:2026-11-30')).toEqual(deNuria);
    expect(await almacen.leerRevision('tomas:mensual:2026-11-30')).toBeUndefined();
    expect(await base.revisionesDeIA.count()).toBe(2);
  });
});

describe('lo que no es válido no se guarda, y no se cambia nada', () => {
  const mensajeMalo = (cambios: Record<string, unknown>): Conversacion =>
    ({ ...CONVERSACION_CON_NURIA_DE_PRUEBA, mensajes: [...CONVERSACION_CON_NURIA_DE_PRUEBA.mensajes, { ...mensaje(7), ...cambios }] }) as Conversacion;

  const casos: [string, (a: AlmacenDeIA) => Promise<void>, ErrorDeAlmacenDeIA['parte']][] = [
    ['conversación con un experto que no existe', (a) => a.guardarConversacion({ ...CONVERSACION_CON_NURIA_DE_PRUEBA, experto: 'pepe' } as unknown as Conversacion), 'conversacion'],
    ['un mensaje de alguien que no es ni el usuario ni el experto', (a) => a.guardarConversacion(mensajeMalo({ rol: 'sistema' })), 'conversacion'],
    ['un mensaje con una fecha que no es una fecha', (a) => a.guardarConversacion(mensajeMalo({ fecha: 'ayer' })), 'conversacion'],
    ['un mensaje desmesurado', (a) => a.guardarConversacion(mensajeMalo({ texto: 'x'.repeat(LONGITUD_MAXIMA_DE_MENSAJE + 1) })), 'conversacion'],
    ['un mensaje que cede el tema a nadie', (a) => a.guardarConversacion(mensajeMalo({ pasarA: 'pepe' })), 'conversacion'],
    ['una propuesta con un estado inventado', (a) => a.guardarConversacion(mensajeMalo({ propuestas: [{ estado: 'quizas' }] })), 'conversacion'],
    ['un resumen que recoge -1 mensajes', (a) => a.guardarConversacion({ ...CONVERSACION_CON_NURIA_DE_PRUEBA, resumidos: -1 }), 'conversacion'],
    ['un resumen que recoge medio mensaje', (a) => a.guardarConversacion({ ...CONVERSACION_CON_NURIA_DE_PRUEBA, resumidos: 1.5 }), 'conversacion'],
    ['una nota sin experto', (a) => a.guardarNotas([{ texto: 'Algo', fecha: instante(1) } as never]), 'notas'],
    ['una nota con una fecha que no es una fecha', (a) => a.guardarNotas([{ ...NOTAS_DE_PRUEBA[0]!, fecha: '9 de diciembre' }]), 'notas'],
    ['una pregunta pendiente sin texto', (a) => a.guardarPendientes([{ experto: 'nuria', fecha: instante(1) } as never]), 'pendientes'],
    ['una revisión de un periodo que no existe', (a) => a.guardarRevision('tomas:semanal:2026-13-01', { ...REVISION_COMENTADA_DE_PRUEBA, desde: '2026-13-01' }), 'revision'],
    ['una revisión con un origen inventado', (a) => a.guardarRevision(CLAVE_DE_REVISION_COMENTADA_DE_PRUEBA, { ...REVISION_COMENTADA_DE_PRUEBA, origen: 'otra' } as never), 'revision'],
    ['una revisión sin clave', (a) => a.guardarRevision('', REVISION_COMENTADA_DE_PRUEBA), 'revision'],
  ];

  for (const [nombre, guardar, parte] of casos) {
    it(nombre, async () => {
      const { base, almacen } = nuevo();
      await almacen.guardarConversacion(CONVERSACION_CON_NURIA_DE_PRUEBA);
      await almacen.guardarNotas(NOTAS_DE_PRUEBA);
      await almacen.guardarPendientes(PENDIENTES_DE_PRUEBA);
      await almacen.guardarRevision(CLAVE_DE_REVISION_COMENTADA_DE_PRUEBA, REVISION_COMENTADA_DE_PRUEBA);
      const antes = await contenidoDe(base);

      const error = await guardar(almacen).then(
        () => null,
        (e: unknown) => e,
      );

      expect(error).toBeInstanceOf(ErrorDeAlmacenDeIA);
      expect(error).toMatchObject({ motivo: 'datos-no-validos', parte, al: 'guardar' });
      expect(await contenidoDe(base)).toEqual(antes);
    });
  }

  it('el error no lleva el texto de los mensajes', async () => {
    const { almacen } = nuevo();
    const secreto = 'Esto es privado y no debe salir en ningún error';
    const error = await almacen.guardarConversacion(mensajeMalo({ texto: secreto, rol: 'sistema' })).then(
      () => null,
      (e: unknown) => e as Error,
    );
    expect(error?.message).not.toContain(secreto);
  });
});

describe('lo guardado que no se entiende se avisa, y no se borra solo', () => {
  it('un mensaje con una forma rara: leer avisa, la fila sigue ahí y se puede borrar la conversación', async () => {
    const { base, almacen } = nuevo();
    await almacen.guardarConversacion(CONVERSACION_CON_NURIA_DE_PRUEBA);
    await base.mensajesDeIA.add({ experto: 'nuria', rol: 'robot', texto: 'x', fecha: instante(1) } as unknown as FilaMensajeDeIA);

    await expect(almacen.leerConversacion('nuria')).rejects.toMatchObject({ name: 'ErrorDeAlmacenDeIA', parte: 'conversacion', al: 'leer' });
    expect(await base.mensajesDeIA.count()).toBe(3);

    await almacen.borrarConversacion('nuria');
    expect(await almacen.leerConversacion('nuria')).toBeUndefined();
  });

  it('notas, pendientes, resúmenes y revisiones con una forma rara también avisan', async () => {
    const { base, almacen } = nuevo();
    await base.memoriaDeIA.put({ clave: 'notas', notas: 'no es una lista' } as never);
    await base.memoriaDeIA.put({ clave: 'pendientes', pendientes: [{ texto: 'sin experto' }] } as never);
    await base.memoriaDeIA.put({ clave: 'tomas', resumen: 7 } as never);
    await base.revisionesDeIA.put({ clave: 'x', experto: 'tomas' } as never);
    await expect(almacen.leerNotas()).rejects.toMatchObject({ parte: 'notas', al: 'leer' });
    await expect(almacen.leerPendientes()).rejects.toMatchObject({ parte: 'pendientes', al: 'leer' });
    await expect(almacen.leerConversacion('tomas')).rejects.toMatchObject({ parte: 'conversacion', al: 'leer' });
    await expect(almacen.leerRevision('x')).rejects.toMatchObject({ parte: 'revision', al: 'leer' });
  });

  it('mensajes sin su fila de memoria (solo podría venir de un archivo editado a mano) se leen sin resumen, sin perderlos', async () => {
    const { base, almacen } = nuevo();
    await almacen.guardarConversacion(CONVERSACION_CON_TOMAS_DE_PRUEBA);
    await base.memoriaDeIA.delete('tomas');
    expect(await almacen.leerConversacion('tomas')).toEqual({ ...CONVERSACION_CON_TOMAS_DE_PRUEBA, resumen: '', resumidos: 0 });
  });
});

describe('la memoria de los expertos en la copia de seguridad', () => {
  async function baseConMemoria(): Promise<{ base: BaseTandem; almacen: AlmacenDeIA }> {
    const { base, almacen } = nuevo();
    await almacen.guardarConversacion(conMensajes(CONVERSACION_CON_NURIA_DE_PRUEBA, [mensaje(30), mensaje(31)]));
    await almacen.guardarConversacion({ ...CONVERSACION_CON_TOMAS_DE_PRUEBA, resumen: 'Le cuesta madrugar.', resumidos: 1 });
    await almacen.guardarNotas(NOTAS_DE_PRUEBA);
    await almacen.guardarPendientes(PENDIENTES_DE_PRUEBA);
    await almacen.guardarRevision(CLAVE_DE_REVISION_COMENTADA_DE_PRUEBA, REVISION_COMENTADA_DE_PRUEBA);
    return { base, almacen };
  }

  async function todoLoDe(almacen: AlmacenDeIA): Promise<unknown> {
    return {
      nuria: await almacen.leerConversacion('nuria'),
      tomas: await almacen.leerConversacion('tomas'),
      notas: await almacen.leerNotas(),
      pendientes: await almacen.leerPendientes(),
      revision: await almacen.leerRevision(CLAVE_DE_REVISION_COMENTADA_DE_PRUEBA),
    };
  }

  it('ida y vuelta: en otro dispositivo se lee igual, y la conversación sigue en orden al escribir más', async () => {
    const origen = await baseConMemoria();
    const lectura = leerCopia(serializarCopia(await crearCopia(origen.base, AHORA_DE_PRUEBA)));
    if (!lectura.ok) throw new Error(lectura.motivo);
    expect(lectura.copia.datos.mensajesDeIA).toHaveLength(6);
    expect(lectura.copia.datos.memoriaDeIA).toHaveLength(4);
    expect(lectura.copia.datos.revisionesDeIA).toHaveLength(1);

    const destino = nuevo();
    await restaurarCopia(destino.base, lectura.copia);
    expect(await todoLoDe(destino.almacen)).toEqual(await todoLoDe(origen.almacen));

    // Seguir hablando en el dispositivo nuevo: lo nuevo va detrás de lo restaurado.
    const seguida = conMensajes((await destino.almacen.leerConversacion('nuria'))!, [mensaje(40), mensaje(41)]);
    await destino.almacen.guardarConversacion(seguida);
    expect(await destino.almacen.leerConversacion('nuria')).toEqual(seguida);
  });

  it('restaurar sustituye la memoria del dispositivo por la de la copia, también la de un experto que la copia no trae', async () => {
    const origen = nuevo();
    await origen.almacen.guardarConversacion(CONVERSACION_CON_NURIA_DE_PRUEBA);
    const copia = await crearCopia(origen.base, AHORA_DE_PRUEBA);

    const dispositivo = await baseConMemoria();
    await restaurarCopia(dispositivo.base, copia);

    expect(await dispositivo.almacen.leerConversacion('nuria')).toEqual(CONVERSACION_CON_NURIA_DE_PRUEBA);
    expect(await dispositivo.almacen.leerConversacion('tomas')).toBeUndefined();
    expect(await dispositivo.almacen.leerNotas()).toEqual([]);
    expect(await dispositivo.almacen.leerRevision(CLAVE_DE_REVISION_COMENTADA_DE_PRUEBA)).toBeUndefined();
  });

  it('todo lo que el almacén acepta cabe en una copia que se puede restaurar, también lo más grande', async () => {
    const { base, almacen } = nuevo();
    const grande: MensajeGuardado = {
      rol: 'experto',
      texto: 'x'.repeat(LONGITUD_MAXIMA_DE_MENSAJE),
      fecha: instante(1),
      propuestas: Array.from({ length: 20 }, () => ({ estado: 'valida' as const, resumen: 'r'.repeat(10_000) })),
      avisos: Array.from({ length: 20 }, () => 'a'.repeat(10_000)),
    };
    await almacen.guardarConversacion({ ...conversacionVacia('tomas'), mensajes: [mensaje(0), grande], resumen: 's'.repeat(20_000) });
    await almacen.guardarNotas(Array.from({ length: 1000 }, (_, i) => ({ texto: 'n'.repeat(2000), experto: 'nuria' as const, fecha: instante(i) })));
    expect(seSabriaRestaurar(await crearCopia(base, AHORA_DE_PRUEBA))).toBe(true);
  });
});
