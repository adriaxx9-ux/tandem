/**
 * Textos de la pantalla Expertos. Los que ya están en docs/diseno/04-voz-y-expertos.md se citan
 * con su apartado. Los marcados «NUEVO» son del desarrollador frontend y están pendientes del
 * redactor (y del revisor científico los de salud). Los textos de las respuestas preparadas,
 * avisos de gasto y avisos de seguridad no están aquí: los da la capa de IA (src/ia/).
 */
import type { Experto } from '../../ia';

export const NOMBRE: Readonly<Record<Experto, string>> = { nuria: 'Nuria', tomas: 'Tomás' };

/** Nombre del avatar en src/ui (AvatarExperto). */
export const AVATAR: Readonly<Record<Experto, 'nutricionista' | 'entrenador'>> = { nuria: 'nutricionista', tomas: 'entrenador' };

/** 04-voz-y-expertos.md, 4.3. */
export const VACIO: Readonly<Record<Experto, { titulo: string; texto: string }>> = {
  nuria: { titulo: 'Soy Nuria, tu nutricionista', texto: 'Pregúntame lo que quieras sobre tu dieta o empieza por una de estas.' },
  tomas: { titulo: 'Soy Tomás. Me ocupo de tus entrenos', texto: 'Dime qué necesitas o elige una de estas.' },
};

/**
 * NUEVO (pendiente del redactor; QA, 12 de diciembre): sin chat libre (sin clave, sin conexión o sin cupo)
 * no hay caja de texto, así que la bienvenida no invita a preguntar «lo que quieras».
 */
export const VACIO_SIN_IA: Readonly<Record<Experto, string>> = {
  nuria: 'Empieza por una de estas.',
  tomas: 'Elige una de estas.',
};

/** 04-voz-y-expertos.md, 4.3 (sin clave). */
export const SIN_CLAVE = {
  titulo: 'Falta la clave de IA',
  texto: 'Sin ella, el plan y las peticiones rápidas funcionan igual. Con ella, puedes conversar con Nuria y Tomás.',
  boton: 'Añadir clave',
};

/** 04-voz-y-expertos.md, 4.1 y 4.2. */
export const BOTONES = {
  preguntarA: (experto: Experto) => `Preguntar a ${NOMBRE[experto]}`,
  enviar: 'Enviar',
  consultaAvanzada: 'Consulta avanzada',
  copiarResumen: 'Copiar resumen',
  pegarPlan: 'Pegar plan',
  ahoraNo: 'Ahora no',
  cancelar: 'Cancelar',
  borrar: 'Borrar',
  entendido: 'Entendido',
  // 01-identidad-y-flujos.md, 6.5.
  aplicar: 'Aplicar',
  // 04-voz-y-expertos.md, 3.7 (botón de «Otra pregunta»).
  guardarPregunta: 'Guardar pregunta',
  // NUEVO
  borrarConversacion: 'Borrar conversación',
  // NUEVO
  enviarConsulta: 'Enviar consulta',
  // NUEVO
  comprobarPlan: 'Comprobar plan',
  // NUEVO
  prepararResumen: 'Preparar resumen',
};

/** 04-voz-y-expertos.md, 4.2. */
export const AYUDA_CONSULTA_AVANZADA =
  'Prepara un resumen de tus datos y tu pregunta. Lo copias, lo pegas en la app de Claude y después pegas aquí su respuesta. El motor la comprueba antes de aplicar nada. Revisa el resumen antes de copiarlo: incluye datos de tu perfil.';

/** 04-voz-y-expertos.md, 4.5. */
export const RESUMEN_COPIADO = 'Resumen copiado';

/** 04-voz-y-expertos.md, 4.4. */
export const BORRAR_CONVERSACION = {
  titulo: '¿Borrar esta conversación?',
  texto: (experto: Experto) => `${NOMBRE[experto]} olvidará lo que le has contado aquí. Tu perfil y tus planes no cambian.`,
};

/** 04-voz-y-expertos.md, 3.7. */
export const ETIQUETA_PREPARADA = 'Respuesta preparada';

/** 01-identidad-y-flujos.md, 6.5. */
export const SELLO_COMPROBADO = 'Comprobado';

export const TEXTOS = {
  // NUEVO
  titulo: 'Expertos',
  // NUEVO
  selector: 'Experto',
  // NUEVO
  campo: (experto: Experto) => `Escribe a ${NOMBRE[experto]}`,
  // NUEVO
  peticiones: 'Peticiones rápidas',
  // NUEVO
  cargando: 'Preparando la conversación',
  // NUEVO
  escribiendo: (experto: Experto) => `${NOMBRE[experto]} está escribiendo`,
  // NUEVO
  gasto: (gastado: string, tope: string) => `${gastado} de ${tope}`,
  // NUEVO
  gastoAccesible: (gastado: string, tope: string) => `Gasto de IA este mes: ${gastado} de ${tope}`,
  // NUEVO
  cambiaA: (experto: Experto) => `Esto es más de ${NOMBRE[experto]}.`,
  // NUEVO
  noSeGuardo: 'No se ha podido guardar en este iPhone. Inténtalo de nuevo.',
  // NUEVO
  noSeCargo: 'No se ha podido abrir la conversación. Cierra la app y vuelve a abrirla.',
  // NUEVO
  preguntaGuardada: (experto: Experto) =>
    experto === 'nuria' ? 'Pregunta guardada. Te contesto en cuanto vuelva la IA.' : 'Guardada. Te respondo cuando vuelva la IA.',
  // NUEVO
  pegaAqui: 'Pega aquí la respuesta de Claude',
  // NUEVO
  tuPregunta: 'Tu pregunta',
  // NUEVO
  sinPropuestasEnElPlan: 'El plan pegado no trae ningún cambio que aplicar. No se ha cambiado nada.',
  // NUEVO
  planPegado: (experto: Experto) =>
    experto === 'nuria'
      ? 'He pasado por el motor el plan que has pegado. Esto es lo que se puede aplicar; decide tú cada cambio.'
      : 'Plan pegado y comprobado con el motor. Aquí tienes lo que vale. Tú decides qué aplicar.',
  // NUEVO
  pegaAMano: 'No se ha podido leer lo copiado. Mantén pulsado el campo de abajo y elige «Pegar».',
  // NUEVO
  noCopiado: 'No se ha podido copiar. Mantén pulsado el texto para copiarlo a mano.',
};

/** Tarjeta de propuesta (01-identidad-y-flujos.md, 6.5). */
export const PROPUESTA = {
  // NUEVO
  etiqueta: 'Propuesta de cambio',
  // NUEVO
  corregida: 'Ajustada por la app',
  // NUEVO
  rechazada: 'No se puede aplicar',
  // NUEVO
  aplicada: 'Aplicado',
  // NUEVO
  descartada: 'Descartada',
  // NUEVO
  noAquiTodavia: 'Este cambio aún no se puede aplicar desde aquí. Hazlo desde Entreno.',
  // NUEVO
  noAquiPlan: 'Para cambiar el objetivo con otro ritmo, repite el cuestionario en Perfil. No se ha cambiado nada.',
  // NUEVO
  aplicadaPerfil: 'Objetivo cambiado. El plan se ha calculado otra vez.',
};

/**
 * Franja de seguridad fija de la pantalla: siempre visible, nunca se cierra y nunca en texto
 * terciario (01-identidad-y-flujos.md, A10; CLAUDE.md, regla 9).
 * NUEVO: pendiente del redactor y del revisor científico.
 */
export const FRANJA_DE_SEGURIDAD =
  'Nuria y Tomás no sustituyen a tu médico ni a un dietista-nutricionista colegiado. Urgencias: 112. Si piensas en hacerte daño o en quitarte la vida, llama al 024: gratis, confidencial y a cualquier hora.';

/**
 * Respuestas que no tienen plantilla en src/ia/expertos/preparadas.ts porque les faltan datos
 * que aún no da el motor. NUEVO, con la voz de cada experto: pendiente del redactor y del revisor.
 */
export const RESPALDO_PREPARADO: Readonly<Record<string, string>> = {
  // «Me encuentro mal», Nuria, cuando el motor no da cifra de mantenimiento (requiere profesional).
  'me-encuentro-mal:nuria':
    'Ahora toca recuperarse, no recortar. Come lo que te entre y bebe agua a menudo. Si tienes fiebre alta, llevas varios días igual o estás tomando medicación, habla con tu médico antes de volver al plan.',
  // «Me duele algo», molestia, cuando aún no se sabe qué ejercicio cambiar.
  'me-duele:molestia':
    'Si te molesta al moverte, en Entreno puedes cambiar ese ejercicio por otro que no cargue la zona. Si la semana que viene sigue ahí, que te lo miren.',
};
