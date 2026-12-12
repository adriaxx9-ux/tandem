/**
 * Textos de las pantallas de Entreno. Escritos por el frontend con la voz de
 * 04-voz-y-expertos.md (la interfaz, impersonal; Tomás, en primera persona): PENDIENTES de que
 * los revise el redactor (y los que hablan de salud, el revisor científico). Van juntos aquí
 * para que se puedan revisar de una vez. Las cifras que aparecen las pone siempre el motor:
 * aquí solo se les da formato.
 */
import type {
  Carga,
  Dia,
  EjercicioPlanificado,
  GrupoMuscular,
  ModalidadDeCardio,
  MotivoDeCarga,
  MotivoSinPlan,
  PatronDePrueba,
  Semaforo,
  SesionDeEntreno,
  TipoDeSesion,
  Zona,
} from '../../motor/entreno';
// La edad del modo prudente es una cifra del motor: aquí solo se escribe en la frase.
import { EDAD_MODO_PRUDENTE } from '../../motor/entreno/prescripcion';
import type { MotivoDeNivel } from '../../motor/entreno/prueba';
// Cuánto baja la sesión el chequeo: cifras del motor; aquí solo se escriben en la frase.
import { AJUSTE } from '../../motor/entreno/recuperacion';
import { formatearCifra, formatearTiempo } from '../../ui/formato';
import type { AvisosOrdenados, MotivoPrudente, PlanIncompleto, TextosSinReconocer } from './entrenoDePerfil';

export const TEXTOS = {
  revisionTitulo: 'Pendiente de revisión científica',
  revisionTexto:
    'Vista de desarrollo. Las sesiones salen de un motor que aún no ha aprobado el revisor científico. Esta pantalla no está en la versión publicada.',
  cargando: 'Preparando tu plan…',
  errorTitulo: 'Algo ha fallado',
  errorTexto: 'No se ha perdido nada. Inténtalo de nuevo.',
  reintentar: 'Reintentar',
  repetirCuestionario: 'Repetir cuestionario',
  diasDeLaSemana: 'Días de la semana',
  empezarSesion: 'Empezar sesión',
  moverDeDia: 'Mover de día',
  cambiar: 'Cambiar',
  cambiarEjercicio: 'Cambiar ejercicio',
  verTecnica: 'Ver técnica',
  duracion: 'Duración estimada',
  calentamiento: 'Calentamiento',
  ejercicios: 'Ejercicios',
  vueltaALaCalma: 'Vuelta a la calma',
  volumenTitulo: 'Series de la semana',
  volumenApoyo: 'Series previstas de cada grupo frente a su objetivo semanal.',
  descarga: 'Descarga',
  notaDescarga: 'Semana de descarga: más suave, para recuperar.',
  provisional: 'Provisional',
  cambiado: 'Cambiado',
  // TE3 del revisor: cuándo parar, visible también durante la sesión. TE5: también en los días
  // de cardio, y es el texto que debe verse durante toda la prueba de nivel cuando tenga
  // pantalla (el protocolo del motor lleva además su propio aviso en `cuandoParar`).
  cuandoParar:
    'Para enseguida si notas dolor en el pecho, mareo, falta de aire que no te deja hablar o un dolor agudo. Si no se pasa, llama al 112.',
  topesBarra: 'Con barra libre, pon los topes de seguridad del soporte o entrena con alguien que te ayude.',
  queEsElMargen: 'Margen: las repeticiones que aún podrías hacer al acabar la serie. Nunca se llega al fallo.',
  // RE14 del revisor: algunas fichas se han reescrito (marca «texto propio» en herramientas/ejercicios).
  fuente: 'Fichas de ejercicios: free-exercise-db (dominio público), traducidas al español y corregidas en algunos puntos.',
  descansoTitulo: 'Descanso',
  descansoTomas: 'Hoy no toca nada. Está en el plan, lo he puesto yo.',
  cardioRitmo: 'Ritmo moderado: puedes hablar con frases cortas, pero no cantar.',
  avisoEjercicio: 'Ejercicio cambiado',
  avisoNoCabe: 'Ese cambio no cabe en los minutos de la sesión',
  avisoNoSePuede: 'Ese cambio no se puede hacer',
  // Ficha
  fichaTitulo: 'Ficha del ejercicio',
  fichaPrincipales: 'Músculos principales',
  fichaSecundarios: 'También trabaja',
  fichaMaterial: 'Material',
  fichaComo: 'Cómo se hace',
  fichaAlternativas: 'Alternativas',
  fichaSinDemostracion: 'Todavía no hay demostración de este ejercicio.',
  fichaNoEncaja: 'No encaja con tu material o tus limitaciones',
  // Cambiar
  sinAlternativasTitulo: 'Sin alternativas',
  sinAlternativas: 'No hay otro ejercicio equivalente con tu material y tus limitaciones.',
  verMas: 'Ver más opciones',
  // Mover
  moverIntercambia: 'se intercambian',
  moverLibre: 'Libre',
  moverAqui: 'Ahora está aquí',
  // Modo sesión
  sesionSalir: 'Salir',
  sesionLista: 'Lista de ejercicios',
  serieHecha: 'Serie hecha',
  empezarEjercicios: 'Empezar ejercicios',
  saltarCalentamiento: 'Saltar calentamiento',
  calentamientoApoyo: 'Antes de cargar, unos minutos de movilidad.',
  salirTitulo: '¿Salir de la sesión?',
  // NUEVO: ya se guarda tras cada serie (sustituye a «En esta versión no se guarda nada…»).
  salirTexto: 'Lo hecho hasta ahora está guardado. Puedes seguir luego desde Entreno.',
  seguir: 'Seguir',
  volver: 'Volver al plan',
  finTitulo: 'Sesión terminada',
  pantallaTitulo: 'La pantalla puede apagarse',
  pantallaTexto: 'Este navegador no deja mantenerla encendida durante la sesión. Tócala de vez en cuando en los descansos.',
  llamada: 'Vamos',

  /*
   * NUEVO (frontend, 12 de diciembre de 2026): textos de la prueba de nivel, el plan guardado, el
   * chequeo, el modo sesión con registro y el calendario. Todos pendientes del redactor. Los
   * marcados «SALUD», además, del revisor científico.
   */
  // Plan guardado
  planSinGuardar: 'El plan de esta semana no se ha podido guardar en este iPhone. Se enseña igual y se volverá a intentar al abrir Entreno.',
  errorGuardar: 'No se ha podido guardar',
  hecha: 'Hecha',
  // Sesión a medias (01-identidad-y-flujos.md, 7.4)
  sesionAMediasTitulo: 'Tienes una sesión a medias',
  seguirSesion: 'Seguir',
  terminarAqui: 'Terminar aquí',
  sesionNoValidaTitulo: 'Hay una sesión a medias que no se puede abrir',
  sesionNoValidaTexto: 'Se guardó con otra versión de la app. Si la descartas, se pierden sus series.',
  descartar: 'Descartar',
  sesionGuardada: 'Sesión guardada',
  sesionDescartada: 'Sesión descartada',
  // Cardio
  marcarHecha: 'Marcar como hecha',
  cardioHojaTitulo: 'Cardio hecho',
  cardioHojaTexto: '¿Cuántos minutos has hecho?',
  minutos: 'Minutos',
  masMinutos: 'Un minuto más',
  menosMinutos: 'Un minuto menos',
  guardar: 'Guardar',
  cancelar: 'Cancelar',
  entendido: 'Entendido',
  cerrar: 'Cerrar',
  sesionRegistrada: 'Sesión registrada',
  // Chequeo (01-identidad-y-flujos.md, 7.5)
  chequeoTitulo: 'Chequeo de hoy',
  chequeoApoyo: 'Tres toques. Con el sueño y la energía se ajusta la sesión de hoy.',
  sueno: 'Sueño',
  energia: 'Energía',
  sensaciones: 'Sensaciones',
  energiaBaja: 'Baja',
  energiaAlta: 'Alta',
  sensacionesCargado: 'Cargado',
  sensacionesFresco: 'Fresco',
  ahoraNo: 'Ahora no',
  algunaMolestia: '¿Alguna molestia?',
  chequeo: 'Chequeo',
  corregirChequeo: 'Corregir el chequeo',
  cargaEstandar: 'Carga estándar: sin chequeo',
  ajustadaPorChequeo: 'Ajustada por el chequeo de hoy',
  porQue: 'Por qué',
  mantenerOriginal: 'Mantener la original',
  usarAjustada: 'Usar la ajustada',
  originalMantenida: 'Sesión original, sin el ajuste del chequeo',
  // Molestias (04-voz-y-expertos.md, petición 17). SALUD.
  molestiaTitulo: 'Molestia',
  molestiaComoEs: '¿Cómo es?',
  molestiaDonde: '¿Dónde?',
  molestiaAgujetas: 'Agujetas',
  molestiaMolestia: 'Molestia al moverme',
  molestiaDolor: 'Dolor fuerte o que no se va',
  // SALUD: adaptados de la petición 17 sin prometer cambios del plan que la app aún no hace.
  respuestaAgujetas: 'Normales, sobre todo con ejercicios nuevos. Si te mueves bien, puedes entrenar, sin forzar la zona que más las nota. Suelen irse solas en unos días. Si van a más o siguen ahí tras una semana, que te lo miren.',
  respuestaMolestia: 'Si un ejercicio carga esa zona, sáltalo hoy. Si la semana que viene sigue ahí, que te lo miren.',
  respuestaDolor: 'Para. Eso no se entrena encima. Que te lo vea un médico o un fisioterapeuta.',
  dolorApuntadoTitulo: 'Has apuntado dolor',
  dolorApuntadoTexto: 'Con dolor fuerte o que no se va, no se entrena encima: que te lo vea un médico o un fisioterapeuta. Salta los ejercicios que carguen esa zona.',
  molestiaApuntada: 'Molestia apuntada',
  // Modo sesión con registro (01-identidad-y-flujos.md, 7.4)
  carga: 'Carga',
  repeticiones: 'Repeticiones',
  segundos: 'Segundos',
  cargaPorElegir: 'Elige la carga',
  subirCarga: 'Subir carga',
  bajarCarga: 'Bajar carga',
  masRepeticiones: 'Una repetición más',
  menosRepeticiones: 'Una repetición menos',
  masSegundos: 'Más segundos',
  menosSegundos: 'Menos segundos',
  tengoMolestia: 'Tengo una molestia',
  saltarEjercicio: 'Saltar ejercicio',
  margenPregunta: '¿Cuántas más habrías podido hacer?',
  margenNinguna: 'Ninguna',
  margenUnaODos: '1 o 2',
  margenTresOMas: '3 o más',
  terminarSesion: 'Terminar sesión',
  mantenPulsado: 'Mantén pulsado un segundo',
  salirSinTerminar: 'Salir sin terminar',
  descartarSesion: 'Descartar sesión',
  descartarTitulo: '¿Descartar esta sesión?',
  descartarTexto: 'Se perderán las series apuntadas.',
  serieExtra: 'Serie extra',
  saltado: 'Saltado',
  serieSinGuardar: 'La última serie no se ha podido guardar. Se vuelve a intentar con la siguiente.',
  comoHaIdo: '¿Cómo ha ido?',
  comoHaIdoMal: 'Muy mal',
  comoHaIdoBien: 'Muy bien',
  guardarSesion: 'Guardar sesión',
  sesionSinGuardar: 'No se ha podido guardar. La sesión sigue a medias en este iPhone: inténtalo otra vez desde Entreno.',
  sinSeries: 'No hay ninguna serie apuntada: no se guarda nada.',
  // Prueba de nivel (01-identidad-y-flujos.md, 7.2)
  pruebaTitulo: 'Prueba de nivel',
  pruebaSinHacer: 'Sin prueba de nivel, las cargas son a elegir. Con ella te propongo kilos de partida.',
  hacerPrueba: 'Hacer prueba de nivel',
  repetirPrueba: 'Repetir prueba de nivel',
  pruebaQueSeMide: 'Qué se mide',
  pruebaFuerza: 'Fuerza',
  pruebaResistencia: 'Resistencia',
  pruebaMovilidad: 'Movilidad',
  pruebaMaterial: 'Material',
  // La duración es la de 01-identidad-y-flujos.md, 7.1; no la calcula el motor.
  pruebaDuracion: 'Unos 25 min. Se puede hacer en dos días: lo que vayas haciendo queda guardado.',
  pruebaNuncaAlFallo: 'Ninguna prueba es a tope: siempre se para con repeticiones en reserva.',
  empezar: 'Empezar',
  seguirDondeLoDeje: 'Seguir donde lo dejé',
  empezarDeNuevo: 'Empezar de nuevo',
  pruebaMovilidadBien: 'Sin problema',
  pruebaMovilidadLimitada: 'Me cuesta o no llego',
  pruebaMovilidadMolestia: 'Me molesta',
  noPuedoHacerEste: 'No puedo hacer este',
  meHaMolestado: 'Me ha molestado',
  apuntar: 'Apuntar',
  siguiente: 'Siguiente',
  cronometroEmpezar: 'Empezar cronómetro',
  cronometroParar: 'Parar',
  noPuedoHacerla: 'No puedo hacerla',
  pruebaResultadoTitulo: 'Tu punto de partida',
  pruebaResultadoTomas: 'Esto es de dónde partes, no una nota. Con ello preparo las cargas de partida.',
  pruebaNivel: 'Nivel de partida',
  pruebaCardio: 'Cardio de partida',
  pruebaMaximoEstimado: 'Máximo estimado',
  aproximado: 'Aproximado',
  crearMiPlan: 'Crear mi plan',
  pruebaSalirTitulo: '¿Salir de la prueba?',
  pruebaSalirTexto: 'Lo que llevas queda guardado. Puedes seguir otro día.',
  pruebaGuardada: 'Prueba guardada. Plan actualizado',
  pruebaSinGuardar: 'No se ha podido guardar la prueba. Inténtalo otra vez.',
  pruebaNoValida: 'Con estas respuestas no se puede valorar la prueba. Revisa las cifras e inténtalo otra vez.',
  // Calendario
  anadirSemanaAlCalendario: 'Añadir la semana al calendario',
  calendarioTitulo: 'Añadir al calendario',
  calendarioTexto: 'Se crea un archivo con las sesiones de esta semana y un aviso antes de cada una. Ábrelo con Calendario.',
  calendarioHora: 'Hora de entrenar',
  calendarioAnadir: 'Añadir al calendario',
  calendarioAnadido: 'Añadido al calendario',
  calendarioDescargado: 'Calendario descargado',
  calendarioError: 'No se ha podido crear el calendario',
  calendarioSinSesiones: 'Esta semana no tiene sesiones que añadir.',
} as const;

/* --- Nombres --- */

const NOMBRE_DE_SESION: Record<TipoDeSesion, string> = {
  completo: 'Cuerpo completo',
  torso: 'Torso',
  pierna: 'Pierna',
  empuje: 'Empuje',
  tiron: 'Tirón',
  cardio: 'Cardio suave',
  descanso: 'Descanso',
};

export function nombreDeSesion(sesion: Pick<SesionDeEntreno, 'tipo' | 'variante'>): string {
  const base = NOMBRE_DE_SESION[sesion.tipo];
  return sesion.variante ? `${base} ${sesion.variante}` : base;
}

export const NOMBRE_DEL_DIA: Record<Dia, string> = {
  lun: 'lunes',
  mar: 'martes',
  mie: 'miércoles',
  jue: 'jueves',
  vie: 'viernes',
  sab: 'sábado',
  dom: 'domingo',
};

export const NOMBRE_DEL_GRUPO: Record<GrupoMuscular, string> = {
  pecho: 'Pecho',
  espalda: 'Espalda',
  hombros: 'Hombros',
  biceps: 'Bíceps',
  triceps: 'Tríceps',
  cuadriceps: 'Cuádriceps',
  isquios: 'Isquiotibiales',
  gluteos: 'Glúteos',
  gemelos: 'Gemelos',
  abdomen: 'Zona media',
  trapecios: 'Trapecios',
  lumbares: 'Zona lumbar',
  antebrazos: 'Antebrazos',
  aductores: 'Aductores',
  abductores: 'Abductores',
  cuello: 'Cuello',
};

const NOMBRE_DE_MODALIDAD: Record<ModalidadDeCardio, string> = {
  andar: 'Andar',
  correr: 'Correr',
  bicicleta: 'Bicicleta',
  nadar: 'Nadar',
  eliptica: 'Elíptica',
  remo: 'Remo',
};

export function nombreDeModalidad(modalidad: ModalidadDeCardio): string {
  return NOMBRE_DE_MODALIDAD[modalidad];
}

/** Zonas de limitaciones (limitaciones.ts), con artículo para usarlas en una frase. */
const ZONA_EN_FRASE: Readonly<Record<string, string>> = {
  rodilla: 'la rodilla',
  tobillo: 'el tobillo',
  cadera: 'la cadera',
  lumbar: 'la zona lumbar',
  hombro: 'el hombro',
  codo: 'el codo',
  muneca: 'la muñeca',
  cuello: 'el cuello',
};

/** Huecos de las plantillas (plantillas.ts), para decir qué no tiene ejercicio posible. */
const HUECO_EN_FRASE: Readonly<Record<string, string>> = {
  sentadilla: 'sentadilla',
  zancada: 'zancada',
  bisagra: 'bisagra de cadera',
  puente: 'puente de glúteos',
  'press-pecho': 'press de pecho',
  'press-inclinado': 'press inclinado',
  'press-hombro': 'press de hombro',
  jalon: 'jalón',
  remo: 'remo',
  biceps: 'bíceps',
  triceps: 'tríceps',
  'elevacion-lateral': 'elevación lateral',
  'deltoide-posterior': 'deltoide posterior',
  aperturas: 'aperturas',
  femoral: 'femoral',
  'extension-rodilla': 'extensión de rodilla',
  gemelos: 'gemelos',
  abdomen: 'zona media',
};

/* --- Formato de cifras del motor --- */

/** Carga de un ejercicio: sin decimal salvo medios y cuartos (04, 1.5). */
export function kilos(kg: number): string {
  const decimales = Number.isInteger(kg) ? 0 : Number.isInteger(kg * 2) ? 1 : 2;
  return `${formatearCifra(kg, decimales)} kg`;
}

/** «6-10» o «20-60 s». */
export function rango(e: Pick<EjercicioPlanificado, 'minimo' | 'maximo' | 'medida'>): string {
  return e.medida === 'segundos' ? `${e.minimo}-${e.maximo} s` : `${e.minimo}-${e.maximo}`;
}

/** «4 × 6-10». */
export function seriesPorRango(e: EjercicioPlanificado): string {
  return `${e.series} × ${rango(e)}`;
}

/** «1 repetición de margen» / «3 repeticiones de margen». */
export function margen(rir: number): string {
  return rir === 1 ? '1 repetición de margen' : `${rir} repeticiones de margen`;
}

/**
 * Margen que se enseña. El motor da un solo margen por serie (E4): con carga provisional, el
 * RIR del ejercicio ya es el margen con que se elige la carga; se dice «al menos».
 */
export function margenDeEjercicio(e: Pick<EjercicioPlanificado, 'rir' | 'carga'>): string {
  if (e.carga.tipo === 'por-elegir') return `al menos ${margen(e.rir)}`;
  return margen(e.rir);
}

export function descanso(segundos: number): string {
  return `Descanso ${formatearTiempo(segundos)}`;
}

export function textoDeCarga(carga: Carga): string {
  switch (carga.tipo) {
    case 'kg':
      return kilos(carga.kg);
    case 'por-elegir':
      return 'Carga a elegir';
    case 'peso-corporal':
      return 'Con tu peso';
    case 'sin-kg':
      return 'Resistencia a elegir';
  }
}

const MOTIVO_DE_CARGA: Record<MotivoDeCarga, string> = {
  'desde-prueba': 'Sale de tu prueba de nivel. Es una estimación, no una marca: si te cuesta más de lo previsto, baja.',
  subir: 'Sube lo mínimo: la última vez llegaste a lo alto del rango.',
  'confirmar-subida': 'Misma carga: llegaste a lo alto del rango. Si lo repites hoy, la próxima vez sube.',
  mantener: 'Misma carga que la última vez, con una repetición más.',
  repetir: 'Misma carga y mismas repeticiones que la última vez.',
  bajar: 'Un poco menos que la última vez, para hacer las repeticiones previstas.',
  retomar: 'Un poco menos que la última vez, para retomar tras unos días sin hacerlo.',
  'tope-de-subida': 'Misma carga: la subida mínima sería demasiado grande. Busca más repeticiones.',
  descarga: 'Más ligera: semana de descarga.',
};

/** Explicación de la carga en una frase. */
export function explicacionDeCarga(carga: Carga): string {
  switch (carga.tipo) {
    case 'kg':
      return MOTIVO_DE_CARGA[carga.motivo];
    case 'por-elegir':
      return carga.paron === true
        ? 'Hace mucho que no lo haces: empieza con poco peso, como una toma de contacto, y elige una carga con la que te quede ese margen.'
        : 'Sin prueba de nivel no hay kilos. Empieza con poco peso: la primera sesión es de toma de contacto. Elige una carga con la que te quede ese margen al acabar cada serie.';
    case 'peso-corporal':
      return 'Sin carga añadida.';
    case 'sin-kg':
      return 'Elige la banda o la resistencia con la que te quede ese margen.';
  }
}

export function aproximacion(n: number): string {
  return n === 1 ? 'Antes, 1 serie de aproximación con poca carga' : `Antes, ${n} series de aproximación con poca carga`;
}

/** Línea de apoyo bajo el título (04, 4.1, y 01, 6.3): «Semana 3 de 4 · Carga». */
export function lineaDeApoyo(semanaDelBloque: number, semanas: number, descarga: boolean): string {
  return `Semana ${semanaDelBloque + 1} de ${semanas} · ${descarga ? 'Descarga' : 'Carga'}`;
}

export function resumenDeSesion(ejercicios: number, series: number): string {
  return `${ejercicios} ${ejercicios === 1 ? 'ejercicio' : 'ejercicios'} · ${series} series`;
}

export function proximaSesionTexto(dia: Dia, nombre: string): string {
  return `Próxima sesión: ${NOMBRE_DEL_DIA[dia]}, ${nombre}.`;
}

export function avisoMovida(dia: Dia): string {
  return `Sesión movida al ${NOMBRE_DEL_DIA[dia]}`;
}

export function introDelCambio(nombre: string): string {
  return `En vez de ${nombre}. Mismas series; las repeticiones y la carga las ajusta el plan.`;
}

export function introDeMover(nombre: string): string {
  return `Elige el día nuevo para ${nombre}. Si ese día ya tiene sesión, se intercambian.`;
}

export function quedanSeries(n: number): string {
  return n === 1 ? 'Te queda 1 serie.' : `Te quedan ${n} series.`;
}

export function finTexto(hechas: number, previstas: number): string {
  return `Hecho. ${hechas} de ${previstas} series.`;
}

/* --- Avisos del motor --- */

export interface TextoDeAviso {
  clave: string;
  titulo: string;
  texto: string;
  /** Seguridad: se lee siempre completo, con el color de peligro (01, A10). */
  seguridad: boolean;
  /** Sin ser de seguridad, se enseña arriba, junto al plan, y no después de la sesión (E15). */
  arriba?: true;
}

/** «a, b y c». Ante una palabra que empieza por «i» o «hi» (no «hie»), «e»: «espalda e isquiotibiales». */
function lista(textos: readonly string[]): string {
  if (textos.length <= 1) return textos.join('');
  const ultimo = textos[textos.length - 1] ?? '';
  const y = /^h?i(?!e)/i.test(ultimo) ? 'e' : 'y';
  return `${textos.slice(0, -1).join(', ')} ${y} ${ultimo}`;
}

/** Une oraciones completas: dos, con «y»; tres o más, con punto y coma (alguna lleva comas dentro). */
function listaDeOraciones(oraciones: readonly string[]): string {
  if (oraciones.length <= 2) return oraciones.join(' y ');
  return `${oraciones.slice(0, -1).join('; ')}; y ${oraciones[oraciones.length - 1] ?? ''}`;
}

function entreComillas(texto: string): string {
  return `«${texto}»`;
}

/**
 * Motivos del modo prudente. Todos son oraciones completas para que se puedan unir: con «por tu
 * edad» salía «Has indicado una enfermedad… y por tu edad», mal construida (apartado 21 de
 * referencias.md). La edad es la del motor.
 */
const MOTIVO_PRUDENTE: Record<MotivoPrudente, string> = {
  'salud-delicada': 'has indicado una enfermedad, una medicación o una lesión seria',
  edad: `tienes ${EDAD_MODO_PRUDENTE} años o más`,
  'condicion-de-salud': 'en tus limitaciones has escrito algo que parece un problema de salud',
  limitacion: 'has indicado una zona del cuerpo con limitación',
  'limitacion-no-reconocida': 'hay limitaciones que la app no reconoce',
  'molestia-en-la-prueba': 'tuviste molestias en la prueba de nivel',
};

/** Con estos motivos conviene que el médico vea el plan (Garber 2011; apartado 19 de referencias). */
const MOTIVOS_DE_MEDICO: readonly MotivoPrudente[] = ['salud-delicada', 'condicion-de-salud', 'edad'];

/** Ejercicios quitados por una zona limitada, para el aviso (TE4). Los nombres los da el motor. */
export interface QuitadosDeZona {
  zona: string;
  nombres: readonly string[];
}

/** Nombres que se citan como ejemplo de lo quitado por cada zona. */
const EJEMPLOS_DE_QUITADOS = 4;

function textoDeQuitados(q: QuitadosDeZona): string {
  const zona = ZONA_EN_FRASE[q.zona] ?? q.zona;
  if (q.nombres.length === 0) return `Por ${zona} no ha hecho falta quitar ningún ejercicio de tu plan.`;
  const ejemplos = q.nombres.slice(0, EJEMPLOS_DE_QUITADOS).map((n) => n.toLocaleLowerCase('es-ES'));
  const resto = q.nombres.length - ejemplos.length;
  const cuantos = q.nombres.length === 1 ? '1 ejercicio' : `${q.nombres.length} ejercicios`;
  return `Por ${zona} se han quitado ${cuantos}: ${lista(ejemplos)}${resto > 0 ? ` y ${resto} más` : ''}.`;
}

function conMayuscula(texto: string): string {
  return texto.charAt(0).toLocaleUpperCase('es-ES') + texto.slice(1);
}

function series(n: number): string {
  return formatearCifra(n, Number.isInteger(n) ? 0 : 1);
}

/** «sesiones de solo 2 ejercicios», «de solo 1 ejercicio» o «sin ningún ejercicio». El número lo da el motor. */
function sesionesDeSolo(n: number): string {
  if (n <= 0) return 'sesiones sin ningún ejercicio';
  return n === 1 ? 'sesiones de solo 1 ejercicio' : `sesiones de solo ${n} ejercicios`;
}

/**
 * «Plan incompleto» (E15): texto literal del revisor científico (docs/referencias.md, apartado
 * 21); los grupos y el número los da el motor. La variante sin grupos (sesiones cortas solo por
 * los minutos, sin que falte ejercicio para ningún grupo) no es del revisor: PENDIENTE de que la
 * vean él y el redactor.
 */
export function textoDePlanIncompleto(p: PlanIncompleto): string {
  if (p.grupos.length === 0) {
    return `En los minutos de cada sesión no caben más ejercicios: hay ${sesionesDeSolo(p.ejercicios)}. No es un entrenamiento completo: es lo que la app puede proponer en ese tiempo.`;
  }
  const grupos = lista(p.grupos.map((g) => NOMBRE_DEL_GRUPO[g].toLocaleLowerCase('es-ES')));
  const material = p.sinBandasNiMancuernas ? ' Con unas bandas elásticas o unas mancuernas habría más ejercicios posibles.' : '';
  return `Con tu material y tus limitaciones, el plan no tiene ejercicios para ${grupos}. Por eso hay ${sesionesDeSolo(p.ejercicios)}. No es un entrenamiento completo: es lo que la app puede proponer con seguridad. Las limitaciones no se quitan para cuadrar el plan.${material}`;
}

/**
 * Los avisos del motor, en el orden en que se enseñan: primero los de seguridad. `quitados`
 * son los ejercicios que el motor ha dejado fuera por cada zona limitada (TE4).
 */
export function textosDeAvisos(a: AvisosOrdenados, conPlan = true, quitados: readonly QuitadosDeZona[] = []): TextoDeAviso[] {
  const r: TextoDeAviso[] = [];
  if (a.prudente.length > 0) {
    const medico = a.prudente.some((m) => MOTIVOS_DE_MEDICO.includes(m)) ? ' Conviene que tu médico vea el plan antes de seguirlo.' : '';
    r.push({
      clave: 'prudente',
      titulo: 'Plan en modo prudente',
      texto: `${conMayuscula(listaDeOraciones(a.prudente.map((m) => MOTIVO_PRUDENTE[m])))}. Por eso el plan va con menos series, cargas más ligeras, más margen en cada serie y sin los ejercicios más exigentes, como la barra libre sobre la espalda, el pecho o la cabeza.${medico}`,
      seguridad: true,
    });
  }
  if (a.zonas.length > 0 || a.consultarPorSalud) {
    const partes: string[] = [];
    if (a.zonas.length > 0) {
      const zonas = lista(a.zonas.map((z) => ZONA_EN_FRASE[z] ?? z));
      const esa = a.zonas.length === 1 ? 'esa zona' : 'esas zonas';
      partes.push(`Antes de cargar ${zonas}, que te lo mire un médico o un fisioterapeuta. Mientras, el plan deja fuera los ejercicios que cargan ${esa}.`);
      for (const q of quitados) if (a.zonas.includes(q.zona)) partes.push(textoDeQuitados(q));
    }
    if (a.consultarPorSalud) partes.push('Por lo que has escrito en tus limitaciones, consulta con tu médico antes de empezar.');
    partes.push('El plan no trata ninguna lesión. Si un ejercicio te duele, páralo y no lo repitas hasta consultarlo.');
    r.push({ clave: 'profesional', titulo: 'Consulta a un profesional', texto: partes.join(' '), seguridad: true });
  }
  if (a.limitacionesSinReconocer.length > 0) {
    const t = a.limitacionesSinReconocer;
    r.push({
      clave: 'limitaciones',
      titulo: 'Limitaciones sin reconocer',
      texto: `No se ha reconocido ${lista(t.map(entreComillas))}, de tus limitaciones. Si es una zona del cuerpo, escríbela de otra forma (por ejemplo, «rodilla» u «hombro»).${conPlan ? ' Mientras, el plan va en modo prudente.' : ''}`,
      seguridad: true,
    });
  }
  if (a.planIncompleto) {
    // E15: no es de seguridad (no hay riesgo), pero debe verse junto al plan.
    r.push({ clave: 'incompleto', titulo: 'Plan incompleto', texto: textoDePlanIncompleto(a.planIncompleto), seguridad: false, arriba: true });
  }
  if (a.materialSinReconocer.length > 0) {
    r.push({
      clave: 'material',
      titulo: 'Material sin reconocer',
      texto: `No se ha reconocido ${lista(a.materialSinReconocer.map(entreComillas))}, de tu material.${conPlan ? ' El plan no lo usa.' : ''}`,
      seguridad: false,
    });
  }
  if (a.cargasProvisionales > 0) {
    r.push({
      clave: 'cargas',
      titulo: 'Cargas a elegir',
      texto:
        'Sin prueba de nivel, el plan no propone kilos. Empieza con poco peso: la primera sesión es de toma de contacto. En cada ejercicio, elige una carga con la que te quede el margen que indica: las repeticiones que aún podrías hacer al acabar la serie. Es provisional: la prueba de nivel y tus registros la irán ajustando.',
      seguridad: false,
    });
  }
  if (a.diasLimitados) {
    r.push({
      clave: 'dias',
      titulo: 'Menos días de fuerza',
      texto: `Has marcado ${a.diasLimitados.pedidos} días. Para tu nivel, el plan pone ${a.diasLimitados.programados} de fuerza. El resto, cardio suave o descanso.`,
      seguridad: false,
    });
  }
  if (a.volumenBajo.length > 0) {
    const porTiempo = a.volumenBajo.filter((v) => v.causa === 'tiempo-o-topes');
    const sinEjercicios = a.volumenBajo.filter((v) => v.causa === 'sin-ejercicios');
    const partes: string[] = [];
    if (porTiempo.length > 0) {
      const grupos = lista(porTiempo.map((v) => `${NOMBRE_DEL_GRUPO[v.grupo].toLocaleLowerCase('es-ES')} (${series(v.series)} de ${series(v.minimo)})`));
      partes.push(`Por debajo del mínimo semanal: ${grupos}. No caben más series en los minutos de cada sesión.`);
    }
    if (sinEjercicios.length > 0) {
      const grupos = lista(sinEjercicios.map((v) => NOMBRE_DEL_GRUPO[v.grupo].toLocaleLowerCase('es-ES')));
      partes.push(`Con tu material y tus limitaciones no hay ejercicios para ${grupos}.`);
    }
    r.push({ clave: 'volumen', titulo: 'Grupos con pocas series', texto: partes.join(' '), seguridad: false });
  }
  if (a.huecosSinEjercicio.length > 0) {
    r.push({
      clave: 'huecos',
      titulo: 'Huecos sin ejercicio',
      texto: `No hay ningún ejercicio posible de ${lista(a.huecosSinEjercicio.map((h) => HUECO_EN_FRASE[h] ?? h))}.`,
      seguridad: false,
    });
  }
  for (const [x, y] of a.diasSeguidos) {
    r.push({
      clave: `seguidos-${x}-${y}`,
      titulo: 'Días seguidos',
      texto: `Las sesiones del ${NOMBRE_DEL_DIA[x]} y del ${NOMBRE_DEL_DIA[y]} trabajan lo mismo y van seguidas. Si puedes, deja un día entre ellas.`,
      seguridad: false,
    });
  }
  return r;
}

/* --- Sin plan --- */

export interface TextoSinPlan {
  titulo: string;
  parrafos: string[];
}

/**
 * Por qué no hay plan. Con `requiere-profesional`, `limitaciones` son los textos de tus
 * limitaciones que lo han causado (vacío si viene de la pregunta del cuestionario).
 */
export function textoSinPlan(motivo: MotivoSinPlan, limitaciones: readonly string[] = []): TextoSinPlan {
  switch (motivo) {
    case 'requiere-profesional':
      return {
        titulo: 'Esto debe verlo un profesional',
        parrafos: [
          limitaciones.length > 0
            ? `En tus limitaciones has escrito ${lista(limitaciones.map(entreComillas))}. Es una situación en la que también el ejercicio necesita criterio profesional, así que la app no prepara sesiones.`
            : 'Has indicado una situación que necesita criterio profesional. No solo para la dieta: también para el ejercicio. Por eso la app no prepara sesiones.',
          'No significa que no debas moverte: quien te trata debe decirte qué ejercicio te conviene.',
          limitaciones.length > 0
            ? 'Si algo no es correcto (por ejemplo, una operación de hace años: escríbelo así, «hace 5 años»), repite el cuestionario desde Perfil.'
            : 'Si algún dato no es correcto, repite el cuestionario desde Perfil.',
        ],
      };
    case 'sin-ejercicios':
      return {
        titulo: 'Faltan ejercicios para tu plan',
        parrafos: [
          'Con el material y las limitaciones de tu perfil no queda ningún ejercicio de fuerza posible.',
          'Si algo no es correcto, repite el cuestionario. Las limitaciones no se quitan para cuadrar el plan.',
        ],
      };
    default:
      return {
        titulo: 'No se ha podido preparar el plan',
        parrafos: ['Algún dato de tu perfil queda fuera de lo que la app admite. Repite el cuestionario para revisarlo.'],
      };
  }
}

/** Textos del perfil que no se reconocen, cuando no hay plan. */
export function avisosSinPlan(t: TextosSinReconocer): TextoDeAviso[] {
  return textosDeAvisos({
    prudente: [],
    zonas: [],
    consultarPorSalud: false,
    materialSinReconocer: t.material,
    limitacionesSinReconocer: t.limitaciones,
    volumenBajo: [],
    huecosSinEjercicio: [],
    cargasProvisionales: 0,
    diasSeguidos: [],
  }, false);
}

/* --- NUEVO (frontend, 12 de diciembre de 2026): pendientes del redactor; «SALUD», también del revisor --- */

/** «Torso A. 7 series apuntadas.» */
export function sesionAMediasTexto(nombre: string, series: number): string {
  return `${nombre}. ${series === 1 ? '1 serie apuntada' : `${series} series apuntadas`}.`;
}

/** Tomás al terminar (04-voz-y-expertos.md, 3.3): «Hecho. Torso A en 52 min, 14 de 16 series.» */
export function finTextoCompleto(nombre: string, minutos: number, hechas: number, previstas: number): string {
  return `Hecho. ${nombre} en ${minutos} min, ${hechas} de ${previstas} series.`;
}

/** «Serie 2 de 4» o, pasadas las previstas, «Serie extra». */
export function serieDe(n: number, total: number): string {
  return n > total ? TEXTOS.serieExtra : `Serie ${n} de ${total}`;
}

/** Confirmación de terminar antes de tiempo (04, 4.5). */
export function terminarAntes(n: number): string {
  return n === 1 ? 'Te queda 1 serie. Se guarda lo que has hecho.' : `Te quedan ${n} series. Se guarda lo que has hecho.`;
}

/** «Sugerido: 60 kg × 8» con lo que propone el motor. */
export function sugeridoTexto(e: Pick<EjercicioPlanificado, 'carga' | 'objetivo' | 'medida'>): string {
  const cantidad = e.medida === 'segundos' ? `${e.objetivo} s` : String(e.objetivo);
  return e.carga.tipo === 'kg' ? `Sugerido: ${kilos(e.carga.kg)} × ${cantidad}` : `Sugerido: ${cantidad}${e.medida === 'segundos' ? '' : ' repeticiones'}`;
}

/** Opciones de sueño del chequeo: `≤5 · 6 · 7 · 8 · ≥9` horas. */
export const OPCIONES_DE_SUENO: readonly { horas: number; texto: string; lectura: string }[] = [
  { horas: 5, texto: '≤5', lectura: '5 horas o menos' },
  { horas: 6, texto: '6', lectura: '6 horas' },
  { horas: 7, texto: '7', lectura: '7 horas' },
  { horas: 8, texto: '8', lectura: '8 horas' },
  { horas: 9, texto: '≥9', lectura: '9 horas o más' },
];

function textoDeSueno(horas: number): string {
  if (horas <= 5) return '≤5 h';
  if (horas >= 9) return '≥9 h';
  return `${formatearCifra(horas, Number.isInteger(horas) ? 0 : 1)} h`;
}

/** Chequeo plegado en una línea (01, 7.5): «7 h · Energía 4 · Sensaciones 3». */
export function resumenDeChequeo(c: { horasDeSueno?: number; energia?: number; sensaciones?: number }): string {
  const partes: string[] = [];
  if (c.horasDeSueno !== undefined) partes.push(textoDeSueno(c.horasDeSueno));
  if (c.energia !== undefined) partes.push(`Energía ${c.energia}`);
  if (c.sensaciones !== undefined) partes.push(`Sensaciones ${c.sensaciones}`);
  return partes.join(' · ');
}

function porcentaje(factor: number): string {
  return `${formatearCifra(Math.round((1 - factor) * 100))} %`;
}

function repeticionesMas(n: number): string {
  return n === 1 ? 'una repetición más de margen' : `${n} repeticiones más de margen`;
}

/**
 * Por qué se ajusta la sesión (Tomás; 04, 3.1 y petición 16). Las cifras son las del motor
 * (`AJUSTE` de recuperacion.ts). SALUD.
 */
export function motivoDelAjuste(semaforo: Exclude<Semaforo, 'normal'>, motivos: readonly ('sueno' | 'energia')[]): string {
  const sueno = motivos.includes('sueno');
  const energia = motivos.includes('energia');
  const porque = sueno && energia ? 'Has dormido poco y tienes poca energía.' : sueno ? 'Has dormido poco.' : 'Hoy tienes poca energía.';
  const a = AJUSTE[semaforo];
  if (semaforo === 'reducir') {
    const series = a.seriesMenos === 1 ? 'una serie menos en cada ejercicio' : `${a.seriesMenos} series menos en cada ejercicio`;
    return `${porque} Hoy bajo un poco: ${series}, un ${porcentaje(a.factorCarga)} menos de carga y ${repeticionesMas(a.rirMas)}. Si te notas peor de lo que dicen los números, cámbialo por un paseo y lo doy por bueno.`;
  }
  return `${porque} Hoy, sesión suave: la mitad de las series, un ${porcentaje(a.factorCarga)} menos de carga y ${repeticionesMas(a.rirMas)}. Si te notas peor de lo que dicen los números, cámbialo por un paseo y lo doy por bueno.`;
}

/** Zonas del cuerpo que entiende el motor, para el selector de molestias. */
export const NOMBRE_DE_ZONA: Record<Zona, string> = {
  rodilla: 'Rodilla',
  tobillo: 'Tobillo',
  cadera: 'Cadera',
  lumbar: 'Zona lumbar',
  hombro: 'Hombro',
  codo: 'Codo',
  muneca: 'Muñeca',
  cuello: 'Cuello',
};

/* Prueba de nivel */

const NOMBRE_DE_PATRON: Record<PatronDePrueba, string> = {
  empuje: 'empuje',
  traccion: 'tracción',
  rodilla: 'pierna (rodilla)',
  cadera: 'cadera',
  nucleo: 'zona media',
};

export function sinPruebaDe(patrones: readonly PatronDePrueba[]): string {
  return `Con tu material o tus limitaciones no hay prueba de ${lista(patrones.map((p) => NOMBRE_DE_PATRON[p]))}.`;
}

export function resistenciaTexto(modalidad: ModalidadDeCardio, nombre: string | undefined, minutos: number): string {
  return `${nombre ?? nombreDeModalidad(modalidad)}, hasta ${minutos} min`;
}

export function movilidadTexto(n: number): string {
  return n === 1 ? '1 comprobación' : `${n} comprobaciones`;
}

export function pasoDeLaPrueba(n: number, total: number): string {
  return `Prueba ${n} de ${total}`;
}

export function ultimaPrueba(fechaLarga: string): string {
  return `Última prueba: ${fechaLarga}.`;
}

export function minutosTexto(n: number): string {
  return `${n} min`;
}

/** Máximo estimado de un ejercicio: siempre aproximado (04, 1.5). */
export function maximoEstimado(kg: number): string {
  return `≈ ${formatearCifra(Math.round(kg))} kg`;
}

const MOTIVO_DE_NIVEL: Record<MotivoDeNivel, string> = {
  'molestia-en-la-prueba': 'Hubo alguna molestia: parto de un plan prudente. Si sigue, que te la miren.',
  'prueba-no-completada': 'Alguna prueba no se pudo hacer: parto de un nivel prudente.',
};

/** SALUD (la primera frase). */
export function motivoDeNivel(m: MotivoDeNivel): string {
  return MOTIVO_DE_NIVEL[m];
}

export function molestiaEnZonas(zonas: readonly Zona[]): string {
  return `Molestia en: ${lista(zonas.map((z) => NOMBRE_DE_ZONA[z].toLowerCase()))}.`;
}
