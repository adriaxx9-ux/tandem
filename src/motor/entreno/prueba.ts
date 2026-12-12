/**
 * Prueba de nivel inicial: protocolo adaptado al material y a las limitaciones, y valoración
 * de los resultados (1RM estimado, nivel, minutos de cardio, molestias y movilidad).
 *
 * Prudencia: ninguna prueba busca el fallo ni la repetición máxima. La fuerza se mide con una
 * serie submáxima y se estima el 1RM (rm.ts); la resistencia es un esfuerzo moderado con tope
 * de tiempo; la movilidad, cuatro comprobaciones sencillas sin carga. La valoración nunca sube
 * el nivel declarado: solo lo puede bajar. Diseño en docs/motor-entreno.md, apartado 5.
 */
import { prepararEntreno, type ContextoDeEntreno } from './contexto';
import { fechaValida } from './fechas';
import type { Zona } from './limitaciones';
import { modoDeCarga } from './material';
import { ISOMETRICOS } from './prescripcion';
import { estimar1RM } from './rm';
import type {
  CatalogoDeEntreno,
  EjercicioDelMotor,
  ModalidadDeCardio,
  Nivel,
  Patron,
  PersonaDeEntreno,
  PreferenciasDeEntreno,
  SinPlan,
} from './tipos';


/** «una repetición en reserva» o «unas 2 en reserva»: concordancia del texto de parada. */
function enReserva(rir: number): string {
  return rir === 1 ? 'una repetición en reserva' : `unas ${rir} en reserva`;
}

export type PatronDePrueba = 'empuje' | 'traccion' | 'rodilla' | 'cadera' | 'nucleo';

/**
 * Ejercicios de prueba por patrón, por orden de preferencia: primero máquinas y mancuernas
 * (más fáciles de hacer con buena técnica y de soltar con seguridad), después barra, y por
 * último las versiones con el propio cuerpo. Se usa el primero permitido. Criterio propio.
 */
export const CANDIDATOS_DE_PRUEBA: Readonly<Record<PatronDePrueba, readonly string[]>> = {
  empuje: ['press-pecho-maquina', 'press-banca-mancuernas', 'press-banca-multipower', 'press-banca-barra', 'press-pecho-polea', 'flexiones', 'flexiones-manos-elevadas'],
  traccion: ['remo-polea-baja', 'jalon-agarre-ancho', 'remo-alto-maquina', 'remo-mancuerna-una-mano', 'remo-mancuernas', 'remo-kettlebell', 'remo-barra', 'remo-invertido', 'dominadas-asistidas-banda', 'dominadas'],
  rodilla: ['prensa', 'sentadilla-goblet', 'sentadilla-mancuernas', 'sentadilla-multipower', 'sentadilla-barra', 'sentadilla-sin-peso'],
  // E7: nadie hace la prueba con bisagras de peso libre (peso muerto rumano o con piernas rígidas).
  cadera: ['hip-thrust-barra', 'pull-through-polea', 'puente-gluteos'],
  nucleo: ['plancha', 'bicho-muerto'],
};

/**
 * Repeticiones buscadas con la carga elegida y repeticiones que deben quedar en reserva.
 * E7 del revisor: principiante y modo prudente, 8-10 repeticiones dejando 3 o más en reserva
 * (ACSM 2009: 8-12 al 60-70 % en principiantes; Helms 2016: quien empieza estima mal el RIR).
 * Con 8 + 3 se pasa de 10 repeticiones hasta el fallo y el 1RM sale subestimado: el lado seguro.
 * Intermedio y avanzado, 5-10 con al menos 1 en reserva (criterio propio, aceptado).
 */
export const SERIE_DE_PRUEBA = {
  normal: { repeticionesMin: 5, repeticionesMax: 10, rirMinimo: 1 },
  principiante: { repeticionesMin: 8, repeticionesMax: 10, rirMinimo: 3 },
} as const;
/** Tope de las pruebas con el propio cuerpo: se para al llegar aunque se puedan hacer más. */
export const TOPE_REPETICIONES_PRUEBA = 30;
export const TOPE_SEGUNDOS_PRUEBA = 90;
/** Plancha de prueba en modo prudente (RE7). */
export const TOPE_SEGUNDOS_PRUEBA_PRUDENTE = 45;
/** Tope de la prueba de resistencia, en minutos. */
export const TOPE_MINUTOS_RESISTENCIA = 20;
/** Minutos de cardio de partida sin prueba. Criterio propio. */
export const MINUTOS_CARDIO_SIN_PRUEBA = { normal: 15, prudente: 10 } as const;
/** Límites de los minutos de cardio de partida que salen de la prueba. */
export const MINUTOS_CARDIO_LIMITES = { min: 5, max: 30 } as const;

/**
 * Cuándo parar, durante toda la prueba de nivel (TE5 del revisor; Garber 2011). Va en los pasos
 * de cada prueba de fuerza, con carga o sin ella, y en el protocolo (`cuandoParar`) para que la
 * pantalla lo tenga a la vista en todo momento, también en la movilidad. Es la frase que el
 * revisor aprobó en TE3 para las pruebas con carga. Texto provisional para el redactor.
 */
export const CUANDO_PARAR_EN_LA_PRUEBA = 'Para enseguida si notas dolor en el pecho, mareo, falta de aire o un dolor agudo.';

export interface PruebaDeFuerza {
  patron: PatronDePrueba;
  ejercicioId: string;
  nombre: string;
  /** carga: kilos y repeticiones; repeticiones: con el propio cuerpo; segundos: isométrico. */
  medida: 'carga' | 'repeticiones' | 'segundos';
  repeticionesMin?: number;
  repeticionesMax?: number;
  /** Parar dejando al menos estas repeticiones en reserva (nunca al fallo). */
  rirMinimo: number;
  /** Tope de repeticiones o segundos en las pruebas sin carga. */
  tope?: number;
  /** Texto provisional para el redactor. */
  pasos: string[];
}

export const PRUEBAS_DE_MOVILIDAD = ['sentadilla-profunda', 'tocar-pies', 'brazos-arriba', 'manos-espalda'] as const;
export type IdDeMovilidad = (typeof PRUEBAS_DE_MOVILIDAD)[number];

/** Zonas que pone a prueba cada comprobación (si alguna ya está limitada, no se hace) y familias de movilidad que la trabajan. */
export const MOVILIDAD: Readonly<Record<IdDeMovilidad, { zonas: readonly Zona[]; familias: readonly string[]; pasos: string[] }>> = {
  'sentadilla-profunda': {
    zonas: ['rodilla', 'cadera', 'tobillo'],
    familias: ['est-cadera', 'est-gluteo', 'est-gemelos'],
    pasos: ['De pie, pies a la anchura de los hombros.', 'Baja en sentadilla sin peso todo lo que puedas sin despegar los talones.', '¿Llegas con los muslos por debajo de las rodillas?'],
  },
  'tocar-pies': {
    zonas: ['lumbar'],
    familias: ['est-isquios', 'est-espalda'],
    pasos: ['De pie, con las rodillas estiradas, baja las manos despacio hacia los pies.', 'Sin rebotes. ¿Llegas a tocar la punta de los pies?'],
  },
  'brazos-arriba': {
    zonas: ['hombro'],
    familias: ['est-pecho-hombro', 'est-espalda'],
    pasos: ['De espaldas a la pared, con talones, glúteos y espalda apoyados.', 'Sube los brazos estirados por delante hasta tocar la pared por encima de la cabeza sin despegar la zona lumbar.'],
  },
  'manos-espalda': {
    zonas: ['hombro'],
    familias: ['est-pecho-hombro', 'est-brazos'],
    pasos: ['Lleva una mano por encima del hombro hacia la espalda y la otra por debajo, hacia arriba.', '¿Se tocan los dedos? Prueba con los dos lados.'],
  },
};

export interface PruebaDeResistencia {
  modalidad: ModalidadDeCardio;
  ejercicioId?: string;
  minutosMaximos: number;
  pasos: string[];
}

export interface ProtocoloDePrueba {
  fuerza: PruebaDeFuerza[];
  /** Patrones sin ejercicio de prueba posible con este material y estas limitaciones. */
  sinPrueba: PatronDePrueba[];
  resistencia: PruebaDeResistencia;
  movilidad: IdDeMovilidad[];
  /** Aviso que debe verse durante toda la prueba, también en la movilidad (TE5). */
  cuandoParar: string;
}

const PATRONES_DE_PRUEBA: readonly PatronDePrueba[] = ['empuje', 'traccion', 'rodilla', 'cadera', 'nucleo'];

function pruebaDeFuerza(patron: PatronDePrueba, e: EjercicioDelMotor, prudente: boolean, nivel: Nivel): PruebaDeFuerza | undefined {
  const modo = modoDeCarga(e);
  const serie = prudente || nivel === 'principiante' ? SERIE_DE_PRUEBA.principiante : SERIE_DE_PRUEBA.normal;
  const topeSegundos = prudente ? TOPE_SEGUNDOS_PRUEBA_PRUDENTE : TOPE_SEGUNDOS_PRUEBA;
  const base = { patron, ejercicioId: e.id, nombre: e.nombre };
  if (modo === 'kg') {
    return {
      ...base,
      medida: 'carga',
      repeticionesMin: serie.repeticionesMin,
      repeticionesMax: serie.repeticionesMax,
      rirMinimo: serie.rirMinimo,
      pasos: [
        'Calienta con dos series ligeras de 10 y 5 repeticiones.',
        `Elige una carga con la que creas que puedes hacer entre ${serie.repeticionesMin} y ${serie.repeticionesMax} repeticiones con buena técnica.`,
        `Haz las repeticiones y para cuando te queden ${enReserva(serie.rirMinimo)} o la técnica empiece a fallar. Nunca llegues al fallo.`,
        ...(e.material[0] === 'barra' ? ['Con barra libre, pon los topes de seguridad del soporte o pide a alguien que te ayude.'] : []),
        CUANDO_PARAR_EN_LA_PRUEBA,
        'Apunta los kilos, las repeticiones y cuántas más crees que podrías haber hecho. La app estima con eso tu repetición máxima: es una estimación, no una marca.',
      ],
    };
  }
  if (modo === 'peso-corporal') {
    const segundos = ISOMETRICOS.includes(e.id);
    return {
      ...base,
      medida: segundos ? 'segundos' : 'repeticiones',
      rirMinimo: serie.rirMinimo,
      tope: segundos ? topeSegundos : TOPE_REPETICIONES_PRUEBA,
      // TE5: las pruebas sin carga llevan también el aviso de cuándo parar.
      pasos: segundos
        ? ['Aguanta la postura con buena técnica.', `Para en cuanto la postura se deshaga, o a los ${topeSegundos} segundos. Apunta los segundos.`, CUANDO_PARAR_EN_LA_PRUEBA]
        : [
            'Haz repeticiones con buena técnica y a ritmo constante.',
            `Para cuando te queden ${enReserva(serie.rirMinimo)}, la técnica falle o llegues a ${TOPE_REPETICIONES_PRUEBA}. Apunta cuántas.`,
            CUANDO_PARAR_EN_LA_PRUEBA,
          ],
    };
  }
  return undefined;
}

const MODALIDADES_DE_PRUEBA: readonly { modalidad: ModalidadDeCardio; ejercicioId?: string }[] = [
  { modalidad: 'bicicleta', ejercicioId: 'bici-estatica' },
  { modalidad: 'eliptica', ejercicioId: 'eliptica' },
  { modalidad: 'andar', ejercicioId: 'cinta-correr' },
];

/**
 * Protocolo de la prueba de nivel para este perfil. Sin plan si requiere un profesional o los
 * datos no son válidos (mismas reglas que el plan).
 */
export function protocoloDePrueba(entrada: {
  catalogo: CatalogoDeEntreno;
  preferencias: PreferenciasDeEntreno;
  persona: PersonaDeEntreno;
}): { ok: true; protocolo: ProtocoloDePrueba; contexto: ContextoDeEntreno } | SinPlan {
  const preparado = prepararEntreno(entrada);
  if (!preparado.ok) return preparado;
  const { contexto } = preparado;
  const fuerza: PruebaDeFuerza[] = [];
  const sinPrueba: PatronDePrueba[] = [];
  for (const patron of PATRONES_DE_PRUEBA) {
    let prueba: PruebaDeFuerza | undefined;
    for (const id of CANDIDATOS_DE_PRUEBA[patron]) {
      const e = contexto.porId.get(id);
      if (e === undefined || !contexto.esPermitido(e)) continue;
      prueba = pruebaDeFuerza(patron, e, contexto.prudente, contexto.nivel);
      if (prueba) break;
    }
    if (prueba) fuerza.push(prueba);
    else sinPrueba.push(patron);
  }

  const maquina = MODALIDADES_DE_PRUEBA.find((m) => {
    const e = m.ejercicioId === undefined ? undefined : contexto.porId.get(m.ejercicioId);
    return e !== undefined && contexto.esPermitido(e);
  });
  const resistencia: PruebaDeResistencia = {
    ...(maquina ?? { modalidad: 'andar' }),
    minutosMaximos: TOPE_MINUTOS_RESISTENCIA,
    pasos: [
      'Empieza suave dos o tres minutos.',
      'Sigue a un ritmo moderado: puedes hablar con frases cortas, pero no cantar.',
      `Para a los ${TOPE_MINUTOS_RESISTENCIA} minutos o antes si ya no puedes mantener ese ritmo. Apunta los minutos.`,
      'Para enseguida si notas dolor en el pecho, mareo o una falta de aire que no te deja hablar, y consulta a un médico.',
    ],
  };

  const movilidad = PRUEBAS_DE_MOVILIDAD.filter((id) => !MOVILIDAD[id].zonas.some((z) => contexto.zonas.includes(z)));
  return { ok: true, protocolo: { fuerza, sinPrueba, resistencia, movilidad, cuandoParar: CUANDO_PARAR_EN_LA_PRUEBA }, contexto };
}

/* --- Valoración --- */

export interface ResultadoDeFuerza {
  ejercicioId: string;
  kg?: number;
  repeticiones?: number;
  /** Repeticiones que cree que le quedaban. */
  rir?: number;
  segundos?: number;
  molestia?: boolean;
  /** No pudo hacer ni una repetición válida. */
  noPudo?: boolean;
}

export type ResultadoDeMovilidad = 'bien' | 'limitada' | 'molestia';

export interface ResultadosDePrueba {
  /** AAAA-MM-DD. */
  fecha: string;
  fuerza: readonly ResultadoDeFuerza[];
  resistencia?: { minutos: number; molestia?: boolean };
  movilidad: readonly { id: IdDeMovilidad; resultado: ResultadoDeMovilidad }[];
}

export interface ReferenciaDePrueba {
  ejercicioId: string;
  fecha: string;
  /** 1RM estimado, en ejercicios con kilos. */
  e1rmKg?: number;
  subestimada?: boolean;
  /** 1RM estimado entre el peso corporal. Se guarda para el revisor; hoy no decide nada. */
  fuerzaRelativa?: number;
  repeticiones?: number;
  segundos?: number;
}

export type MotivoDeNivel = 'molestia-en-la-prueba' | 'prueba-no-completada';

export interface ValoracionDePrueba {
  fecha: string;
  /** Nivel que sale de la prueba: el declarado o uno menor, nunca mayor. */
  nivel: Nivel;
  motivosDeNivel: MotivoDeNivel[];
  referencias: ReferenciaDePrueba[];
  /** Minutos de cardio moderado de partida. */
  minutosDeCardio: number;
  /** Zonas con molestias en la prueba: se tratan como limitaciones. */
  zonasConMolestia: Zona[];
  /** Familias de movilidad que conviene trabajar en la vuelta a la calma. */
  movilidadAMejorar: string[];
}

/** Zona que se da por afectada si hay molestia en la prueba de un patrón. Criterio propio. */
const ZONA_DE_PATRON: Partial<Record<Patron, Zona>> = {
  'empuje-horizontal': 'hombro',
  'empuje-vertical': 'hombro',
  'traccion-horizontal': 'hombro',
  'traccion-vertical': 'hombro',
  'dominante-rodilla': 'rodilla',
  'dominante-cadera': 'lumbar',
  nucleo: 'lumbar',
};

const esNumeroNoNegativo = (n: number | undefined): boolean => n === undefined || (Number.isFinite(n) && n >= 0);

/**
 * Valora los resultados. Sin plan si la fecha no es válida, si hay cifras negativas o
 * imposibles, o si un ejercicio no está en el catálogo.
 */
export function valorarPrueba(entrada: {
  catalogo: CatalogoDeEntreno;
  resultados: ResultadosDePrueba;
  nivelDeclarado: Nivel;
  pesoKg: number;
  prudente: boolean;
}): { ok: true; valoracion: ValoracionDePrueba } | SinPlan {
  const { resultados, pesoKg } = entrada;
  if (!fechaValida(resultados.fecha)) return { ok: false, motivo: 'fecha-no-valida' };
  const porId = new Map(entrada.catalogo.ejercicios.map((e) => [e.id, e]));
  const motivos = new Set<MotivoDeNivel>();
  const zonas = new Set<Zona>();
  const referencias: ReferenciaDePrueba[] = [];

  for (const r of resultados.fuerza) {
    const e = porId.get(r.ejercicioId);
    if (e === undefined) return { ok: false, motivo: 'ejercicio-desconocido', detalle: r.ejercicioId };
    if (![r.kg, r.repeticiones, r.rir, r.segundos].every(esNumeroNoNegativo)) return { ok: false, motivo: 'datos-no-validos' };
    if (r.molestia) {
      motivos.add('molestia-en-la-prueba');
      const zona = ZONA_DE_PATRON[e.patron];
      if (zona) zonas.add(zona);
      continue; // Una serie con molestia no sirve de referencia.
    }
    if (r.noPudo || (r.repeticiones === 0 && r.segundos === undefined) || r.segundos === 0) {
      motivos.add('prueba-no-completada');
      continue;
    }
    const referencia: ReferenciaDePrueba = { ejercicioId: e.id, fecha: resultados.fecha };
    if (r.kg !== undefined && r.repeticiones !== undefined) {
      const estimado = estimar1RM(r.kg, Math.floor(r.repeticiones), r.rir ?? 0);
      if (estimado === undefined) return { ok: false, motivo: 'datos-no-validos' };
      referencia.e1rmKg = estimado.kg;
      referencia.subestimada = estimado.subestimada;
      if (pesoKg > 0) referencia.fuerzaRelativa = estimado.kg / pesoKg;
    } else if (r.repeticiones !== undefined) {
      referencia.repeticiones = Math.floor(r.repeticiones);
    } else if (r.segundos !== undefined) {
      referencia.segundos = Math.floor(r.segundos);
    } else {
      return { ok: false, motivo: 'datos-no-validos', detalle: `faltan cifras en ${e.id}` };
    }
    referencias.push(referencia);
  }

  for (const m of resultados.movilidad) {
    if (m.resultado === 'molestia') {
      motivos.add('molestia-en-la-prueba');
      for (const z of MOVILIDAD[m.id].zonas) zonas.add(z);
    }
  }
  const movilidadAMejorar = [
    ...new Set(resultados.movilidad.filter((m) => m.resultado !== 'bien').flatMap((m) => MOVILIDAD[m.id].familias)),
  ];

  let minutosDeCardio: number = entrada.prudente ? MINUTOS_CARDIO_SIN_PRUEBA.prudente : MINUTOS_CARDIO_SIN_PRUEBA.normal;
  if (resultados.resistencia !== undefined) {
    const { minutos, molestia } = resultados.resistencia;
    if (!esNumeroNoNegativo(minutos)) return { ok: false, motivo: 'datos-no-validos' };
    if (molestia) motivos.add('molestia-en-la-prueba');
    minutosDeCardio = Math.min(MINUTOS_CARDIO_LIMITES.max, Math.max(MINUTOS_CARDIO_LIMITES.min, Math.floor(minutos)));
  }

  return {
    ok: true,
    valoracion: {
      fecha: resultados.fecha,
      nivel: motivos.size > 0 ? 'principiante' : entrada.nivelDeclarado,
      motivosDeNivel: [...motivos],
      referencias,
      minutosDeCardio,
      zonasConMolestia: [...zonas],
      movilidadAMejorar,
    },
  };
}
