/**
 * Lo que dicen los expertos y la interfaz cuando no hay IA (sin conexión, sin clave o con
 * el tope alcanzado), y los textos de error de la capa de IA.
 *
 * Los textos son los del redactor (docs/diseno/04-voz-y-expertos.md, apartados 4.4, 5 y 7),
 * copiados tal cual. Los que no estaban en la guía están marcados como PROPIO y quedan
 * pendientes de que el redactor los valide (docs/ia.md). Las cifras de los huecos las pone
 * quien llama, ya calculadas por el motor y con su formato.
 */
import type { TipoDeError } from '../errores';
import type { EstadoDeGasto } from '../gasto';
import type { MotivoSinIA } from '../servicio';
import { diaYMes, euros, huecosDe, rellenar } from '../texto';
import type { Experto, Proveedor } from '../tipos';

export const NOMBRE_DE_PROVEEDOR: Readonly<Record<Proveedor, string>> = { claude: 'Claude', gemini: 'Gemini' };

/* --- Aviso de la interfaz sobre el chat --- */

/** Aviso que la interfaz pone sobre el chat cuando no se puede usar la IA. */
export function avisoSinIA(motivo: MotivoSinIA, gasto: EstadoDeGasto): string {
  switch (motivo) {
    case 'sin-conexion':
      return 'Sin conexión. Nuria y Tomás responden con las peticiones rápidas.';
    case 'tope-alcanzado':
      return `Tope de IA alcanzado. El chat libre vuelve el ${diaYMes(gasto.fechaDeReinicio)}.`;
    case 'sin-clave':
      return 'Sin clave de IA. Funcionan las peticiones rápidas.';
    case 'sin-tope':
      // PROPIO.
      return 'Falta fijar el tope de gasto de IA. Funcionan las peticiones rápidas.';
    case 'no-cabe':
      // PROPIO.
      return `Esta consulta no cabe en lo que queda de tope. El chat libre vuelve el ${diaYMes(gasto.fechaDeReinicio)}.`;
  }
}

/** Primer mensaje del experto cuando se entra al chat sin IA. */
export const PRIMER_MENSAJE_SIN_IA: Readonly<Record<Experto, string>> = {
  nuria: 'Ahora no puedo conversar con libertad, pero tus cifras las tengo todas. Elige una de estas y te respondo al momento.',
  tomas: 'Sin IA por ahora. Para lo importante no hace falta: el plan está entero. ¿Qué necesitas?',
};

/* --- Peticiones rápidas --- */

export interface PeticionRapida {
  id: string;
  /** De quién es. Las comunes las contesta el experto con el que se esté hablando. */
  experto: Experto | 'ambos';
  /** Lo que toca el usuario. */
  titulo: string;
  /** Plantillas por variante. `principal` es la respuesta normal. */
  respuestas: Readonly<Record<string, string>>;
  /** Botones que acompañan a una variante. */
  botones?: Readonly<Record<string, readonly string[]>>;
  /** Variantes que hablan de salud: la interfaz pone debajo el aviso del 112. */
  conAvisoDeSalud?: readonly string[];
}

export const PETICIONES_RAPIDAS: readonly PeticionRapida[] = [
  {
    id: 'que-me-queda',
    experto: 'nuria',
    titulo: '¿Qué me queda por comer hoy?',
    respuestas: {
      principal:
        'Te quedan {comidas_restantes} comidas: {lista_comidas_restantes}. En total, {kcal_restantes} kcal y {proteina_restante_g} g de proteína para cerrar el día.',
      nada: 'Hoy ya está todo. Has cerrado en {kcal_consumidas} kcal de {kcal_objetivo}.',
    },
  },
  {
    id: 'proteina',
    experto: 'nuria',
    titulo: '¿Cómo voy de proteína?',
    respuestas: {
      principal: 'Llevas {proteina_consumida_g} g de {proteina_g} g. Te faltan {proteina_restante_g} g, y con {comida_siguiente} sumas {proteina_comida_g} g.',
    },
  },
  {
    id: 'comido-fuera',
    experto: 'nuria',
    titulo: 'He comido fuera',
    respuestas: {
      principal: 'Apuntado, sin drama. Elige lo que más se parezca a lo que has tomado: {lista_platos_fuera}.',
      elegido: 'Unas {kcal_comida_fuera} kcal, aproximado. Te quedan {kcal_restantes} kcal para hoy. Cena ajustada: {plato_siguiente}. Mañana, plan normal.',
    },
  },
  {
    id: 'cambiar-comida',
    experto: 'nuria',
    titulo: 'Cámbiame esta comida',
    respuestas: {
      principal:
        'En vez de {plato_actual}, cualquiera de estas encaja: {lista_platos_alternativos}. Todas rondan las {kcal_comida} kcal y los {proteina_comida_g} g de proteína. Elige una y actualizo la lista de la compra.',
    },
  },
  {
    id: 'hambre',
    experto: 'nuria',
    titulo: 'Tengo hambre',
    respuestas: {
      principal: 'Pasa, y no es un fallo tuyo. Te quedan {kcal_restantes} kcal hoy. Esto encaja sin mover el plan: {lista_tentempies}.',
      repetido:
        'Ya van {dias_con_hambre} días con hambre. No se trata de aguantar: lo anoto para revisar el plan en cuanto vuelva la IA, o puedes subir una comida ahora desde Dieta.',
    },
  },
  {
    id: 'agua',
    experto: 'nuria',
    titulo: '¿Cuánta agua me falta?',
    respuestas: {
      principal: 'Llevas {agua_registrada_l} L de {agua_objetivo_l} L. Te faltan {agua_restante_l} L, unos {vasos_restantes} vasos.',
    },
  },
  {
    id: 'sin-tiempo-de-cocinar',
    experto: 'nuria',
    titulo: 'No tengo tiempo de cocinar',
    respuestas: {
      principal:
        'Entonces no cocinamos. Con lo que ya tienes en la lista de la compra, esto sale en menos de {tiempo_cocina_min} min: {lista_platos_rapidos}. Mismas cifras que el plato previsto.',
    },
  },
  {
    id: 'compra',
    experto: 'nuria',
    titulo: '¿Qué compro esta semana?',
    respuestas: {
      principal:
        'La lista de esta semana tiene {compra_num_articulos} artículos. Lo principal: {lista_compra_principales}. La tienes completa y ordenada por pasillos en Dieta > Lista de la compra.',
    },
  },
  {
    id: 'dieta-de-la-semana',
    experto: 'nuria',
    titulo: '¿Cómo llevo la dieta esta semana?',
    respuestas: {
      principal:
        'Has seguido el plan {dias_cumplidos_dieta} de {dias_transcurridos_semana} días. Media: {kcal_media_semana} kcal al día, con un objetivo de {kcal_objetivo}. Proteína media: {proteina_media_g} g de {proteina_g} g.',
    },
  },
  {
    id: 'que-toca',
    experto: 'tomas',
    titulo: '¿Qué toca hoy?',
    respuestas: {
      principal:
        '{sesion_nombre}: {sesion_num_ejercicios} ejercicios, unos {sesion_duracion_min} min. Empiezas con {ejercicio}: {series} × {repeticiones} con {carga_sugerida_kg} kg.',
      descanso: 'Hoy, descanso. Próxima sesión: {proxima_sesion_dia}, {proxima_sesion_nombre}.',
    },
  },
  {
    id: 'poco-tiempo',
    experto: 'tomas',
    titulo: 'Tengo poco tiempo',
    respuestas: {
      principal: 'Dime cuánto tienes y recorto: {opciones_tiempo}.',
      elegido:
        'Versión de {tiempo_disponible_min} min: {lista_ejercicios_reducida}. He dejado lo que más cuenta. Lo que quito hoy no hay que recuperarlo otro día.',
    },
  },
  {
    id: 'viaje',
    experto: 'tomas',
    titulo: 'Estoy de viaje o sin material',
    respuestas: {
      principal:
        'Modo reducido activado hasta que me digas. Sesiones de {sesion_corta_min} min solo con tu cuerpo: {lista_ejercicios_sin_material}. Estos días el objetivo es mantener.',
    },
  },
  {
    id: 'cambiar-ejercicio',
    experto: 'tomas',
    titulo: 'Cámbiame este ejercicio',
    respuestas: {
      principal:
        'En vez de {ejercicio}, haz {ejercicio_alternativo}. Trabaja {musculos_principales} y solo necesita {material_necesario}. Mismas series y repeticiones. Carga de partida: {carga_sugerida_kg} kg.',
    },
  },
  {
    id: 'carga',
    experto: 'tomas',
    titulo: '¿Qué carga pongo?',
    respuestas: {
      principal:
        'En {ejercicio}, {carga_sugerida_kg} kg. La última vez hiciste {series} × {repeticiones} con {peso_anterior_kg} kg. Si hoy la última serie se hace muy cuesta arriba, quédate en {peso_anterior_kg} kg y está bien igual.',
    },
  },
  {
    id: 'no-puedo-entrenar',
    experto: 'tomas',
    titulo: 'Hoy no puedo entrenar',
    respuestas: {
      principal: 'Sin problema. Muevo {sesion_nombre} al {dia_propuesto}. La semana queda así: {resumen_semana}. Si tampoco te va, elige tú el día.',
    },
    botones: { principal: ['Aceptar', 'Elegir día'] },
  },
  {
    id: 'dormido-mal',
    experto: 'tomas',
    titulo: 'He dormido mal',
    respuestas: {
      principal:
        'Has dormido {sueno_duracion}. Hoy bajo la carga un {carga_ajuste_pct} %: mismos ejercicios, más margen. Si te notas peor de lo que dicen los números, cámbialo por un paseo y lo doy por bueno.',
    },
  },
  {
    id: 'me-duele',
    experto: 'tomas',
    titulo: 'Me duele algo',
    respuestas: {
      principal: '¿Cómo es?',
      agujetas: 'Normales, sobre todo con ejercicios nuevos. Si te mueves bien, puedes entrenar. Suelen irse solas en unos días.',
      molestia: 'Hoy quito {ejercicio} y pongo {ejercicio_alternativo}, que no carga esa zona. Si la semana que viene sigue ahí, que te lo miren.',
      'dolor-fuerte':
        'Para. Eso no se entrena encima. Que te lo vea un médico o un fisioterapeuta. Dejo fuera del plan los ejercicios de esa zona hasta que sepas qué es.',
    },
    botones: { principal: ['Agujetas', 'Molestia al moverme', 'Dolor fuerte o que no se va'] },
    conAvisoDeSalud: ['dolor-fuerte'],
  },
  {
    id: 'como-voy',
    experto: 'tomas',
    titulo: '¿Cómo voy esta semana?',
    respuestas: {
      principal:
        '{sesiones_hechas} de {sesiones_previstas} sesiones hechas. Racha: {racha_dias} días. Peso de tendencia: {peso_tendencia_kg} kg ({cambio_peso_semana_kg} kg esta semana).',
    },
  },
  {
    id: 'me-encuentro-mal',
    experto: 'ambos',
    titulo: 'Me encuentro mal',
    respuestas: {
      tomas: 'Entonces hoy no se entrena. Pongo la semana en pausa y el plan te espera donde lo dejaste.',
      nuria:
        'Paso la dieta a mantenimiento, {kcal_mantenimiento} kcal, sin recortes: ahora toca recuperarse. Come lo que te entre y bebe. Si tienes fiebre alta, llevas varios días igual o estás tomando medicación, habla con tu médico antes de volver al plan.',
    },
    conAvisoDeSalud: ['tomas', 'nuria'],
  },
  {
    id: 'medicacion-o-diagnostico',
    experto: 'ambos',
    titulo: 'Tomo medicación o tengo un diagnóstico',
    respuestas: {
      principal:
        'Eso cambia las reglas, y no me corresponde a mí decidir cómo. Coméntalo con tu médico o con un dietista-nutricionista colegiado. Mientras tanto mantengo el plan sin recortes ni cambios bruscos. Cuando tengas sus indicaciones, apúntalas en Perfil y lo adapto.',
    },
    conAvisoDeSalud: ['principal'],
  },
  {
    id: 'pregunta-libre',
    experto: 'ambos',
    titulo: 'Otra pregunta',
    respuestas: {
      principal:
        'Para eso necesito la IA, y ahora no la tengo. Dos salidas: guardo tu pregunta y te contesto cuando vuelva, o preparo una consulta avanzada con tus datos para que la pegues en la app de Claude.',
    },
    botones: { principal: ['Guardar pregunta', 'Consulta avanzada'] },
  },
];

/** Las peticiones rápidas que ofrece un experto: las suyas y las comunes. */
export function peticionesDe(experto: Experto): PeticionRapida[] {
  return PETICIONES_RAPIDAS.filter((p) => p.experto === experto || p.experto === 'ambos');
}

export type RespuestaPreparada =
  | { ok: true; texto: string; botones: readonly string[]; conAvisoDeSalud: boolean }
  /** Falta algún dato: la pantalla no enseña la respuesta (nunca un texto con huecos). */
  | { ok: false; motivo: 'peticion-desconocida' | 'variante-desconocida' }
  | { ok: false; motivo: 'faltan-datos'; faltan: string[] };

/**
 * Respuesta preparada a una petición rápida. `huecos`: las cifras y textos que pide la
 * plantilla, ya calculados por el motor y con formato.
 */
export function responderSinIA(id: string, variante: string, huecos: Readonly<Record<string, string>> = {}): RespuestaPreparada {
  const peticion = PETICIONES_RAPIDAS.find((p) => p.id === id);
  if (peticion === undefined) return { ok: false, motivo: 'peticion-desconocida' };
  const plantilla = peticion.respuestas[variante];
  if (plantilla === undefined) return { ok: false, motivo: 'variante-desconocida' };
  const texto = rellenar(plantilla, huecos);
  if (texto === undefined) {
    return { ok: false, motivo: 'faltan-datos', faltan: huecosDe(plantilla).filter((h) => (huecos[h] ?? '').trim() === '') };
  }
  return {
    ok: true,
    texto,
    botones: peticion.botones?.[variante] ?? [],
    conAvisoDeSalud: peticion.conAvisoDeSalud?.includes(variante) ?? false,
  };
}

/* --- Errores y avisos de gasto --- */

export interface TextoDeAviso {
  titulo: string;
  texto: string;
}

export const TEXTO_SIN_CONEXION: TextoDeAviso = {
  titulo: 'Sin conexión',
  texto: 'El plan, los registros y el modo sesión funcionan igual. El chat con IA y el escáner vuelven cuando haya red.',
};
export const TEXTO_DE_PROPUESTA_NO_APLICADA: TextoDeAviso = {
  titulo: 'Propuesta no aplicada',
  texto: 'Lo que proponía la IA no cuadra con las cifras del motor, así que no se ha aplicado nada. Pídelo de otra forma o usa una petición rápida.',
};
export const TEXTO_DE_PLAN_ILEGIBLE: TextoDeAviso = {
  titulo: 'Ese plan no se puede leer',
  texto: 'Cópialo entero desde la respuesta de Claude, de principio a fin, y pégalo otra vez. No se ha cambiado nada.',
};
export const TEXTO_DE_FOTO_NO_RECONOCIDA = 'No distingo bien el plato. Prueba con más luz y desde arriba, o regístralo a mano.';
export const TEXTO_ANTES_DE_LA_FOTO = 'La foto se envía a la IA y cuenta para tu tope de gasto. El resultado es una estimación.';
export const TEXTO_BAJO_LA_FOTO =
  'Estimado a partir de la foto. La IA reconoce el plato, pero no ve el aceite, las salsas ni el tamaño real de la ración. Ajusta las cantidades si lo ves raro.';

/** Texto bajo el campo de la clave cuando su formato no es plausible. */
export function textoDeClaveMalEscrita(proveedor: Proveedor): string {
  return `Esta clave no parece de ${NOMBRE_DE_PROVEEDOR[proveedor]}. Cópiala entera y sin espacios.`;
}

/** Aviso de gasto que toca enseñar, si toca alguno. */
export function textoDeGasto(gasto: EstadoDeGasto): TextoDeAviso | undefined {
  if (gasto.topeEur === undefined) return undefined;
  const reinicio = diaYMes(gasto.fechaDeReinicio);
  if (gasto.aviso === 'cerca') {
    return {
      titulo: `Llevas ${euros(gasto.gastadoEur)} de ${euros(gasto.topeEur)}`,
      texto: `Al llegar al tope, el chat con IA se pausa hasta el ${reinicio}. Lo demás sigue igual.`,
    };
  }
  if (gasto.aviso === 'alcanzado') {
    return {
      titulo: 'Has llegado al tope de IA del mes',
      texto: `Has gastado los ${euros(gasto.topeEur)} que fijaste. El chat con IA y la foto del plato vuelven el ${reinicio}. Hasta entonces, Nuria y Tomás responden con las peticiones rápidas.`,
    };
  }
  return undefined;
}

/**
 * Título y texto de un error de la IA. Nunca incluye el detalle técnico ni nada que venga
 * del proveedor: solo textos fijos. `cancelada` no tiene texto (la canceló el usuario).
 */
export function textoDeError(tipo: TipoDeError, proveedor: Proveedor | undefined, codigo?: string): TextoDeAviso | undefined {
  const nombre = proveedor !== undefined ? NOMBRE_DE_PROVEEDOR[proveedor] : 'El proveedor de IA';
  switch (tipo) {
    case 'cancelada':
      return undefined;
    case 'sin-conexion':
      return TEXTO_SIN_CONEXION;
    case 'clave-no-valida':
      if (codigo === 'navegador-bloqueado') {
        // PROPIO.
        return { titulo: `${nombre} no admite esta conexión`, texto: `La clave está bien, pero la configuración de esa cuenta de ${nombre} no deja usarla desde una app como esta. Prueba con una clave de otra cuenta o cambia de proveedor en Perfil.` };
      }
      return { titulo: 'La clave de IA no funciona', texto: `${nombre} la ha rechazado. Puede estar mal copiada, caducada o sin saldo.` };
    case 'limite':
      if (codigo === 'tope-del-proveedor' || codigo === 'cuota-diaria') {
        // PROPIO.
        return { titulo: `${nombre} ha llegado a su límite`, texto: `Tu cuenta de ${nombre} no admite más consultas por ahora. Prueba más tarde o usa una petición rápida.` };
      }
      return { titulo: 'La IA no contesta ahora', texto: 'No es cosa tuya ni de tu conexión. Prueba en unos minutos o usa una petición rápida.' };
    case 'rechazada':
      // PROPIO.
      return { titulo: 'La IA no ha respondido a eso', texto: 'Pídelo de otra forma o usa una petición rápida.' };
    case 'servicio':
    case 'respuesta-ilegible':
      return { titulo: 'La IA no contesta ahora', texto: 'No es cosa tuya ni de tu conexión. Prueba en unos minutos o usa una petición rápida.' };
    case 'peticion-no-valida':
      return { titulo: 'Algo ha fallado', texto: 'No se ha perdido nada. Inténtalo de nuevo.' };
  }
}
