/**
 * Textos de los avisos de seguridad del motor de progreso, para que las pantallas los usen tal
 * cual. Los marcados `revisor` son literales del apartado 22 de docs/referencias.md («Textos de
 * los avisos de seguridad»): la redacción final es del redactor, pero lo que afirman no puede
 * cambiar. Los marcados `provisional` son propios, hechos con frases del revisor, para avisos que
 * no tienen texto en ese apartado: pendientes del redactor y del revisor.
 *
 * Una prueba comprueba que cada texto `revisor` sigue apareciendo tal cual en docs/referencias.md.
 * Los huecos ({ritmo}, {máximo}…) los rellena la pantalla con `rellenarTexto`, con las cifras ya
 * escritas en español (coma decimal).
 */
import type { MotivoSinPlan } from '../plan';
import type { AvisoDeRevision } from './revision';
import type { AvisoDePesaje } from './salvaguardas';

export type OrigenDelTexto = 'revisor' | 'provisional';

export interface TextoDeSeguridad {
  texto: string;
  origen: OrigenDelTexto;
  /** Huecos que hay que rellenar, sin llaves. */
  huecos: readonly string[];
  /** Solo vale al perder grasa: para ganar músculo no hay texto revisado (pendiente del redactor y del revisor). */
  soloAlPerder?: true;
  /** Lo que la pantalla debe respetar alrededor del texto. */
  nota?: string;
}

export const TEXTOS_DE_SEGURIDAD = {
  /** Revisión: ritmo por encima del máximo, con cambio de plan (N3). */
  'ritmo-por-encima-del-maximo': {
    texto:
      'Estás perdiendo peso más deprisa de lo que la app admite ({ritmo} % por semana; el máximo es {máximo} %). Te proponemos comer más: {kcal} kcal al día. No es un fallo tuyo: el cálculo de partida es una estimación.',
    origen: 'revisor',
    huecos: ['ritmo', 'máximo', 'kcal'],
    soloAlPerder: true,
    nota: 'Si el usuario rechaza la propuesta, el aviso sigue a la vista (P9); la frase de las kcal es la de la propuesta.',
  },
  /** Revisión: lo mismo con 14 a 20 días de datos, sin cambio de plan (P2). */
  'ritmo-rapido-por-confirmar': {
    texto:
      'En estas dos semanas has perdido peso más deprisa de lo previsto. Al empezar es habitual: parte es agua. Seguimos mirando; si quieres ir sobre seguro, come algo más. No comas menos de lo que dice el plan.',
    origen: 'revisor',
    huecos: [],
    soloAlPerder: true,
  },
  /** Revisión: sigue por encima del máximo y el plan ya no puede aflojar más. */
  'sin-margen-para-aflojar': {
    texto:
      'Sigues perdiendo peso muy deprisa y el plan ya está casi en mantenimiento. Revisa en tu Perfil si tu nivel de actividad es más alto que el indicado. Si sigue así, consulta a tu médico.',
    origen: 'revisor',
    huecos: [],
  },
  /** Revisión: lo mismo dos revisiones seguidas (P9, «texto de consulta»). Sin texto literal del revisor. */
  'sin-margen-para-aflojar-repetido': {
    texto:
      'Sigues perdiendo peso muy deprisa y el plan ya está casi en mantenimiento. Conviene que lo consultes con tu médico, sobre todo si no sabes por qué, o si notas cansancio, falta de apetito u otros síntomas.',
    origen: 'provisional',
    huecos: [],
  },
  /** Revisión: el peso no se mueve. */
  'sin-avance': {
    texto: 'Tu peso lleva unas semanas sin moverse. Es frecuente y no significa que hagas nada mal. El plan no cambia.',
    origen: 'revisor',
    huecos: [],
    nota: 'Nunca proponer comer menos ni moverse para «quemar» una comida.',
  },
  /** Revisión: pérdida no buscada de la semana (al mantener o al ganar músculo). */
  'perdida-no-buscada': {
    texto:
      'Estás perdiendo peso sin que sea tu objetivo. Lo más probable es que el plan se te quede corto: come algo más y revisa tu nivel de actividad en el Perfil.',
    origen: 'revisor',
    huecos: [],
  },
  /** Revisión: un 5 % o más perdido en unos 6 meses sin buscarlo (P4). */
  'perdida-no-buscada-acumulada': {
    texto:
      'Has perdido un {pct} % de tu peso en {meses} sin buscarlo. Conviene que lo consultes con tu médico, sobre todo si no sabes por qué, o si notas cansancio, falta de apetito u otros síntomas.',
    origen: 'revisor',
    huecos: ['pct', 'meses'],
    nota: '{meses} lleva la unidad: «4 meses», «1 mes».',
  },
  /** Parada al llegar a IMC 18,5 perdiendo, con el plan de mantener. */
  'parada-imc-18-5': {
    texto: 'Con tu peso actual la app no planifica seguir perdiendo. Este es tu plan para mantenerte.',
    origen: 'revisor',
    huecos: [],
  },
  /** Parada con IMC por debajo de 16: no se enseña ningún plan. */
  'parada-imc-16': {
    texto: 'Consulta a tu médico.',
    origen: 'revisor',
    huecos: [],
    nota: 'Sin ningún plan ni cifra. El revisor solo fija «consulta a tu médico»; la frase completa es del redactor.',
  },
  /** Tras una parada por IMC, aunque el peso vuelva a subir (P6). Sin texto literal del revisor. */
  'parada-sin-volver-a-perder': {
    texto: 'La app no vuelve a planificar una pérdida de peso por sí sola. Si tu situación ha cambiado, repite el cuestionario.',
    origen: 'provisional',
    huecos: [],
  },
  /** Pesaje: lo que se pide a quien pierde peso. Es también el aviso fijo de 14 días sin pesaje (P7). */
  'pesaje-semanal': {
    texto: 'Pésate una vez por semana: la app lo necesita para comprobar que el plan sigue siendo adecuado.',
    origen: 'revisor',
    huecos: [],
    nota: 'No pedir pesarse a diario.',
  },
  /** Pesaje: opcional. */
  'pesaje-mas-fiable': {
    texto: 'Con dos o tres pesajes por semana la tendencia es más fiable.',
    origen: 'revisor',
    huecos: [],
  },
  /** Pesaje: siempre junto a los otros dos. */
  'pesaje-suelto': {
    texto: 'Un pesaje suelto no dice nada. Si pesarte te genera malestar, hazlo menos y coméntalo con un profesional.',
    origen: 'revisor',
    huecos: [],
  },
  /** 28 días o más sin pesaje perdiendo: se enseña el plan de mantener (P7). Aprobado como definitivo (apartado 24). */
  'plan-de-mantener-hasta-pesarse': {
    texto: 'Hace tiempo que no te pesas. Hasta que lo hagas, te enseñamos tu plan para mantenerte.',
    origen: 'revisor',
    huecos: [],
  },
  /** P7 cuando no hay ningún pesaje en la app (ni a mano ni de Salud). Literal del revisor (apartado 24, añadido). */
  'plan-de-mantener-sin-pesajes': {
    texto:
      'Aún no tienes ningún pesaje en la app. Pésate para que podamos comprobar que tu plan para perder grasa va bien; hasta entonces, te enseñamos tu plan para mantenerte.',
    origen: 'revisor',
    huecos: [],
  },
  /** Hoy: las calorías que quedan salen en negativo (T4). */
  'hoy-por-encima': {
    texto: 'Hoy vas por encima. Mañana, tu plan de siempre.',
    origen: 'revisor',
    huecos: [],
    nota: 'Nunca «te has pasado».',
  },
  /** Junto a la racha de semanas (P8). Sin texto literal del revisor. */
  'racha-de-semanas': {
    texto: 'Un descanso por enfermedad, dolor o viaje no rompe la racha.',
    origen: 'provisional',
    huecos: [],
  },
} as const satisfies Record<string, TextoDeSeguridad>;

export type IdDeTexto = keyof typeof TEXTOS_DE_SEGURIDAD;

/**
 * Reglas del apartado 22 que no son un texto, para quien escriba las pantallas.
 */
export const REGLAS_DE_LOS_TEXTOS: readonly string[] = [
  'Tras un afloje, el ritmo que se enseña es `ritmoPrevistoPctSemana` (el del perfil), como «lo que se espera», nunca como promesa.',
  'Los avisos de la revisión siguen a la vista aunque el usuario rechace la propuesta (P9).',
  'Rachas: se pueden ocultar desde Perfil; nada del tipo «vas a perder la racha»; ninguna celebración ligada a comer menos, a días «por debajo» ni al peso (P8).',
  'El gráfico de peso enseña también los pesajes, no solo la tendencia. La recta no se presenta como «método validado para el peso corporal».',
];

/** El texto de un aviso de la revisión. */
export function textoDeAvisoDeRevision(aviso: AvisoDeRevision): IdDeTexto {
  if (aviso.id === 'sin-margen-para-aflojar') return aviso.repetido ? 'sin-margen-para-aflojar-repetido' : 'sin-margen-para-aflojar';
  return aviso.id;
}

/** El texto de un aviso de pesaje (P7). Sin ningún pesaje en la app, el de «aún no tienes ningún pesaje». */
export function textoDeAvisoDePesaje(aviso: AvisoDePesaje, hayPesajes = true): IdDeTexto {
  if (aviso === 'falta-pesaje') return 'pesaje-semanal';
  return hayPesajes ? 'plan-de-mantener-hasta-pesarse' : 'plan-de-mantener-sin-pesajes';
}

/** El texto de una parada por IMC; `null` en las demás paradas, que ya tienen texto en el Perfil. */
export function textoDeParada(parada: MotivoSinPlan): IdDeTexto | null {
  if (parada === 'perder-con-peso-bajo') return 'parada-imc-18-5';
  if (parada === 'peso-muy-bajo') return 'parada-imc-16';
  return null;
}

/**
 * Rellena los huecos de un texto. Lanza un error si falta alguno o sobra alguno: así un texto de
 * seguridad nunca sale a medias.
 */
export function rellenarTexto(id: IdDeTexto, valores: Readonly<Record<string, string>> = {}): string {
  const { texto, huecos } = TEXTOS_DE_SEGURIDAD[id];
  const sobran = Object.keys(valores).filter((k) => !(huecos as readonly string[]).includes(k));
  if (sobran.length > 0) throw new RangeError(`Huecos que no tiene el texto ${id}: ${sobran.join(', ')}`);
  return texto.replace(/\{([^}]+)\}/g, (_, hueco: string) => {
    const valor = valores[hueco];
    if (valor === undefined) throw new RangeError(`Falta el hueco {${hueco}} del texto ${id}`);
    return valor;
  });
}
