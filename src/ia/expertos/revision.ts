/**
 * Revisión semanal (o mensual) comentada por el experto.
 *
 * Las cifras y los cambios los trae quien llama, ya calculados por el motor de progreso.
 * La IA solo escribe el comentario: lo que le llama la atención, el porqué y la pregunta
 * final. Los cambios se enseñan tal como los dio el motor, nunca reescritos por la IA. Si
 * el comentario cita una cifra que no estaba en los datos, se descarta entero y se enseña
 * la plantilla. Una revisión ya comentada se guarda y no se vuelve a pedir.
 */
import { z } from 'zod';
import { MAXIMO_DE_SALIDA } from '../modelos';
import { llamar, type EntornoDeIA } from '../servicio';
import { limpiarMensaje, limpiarTextoExterno } from '../texto';
import type { EsquemaJson, Experto } from '../tipos';
import type { Hecho } from './contexto';
import { instruccionesDe } from './instrucciones';
import type { AlmacenDeIA, RevisionGuardada } from './memoria';
import { cifrasSinRespaldo } from './seguridad';

export interface EntradaDeRevisionComentada {
  experto: Experto;
  tipo: 'semanal' | 'mensual';
  /** Primer y último día del periodo, AAAA-MM-DD. */
  desde: string;
  hasta: string;
  /** Lo que ha pasado, con las cifras del motor ya con formato («Sesiones hechas», «3 de 4»). */
  hechos: readonly Hecho[];
  /** Cambios que propone el motor para el periodo siguiente, en frases con sus cifras. Se enseñan los 3 primeros. */
  cambios: readonly string[];
  /** Lo que el motor ha notado, en llano y sin cifras nuevas («Llevas tres semanas sin avanzar en press banca»). */
  observaciones?: readonly string[];
  /** Si es cierto, no se pide comentario a la IA: plantilla y nada más. */
  requiereProfesional: boolean;
}

export const CAMBIOS_POR_REVISION = 3;

/** Clave con la que se guarda una revisión: una por experto, tipo y periodo. */
export function claveDeRevision(entrada: Pick<EntradaDeRevisionComentada, 'experto' | 'tipo' | 'desde'>): string {
  return `${entrada.experto}:${entrada.tipo}:${entrada.desde}`;
}

const PREGUNTA_FINAL: Readonly<Record<Experto, string>> = { tomas: '¿Lo dejo así?', nuria: '¿Te encaja?' };

function resumenDeHechos(hechos: readonly Hecho[]): string {
  return hechos.map((h) => `${limpiarTextoExterno(h.etiqueta, 80)}: ${limpiarTextoExterno(h.valor, 120)}.`).join(' ');
}

/** La revisión sin comentario de la IA: solo lo que dice el motor. */
export function revisionDePlantilla(entrada: EntradaDeRevisionComentada, fecha: string, origen: 'plantilla-sin-ia' | 'plantilla-descartada'): RevisionGuardada {
  return {
    experto: entrada.experto,
    tipo: entrada.tipo,
    desde: entrada.desde,
    hasta: entrada.hasta,
    resumen: resumenDeHechos(entrada.hechos),
    cambios: entrada.cambios.slice(0, CAMBIOS_POR_REVISION).map((c) => limpiarTextoExterno(c, 300)),
    comentario: '',
    porque: '',
    pregunta: entrada.cambios.length > 0 ? PREGUNTA_FINAL[entrada.experto] : '',
    origen,
    fecha,
  };
}

const ESQUEMA_DE_COMENTARIO: EsquemaJson = {
  type: 'object',
  properties: { comentario: { type: 'string' }, porque: { type: 'string' } },
  required: ['comentario', 'porque'],
  additionalProperties: false,
};

const esquemaDeComentario = z.object({
  comentario: z.string().trim().min(1).max(900),
  porque: z.string().trim().max(600),
});

const TAREA = `Tarea de ahora: comentar una revisión. No es un mensaje de chat y el formato es otro.
Recibes, entre las etiquetas <revision>, lo que ha pasado en el periodo y los cambios que propone el motor de la app. Todo eso ya se le enseña al usuario tal cual, con sus cifras: no lo repitas ni lo reescribas.
Devuelve un objeto JSON con dos campos:
- "comentario": de una a tres frases con lo que ha ido bien y lo que te llama la atención. Si algo no se ha cumplido, sin reproche: busca la causa o propón preguntársela.
- "porque": una o dos frases que expliquen en llano por qué tienen sentido los cambios propuestos. Vacío si no hay cambios.
Solo puedes citar cifras que aparezcan dentro de <revision>. No propongas cambios distintos de los del motor. Sin humor: en las revisiones no toca.`;

function textoDeLaRevision(entrada: EntradaDeRevisionComentada): string {
  const lineas = [
    `Revisión ${entrada.tipo} del ${entrada.desde} al ${entrada.hasta}.`,
    'Lo que ha pasado:',
    ...entrada.hechos.map((h) => `- ${limpiarTextoExterno(h.etiqueta, 80)}: ${limpiarTextoExterno(h.valor, 120)}`),
  ];
  const observaciones = (entrada.observaciones ?? []).map((o) => limpiarTextoExterno(o, 300)).filter((o) => o !== '');
  if (observaciones.length > 0) lineas.push('Lo que ha notado el motor:', ...observaciones.map((o) => `- ${o}`));
  const cambios = entrada.cambios.slice(0, CAMBIOS_POR_REVISION).map((c) => limpiarTextoExterno(c, 300));
  lineas.push(cambios.length > 0 ? 'Cambios que propone el motor:' : 'El motor no propone cambios.', ...cambios.map((c, i) => `${i + 1}. ${c}`));
  return `<revision>\n${lineas.join('\n')}\n</revision>`;
}

export interface EntornoDeRevision extends EntornoDeIA {
  almacen: AlmacenDeIA;
  ahora: () => string;
}

/**
 * Devuelve la revisión comentada. Si ya estaba guardada, la devuelve sin gastar nada (salvo
 * que se guardara sin IA y ahora sí la haya). Nunca falla: sin IA, con error o con un
 * comentario que no pasa la revisión de cifras, devuelve la plantilla.
 */
export async function comentarRevision(entorno: EntornoDeRevision, entrada: EntradaDeRevisionComentada): Promise<RevisionGuardada> {
  const clave = claveDeRevision(entrada);
  const guardada = await entorno.almacen.leerRevision(clave);
  if (guardada !== undefined && guardada.origen !== 'plantilla-sin-ia') return guardada;

  const ahora = entorno.ahora();
  const sinIA = revisionDePlantilla(entrada, ahora, 'plantilla-sin-ia');
  if (entrada.requiereProfesional || entrada.hechos.length === 0) return sinIA;

  const texto = textoDeLaRevision(entrada);
  const resultado = await llamar(entorno, 'normal', {
    sistema: [{ texto: instruccionesDe(entrada.experto), cache: true }, { texto: TAREA }],
    mensajes: [{ rol: 'usuario', partes: [{ tipo: 'texto', texto }] }],
    maxTokensDeSalida: MAXIMO_DE_SALIDA.revision,
    esquema: ESQUEMA_DE_COMENTARIO,
    esfuerzo: 'medio',
  });
  if (!resultado.ok) {
    // Una respuesta ilegible o una negativa ya se han cobrado y lo normal es que se repitan:
    // se guarda la plantilla y no se vuelve a pedir.
    if (resultado.causa === 'error' && (resultado.error.tipo === 'respuesta-ilegible' || resultado.error.tipo === 'rechazada')) {
      const descartada = revisionDePlantilla(entrada, ahora, 'plantilla-descartada');
      await entorno.almacen.guardarRevision(clave, descartada);
      return descartada;
    }
    // Sin IA o con un fallo pasajero: se guarda la plantilla y se podrá intentar otra vez.
    if (guardada === undefined) await entorno.almacen.guardarRevision(clave, sinIA);
    return guardada ?? sinIA;
  }

  const leido = esquemaDeComentario.safeParse(resultado.respuesta.json);
  const comentario = leido.success ? limpiarMensaje(leido.data.comentario, 900) : '';
  const porque = leido.success ? limpiarMensaje(leido.data.porque, 600) : '';
  const cifrasRaras = cifrasSinRespaldo(`${comentario} ${porque}`, [texto]);
  const revision: RevisionGuardada =
    !leido.success || comentario === '' || cifrasRaras.length > 0
      ? revisionDePlantilla(entrada, ahora, 'plantilla-descartada')
      : { ...sinIA, comentario, porque: entrada.cambios.length > 0 ? porque : '', origen: 'ia' };
  await entorno.almacen.guardarRevision(clave, revision);
  return revision;
}
