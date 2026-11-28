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
  SesionDeEntreno,
  TipoDeSesion,
} from '../../motor/entreno';
import { formatearCifra, formatearTiempo } from '../../ui/formato';
import type { AvisosOrdenados, MotivoPrudente, TextosSinReconocer } from './entrenoDePerfil';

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
  notaEnMemoria:
    'En esta versión los cambios no se guardan: al cerrar o recargar la app vuelve el plan de partida.',
  // TE3 del revisor: cuándo parar, visible también durante la sesión.
  cuandoParar:
    'Para enseguida si notas dolor en el pecho, mareo, falta de aire que no te deja hablar o un dolor agudo. Si no se pasa, llama al 112.',
  topesBarra: 'Con barra libre, pon los topes de seguridad del soporte o entrena con alguien que te ayude.',
  queEsElMargen: 'Margen: las repeticiones que aún podrías hacer al acabar la serie. Nunca se llega al fallo.',
  fuente: 'Fichas de ejercicios: free-exercise-db (dominio público), traducidas al español.',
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
  salirTexto: 'En esta versión no se guarda nada de lo que hagas.',
  seguir: 'Seguir',
  volver: 'Volver al plan',
  finTitulo: 'Sesión terminada',
  finNoGuarda: 'En esta versión la sesión no se guarda.',
  pantallaTitulo: 'La pantalla puede apagarse',
  pantallaTexto: 'Este navegador no deja mantenerla encendida durante la sesión. Tócala de vez en cuando en los descansos.',
  llamada: 'Vamos',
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
}

function lista(textos: readonly string[]): string {
  if (textos.length <= 1) return textos.join('');
  return `${textos.slice(0, -1).join(', ')} y ${textos[textos.length - 1] ?? ''}`;
}

function entreComillas(texto: string): string {
  return `«${texto}»`;
}

const MOTIVO_PRUDENTE: Record<MotivoPrudente, string> = {
  'salud-delicada': 'has indicado una enfermedad, una medicación o una lesión seria',
  edad: 'por tu edad',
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
      texto: `${conMayuscula(lista(a.prudente.map((m) => MOTIVO_PRUDENTE[m])))}. Por eso el plan va con menos series, cargas más ligeras, más margen en cada serie y sin los ejercicios más exigentes, como la barra libre sobre la espalda, el pecho o la cabeza.${medico}`,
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
