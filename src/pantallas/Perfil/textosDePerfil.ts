/**
 * Textos de las secciones nuevas de Perfil. Los que ya están en docs/diseno/04-voz-y-expertos.md
 * o en docs/guia-atajos-salud.md se citan. Los marcados «NUEVO» son del desarrollador frontend,
 * pendientes del redactor (y del revisor científico los de salud).
 */

/* --- Expertos con IA --- */

export const IA = {
  // Nombre de la sección en el encargo.
  titulo: 'Expertos con IA',
  // NUEVO
  apoyo: 'Nuria y Tomás conversan contigo con una clave de IA tuya. Sin clave, el plan y las peticiones rápidas funcionan igual.',
  // NUEVO
  proveedor: 'Proveedor',
  // NUEVO
  clave: 'Clave de la IA',
  // NUEVO
  claveAyuda: 'Pégala tal cual. Se guarda solo en este iPhone y nunca sale en la copia de seguridad.',
  // NUEVO
  claveGuardadaRotulo: 'Clave guardada',
  // NUEVO
  guardarClave: 'Guardar clave',
  // NUEVO
  borrarClave: 'Borrar clave',
  // 04-voz-y-expertos.md, 4.5.
  claveGuardada: 'Clave guardada solo en este iPhone',
  // NUEVO
  claveBorrada: 'Clave borrada de este iPhone',
  // NUEVO
  tope: 'Tope de gasto al mes, en euros',
  // NUEVO
  topeAyuda: (maximo: string) => `Obligatorio para usar la IA. Al llegar, el chat con IA se pausa hasta el mes siguiente. Hasta ${maximo}.`,
  // NUEVO
  guardarTope: 'Guardar tope',
  // NUEVO
  topeGuardado: 'Tope guardado',
  // NUEVO
  topeNoValido: (maximo: string) => `Escribe una cifra mayor que 0 y de hasta ${maximo}. Por ejemplo, 2 o 2,50.`,
  // NUEVO
  gastoDelMes: (gastado: string, tope: string) => `Este mes llevas ${gastado} de ${tope}.`,
  // NUEVO
  gastoSinTope: (gastado: string) => `Este mes llevas ${gastado}. Falta fijar el tope.`,
  // NUEVO
  reinicio: (fecha: string) => `El contador vuelve a cero el ${fecha}.`,
  // NUEVO
  geminiGratuito: 'Uso el nivel gratuito de Gemini',
  // NUEVO: resume el hallazgo 1 del apartado 10 de docs/ia.md. Pendiente de la decisión del propietario.
  geminiGratuitoAyuda:
    'Márcalo solo si tu cuenta de Google no tiene la facturación activada: así la app no cuenta gasto. Ojo: en el nivel gratuito, Google puede usar lo que envías para mejorar sus productos, y sus condiciones en Europa piden servicios de pago para las apps.',
  // NUEVO: medida del hallazgo 2 de docs/ia.md.
  recomendacion:
    'Usa una clave solo para Tándem y pon también un límite de gasto en la cuenta del proveedor: es una segunda barrera además del tope de aquí. Si pierdes el iPhone, borra la clave desde la web del proveedor.',
  // NUEVO
  guiaTitulo: 'Cómo conseguir la clave',
  // NUEVO
  noSeCargo: 'No se han podido abrir los ajustes de IA. Cierra la app y vuelve a abrirla.',
};

/** Pasos del apartado 14 de docs/ia.md, en corto. */
export const PASOS_DE_CLAVE = {
  claude: [
    'Entra en platform.claude.com con el navegador y crea una cuenta.',
    'En Facturación, añade saldo.',
    'Ahí mismo, fija un límite de gasto mensual bajo.',
    'En Claves de API, crea una clave solo para Tándem y cópiala.',
    'Vuelve aquí, elige Claude, pega la clave y fija el tope.',
  ],
  gemini: [
    'Entra en aistudio.google.com/apikey con tu cuenta de Google.',
    'Crea una clave y cópiala.',
    'Vuelve aquí, elige Gemini, pega la clave y fija el tope.',
    'Marca «nivel gratuito» solo si tu cuenta no tiene facturación. Lee antes la nota de ese interruptor.',
  ],
} as const;

/* --- Apple Health --- */

export const SALUD = {
  // Nombre de la sección en el encargo.
  titulo: 'Apple Health',
  // NUEVO
  apoyo: 'Tándem lee y escribe en Salud a través de dos atajos que montas una vez. Sin ellos, todo funciona con el registro a mano.',
  // docs/guia-atajos-salud.md, apartados 1.8, 2.9 y 3.1.
  pegar: 'Pegar desde Salud',
  enviar: 'Enviar a Salud',
  importar: 'Importar archivo de Salud',
  // NUEVO
  verGuia: 'Guía para montar los atajos',
  // 04-voz-y-expertos.md, 4.5.
  actualizados: 'Datos de Salud actualizados',
  // NUEVO
  resumen: (dias: number, nuevos: number) =>
    dias === 0 ? 'No había datos nuevos.' : `${dias} ${dias === 1 ? 'día leído' : 'días leídos'}, ${nuevos} ${nuevos === 1 ? 'nuevo' : 'nuevos'}.`,
  // NUEVO
  sinNada: 'El atajo no ha dejado nada que leer. Ejecútalo otra vez y vuelve a Tándem.',
  // NUEVO
  denegado: 'Para leerlo, toca el globito «Pegar» que enseña el iPhone.',
  // NUEVO
  noReconocido: 'Eso no parece lo que copia el atajo «Tandem leer Salud». Revisa el atajo con la guía. No se ha cambiado nada.',
  // NUEVO
  versionNueva: 'El atajo es de una versión más nueva. Actualiza la app. No se ha cambiado nada.',
  // NUEVO
  demasiadoLargo: 'Hay demasiados datos de una vez. Ajusta el atajo para leer menos días. No se ha cambiado nada.',
  // NUEVO
  noDisponible: 'Este navegador no deja leer lo copiado. Usa «Importar archivo de Salud».',
  // NUEVO
  noSeGuardo: 'No se ha podido guardar lo leído. Inténtalo de nuevo.',
  // NUEVO
  enviarApoyo: (peso: string) => `Se envía tu peso del perfil (${peso}). El atajo «Tandem guardar en Salud» lo apunta en Salud.`,
  // NUEVO
  enviado: 'Enviado al atajo',
  // NUEVO
  copiadoParaSalud: 'Copiado. Abre Atajos y ejecuta «Tandem guardar en Salud».',
  // NUEVO
  noEnviado: 'No se ha podido enviar. Prueba otra vez o usa la guía.',
  // NUEVO
  descartadas: (n: number) => `${n} ${n === 1 ? 'línea no se ha entendido' : 'líneas no se han entendido'} y se ${n === 1 ? 'ha' : 'han'} dejado fuera.`,
};

/* --- Copia de seguridad (ampliación) --- */

export const COPIA = {
  // NUEVO
  conFotos: 'Incluir las fotos de progreso',
  // NUEVO
  conFotosAyuda: 'La copia ocupa mucho más y tarda más en guardarse.',
  // NUEVO
  restaurarDetalle:
    'Se sustituyen tu perfil, tus planes, tus registros, lo leído de Salud y las conversaciones con Nuria y Tomás. Si la copia lleva fotos, también las fotos. Las claves de IA no viajan en las copias: se quedan las de este iPhone.',
};

/* --- Borrar --- */

export const BORRAR = {
  // NUEVO
  titulo: 'Borrar datos',
  // NUEVO
  apoyo: 'Antes de borrar, guarda una copia: lo borrado no se puede recuperar sin ella.',
  // NUEVO
  fotos: 'Borrar las fotos',
  // NUEVO
  fotosTitulo: '¿Borrar todas las fotos de progreso?',
  // NUEVO
  fotosTexto: 'Se borran de este iPhone. Lo demás no cambia. Sin una copia con fotos no se pueden recuperar.',
  // NUEVO
  fotosBorradas: (n: number) => (n === 0 ? 'No había fotos que borrar' : `${n} ${n === 1 ? 'foto borrada' : 'fotos borradas'}`),
  // 04-voz-y-expertos.md, 4.4.
  todoBoton: 'Borrar todos los datos',
  todoTitulo: '¿Borrar todos los datos?',
  todoTexto: 'Se borran el perfil, los planes, los registros y las conversaciones de este iPhone. Sin una copia de seguridad no se pueden recuperar.',
  // NUEVO: lo que añade la capa de datos (src/datos/borrado.ts).
  todoDetalle: 'También se borran las fotos, lo leído de Salud y las claves de IA. La app vuelve a empezar desde la bienvenida.',
  exportarAntes: 'Exportar copia antes',
  borrarTodo: 'Borrar todo',
  borrar: 'Borrar',
  cancelar: 'Cancelar',
  // NUEVO
  noSeBorro: 'No se ha podido borrar. No se ha cambiado nada.',
};

/* --- Apariencia y sonido --- */

export const APARIENCIA = {
  // 01-identidad-y-flujos.md, 6.6.
  titulo: 'Apariencia y sonido',
  // NUEVO
  tema: 'Tema',
  // CLAUDE.md: oscuro por defecto; claro y automático como opciones.
  oscuro: 'Oscuro',
  claro: 'Claro',
  auto: 'Automático',
  // NUEVO
  autoAyuda: 'Automático sigue al iPhone.',
  // NUEVO
  sonido: 'Sonidos',
  // NUEVO
  sonidoAyuda: 'Avisos breves al terminar el descanso y al cerrar el día. Sin vibración.',
};

/* --- Aviso de salud --- */

export const AVISO = {
  // 04-voz-y-expertos.md, 6 («Puedes volver a leerlo en Perfil > Aviso de salud»).
  titulo: 'Aviso de salud',
  // NUEVO
  apoyo: 'Qué hace la app y qué no, y cuándo acudir a un profesional.',
  cerrar: 'Entendido',
};
