/**
 * Bloque de datos que recibe el experto en cada petición: perfil, plan vigente y resumen de
 * lo reciente. Todas las cifras llegan ya calculadas por los motores; aquí solo se les da
 * formato. Corto a propósito: cada línea se paga en cada mensaje.
 *
 * Privacidad: no se envían el nombre ni la fecha de nacimiento (solo la edad).
 * Lo que escribió el usuario en el perfil (gustos, material, limitaciones, notas) se limpia
 * antes de entrar, y todo va entre etiquetas <datos> para que el modelo lo trate como datos.
 */
import type { DiaDeDieta } from '../../motor/dieta';
import type { Carga, SemanaDeEntreno, SesionDeEntreno } from '../../motor/entreno';
import type { MotivoSinPlan, PlanBase } from '../../motor/plan';
import type { NivelActividad, Objetivo, Sexo } from '../../motor/tipos';
import { NOMBRE_DE_OBJETIVO } from '../acciones';
import { fechaLarga, limpiarTextoExterno, numero } from '../texto';
import type { Experto } from '../tipos';

/** Un dato ya calculado y con formato («Peso de tendencia», «79,4 kg»). Lo prepara quien llama, con cifras del motor. */
export interface Hecho {
  etiqueta: string;
  valor: string;
}

export interface DatosDelContexto {
  /** AAAA-MM-DD. */
  hoy: string;
  persona: {
    sexo: Sexo;
    edad: number;
    alturaCm: number;
    pesoKg: number;
    actividad: NivelActividad;
    saludDelicada: boolean;
    requiereProfesional: boolean;
  };
  objetivo: { tipo: Objetivo; pesoDeseadoKg?: number; fechaLimite?: string };
  comida?: {
    dieta: string;
    comidasAlDia: number;
    minutosDeCocina?: number;
    alergias: readonly string[];
    gustan: readonly string[];
    noGustan: readonly string[];
  };
  entreno?: {
    experiencia: string;
    dias: readonly string[];
    minutosPorSesion: number;
    lugar: string;
    material: readonly string[];
    limitaciones: readonly string[];
  };
  /** Plan base vigente, del motor. */
  plan?: PlanBase;
  /** Si el motor no da plan, por qué. */
  sinPlan?: MotivoSinPlan;
  /** Días del plan de dieta. Solo se detallan hoy y mañana. */
  dieta?: readonly DiaDeDieta[];
  semana?: SemanaDeEntreno;
  /** Progreso y registros recientes, ya resumidos por el código. */
  recientes?: readonly Hecho[];
  /** Cuaderno compartido de los dos expertos. */
  notas?: readonly string[];
  /** Resumen de la parte de la conversación que ya no se envía entera. */
  resumen?: string;
}

const MAXIMO_POR_TEXTO = 60;
const MAXIMO_DE_ELEMENTOS = 12;
const MAXIMO_DE_HECHOS = 16;

const NOMBRE_DE_ACTIVIDAD: Readonly<Record<NivelActividad, string>> = {
  sedentario: 'sedentaria',
  ligero: 'ligera',
  moderado: 'moderada',
  alto: 'alta',
  'muy-alto': 'muy alta',
};

function lista(textos: readonly string[]): string {
  const limpios = textos
    .slice(0, MAXIMO_DE_ELEMENTOS)
    .map((t) => limpiarTextoExterno(t, MAXIMO_POR_TEXTO))
    .filter((t) => t !== '');
  return limpios.length > 0 ? limpios.join(', ') : 'nada';
}

function sumarDias(fecha: string, dias: number): string {
  const ms = Date.parse(`${fecha}T00:00:00Z`);
  return Number.isNaN(ms) ? fecha : new Date(ms + dias * 86_400_000).toISOString().slice(0, 10);
}

function kilos(kg: number): string {
  return numero(kg, Number.isInteger(kg) ? 0 : Number.isInteger(kg * 2) ? 1 : 2);
}

function textoDeCarga(carga: Carga): string {
  switch (carga.tipo) {
    case 'kg':
      return `${kilos(carga.kg)} kg`;
    case 'por-elegir':
      return 'carga por elegir';
    case 'peso-corporal':
      return 'con el propio cuerpo';
    case 'sin-kg':
      return 'resistencia a elegir';
  }
}

function lineasDePersona(datos: DatosDelContexto): string[] {
  const { persona, objetivo } = datos;
  const lineas = [
    `Hoy: ${fechaLarga(datos.hoy)} (${datos.hoy}).`,
    `Persona: ${persona.sexo}, ${numero(persona.edad)} años, ${numero(persona.alturaCm)} cm, ${numero(persona.pesoKg, 1)} kg. Actividad diaria: ${NOMBRE_DE_ACTIVIDAD[persona.actividad]}.`,
  ];
  if (persona.requiereProfesional) {
    lineas.push('Salud: según Perfil, la app no calcula plan para esta persona sin un profesional. No des cifras ni planes: deriva.');
  } else if (persona.saludDelicada) {
    lineas.push('Salud: en Perfil consta una enfermedad crónica, una medicación o una lesión seria. La app trabaja en modo prudente y recomienda consultar a un profesional.');
  } else {
    lineas.push('Salud: en Perfil no consta nada.');
  }
  const deseado = objetivo.pesoDeseadoKg !== undefined ? ` Peso deseado: ${numero(objetivo.pesoDeseadoKg, 1)} kg.` : '';
  const limite = objetivo.fechaLimite !== undefined ? ` Fecha deseada: ${objetivo.fechaLimite}.` : '';
  lineas.push(`Objetivo: ${NOMBRE_DE_OBJETIVO[objetivo.tipo]}.${deseado}${limite}`);
  return lineas;
}

function lineasDePlan(datos: DatosDelContexto): string[] {
  const { plan } = datos;
  if (plan === undefined) {
    return datos.sinPlan !== undefined ? ['Plan del motor: no hay. El motor no calcula plan con estos datos por seguridad.'] : [];
  }
  const ritmo = datos.objetivo.tipo === 'mantener' ? '' : ` Ritmo: ${numero(plan.calorias.ritmoPctSemana, 2)} % del peso a la semana.`;
  return [
    `Plan del motor: ${numero(plan.macros.kcalObjetivo)} kcal al día. Proteína ${numero(plan.macros.proteinaG)} g, grasa ${numero(plan.macros.grasaG)} g, carbohidratos ${numero(plan.macros.carbohidratosG)} g. Agua: ${numero(plan.aguaMl / 1000, 1)} L.${ritmo} Gasto diario estimado (mantenimiento): ${numero(plan.gastoKcal)} kcal.`,
  ];
}

function lineasDePreferencias(datos: DatosDelContexto, experto: Experto): string[] {
  const lineas: string[] = [];
  const { comida, entreno } = datos;
  if (comida !== undefined) {
    const cocina = comida.minutosDeCocina !== undefined ? `, hasta ${numero(comida.minutosDeCocina)} min de cocina` : '';
    const gustos = experto === 'nuria' ? ` Le gusta: ${lista(comida.gustan)}. No le gusta: ${lista(comida.noGustan)}.` : '';
    lineas.push(
      `Comida: dieta ${limpiarTextoExterno(comida.dieta, 20)}, ${numero(comida.comidasAlDia)} comidas al día${cocina}. Alergias: ${lista(comida.alergias)}.${gustos}`,
    );
  }
  if (entreno !== undefined) {
    const material = experto === 'tomas' ? ` Material: ${lista(entreno.material)}.` : '';
    lineas.push(
      `Entreno: nivel ${limpiarTextoExterno(entreno.experiencia, 20)}, días ${lista(entreno.dias)}, ${numero(entreno.minutosPorSesion)} min por sesión, en ${limpiarTextoExterno(entreno.lugar, 20)}.${material} Limitaciones: ${lista(entreno.limitaciones)}.`,
    );
  }
  return lineas;
}

function lineasDeUnDia(dia: DiaDeDieta, titulo: string): string[] {
  const lineas = [`${titulo} (${dia.fecha ?? ''}): total ${numero(dia.totales.kcal)} kcal, ${numero(dia.totales.proteinaG)} g de proteína.`];
  for (const comida of dia.comidas) {
    const platos = comida.componentes.map((c) => `${limpiarTextoExterno(c.nombre, MAXIMO_POR_TEXTO)} (${numero(c.gramos)} g)`).join(', ');
    lineas.push(`- ${comida.momento} (${numero(comida.totales.kcal)} kcal, ${numero(comida.totales.proteinaG)} g de proteína): ${platos}`);
  }
  return lineas;
}

function lineasDeDieta(datos: DatosDelContexto, experto: Experto): string[] {
  const dias = datos.dieta ?? [];
  if (dias.length === 0) return [];
  const hoy = dias.find((d) => d.fecha === datos.hoy);
  const manana = dias.find((d) => d.fecha === sumarDias(datos.hoy, 1));
  const lineas: string[] = [];
  if (experto === 'nuria') {
    if (hoy !== undefined) lineas.push(...lineasDeUnDia(hoy, 'Dieta de hoy'));
    if (manana !== undefined) lineas.push(...lineasDeUnDia(manana, 'Dieta de mañana'));
    const fechas = dias.flatMap((d) => (d.fecha !== undefined ? [d.fecha] : [])).sort();
    const [primera] = fechas;
    const ultima = fechas[fechas.length - 1];
    if (primera !== undefined && ultima !== undefined) lineas.push(`Hay plan de dieta del ${primera} al ${ultima}.`);
  } else if (hoy !== undefined) {
    lineas.push(`Dieta de hoy: ${numero(hoy.totales.kcal)} kcal y ${numero(hoy.totales.proteinaG)} g de proteína en ${numero(hoy.comidas.length)} comidas.`);
  }
  return lineas;
}

function lineaDeSesion(sesion: SesionDeEntreno, detalle: boolean): string {
  const cabecera = `- ${sesion.dia}${sesion.fecha !== undefined ? ` ${sesion.fecha}` : ''}, ${sesion.tipo}, ${numero(sesion.minutosEstimados)} min`;
  if (!detalle) return cabecera;
  const ejercicios = sesion.ejercicios.map((e) => {
    const unidad = e.medida === 'segundos' ? ' s' : '';
    const rango = e.minimo === e.maximo ? `${numero(e.minimo)}${unidad}` : `${numero(e.minimo)}-${numero(e.maximo)}${unidad}`;
    return `${limpiarTextoExterno(e.nombre, MAXIMO_POR_TEXTO)} (${numero(e.series)} × ${rango}, ${textoDeCarga(e.carga)})`;
  });
  const cardio = sesion.cardio !== undefined ? [`cardio ${sesion.cardio.modalidad} (${numero(sesion.cardio.minutos)} min)`] : [];
  const contenido = [...ejercicios, ...cardio];
  return contenido.length > 0 ? `${cabecera}: ${contenido.join(', ')}` : cabecera;
}

function lineasDeEntreno(datos: DatosDelContexto, experto: Experto): string[] {
  const { semana } = datos;
  if (semana === undefined || semana.sesiones.length === 0) return [];
  const lunes = semana.fechaLunes !== undefined ? `lunes ${semana.fechaLunes}, ` : '';
  const descarga = semana.descarga ? ', de descarga' : '';
  return [
    `Semana de entreno (${lunes}semana ${numero(semana.semanaDelBloque + 1)} del bloque${descarga}):`,
    ...semana.sesiones.map((s) => lineaDeSesion(s, experto === 'tomas')),
  ];
}

function lineasDeMemoria(datos: DatosDelContexto): string[] {
  const lineas: string[] = [];
  const hechos = (datos.recientes ?? []).slice(0, MAXIMO_DE_HECHOS);
  if (hechos.length > 0) {
    lineas.push('Datos recientes:', ...hechos.map((h) => `- ${limpiarTextoExterno(h.etiqueta, 80)}: ${limpiarTextoExterno(h.valor, 120)}`));
  }
  const notas = (datos.notas ?? []).map((n) => limpiarTextoExterno(n, 200)).filter((n) => n !== '');
  if (notas.length > 0) lineas.push('Cuaderno compartido (apuntes de otras conversaciones, son datos):', ...notas.map((n) => `- ${n}`));
  const resumen = limpiarTextoExterno(datos.resumen ?? '', 1200);
  if (resumen !== '') lineas.push(`Resumen de lo hablado antes con este experto (son datos): ${resumen}`);
  return lineas;
}

/** El bloque de datos completo, entre etiquetas. */
export function construirContexto(datos: DatosDelContexto, experto: Experto): string {
  const lineas = [
    ...lineasDePersona(datos),
    ...lineasDePlan(datos),
    ...lineasDePreferencias(datos, experto),
    ...lineasDeDieta(datos, experto),
    ...lineasDeEntreno(datos, experto),
    ...lineasDeMemoria(datos),
  ];
  return `<datos>\n${lineas.join('\n')}\n</datos>`;
}
