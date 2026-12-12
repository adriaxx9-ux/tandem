/**
 * Conversación con un experto: prepara la petición (instrucciones, datos, memoria y nota de
 * seguridad), la envía por la puerta única (`llamar`) y revisa todo lo que vuelve antes de
 * que llegue a la pantalla:
 *
 * - la respuesta debe cumplir el formato (Zod), o se da por ilegible;
 * - cada propuesta pasa por los motores (`validarAccion`);
 * - si hay señales de enfermedad, medicación, lesión seria o embarazo (las vea el código o
 *   las marque el modelo), solo sobreviven las propuestas que quitan carga y la interfaz
 *   pone sus avisos; con TCA, crisis o urgencia no sobrevive ninguna;
 * - con señales de TCA, un mensaje con cifras de calorías o de peso se cambia por un texto fijo;
 * - las cifras que cite el experto deben estar en los datos del motor, o se avisa.
 */
import { conProteccion, validarAcciones, type AccionValidada, type EntornoDeAcciones } from '../acciones';
import type { TipoDeError } from '../errores';
import { estadoDeGasto, type EstadoDeGasto } from '../gasto';
import { MAXIMO_DE_SALIDA, type Uso } from '../modelos';
import { llamar, proveedorActivo, type EntornoDeIA, type MotivoSinIA, type PeticionSinModelo } from '../servicio';
import { enumerar, limpiarMensaje } from '../texto';
import { EXPERTOS, type BloqueDeSistema, type Esfuerzo, type Experto, type Proveedor } from '../tipos';
import { construirContexto, type DatosDelContexto } from './contexto';
import { ESQUEMA_DE_RESPUESTA, instruccionesDe, leerRespuestaDeExperto } from './instrucciones';
import {
  anadirNotas,
  conMensajes,
  conversacionVacia,
  mensajesParaElModelo,
  textosDelUsuarioEnVentana,
  type AlmacenDeIA,
  type MensajeGuardado,
  type PropuestaGuardada,
} from './memoria';
import { avisoSinIA, textoDeError, type TextoDeAviso } from './preparadas';
import {
  AVISO_112,
  AVISO_DE_CRISIS,
  cifrasSinRespaldo,
  notaDeSeguridad,
  proteccionDe,
  senalesDeLaConversacion,
  TEXTO_SIN_CIFRAS_POR_TCA,
  traeCifrasDeCaloriasOPeso,
  unirSenales,
  type ProteccionDeAcciones,
  type Senales,
} from './seguridad';

export interface EntornoDeChat extends EntornoDeIA {
  almacen: AlmacenDeIA;
  /** Fecha y hora de ahora, ISO 8601. La capa de IA no lee el reloj. */
  ahora: () => string;
}

export interface PeticionDeChat {
  experto: Experto;
  /** Lo que ha escrito el usuario. */
  texto: string;
  /** Perfil, plan y datos recientes. Las notas y el resumen los pone el chat desde la memoria. */
  datos: Omit<DatosDelContexto, 'notas' | 'resumen'>;
  /** Planes vigentes, para validar las propuestas con los motores. */
  acciones: EntornoDeAcciones;
}

export const LONGITUD_MAXIMA_DE_LA_PREGUNTA = 2000;
/** Propuestas por mensaje que se aceptan del experto. Las demás se ignoran. */
export const PROPUESTAS_POR_MENSAJE = 2;

export type AvisoDeChat =
  | { tipo: 'crisis'; texto: string }
  | { tipo: 'urgencia'; texto: string }
  /** El experto ha citado cifras que no están en los datos del motor. */
  | { tipo: 'cifra-sin-respaldo'; texto: string; cifras: string[] };

export type ResultadoDeChat =
  | {
      tipo: 'respuesta';
      /** El mensaje del experto, tal como ha quedado guardado. */
      mensaje: MensajeGuardado;
      /** Propuestas ya pasadas por los motores, con su efecto calculado si son aplicables. */
      propuestas: AccionValidada[];
      avisos: AvisoDeChat[];
      /** Hay derivación a un profesional: la pantalla no ofrece cambios de plan. */
      derivacion: boolean;
      /** El experto cede el tema a su compañero. */
      pasarA?: Experto;
      costeEur: number;
      gasto: EstadoDeGasto;
    }
  /** No se puede usar la IA: tocan las peticiones rápidas. No se ha guardado ni gastado nada. */
  | { tipo: 'sin-ia'; motivo: MotivoSinIA; aviso: string; gasto: EstadoDeGasto }
  | { tipo: 'error'; error: TipoDeError; aviso: TextoDeAviso | undefined; gasto: EstadoDeGasto };

/** En qué se diferencia una consulta de otra: el chat normal usa `MODO_NORMAL`. */
export interface ModoDeConsulta {
  uso: Uso;
  maxTokensDeSalida: number;
  esfuerzo: Esfuerzo;
  propuestas: number;
  /** Texto que se añade a las instrucciones solo en este modo. */
  nota?: string;
}

export const MODO_NORMAL: ModoDeConsulta = { uso: 'normal', maxTokensDeSalida: MAXIMO_DE_SALIDA.chat, esfuerzo: 'medio', propuestas: PROPUESTAS_POR_MENSAJE };

/**
 * Bloques de sistema de una petición de chat: instrucciones fijas, datos del día y, sin
 * caché porque cambian con cada mensaje, la nota del modo y la de seguridad.
 */
export function sistemaDeChat(experto: Experto, contexto: string, senales: Senales, notaDelModo?: string): BloqueDeSistema[] {
  const nota = notaDeSeguridad(senales);
  return [
    { texto: instruccionesDe(experto), cache: true },
    { texto: contexto, cache: true },
    ...(notaDelModo !== undefined ? [{ texto: notaDelModo }] : []),
    ...(nota !== undefined ? [{ texto: nota }] : []),
  ];
}

/** La petición completa, sin enviarla. Sirve también para estimar su coste antes. */
export async function prepararPeticionDeChat(
  entorno: Pick<EntornoDeChat, 'almacen'>,
  peticion: PeticionDeChat,
  modo: ModoDeConsulta = MODO_NORMAL,
): Promise<
  | {
      peticion: PeticionSinModelo;
      texto: string;
      contexto: string;
      senales: Senales;
      /** Textos con las cifras del motor: respaldan cualquier cifra con su unidad. */
      respaldo: string[];
      /** Lo que ha escrito el usuario: respalda sus cifras, salvo las de calorías. */
      delUsuario: string[];
    }
  | undefined
> {
  const texto = limpiarMensaje(peticion.texto, LONGITUD_MAXIMA_DE_LA_PREGUNTA);
  if (texto === '') return undefined;
  const conversacion = (await entorno.almacen.leerConversacion(peticion.experto)) ?? conversacionVacia(peticion.experto);
  const notas = await entorno.almacen.leerNotas();
  const previos = textosDelUsuarioEnVentana(conversacion);

  // Medicación, enfermedad, embarazo, lesión, TCA y crisis se buscan en todos los mensajes
  // del usuario que ve el modelo: son estados que duran. Urgencia y malestar, en el mensaje
  // nuevo y los dos anteriores (seguridad.ts, `senalesDeLaConversacion`).
  const senales = senalesDeLaConversacion(texto, previos);
  const contexto = construirContexto({ ...peticion.datos, notas: notas.map((n) => n.texto), resumen: conversacion.resumen }, peticion.experto);

  return {
    texto,
    contexto,
    senales,
    respaldo: [contexto],
    delUsuario: [texto, ...previos],
    peticion: {
      sistema: sistemaDeChat(peticion.experto, contexto, senales, modo.nota),
      mensajes: [...mensajesParaElModelo(conversacion), { rol: 'usuario', partes: [{ tipo: 'texto', texto }] }],
      maxTokensDeSalida: modo.maxTokensDeSalida,
      esquema: ESQUEMA_DE_RESPUESTA,
      esfuerzo: modo.esfuerzo,
    },
  };
}

function propuestaParaGuardar(p: AccionValidada): PropuestaGuardada {
  if (p.estado === 'rechazada') return { estado: 'rechazada', explicacion: p.explicacion, ...(p.accion !== undefined ? { accion: p.accion } : {}) };
  return { estado: p.estado, resumen: p.resumen, accion: p.accion, ...(p.estado === 'corregida' ? { explicacion: p.explicacion } : {}) };
}

function avisoDeCifras(cifras: string[]): AvisoDeChat {
  return {
    tipo: 'cifra-sin-respaldo',
    cifras,
    // PROPIO: pendiente del redactor.
    texto: `Este mensaje cita cifras que no salen del motor (${enumerar(cifras)}). Las buenas son las que ves en Dieta, Entreno y Progreso.`,
  };
}

/** Envía un mensaje del usuario a un experto y devuelve su respuesta ya revisada. */
export function enviarMensaje(entorno: EntornoDeChat, peticion: PeticionDeChat): Promise<ResultadoDeChat> {
  return conversar(entorno, peticion, MODO_NORMAL);
}

/** El recorrido completo de una consulta, en el modo que se indique. La consulta avanzada entra por `avanzada.ts`. */
export async function conversar(entorno: EntornoDeChat, peticion: PeticionDeChat, modo: ModoDeConsulta): Promise<ResultadoDeChat> {
  const proveedorParaTextos: Proveedor | undefined = (await proveedorActivo(entorno.ajustes))?.proveedor;
  const preparada = await prepararPeticionDeChat(entorno, peticion, modo);
  if (preparada === undefined) {
    return { tipo: 'error', error: 'peticion-no-valida', aviso: textoDeError('peticion-no-valida', proveedorParaTextos), gasto: await estadoDeGasto(entorno.ajustes, entorno.hoy) };
  }
  const { experto } = peticion;
  const resultado = await llamar(entorno, modo.uso, preparada.peticion);
  if (!resultado.ok) {
    if (resultado.causa === 'sin-ia') return { tipo: 'sin-ia', motivo: resultado.motivo, aviso: avisoSinIA(resultado.motivo, resultado.gasto), gasto: resultado.gasto };
    const { error } = resultado;
    return { tipo: 'error', error: error.tipo, aviso: textoDeError(error.tipo, proveedorParaTextos, error.codigo), gasto: resultado.gasto };
  }
  const { costeEur, gasto, proveedor } = resultado;
  const leida = leerRespuestaDeExperto(resultado.respuesta.json);
  if (leida === undefined) {
    return { tipo: 'error', error: 'respuesta-ilegible', aviso: textoDeError('respuesta-ilegible', proveedor), gasto };
  }

  // Seguridad: basta con que lo vea el código o lo marque el modelo. Si el modelo marca
  // urgencia y el código no ha visto síntomas físicos, puede ser una crisis dicha con otras
  // palabras: se enseñan los dos avisos, 024 y 112 (revisor, IA1).
  const urgenciaDelModelo = leida.derivar === 'urgencia';
  const delModelo: Senales = { senales: [], urgencia: urgenciaDelModelo, crisis: urgenciaDelModelo && !preparada.senales.urgencia, derivar: leida.derivar !== 'no' };
  const senales = unirSenales(preparada.senales, delModelo);
  const proteccion = proteccionDe(senales, peticion.datos.persona.requiereProfesional);
  const derivacion = proteccion.soloProtectoras;

  // Con TCA, crisis o urgencia no se enseña ninguna propuesta, ni siquiera descartada (IA4):
  // en una crisis no se habla del plan.
  const propuestas = proteccion.ningunaPropuesta
    ? []
    : validarAcciones(leida.propuestas.slice(0, modo.propuestas), conProteccion(peticion.acciones, proteccion));

  const leido = limpiarMensaje(leida.mensaje, leida.mensaje.length);
  // Con TCA, un mensaje con cifras de calorías o de peso no se enseña: va un texto fijo (IA4).
  const texto = senales.senales.includes('tca') && traeCifrasDeCaloriasOPeso(leido) ? TEXTO_SIN_CIFRAS_POR_TCA : leido;
  const avisos: AvisoDeChat[] = [];
  if (senales.crisis) avisos.push({ tipo: 'crisis', texto: AVISO_DE_CRISIS });
  // El aviso del 112 va bajo cualquier mensaje de salud (guía de voz, 3.8), no solo en las urgencias.
  if (senales.urgencia || derivacion) avisos.push({ tipo: 'urgencia', texto: AVISO_112 });
  const cifras = cifrasSinRespaldo(texto, preparada.respaldo, preparada.delUsuario);
  if (cifras.length > 0) avisos.push(avisoDeCifras(cifras));

  const pasarA = leida.pasar_a !== 'nadie' && leida.pasar_a !== experto ? leida.pasar_a : undefined;
  const ahora = entorno.ahora();
  const mensaje: MensajeGuardado = {
    rol: 'experto',
    texto,
    fecha: ahora,
    ...(propuestas.length > 0 ? { propuestas: propuestas.map(propuestaParaGuardar) } : {}),
    ...(avisos.length > 0 ? { avisos: avisos.map((a) => a.texto) } : {}),
    ...(pasarA !== undefined ? { pasarA } : {}),
  };

  // Se vuelve a leer para no pisar lo que se haya guardado mientras la IA contestaba.
  const conversacion = (await entorno.almacen.leerConversacion(experto)) ?? conversacionVacia(experto);
  await entorno.almacen.guardarConversacion(conMensajes(conversacion, [{ rol: 'usuario', texto: preparada.texto, fecha: ahora }, mensaje]));
  await anadirNotas(entorno.almacen, experto, leida.recordar, ahora);

  return { tipo: 'respuesta', mensaje, propuestas, avisos, derivacion, ...(pasarA !== undefined ? { pasarA } : {}), costeEur, gasto };
}

/**
 * Guarda en la conversación una respuesta preparada (sin IA), para que el experto la tenga
 * presente cuando vuelva la IA.
 */
export async function guardarIntercambioSinIA(entorno: Pick<EntornoDeChat, 'almacen' | 'ahora'>, experto: Experto, pregunta: string, respuesta: string): Promise<void> {
  const ahora = entorno.ahora();
  const conversacion = (await entorno.almacen.leerConversacion(experto)) ?? conversacionVacia(experto);
  await entorno.almacen.guardarConversacion(
    conMensajes(conversacion, [
      { rol: 'usuario', texto: limpiarMensaje(pregunta, LONGITUD_MAXIMA_DE_LA_PREGUNTA), fecha: ahora },
      { rol: 'experto', texto: respuesta, fecha: ahora, preparada: true },
    ]),
  );
}

/**
 * Protección que exige ahora mismo lo que el usuario ha contado, para validar propuestas
 * fuera del chat: un plan pegado desde la app de Claude (`importarPlanPegado`) o una
 * propuesta guardada que se vuelve a validar al aceptarla. Mira las dos conversaciones (lo
 * que se contó a Nuria vale para Tomás) con las mismas reglas que el chat, y además los
 * textos que se pasen (por ejemplo, la pregunta de la consulta exportada).
 *
 * `requiereProfesional`: `persona.requiereProfesional` del perfil, o que el motor no dé plan
 * por `requiere-profesional`.
 */
export async function proteccionActual(almacen: AlmacenDeIA, requiereProfesional: boolean, ...otrosTextos: readonly string[]): Promise<ProteccionDeAcciones> {
  let senales = senalesDeLaConversacion(otrosTextos.join('\n'), []);
  for (const experto of EXPERTOS) {
    const conversacion = await almacen.leerConversacion(experto);
    if (conversacion !== undefined) senales = unirSenales(senales, senalesDeLaConversacion('', textosDelUsuarioEnVentana(conversacion)));
  }
  return proteccionDe(senales, requiereProfesional);
}

/** Apunta lo que el usuario decidió sobre una propuesta de un mensaje guardado. */
export async function anotarDecision(
  almacen: AlmacenDeIA,
  experto: Experto,
  indiceDeMensaje: number,
  indiceDePropuesta: number,
  decision: 'aceptada' | 'descartada',
): Promise<boolean> {
  const conversacion = await almacen.leerConversacion(experto);
  const propuesta = conversacion?.mensajes[indiceDeMensaje]?.propuestas?.[indiceDePropuesta];
  if (conversacion === undefined || propuesta === undefined || propuesta.estado === 'rechazada') return false;
  propuesta.decision = decision;
  await almacen.guardarConversacion(conversacion);
  return true;
}
