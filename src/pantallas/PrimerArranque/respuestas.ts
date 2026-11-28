/**
 * Respuestas del cuestionario inicial: un perfil a medio rellenar, plano, con
 * un campo por pregunta. Código puro (sin React): se valida siempre contra
 * `esquemaPerfil`, que es la única definición de qué es un dato correcto.
 */
import { z } from 'zod';
import { esquemaPerfil } from '../../datos/perfil';
import type { Perfil } from '../../datos/perfil';

const forma = esquemaPerfil.shape;

/** Esquema de cada respuesta, tomado tal cual del esquema del perfil. */
export const ESQUEMAS = {
  nombre: forma.nombre,
  sexo: forma.sexo,
  fechaNacimiento: forma.fechaNacimiento,
  alturaCm: forma.alturaCm,
  pesoKg: forma.pesoKg,
  grasaPct: forma.grasaPct.unwrap(),
  grasaFiable: forma.grasaFiable.unwrap(),
  actividad: forma.actividad,
  objetivoTipo: forma.objetivo.shape.tipo,
  pesoDeseadoKg: forma.objetivo.shape.pesoDeseadoKg.unwrap(),
  fechaLimite: forma.objetivo.shape.fechaLimite.unwrap(),
  alergias: forma.comida.shape.alergias,
  dieta: forma.comida.shape.dieta,
  comidasAlDia: forma.comida.shape.comidasAlDia,
  gustan: forma.comida.shape.gustan,
  noGustan: forma.comida.shape.noGustan,
  presupuesto: forma.comida.shape.presupuesto,
  minutosDeCocina: forma.comida.shape.minutosDeCocina,
  experiencia: forma.entreno.shape.experiencia,
  dias: forma.entreno.shape.dias,
  minutosPorSesion: forma.entreno.shape.minutosPorSesion,
  lugar: forma.entreno.shape.lugar,
  material: forma.entreno.shape.material,
  preferencias: forma.entreno.shape.preferencias,
  limitaciones: forma.entreno.shape.limitaciones,
} as const;

/** Las dos preguntas del aviso de seguridad: no forman parte de los cuatro tramos. */
export const CAMPOS_DE_SALUD = ['requiereProfesional', 'saludDelicada'] as const;
export const CAMPOS_DE_SI_NO = ['grasaFiable'] as const;
export const CAMPOS_DE_TEXTO = ['nombre'] as const;
export const CAMPOS_DE_FECHA = ['fechaNacimiento', 'fechaLimite'] as const;
export const CAMPOS_DE_OPCION = ['sexo', 'actividad', 'objetivoTipo', 'dieta', 'presupuesto', 'experiencia', 'lugar'] as const;
export const CAMPOS_DE_LISTA = ['alergias', 'gustan', 'noGustan', 'dias', 'material', 'preferencias', 'limitaciones'] as const;
export const CAMPOS_DE_NUMERO = [
  'alturaCm',
  'pesoKg',
  'grasaPct',
  'pesoDeseadoKg',
  'comidasAlDia',
  'minutosDeCocina',
  'minutosPorSesion',
] as const;

export type CampoDeSalud = (typeof CAMPOS_DE_SALUD)[number];
export type CampoDeSiNo = (typeof CAMPOS_DE_SI_NO)[number];
export type CampoDeTexto = (typeof CAMPOS_DE_TEXTO)[number];
export type CampoDeFecha = (typeof CAMPOS_DE_FECHA)[number];
export type CampoDeOpcion = (typeof CAMPOS_DE_OPCION)[number];
export type CampoDeLista = (typeof CAMPOS_DE_LISTA)[number];
export type CampoDeNumero = (typeof CAMPOS_DE_NUMERO)[number];
export type Campo = CampoDeSiNo | CampoDeTexto | CampoDeFecha | CampoDeOpcion | CampoDeLista | CampoDeNumero;

export type Respuestas = Partial<Record<CampoDeSalud | CampoDeSiNo, boolean>> &
  Partial<Record<CampoDeTexto | CampoDeFecha | CampoDeOpcion, string>> &
  Partial<Record<CampoDeLista, string[]>> &
  Partial<Record<CampoDeNumero, number>>;

/** Límites de un número según el esquema del perfil (que a su vez los toma de `LIMITES`). */
export function limitesDe(esquema: z.ZodNumber): { min: number; max: number } {
  const { minValue, maxValue } = esquema;
  if (minValue === null || maxValue === null) throw new Error('El esquema no define los dos límites');
  return { min: minValue, max: maxValue };
}

/** Longitud máxima de un texto según el esquema del perfil. */
export function longitudMaximaDe(esquema: z.ZodString): number {
  if (esquema.maxLength === null) throw new Error('El esquema no define la longitud máxima');
  return esquema.maxLength;
}

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function esListaDeTextos(valor: unknown): valor is string[] {
  return Array.isArray(valor) && valor.every((elemento) => typeof elemento === 'string');
}

/**
 * Recupera las respuestas de un borrador guardado. Lo que no pase su esquema
 * (un texto vacío, un valor de una versión anterior) se descarta: esa pregunta
 * se vuelve a hacer.
 */
export function leerRespuestas(crudo: unknown): Respuestas {
  const respuestas: Respuestas = {};
  if (!esObjeto(crudo)) return respuestas;
  const vale = (campo: Campo, valor: unknown): boolean => ESQUEMAS[campo].safeParse(valor).success;

  for (const campo of [...CAMPOS_DE_SALUD, ...CAMPOS_DE_SI_NO]) {
    const valor = crudo[campo];
    if (typeof valor === 'boolean') respuestas[campo] = valor;
  }
  for (const campo of [...CAMPOS_DE_TEXTO, ...CAMPOS_DE_FECHA, ...CAMPOS_DE_OPCION]) {
    const valor = crudo[campo];
    if (typeof valor === 'string' && vale(campo, valor)) respuestas[campo] = valor;
  }
  for (const campo of CAMPOS_DE_NUMERO) {
    const valor = crudo[campo];
    if (typeof valor === 'number' && vale(campo, valor)) respuestas[campo] = valor;
  }
  for (const campo of CAMPOS_DE_LISTA) {
    const valor = crudo[campo];
    // La lista de días exige al menos uno; una lista vacía es «todavía sin responder».
    if (esListaDeTextos(valor) && vale(campo, valor)) respuestas[campo] = valor;
  }
  return respuestas;
}

/**
 * ¿Hay un objetivo de peso con plazo? Con «mantener» no se piden ni se guardan. Tampoco
 * cuando la situación de salud requiere un profesional: la app no dará cifras de dieta,
 * así que no pregunta por un peso al que llegar ni valora ningún plazo.
 */
export function tieneMeta(respuestas: Respuestas): boolean {
  if (respuestas.requiereProfesional === true) return false;
  return respuestas.objetivoTipo !== undefined && respuestas.objetivoTipo !== 'mantener';
}

/**
 * Monta el perfil con la forma de `esquemaPerfil`. Devuelve un valor sin validar:
 * quien lo use debe pasarlo por `esquemaPerfil` antes de guardarlo.
 * `hoy` (AAAA-MM-DD) es el día en que se calcula el plan: queda guardado como inicio del objetivo.
 */
export function perfilDeRespuestas(r: Respuestas, hoy?: string): unknown {
  const conMeta = tieneMeta(r);
  const conPlazo = conMeta && r.pesoDeseadoKg !== undefined && r.fechaLimite !== undefined;
  return {
    nombre: r.nombre,
    sexo: r.sexo,
    fechaNacimiento: r.fechaNacimiento,
    alturaCm: r.alturaCm,
    pesoKg: r.pesoKg,
    ...(r.grasaPct !== undefined ? { grasaPct: r.grasaPct } : {}),
    ...(r.grasaPct !== undefined && r.grasaFiable !== undefined ? { grasaFiable: r.grasaFiable } : {}),
    actividad: r.actividad,
    saludDelicada: r.saludDelicada,
    requiereProfesional: r.requiereProfesional,
    objetivo: {
      tipo: r.objetivoTipo,
      ...(conMeta && r.pesoDeseadoKg !== undefined ? { pesoDeseadoKg: r.pesoDeseadoKg } : {}),
      ...(conMeta && r.fechaLimite !== undefined ? { fechaLimite: r.fechaLimite } : {}),
      ...(conPlazo && hoy !== undefined ? { fechaInicio: hoy } : {}),
    },
    comida: {
      alergias: r.alergias ?? [],
      dieta: r.dieta,
      comidasAlDia: r.comidasAlDia,
      gustan: r.gustan ?? [],
      noGustan: r.noGustan ?? [],
      presupuesto: r.presupuesto,
      minutosDeCocina: r.minutosDeCocina,
    },
    entreno: {
      experiencia: r.experiencia,
      dias: r.dias,
      minutosPorSesion: r.minutosPorSesion,
      lugar: r.lugar,
      material: r.material ?? [],
      preferencias: r.preferencias ?? [],
      limitaciones: r.limitaciones ?? [],
    },
  };
}

/** Las respuestas que corresponden a un perfil ya guardado, para repetir el cuestionario. */
export function respuestasDePerfil(perfil: Perfil): Respuestas {
  const { objetivo, comida, entreno } = perfil;
  return {
    requiereProfesional: perfil.requiereProfesional,
    saludDelicada: perfil.saludDelicada,
    nombre: perfil.nombre,
    sexo: perfil.sexo,
    fechaNacimiento: perfil.fechaNacimiento,
    alturaCm: perfil.alturaCm,
    pesoKg: perfil.pesoKg,
    ...(perfil.grasaPct !== undefined ? { grasaPct: perfil.grasaPct } : {}),
    ...(perfil.grasaPct !== undefined && perfil.grasaFiable !== undefined ? { grasaFiable: perfil.grasaFiable } : {}),
    actividad: perfil.actividad,
    objetivoTipo: objetivo.tipo,
    ...(objetivo.pesoDeseadoKg !== undefined ? { pesoDeseadoKg: objetivo.pesoDeseadoKg } : {}),
    ...(objetivo.fechaLimite !== undefined ? { fechaLimite: objetivo.fechaLimite } : {}),
    alergias: [...comida.alergias],
    dieta: comida.dieta,
    comidasAlDia: comida.comidasAlDia,
    gustan: [...comida.gustan],
    noGustan: [...comida.noGustan],
    presupuesto: comida.presupuesto,
    minutosDeCocina: comida.minutosDeCocina,
    experiencia: entreno.experiencia,
    dias: [...entreno.dias],
    minutosPorSesion: entreno.minutosPorSesion,
    lugar: entreno.lugar,
    material: [...entreno.material],
    preferencias: [...entreno.preferencias],
    limitaciones: [...entreno.limitaciones],
  };
}
