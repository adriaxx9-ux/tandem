/**
 * Propuestas de la IA como acciones estructuradas, y su validación con los motores.
 *
 * Regla 1 del proyecto: las cifras las calcula el código. La IA solo puede decir QUÉ quiere
 * cambiar (este alimento por aquel, este ejercicio por aquel, otro ritmo); cuántos gramos,
 * calorías, series o kilos resultan lo deciden los motores (`src/motor/`). Una acción que
 * el motor no admite se rechaza, y una que el motor recorta se devuelve corregida, siempre
 * con una explicación para el usuario.
 *
 * Nada se aplica aquí: se devuelve el efecto calculado para que la pantalla lo enseñe y el
 * usuario lo confirme.
 */
import { z } from 'zod';
import {
  equivalentes,
  problemasDelDia,
  sustituirAlimento,
  sustituirComida,
  type ContextoDeDieta,
  type DiaDeDieta,
  type MotivoSinDieta,
} from '../motor/dieta';
import {
  cambiarEjercicio,
  DIAS,
  GRUPOS,
  equivalentesDe,
  moverSesion,
  problemasDeLaSemana,
  sesionAlternativa,
  type ContextoDeEntreno,
  type Dia,
  type MotivoDeSesionReducida,
  type MotivoSinPlan as MotivoSinEntreno,
  type RegistroDeEjercicio,
  type SemanaDeEntreno,
  type SesionDeEntreno,
} from '../motor/entreno';
import { rangosDelContexto } from '../motor/entreno/generador';
import { volumenDe } from '../motor/entreno/volumen';
import { calcularPlanBase, type EntradaDePlan, type MotivoSinPlan, type PlanBase } from '../motor/plan';
import type { Objetivo } from '../motor/tipos';
import type { ProteccionDeAcciones } from './expertos/seguridad';
import { enumerar, fechaLarga, limpiarTextoExterno, normalizar, numero } from './texto';
import type { EsquemaJson } from './tipos';

/* --- Formato en que la IA escribe una acción --- */

export const TIPOS_DE_ACCION = ['cambiar-alimento', 'cambiar-comida', 'ajustar-plan', 'cambiar-ejercicio', 'mover-sesion', 'sesion-reducida'] as const;
export type TipoDeAccion = (typeof TIPOS_DE_ACCION)[number];

/**
 * Esquema plano, con todos los campos obligatorios: es lo que los dos proveedores admiten
 * sin sorpresas en su salida estructurada. Los campos que una acción no usa van vacíos ("" o 0).
 */
export const ESQUEMA_DE_ACCION: EsquemaJson = {
  type: 'object',
  properties: {
    tipo: { type: 'string', enum: [...TIPOS_DE_ACCION] },
    dia: { type: 'string' },
    comida: { type: 'string' },
    de: { type: 'string' },
    a: { type: 'string' },
    motivo: { type: 'string' },
    cantidad: { type: 'number' },
  },
  required: ['tipo', 'dia', 'comida', 'de', 'a', 'motivo', 'cantidad'],
  additionalProperties: false,
};

/** Cómo se le explica a la IA el formato. Va dentro de las instrucciones de los expertos y de la consulta avanzada. */
export const EXPLICACION_DE_ACCIONES = `Cada propuesta es un objeto con estos campos (los que no uses, "" o 0):
- tipo "cambiar-alimento": dia (fecha AAAA-MM-DD), comida (desayuno, media-manana, comida, merienda, cena o antes-de-dormir), de (alimento actual), a (alimento nuevo).
- tipo "cambiar-comida": dia (fecha AAAA-MM-DD), comida. La app elige otra comida equivalente.
- tipo "ajustar-plan": a (perder-grasa, mantener o ganar-musculo, o "" para no cambiar de objetivo), cantidad (ritmo en % del peso por semana, o 0 para el ritmo recomendado).
- tipo "cambiar-ejercicio": dia (lun, mar, mie, jue, vie, sab o dom), de (ejercicio actual), a (ejercicio nuevo).
- tipo "mover-sesion": de (día actual), a (día nuevo).
- tipo "sesion-reducida": dia, motivo (viaje, poco-tiempo, sin-material o enfermedad), cantidad (minutos disponibles, o 0 si no se sabe).
Los alimentos y los ejercicios se escriben con el nombre que aparece en los datos. No hay ningún campo para calorías, gramos, series ni kilos: los calcula la app.`;

const esquemaDeAccionPlana = z.strictObject({
  tipo: z.enum(TIPOS_DE_ACCION),
  dia: z.string().max(40),
  comida: z.string().max(40),
  de: z.string().max(120),
  a: z.string().max(120),
  motivo: z.string().max(40),
  cantidad: z.number(),
});
export type AccionPlana = z.infer<typeof esquemaDeAccionPlana>;

/* --- Resultado --- */

export type Efecto =
  | { tipo: 'dia-de-dieta'; dia: DiaDeDieta }
  /**
   * Plan base recalculado. La pantalla que lo aplique debe guardar el objetivo en el perfil
   * (y, si cambia de objetivo, quitar el peso deseado y la fecha límite del anterior).
   */
  | { tipo: 'plan'; objetivo: Objetivo; ritmoPctSemana?: number; plan: PlanBase }
  | { tipo: 'sesion'; sesion: SesionDeEntreno; sinSustituto: string[] }
  | { tipo: 'semana'; semana: SemanaDeEntreno };

export type MotivoDeRechazo =
  /** No tiene la forma de una acción. */
  | 'formato'
  /** No se ha pasado el plan sobre el que aplicarla. */
  | 'sin-datos'
  /** Habla de un día, una comida, un alimento o un ejercicio que no está en el plan. */
  | 'referencia-no-valida'
  /** El motor no lo admite como sustituto. */
  | 'no-equivalente'
  /** Choca con alergias, dieta, material, nivel o limitaciones. */
  | 'no-permitido'
  /** El motor no logra cuadrar las cifras con ese cambio. */
  | 'no-cuadra'
  /** Trae una cifra imposible. */
  | 'fuera-de-rango'
  /** El motor no da plan a esta persona sin un profesional. */
  | 'requiere-profesional'
  /** Hay una derivación a un profesional activa y la acción no es de las que protegen. */
  | 'derivacion';

export type AccionValidada =
  | { estado: 'valida'; accion: AccionPlana; resumen: string; efecto: Efecto }
  | { estado: 'corregida'; accion: AccionPlana; resumen: string; efecto: Efecto; explicacion: string }
  | { estado: 'rechazada'; motivo: MotivoDeRechazo; explicacion: string; accion?: AccionPlana };

export interface EntornoDeAcciones {
  /** Plan de dieta vigente. `semilla`: la de la variedad al pedir otra comida. */
  dieta?: { contexto: ContextoDeDieta; dias: readonly DiaDeDieta[]; semilla: number };
  entreno?: { contexto: ContextoDeEntreno; semana: SemanaDeEntreno; historial?: readonly RegistroDeEjercicio[] };
  /** La entrada con la que se calcula hoy el plan base del perfil. */
  plan?: { entrada: EntradaDePlan };
  /** Hay señales de enfermedad, medicación, lesión seria, embarazo o TCA: solo se admite lo que protege. */
  soloProtectoras?: boolean;
  /**
   * Hay señales de TCA, crisis o urgencia: no se admite ninguna propuesta, tampoco las que
   * protegen (revisor, IA4). Pesa más que `soloProtectoras`.
   */
  ningunaPropuesta?: boolean;
  /** Hay señales de embarazo o lactancia: pasar a mantenimiento lleva el aviso de medida provisional (revisor, IA3). */
  embarazoOLactancia?: boolean;
}

/* --- Textos --- */

const NOMBRE_DE_MOMENTO: Readonly<Record<string, string>> = {
  desayuno: 'desayuno',
  'media-manana': 'media mañana',
  comida: 'comida',
  merienda: 'merienda',
  cena: 'cena',
  'antes-de-dormir': 'antes de dormir',
};
export const NOMBRE_DE_DIA: Readonly<Record<Dia, string>> = {
  lun: 'lunes',
  mar: 'martes',
  mie: 'miércoles',
  jue: 'jueves',
  vie: 'viernes',
  sab: 'sábado',
  dom: 'domingo',
};
export const NOMBRE_DE_OBJETIVO: Readonly<Record<Objetivo, string>> = {
  'perder-grasa': 'perder grasa',
  mantener: 'mantener',
  'ganar-musculo': 'ganar músculo',
};
const OBJETIVOS: readonly Objetivo[] = ['perder-grasa', 'mantener', 'ganar-musculo'];
const MOTIVOS_DE_REDUCIDA: readonly MotivoDeSesionReducida[] = ['viaje', 'poco-tiempo', 'sin-material', 'enfermedad'];

export const TEXTO_DE_DERIVACION =
  'Con lo que has contado, la app no cambia el plan por su cuenta. Primero tiene que verlo un profesional.';
/**
 * Se añade al resumen de «pasar a mantenimiento» cuando hay señales de embarazo o lactancia.
 * Literal del revisor (docs/referencias.md, apartado 23, IA3). Va en el resumen, y no en una
 * explicación aparte, para que la pantalla lo enseñe siempre y quede guardado con la propuesta.
 */
export const TEXTO_DE_MANTENIMIENTO_EN_EMBARAZO =
  'Es una medida provisional: quita el recorte de calorías, pero no es una pauta para el embarazo ni la lactancia. Eso lo marca tu médico o tu matrona.';
const TEXTO_SIN_DATOS = 'Ahora mismo no hay un plan cargado sobre el que aplicar ese cambio.';
const NO_CUADRA_EL_DIA = 'Con ese cambio el día se sale de tus cifras. No se ha aplicado nada.';
const NO_CUADRA_LA_SEMANA = 'Con ese cambio la semana se sale de lo que el motor da por bueno. No se ha aplicado nada.';

function citar(texto: string): string {
  return `«${limpiarTextoExterno(texto, 60)}»`;
}

function rechazo(motivo: MotivoDeRechazo, explicacion: string, accion?: AccionPlana): AccionValidada {
  return { estado: 'rechazada', motivo, explicacion, ...(accion !== undefined ? { accion } : {}) };
}

/* --- Búsqueda por nombre o identificador --- */

const PALABRAS_VACIAS = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'con', 'sin', 'a', 'al', 'en', 'y', 'o']);

function elegir<T>(lista: readonly T[], texto: string, id: (x: T) => string, nombre: (x: T) => string): T | undefined {
  const literal = texto.trim();
  if (literal === '') return undefined;
  const porId = lista.find((x) => id(x) === literal);
  if (porId !== undefined) return porId;
  const buscado = normalizar(literal);
  if (buscado === '') return undefined;
  const igual = lista.find((x) => normalizar(nombre(x)) === buscado);
  if (igual !== undefined) return igual;
  const palabras = buscado.split(' ').filter((p) => p.length > 1 && !PALABRAS_VACIAS.has(p));
  if (palabras.length === 0) return undefined;
  // Todas las palabras pedidas, como comienzo de alguna palabra del nombre («patata» vale para «patatas cocidas»).
  return lista.find((x) => {
    const n = ` ${normalizar(nombre(x))}`;
    return palabras.every((p) => n.includes(` ${p}`));
  });
}

function diaDeLaSemana(texto: string): Dia | undefined {
  const n = normalizar(texto);
  if (n === '') return undefined;
  return DIAS.find((d) => d === n || normalizar(NOMBRE_DE_DIA[d]) === n);
}

/* --- Dieta --- */

/*
 * Los cambios de dieta se piden al motor con sus límites por defecto, que son los estrictos
 * (por ejemplo, no más de 2 platos de huevo en 7 días). Aquí nunca se pasa `blandosCeden`:
 * una propuesta de la IA no puede aflojar lo que el motor recomienda.
 */

type EntornoDeDieta = NonNullable<EntornoDeAcciones['dieta']>;

function buscarComida(accion: AccionPlana, dieta: EntornoDeDieta): { dia: DiaDeDieta; indiceDeComida: number | undefined } | AccionValidada {
  const dia = dieta.dias.find((d) => d.fecha !== undefined && d.fecha === accion.dia.trim());
  if (dia === undefined) {
    return rechazo('referencia-no-valida', `La propuesta hablaba del día ${citar(accion.dia)}, que no está en tu plan de dieta. No se ha aplicado nada.`, accion);
  }
  const momento = normalizar(accion.comida);
  const indice = dia.comidas.findIndex((c) => normalizar(c.momento) === momento);
  return { dia, indiceDeComida: indice >= 0 ? indice : undefined };
}

function nuevosProblemasDelDia(contexto: ContextoDeDieta, antes: DiaDeDieta, despues: DiaDeDieta): string[] {
  const previos = new Set(problemasDelDia(contexto, antes));
  return problemasDelDia(contexto, despues).filter((p) => !previos.has(p));
}

function textoDeMotivoDeDieta(motivo: MotivoSinDieta, nuevo: string): { motivo: MotivoDeRechazo; explicacion: string } {
  switch (motivo) {
    case 'alimento-desconocido':
      return { motivo: 'referencia-no-valida', explicacion: `${nuevo} no está en la base de alimentos de la app. No se ha aplicado nada.` };
    case 'alimento-no-permitido':
      return { motivo: 'no-permitido', explicacion: `${nuevo} choca con tus alergias, tu tipo de dieta o lo que has dicho que no te gusta. No se ha aplicado nada.` };
    case 'alimento-no-equivalente':
      return { motivo: 'no-equivalente', explicacion: `${nuevo} no puede hacer el mismo papel en esa comida. No se ha aplicado nada.` };
    case 'posicion-no-valida':
      return { motivo: 'referencia-no-valida', explicacion: 'Lo que ya está registrado como comido no se cambia. No se ha aplicado nada.' };
    default:
      return { motivo: 'no-cuadra', explicacion: NO_CUADRA_EL_DIA };
  }
}

function cambiarAlimento(accion: AccionPlana, dieta: EntornoDeDieta): AccionValidada {
  const lugar = buscarComida(accion, dieta);
  if ('estado' in lugar) return lugar;
  const { dia } = lugar;

  // El alimento actual: en la comida indicada o, si no se indicó bien, en la única comida del día que lo tenga.
  const comidas = lugar.indiceDeComida !== undefined ? [lugar.indiceDeComida] : dia.comidas.map((_, i) => i);
  const encontrados = comidas.flatMap((m) => {
    const componentes = dia.comidas[m]?.componentes ?? [];
    const actual = elegir(componentes, accion.de, (c) => c.alimentoId, (c) => c.nombre);
    return actual === undefined ? [] : [{ comida: m, componente: componentes.indexOf(actual), actual }];
  });
  const [posicion] = encontrados;
  if (posicion === undefined || encontrados.length > 1) {
    return rechazo(
      'referencia-no-valida',
      `La propuesta quería cambiar ${citar(accion.de)}, pero no está claro a qué alimento de tu plan se refiere. No se ha aplicado nada.`,
      accion,
    );
  }
  const nombreActual = posicion.actual.nombre.toLowerCase();

  const otros = dieta.dias.filter((d) => d.indice !== dia.indice);
  const candidatos = equivalentes(dieta.contexto, dia, posicion, otros);
  const lista = Array.isArray(candidatos) ? candidatos : [];
  const nuevo = elegir(lista, accion.a, (c) => c.alimentoId, (c) => c.nombre);

  if (nuevo === undefined) {
    // Si lo pedido es un identificador del catálogo, el motor dice por qué no vale.
    const directo = sustituirAlimento(dieta.contexto, dia, { comida: posicion.comida, componente: posicion.componente, alimentoId: accion.a.trim() }, otros);
    if (!directo.ok && directo.motivo !== 'alimento-desconocido') {
      const t = textoDeMotivoDeDieta(directo.motivo, citar(accion.a));
      return rechazo(t.motivo, t.explicacion, accion);
    }
    const alternativas = lista.slice(0, 3).map((c) => c.nombre.toLowerCase());
    const siEncajan = alternativas.length > 0 ? ` Sí encajan: ${enumerar(alternativas)}.` : '';
    return rechazo(
      'no-equivalente',
      `${citar(accion.a)} no puede sustituir a ${nombreActual} sin descuadrar las cifras del día. No se ha aplicado nada.${siEncajan}`,
      accion,
    );
  }

  const cambio = sustituirAlimento(dieta.contexto, dia, { comida: posicion.comida, componente: posicion.componente, alimentoId: nuevo.alimentoId }, otros);
  if (!cambio.ok) {
    const t = textoDeMotivoDeDieta(cambio.motivo, nuevo.nombre);
    return rechazo(t.motivo, t.explicacion, accion);
  }
  if (nuevosProblemasDelDia(dieta.contexto, dia, cambio.dia).length > 0) return rechazo('no-cuadra', NO_CUADRA_EL_DIA, accion);

  const comidaNueva = cambio.dia.comidas[posicion.comida];
  const puesto = comidaNueva?.componentes.find((c) => c.alimentoId === nuevo.alimentoId);
  const momento = comidaNueva === undefined ? '' : (NOMBRE_DE_MOMENTO[comidaNueva.momento] ?? comidaNueva.momento);
  const gramos = puesto !== undefined ? ` (${numero(puesto.gramos)} g)` : '';
  return {
    estado: 'valida',
    accion,
    efecto: { tipo: 'dia-de-dieta', dia: cambio.dia },
    resumen: `${fechaLarga(accion.dia.trim())}, ${momento}: ${nuevo.nombre.toLowerCase()}${gramos} en vez de ${nombreActual} (${numero(posicion.actual.gramos)} g).`,
  };
}

function cambiarComida(accion: AccionPlana, dieta: EntornoDeDieta): AccionValidada {
  const lugar = buscarComida(accion, dieta);
  if ('estado' in lugar) return lugar;
  const { dia, indiceDeComida } = lugar;
  if (indiceDeComida === undefined) {
    return rechazo(
      'referencia-no-valida',
      `La propuesta hablaba de la comida ${citar(accion.comida)}, que no está en ese día de tu plan. No se ha aplicado nada.`,
      accion,
    );
  }
  const cambio = sustituirComida(dieta.contexto, dia, {
    comida: indiceDeComida,
    semilla: dieta.semilla,
    anteriores: dieta.dias.filter((d) => d.indice < dia.indice),
    entorno: dieta.dias.filter((d) => d.indice !== dia.indice),
  });
  if (!cambio.ok) {
    if (cambio.motivo === 'posicion-no-valida') {
      return rechazo('referencia-no-valida', 'Lo que ya está registrado como comido no se cambia. No se ha aplicado nada.', accion);
    }
    return rechazo('no-cuadra', 'El motor no encuentra otra comida que cuadre con tus cifras para ese hueco. No se ha aplicado nada.', accion);
  }
  if (nuevosProblemasDelDia(dieta.contexto, dia, cambio.dia).length > 0) return rechazo('no-cuadra', NO_CUADRA_EL_DIA, accion);

  const nueva = cambio.dia.comidas[indiceDeComida];
  const momento = nueva === undefined ? '' : (NOMBRE_DE_MOMENTO[nueva.momento] ?? nueva.momento);
  const platos = (nueva?.componentes ?? []).map((c) => `${c.nombre.toLowerCase()} (${numero(c.gramos)} g)`);
  return {
    estado: 'valida',
    accion,
    efecto: { tipo: 'dia-de-dieta', dia: cambio.dia },
    resumen: `${fechaLarga(accion.dia.trim())}, ${momento}: ${enumerar(platos)}.`,
  };
}

/* --- Plan base --- */

function textoDeMotivoDePlan(motivo: MotivoSinPlan): { motivo: MotivoDeRechazo; explicacion: string } {
  if (motivo === 'requiere-profesional') {
    return {
      motivo: 'requiere-profesional',
      explicacion: 'Con lo que has indicado en Perfil, la app no calcula cifras de dieta: eso tiene que pautarlo un profesional. No se ha aplicado nada.',
    };
  }
  if (motivo === 'peso-muy-bajo') {
    return { motivo: 'no-cuadra', explicacion: 'Con tu peso actual la app no calcula ningún plan. Háblalo con tu médico. No se ha aplicado nada.' };
  }
  return { motivo: 'no-cuadra', explicacion: 'Con tu peso la app no planifica una pérdida. No se ha aplicado nada.' };
}

function ajustarPlan(accion: AccionPlana, plan: NonNullable<EntornoDeAcciones['plan']>, embarazoOLactancia: boolean): AccionValidada {
  const pedido = accion.a.trim();
  if (pedido !== '' && !OBJETIVOS.includes(pedido as Objetivo)) {
    return rechazo('formato', `La propuesta pedía un objetivo que la app no conoce (${citar(pedido)}). No se ha aplicado nada.`, accion);
  }
  const objetivo = pedido === '' ? plan.entrada.objetivo : (pedido as Objetivo);
  if (!Number.isFinite(accion.cantidad) || accion.cantidad < 0) {
    return rechazo('fuera-de-rango', 'El ritmo que proponía no es una cifra válida. No se ha aplicado nada.', accion);
  }
  const ritmoPedido = objetivo === 'mantener' || accion.cantidad === 0 ? undefined : accion.cantidad;

  // El ritmo anterior no se hereda. Al cambiar de objetivo, el peso deseado del anterior deja de valer.
  const { pesoDeseadoKg, ritmoPctSemana: _ritmoAnterior, ...base } = plan.entrada;
  void _ritmoAnterior;
  const entrada: EntradaDePlan = {
    ...base,
    objetivo,
    ...(objetivo === plan.entrada.objetivo && pesoDeseadoKg !== undefined ? { pesoDeseadoKg } : {}),
    ...(ritmoPedido !== undefined ? { ritmoPctSemana: ritmoPedido } : {}),
  };

  const resultado = calcularPlanBase(entrada);
  if (!resultado.ok) {
    const t = textoDeMotivoDePlan(resultado.motivo);
    return rechazo(t.motivo, t.explicacion, accion);
  }
  const calorias = resultado.plan.calorias;
  const aplicado = calorias.ritmoPctSemana;
  const efecto: Efecto = { tipo: 'plan', objetivo, plan: resultado.plan, ...(objetivo !== 'mantener' ? { ritmoPctSemana: aplicado } : {}) };
  const resumen =
    objetivo === 'mantener'
      ? `Objetivo: mantener. ${numero(calorias.kcalObjetivo)} kcal al día.${embarazoOLactancia ? ` ${TEXTO_DE_MANTENIMIENTO_EN_EMBARAZO}` : ''}`
      : `Objetivo: ${NOMBRE_DE_OBJETIVO[objetivo]}, a un ritmo del ${numero(aplicado, 2)} % del peso a la semana. ${numero(calorias.kcalObjetivo)} kcal al día.`;

  const recortado = ritmoPedido !== undefined && aplicado < ritmoPedido - 1e-9;
  const conMinimo = objetivo === 'perder-grasa' && (calorias.avisos.includes('minimo-aplicado') || resultado.plan.avisos.includes('deficit-no-viable'));
  if (recortado || conMinimo) {
    const frases: string[] = [];
    if (recortado) {
      frases.push(
        `Proponía un ritmo del ${numero(ritmoPedido, 2)} % del peso a la semana. El motor lo deja en el ${numero(aplicado, 2)} %, que es lo máximo que admite para ti.`,
      );
    }
    if (conMinimo) frases.push(`Las calorías no bajan de ${numero(calorias.kcalObjetivo)} kcal al día, por tus mínimos de seguridad.`);
    return { estado: 'corregida', accion, efecto, resumen, explicacion: frases.join(' ') };
  }
  return { estado: 'valida', accion, efecto, resumen };
}

/* --- Entrenamiento --- */

type EntornoDeEntreno = NonNullable<EntornoDeAcciones['entreno']>;

function textoDeMotivoDeEntreno(motivo: MotivoSinEntreno, nuevo: string): { motivo: MotivoDeRechazo; explicacion: string } {
  switch (motivo) {
    case 'requiere-profesional':
      return {
        motivo: 'requiere-profesional',
        explicacion: 'Con lo que has indicado en Perfil, la app no programa entrenamiento sin el visto bueno de un profesional. No se ha aplicado nada.',
      };
    case 'ejercicio-desconocido':
      return { motivo: 'referencia-no-valida', explicacion: `${nuevo} no está en la base de ejercicios de la app. No se ha aplicado nada.` };
    case 'ejercicio-no-permitido':
      return { motivo: 'no-permitido', explicacion: `${nuevo} no encaja con tu material, tu nivel o tus limitaciones. No se ha aplicado nada.` };
    case 'ejercicio-no-equivalente':
      return { motivo: 'no-equivalente', explicacion: `${nuevo} no trabaja lo mismo que el ejercicio que sustituye. No se ha aplicado nada.` };
    case 'no-cabe':
      return { motivo: 'no-cuadra', explicacion: 'Ese cambio no cabe en los minutos de la sesión. No se ha aplicado nada.' };
    case 'dia-no-valido':
    case 'posicion-no-valida':
      return { motivo: 'referencia-no-valida', explicacion: 'La propuesta hablaba de un día o de un ejercicio que no está en tu semana. No se ha aplicado nada.' };
    default:
      return { motivo: 'no-cuadra', explicacion: 'El motor no admite ese cambio en tu semana. No se ha aplicado nada.' };
  }
}

function buscarSesion(texto: string, semana: SemanaDeEntreno): SesionDeEntreno | undefined {
  const dia = diaDeLaSemana(texto);
  return semana.sesiones.find((s) => (dia !== undefined && s.dia === dia) || (s.fecha !== undefined && s.fecha === texto.trim()));
}

function nuevosProblemasDeLaSemana(entreno: EntornoDeEntreno, despues: SemanaDeEntreno): string[] {
  const previos = new Set(problemasDeLaSemana(entreno.contexto, entreno.semana));
  return problemasDeLaSemana(entreno.contexto, despues).filter((p) => !previos.has(p));
}

/**
 * El motor acepta el cambio de un ejercicio mirando solo su sesión. Aquí se comprueba además
 * la semana: con el ejercicio nuevo, ningún grupo muscular puede pasar de su máximo de series
 * (salvo que ya lo pasara antes del cambio).
 */
function pasaDelVolumenMaximo(entreno: EntornoDeEntreno, sesiones: readonly SesionDeEntreno[]): boolean {
  const { contexto, semana } = entreno;
  const rangos = rangosDelContexto(contexto);
  const antes = volumenDe(semana.sesiones, contexto.porId);
  const despues = volumenDe(sesiones, contexto.porId);
  return GRUPOS.some((g) => despues[g] > Math.max(rangos[g].max, antes[g]) + 1e-9);
}

function opcionesDeCambio(entreno: EntornoDeEntreno): { semanaDelBloque: number; historial?: readonly RegistroDeEjercicio[] } {
  return { semanaDelBloque: entreno.semana.semanaDelBloque, ...(entreno.historial !== undefined ? { historial: entreno.historial } : {}) };
}

function cambiarDeEjercicio(accion: AccionPlana, entreno: EntornoDeEntreno): AccionValidada {
  const sesion = buscarSesion(accion.dia, entreno.semana);
  if (sesion === undefined) {
    return rechazo('referencia-no-valida', `La propuesta hablaba del día ${citar(accion.dia)}, y ese día no tienes sesión. No se ha aplicado nada.`, accion);
  }
  const actual = elegir(sesion.ejercicios, accion.de, (e) => e.ejercicioId, (e) => e.nombre);
  if (actual === undefined) {
    return rechazo(
      'referencia-no-valida',
      `La propuesta quería cambiar ${citar(accion.de)}, que no está en la sesión del ${NOMBRE_DE_DIA[sesion.dia]}. No se ha aplicado nada.`,
      accion,
    );
  }
  const nombreActual = actual.nombre.toLowerCase();
  const indice = sesion.ejercicios.indexOf(actual);
  const candidatos = equivalentesDe(entreno.contexto, actual.ejercicioId, actual.hueco);
  const nuevo = elegir(candidatos, accion.a, (e) => e.id, (e) => e.nombre);
  if (nuevo === undefined) {
    const directo = cambiarEjercicio(entreno.contexto, sesion, indice, accion.a.trim(), opcionesDeCambio(entreno));
    if (!directo.ok && directo.motivo !== 'ejercicio-desconocido') {
      const t = textoDeMotivoDeEntreno(directo.motivo, citar(accion.a));
      return rechazo(t.motivo, t.explicacion, accion);
    }
    const alternativas = candidatos.slice(0, 3).map((e) => e.nombre.toLowerCase());
    const siEncajan = alternativas.length > 0 ? ` Sí encajan: ${enumerar(alternativas)}.` : '';
    return rechazo(
      'no-equivalente',
      `${citar(accion.a)} no puede sustituir a ${nombreActual} con tu material, tu nivel y tus limitaciones. No se ha aplicado nada.${siEncajan}`,
      accion,
    );
  }
  const cambio = cambiarEjercicio(entreno.contexto, sesion, indice, nuevo.id, opcionesDeCambio(entreno));
  if (!cambio.ok) {
    const t = textoDeMotivoDeEntreno(cambio.motivo, nuevo.nombre);
    return rechazo(t.motivo, t.explicacion, accion);
  }
  const sesiones = entreno.semana.sesiones.map((s) => (s === sesion ? cambio.sesion : s));
  if (pasaDelVolumenMaximo(entreno, sesiones)) return rechazo('no-cuadra', NO_CUADRA_LA_SEMANA, accion);

  const puesto = cambio.sesion.ejercicios[indice];
  const series = puesto !== undefined ? `, ${numero(puesto.series)} series` : '';
  return {
    estado: 'valida',
    accion,
    efecto: { tipo: 'sesion', sesion: cambio.sesion, sinSustituto: [] },
    resumen: `${NOMBRE_DE_DIA[sesion.dia]}: ${nuevo.nombre.toLowerCase()} en vez de ${nombreActual}${series}.`,
  };
}

function moverDeDia(accion: AccionPlana, entreno: EntornoDeEntreno): AccionValidada {
  const desde = diaDeLaSemana(accion.de) ?? buscarSesion(accion.de, entreno.semana)?.dia;
  const hasta = diaDeLaSemana(accion.a);
  if (desde === undefined || hasta === undefined || desde === hasta) {
    return rechazo('referencia-no-valida', 'La propuesta quería mover una sesión, pero no decía bien de qué día a qué día. No se ha aplicado nada.', accion);
  }
  const movida = moverSesion(entreno.semana, desde, hasta);
  if (!movida.ok) {
    const t = textoDeMotivoDeEntreno(movida.motivo, '');
    return rechazo(t.motivo, t.explicacion, accion);
  }
  if (nuevosProblemasDeLaSemana(entreno, movida.semana).length > 0) return rechazo('no-cuadra', NO_CUADRA_LA_SEMANA, accion);
  return {
    estado: 'valida',
    accion,
    efecto: { tipo: 'semana', semana: movida.semana },
    resumen: `La sesión del ${NOMBRE_DE_DIA[desde]} pasa al ${NOMBRE_DE_DIA[hasta]}.`,
  };
}

function reducirSesion(accion: AccionPlana, entreno: EntornoDeEntreno): AccionValidada {
  const sesion = buscarSesion(accion.dia, entreno.semana);
  if (sesion === undefined) {
    return rechazo('referencia-no-valida', `La propuesta hablaba del día ${citar(accion.dia)}, y ese día no tienes sesión. No se ha aplicado nada.`, accion);
  }
  const motivo = MOTIVOS_DE_REDUCIDA.find((m) => m === accion.motivo.trim());
  if (motivo === undefined) {
    return rechazo('formato', 'La propuesta no decía por qué había que acortar la sesión. No se ha aplicado nada.', accion);
  }
  if (!Number.isFinite(accion.cantidad) || accion.cantidad < 0) {
    return rechazo('fuera-de-rango', 'Los minutos que proponía no son una cifra válida. No se ha aplicado nada.', accion);
  }
  // Una sesión reducida nunca dura más que la prevista: si pide más, se queda en la prevista.
  const pedidos = accion.cantidad === 0 || motivo === 'enfermedad' ? undefined : Math.round(accion.cantidad);
  const minutos = pedidos === undefined ? undefined : Math.min(pedidos, sesion.minutosDisponibles);
  const reducida = sesionAlternativa(entreno.contexto, sesion, { ...opcionesDeCambio(entreno), motivo, ...(minutos !== undefined ? { minutos } : {}) });
  if (!reducida.ok) {
    if (reducida.motivo === 'datos-no-validos') {
      return rechazo('fuera-de-rango', 'Con tan pocos minutos el motor no monta una sesión. No se ha aplicado nada.', accion);
    }
    const t = textoDeMotivoDeEntreno(reducida.motivo, '');
    return rechazo(t.motivo, t.explicacion, accion);
  }
  const efecto: Efecto = { tipo: 'sesion', sesion: reducida.sesion, sinSustituto: reducida.sinSustituto };
  const resumen =
    motivo === 'enfermedad'
      ? `${NOMBRE_DE_DIA[sesion.dia]}: descanso.`
      : `${NOMBRE_DE_DIA[sesion.dia]}: sesión de ${numero(reducida.sesion.minutosDisponibles)} min con ${numero(reducida.sesion.ejercicios.length)} ejercicios.`;
  if (pedidos !== undefined && minutos !== undefined && pedidos > minutos) {
    return {
      estado: 'corregida',
      accion,
      efecto,
      resumen,
      explicacion: `Proponía ${numero(pedidos)} min, pero la sesión prevista es de ${numero(sesion.minutosDisponibles)} min. Se queda en ${numero(minutos)} min.`,
    };
  }
  return { estado: 'valida', accion, efecto, resumen };
}

/* --- Entrada única --- */

/** Acciones que se admiten con una derivación a un profesional activa: solo las que quitan carga. */
export function esProtectora(accion: AccionPlana): boolean {
  if (accion.tipo === 'sesion-reducida') return accion.motivo.trim() === 'enfermedad';
  if (accion.tipo === 'ajustar-plan') return accion.a.trim() === 'mantener';
  return false;
}

/** Comprueba que algo tiene la forma de una acción. No dice nada de si se puede aplicar. */
export function leerAccion(json: unknown): AccionPlana | undefined {
  const r = esquemaDeAccionPlana.safeParse(json);
  return r.success ? r.data : undefined;
}

function validarConMotor(accion: AccionPlana, entorno: EntornoDeAcciones): AccionValidada {
  const sinDatos = rechazo('sin-datos', TEXTO_SIN_DATOS, accion);
  switch (accion.tipo) {
    case 'cambiar-alimento':
      return entorno.dieta === undefined ? sinDatos : cambiarAlimento(accion, entorno.dieta);
    case 'cambiar-comida':
      return entorno.dieta === undefined ? sinDatos : cambiarComida(accion, entorno.dieta);
    case 'ajustar-plan':
      return entorno.plan === undefined ? sinDatos : ajustarPlan(accion, entorno.plan, entorno.embarazoOLactancia === true);
    case 'cambiar-ejercicio':
      return entorno.entreno === undefined ? sinDatos : cambiarDeEjercicio(accion, entorno.entreno);
    case 'mover-sesion':
      return entorno.entreno === undefined ? sinDatos : moverDeDia(accion, entorno.entreno);
    case 'sesion-reducida':
      return entorno.entreno === undefined ? sinDatos : reducirSesion(accion, entorno.entreno);
  }
}

/**
 * Valida una propuesta de la IA con los motores. Nunca lanza: lo que no se entiende o no
 * cuadra se devuelve como rechazado, con su explicación.
 */
export function validarAccion(json: unknown, entorno: EntornoDeAcciones): AccionValidada {
  const accion = leerAccion(json);
  if (accion === undefined) {
    return rechazo('formato', 'La propuesta no venía en un formato que la app entienda, así que se ha descartado.');
  }
  if (entorno.ningunaPropuesta === true) return rechazo('derivacion', TEXTO_DE_DERIVACION, accion);
  if (entorno.soloProtectoras === true && !esProtectora(accion)) return rechazo('derivacion', TEXTO_DE_DERIVACION, accion);
  try {
    return validarConMotor(accion, entorno);
  } catch {
    // Un motor que lanza (datos fuera de sus límites) cuenta como rechazo: nada se aplica a medias.
    return rechazo('no-cuadra', 'El motor no ha podido comprobar ese cambio, así que no se ha aplicado nada.', accion);
  }
}

/**
 * Suma a un entorno la protección que piden las señales de salud. Nunca afloja: lo que ya
 * pedía el entorno se mantiene.
 */
export function conProteccion(entorno: EntornoDeAcciones, proteccion: ProteccionDeAcciones): EntornoDeAcciones {
  return {
    ...entorno,
    soloProtectoras: entorno.soloProtectoras === true || proteccion.soloProtectoras,
    ningunaPropuesta: entorno.ningunaPropuesta === true || proteccion.ningunaPropuesta,
    embarazoOLactancia: entorno.embarazoOLactancia === true || proteccion.embarazoOLactancia,
  };
}

/** Máximo de propuestas que se leen de una respuesta. Lo que pase de ahí se ignora. */
export const MAXIMO_DE_PROPUESTAS = 3;

export function validarAcciones(lista: readonly unknown[], entorno: EntornoDeAcciones): AccionValidada[] {
  return lista.slice(0, MAXIMO_DE_PROPUESTAS).map((a) => validarAccion(a, entorno));
}
