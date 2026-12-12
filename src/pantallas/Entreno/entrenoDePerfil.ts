/**
 * Puente entre el perfil guardado y el motor de entrenamiento (docs/motor-entreno.md).
 *
 * Prepara el contexto y genera la semana con el motor. No calcula ninguna cifra de
 * entrenamiento por su cuenta: solo decide qué semana del bloque toca hoy y con qué semilla,
 * ordena los avisos del motor para la pantalla y aplica los cambios de la vida real con las
 * funciones del motor. Código puro (sin React).
 *
 * PANTALLA OCULTA: solo se monta en el servidor de desarrollo hasta que el revisor científico
 * apruebe el motor de entrenamiento (ver Armazon.tsx y docs/estado.md).
 */
import { datosFisicosDe, type Perfil } from '../../datos/perfil';
import {
  DIAS,
  GRUPOS_CON_OBJETIVO,
  MUSCULOS_DE_GRUPO,
  cambiarEjercicio,
  equivalentesDe,
  generarSemana,
  interpretarLimitaciones,
  interpretarMaterial,
  moverSesion,
  prepararEntreno,
  semanaDelBloqueSegunLoHecho,
  type AvisoDeEntreno,
  type CatalogoDeEntreno,
  type ContextoDeEntreno,
  type Dia,
  type EjercicioDelMotor,
  type GrupoMuscular,
  type MotivoSinPlan,
  type PersonaDeEntreno,
  type RegistroDeEjercicio,
  type SemanaDeEntreno,
  type SesionDeEntreno,
  type SinPlan,
  type ValoracionDePrueba,
} from '../../motor/entreno';
// No están en el punto de entrada del motor: fechas sin reloj, duración del bloque y recuento
// de series. Son código puro del propio motor.
import { diaDeLaSemana, sumarDias } from '../../motor/entreno/fechas';
import { SEMANAS_POR_BLOQUE } from '../../motor/entreno/prescripcion';
import { volumenDe } from '../../motor/entreno/volumen';

export const DIAS_POR_SEMANA = 7;
export const DIAS_DEL_BLOQUE = DIAS_POR_SEMANA * SEMANAS_POR_BLOQUE;

/**
 * Lunes desde el que se cuentan los bloques cuando el perfil no guarda el día en que se fijó el
 * objetivo. Es una fecha fija (la misma que usa Dieta) para que el plan no cambie cada día.
 */
export const LUNES_DE_REFERENCIA = '2026-01-05';

/** Qué semana del bloque toca hoy. */
export interface BloqueDeHoy {
  /** Lunes desde el que se cuenta el plan (AAAA-MM-DD): el de la semana en que se fijó el objetivo, o el de referencia. */
  inicio: string;
  /** Bloques de cuatro semanas ya terminados con sesiones registradas (cambian la semilla). */
  bloques: number;
  /** 0, 1 y 2: semanas de carga; 3: descarga (la decide el motor con lo hecho). */
  semanaDelBloque: number;
  /** Lunes de la semana de hoy. */
  fechaLunes: string;
  diaDeHoy: Dia;
}

/** Lunes de la semana de una fecha (AAAA-MM-DD). */
export function lunesDe(fecha: string): string {
  return sumarDias(fecha, -diaDeLaSemana(fecha));
}

/** Día de la semana de una fecha (AAAA-MM-DD). */
export function diaDeHoyDe(hoy: string): Dia {
  return DIAS[diaDeLaSemana(hoy)] ?? 'lun';
}

/** Lo hecho en una semana pasada: sesiones previstas y sesiones registradas. */
export interface SemanaHecha {
  previstas: number;
  hechas: number;
}

/**
 * Qué semana del bloque toca hoy. La primera vez que se enseña el plan es la semana 0, y el
 * bloque solo avanza con sesiones registradas (E6 del revisor; lo decide
 * `semanaDelBloqueSegunLoHecho` del motor). Sin `semanasHechas` el plan se queda en la semana 0
 * aunque pase el tiempo: es lo prudente. El inicio nunca es posterior a la semana de hoy (un
 * objetivo con fecha futura empieza a contar esta semana).
 */
export function bloqueDeHoy(perfil: Perfil, hoy: string, semanasHechas: readonly SemanaHecha[] = []): BloqueDeHoy {
  const fechaLunes = lunesDe(hoy);
  const inicioDelObjetivo = lunesDe(perfil.objetivo.fechaInicio ?? LUNES_DE_REFERENCIA);
  const inicio = inicioDelObjetivo > fechaLunes ? fechaLunes : inicioDelObjetivo;
  const { semanaDelBloque, bloques } = semanaDelBloqueSegunLoHecho(semanasHechas);
  return { inicio, bloques, semanaDelBloque, fechaLunes, diaDeHoy: DIAS[diaDeLaSemana(hoy)] ?? 'lun' };
}

/** Lo cumplido en una semana guardada del plan (como `cumplimientoPorSemana` de los datos). */
export interface SemanaGuardadaHecha extends SemanaHecha {
  fechaLunes: string;
}

/** Tope de semanas que se recorren hacia atrás (cien años): solo protege de una fecha absurda. */
const SEMANAS_MAXIMAS = 5200;

/**
 * Lo hecho en cada semana pasada, desde la primera con plan guardado hasta la anterior a
 * `fechaLunes`, como lo pide `semanaDelBloqueSegunLoHecho`. RE16 del revisor: las semanas en que
 * no se abrió la app (sin plan guardado) entran también, con las sesiones registradas en ellas
 * (normalmente ninguna) y `previstasSinPlan` sesiones previstas. Código puro.
 */
export function semanasHechasHasta(
  guardadas: readonly SemanaGuardadaHecha[],
  fechasDeSesiones: readonly string[],
  fechaLunes: string,
  previstasSinPlan: number,
): SemanaHecha[] {
  const pasadas = guardadas.filter((s) => s.fechaLunes < fechaLunes).sort((a, b) => a.fechaLunes.localeCompare(b.fechaLunes));
  const primera = pasadas[0];
  if (primera === undefined) return [];
  const porLunes = new Map(pasadas.map((s) => [s.fechaLunes, s]));
  const semanas: SemanaHecha[] = [];
  let lunes = lunesDe(primera.fechaLunes);
  for (let n = 0; lunes < fechaLunes && n < SEMANAS_MAXIMAS; n++) {
    const guardada = porLunes.get(lunes);
    if (guardada !== undefined) {
      semanas.push({ previstas: guardada.previstas, hechas: guardada.hechas });
    } else {
      const domingo = sumarDias(lunes, DIAS_POR_SEMANA - 1);
      const desde = lunes;
      semanas.push({ previstas: previstasSinPlan, hechas: fechasDeSesiones.filter((f) => f >= desde && f <= domingo).length });
    }
    lunes = sumarDias(lunes, DIAS_POR_SEMANA);
  }
  return semanas;
}

/** Edad, peso y salud del perfil, como los pide el motor. `null` si los datos no valen. */
export function personaDe(perfil: Perfil, hoy: string): PersonaDeEntreno | null {
  try {
    return {
      edad: datosFisicosDe(perfil, hoy).edad,
      pesoKg: perfil.pesoKg,
      saludDelicada: perfil.saludDelicada,
      requiereProfesional: perfil.requiereProfesional,
    };
  } catch {
    return null;
  }
}

/**
 * Huella de lo que decide el plan de la semana: lo que el perfil dice del entrenamiento, el
 * nivel y el modo prudente que salen de él y la prueba de nivel vigente. Si cambia después de
 * guardar la semana (otro material, una limitación nueva, otra prueba…), la semana se rehace.
 */
export function huellaDelPlan(perfil: Perfil, contexto: Pick<ContextoDeEntreno, 'nivel' | 'prudente'>, pruebaId: number | undefined): string {
  return JSON.stringify([perfil.entreno, perfil.saludDelicada, perfil.requiereProfesional, contexto.nivel, contexto.prudente, pruebaId ?? null]);
}

/** Semilla estable: el lunes de inicio escrito como número (2026-11-23 → 20261123), más los bloques terminados. */
export function semillaDelBloque(inicio: string, bloques = 0): number {
  return Number(inicio.split('-').join('')) + bloques;
}

/** Lo que el usuario escribió y el motor no reconoce: la pantalla debe avisar. */
export interface TextosSinReconocer {
  material: string[];
  limitaciones: string[];
}

export type EntrenoDePerfil =
  | {
      ok: true;
      contexto: ContextoDeEntreno;
      semana: SemanaDeEntreno;
      bloque: BloqueDeHoy;
    }
  | {
      ok: false;
      motivo: MotivoSinPlan;
      detalle?: string;
      sinReconocer: TextosSinReconocer;
      /** Con `requiere-profesional` por lo escrito en limitaciones: esos textos (E1). */
      limitacionesDeProfesional: string[];
    };

function sinReconocerDe(perfil: Perfil): TextosSinReconocer {
  return {
    material: interpretarMaterial(perfil.entreno.lugar, perfil.entreno.material).sinReconocer,
    limitaciones: interpretarLimitaciones(perfil.entreno.limitaciones).sinReconocer,
  };
}

type EntrenoSinPlan = Extract<EntrenoDePerfil, { ok: false }>;

function sinPlan(perfil: Perfil, motivo: MotivoSinPlan, detalle: string | undefined, limitaciones: readonly string[] = []): EntrenoSinPlan {
  return {
    ok: false,
    motivo,
    ...(detalle !== undefined ? { detalle } : {}),
    sinReconocer: sinReconocerDe(perfil),
    limitacionesDeProfesional: [...limitaciones],
  };
}

/** Lo guardado en el dispositivo que cambia el plan. Todo opcional: sin nada, el plan de partida. */
export interface DatosDelPlan {
  /** Valoración de la última prueba de nivel: da las cargas de partida y puede bajar el nivel. */
  valoracion?: ValoracionDePrueba;
  /** Lo registrado en las sesiones hechas (`historialDe`): la carga sugerida sale de ahí. */
  historial?: readonly RegistroDeEjercicio[];
  /** Semana anterior guardada: el motor conserva sus ejercicios mientras sigan permitidos. */
  anterior?: SemanaDeEntreno;
  /** Lo hecho en cada semana pasada (`semanasHechasHasta`): decide la semana del bloque. */
  semanasHechas?: readonly SemanaHecha[];
  /** Para rehacer una semana ya guardada: el mismo inicio, bloque, semana del bloque y semilla. */
  fija?: { inicio: string; bloques: number; semanaDelBloque: number; semilla: number };
}

/** El contexto del motor para el perfil (con la valoración de la prueba, si la hay). */
export function contextoDePerfil(
  perfil: Perfil,
  hoy: string,
  catalogo: CatalogoDeEntreno,
  valoracion?: ValoracionDePrueba,
): { ok: true; contexto: ContextoDeEntreno } | EntrenoSinPlan {
  const persona = personaDe(perfil, hoy);
  if (persona === null) return sinPlan(perfil, 'datos-no-validos', undefined);
  const preparado = prepararEntreno({
    catalogo,
    preferencias: perfil.entreno,
    persona,
    ...(valoracion !== undefined ? { valoracion } : {}),
  });
  if (!preparado.ok) return sinPlan(perfil, preparado.motivo, preparado.detalle, preparado.limitaciones);
  return { ok: true, contexto: preparado.contexto };
}


/**
 * El plan de la semana del perfil para el día indicado (AAAA-MM-DD). La misma entrada da
 * siempre el mismo plan, y cualquier día de la misma semana también. Sin prueba de nivel ni
 * registros, las cargas son provisionales («a elegir»), como las da el motor.
 */
export function entrenoDePerfil(perfil: Perfil, hoy: string, catalogo: CatalogoDeEntreno, datos: DatosDelPlan = {}): EntrenoDePerfil {
  let bloque: BloqueDeHoy;
  try {
    bloque = bloqueDeHoy(perfil, hoy, datos.semanasHechas ?? []);
  } catch {
    return sinPlan(perfil, 'datos-no-validos', undefined);
  }
  const { fija } = datos;
  if (fija !== undefined) bloque = { ...bloque, inicio: fija.inicio, bloques: fija.bloques, semanaDelBloque: fija.semanaDelBloque };
  const preparado = contextoDePerfil(perfil, hoy, catalogo, datos.valoracion);
  if (!preparado.ok) return preparado;

  const generada = generarSemana(preparado.contexto, {
    semilla: fija?.semilla ?? semillaDelBloque(bloque.inicio, bloque.bloques),
    semanaDelBloque: bloque.semanaDelBloque,
    fechaLunes: bloque.fechaLunes,
    ...(datos.historial !== undefined ? { historial: datos.historial } : {}),
    ...(datos.anterior !== undefined ? { anterior: datos.anterior } : {}),
  });
  if (!generada.ok) return sinPlan(perfil, generada.motivo, generada.detalle);
  return { ok: true, contexto: preparado.contexto, semana: generada.semana, bloque };
}

/* --- Avisos del motor, ordenados para la pantalla --- */

export type MotivoPrudente = Extract<AvisoDeEntreno, { tipo: 'modo-prudente' }>['motivo'];
export type VolumenBajo = Extract<AvisoDeEntreno, { tipo: 'volumen-bajo' }>;
/** Lo que el motor dice de un plan con sesiones de muy pocos ejercicios (E15 del revisor). */
export type PlanIncompleto = Omit<Extract<AvisoDeEntreno, { tipo: 'plan-incompleto' }>, 'tipo'>;

export interface AvisosOrdenados {
  /** Motivos del modo prudente, sin repetir. Vacío si no hay modo prudente. */
  prudente: MotivoPrudente[];
  /** Zonas con limitación reconocida («rodilla», «lumbar»…). */
  zonas: string[];
  /** Alguna limitación habla de salud o no se reconoce: consultar antes de empezar. */
  consultarPorSalud: boolean;
  materialSinReconocer: string[];
  limitacionesSinReconocer: string[];
  diasLimitados?: { pedidos: number; programados: number };
  /** Hay sesiones de fuerza de muy pocos ejercicios: grupos sin ejercicio y cuántos tiene la más corta, del motor. */
  planIncompleto?: PlanIncompleto;
  volumenBajo: VolumenBajo[];
  huecosSinEjercicio: string[];
  cargasProvisionales: number;
  diasSeguidos: [Dia, Dia][];
}

/** Grupos cuyo volumen bajo por falta de tiempo no se avisa (RE8). Las series siguen en la tabla de volumen. */
export const GRUPOS_SIN_AVISO_POR_TIEMPO: readonly GrupoMuscular[] = ['abdomen', 'gemelos'];

export function ordenarAvisos(avisos: readonly AvisoDeEntreno[]): AvisosOrdenados {
  const r: AvisosOrdenados = {
    prudente: [],
    zonas: [],
    consultarPorSalud: false,
    materialSinReconocer: [],
    limitacionesSinReconocer: [],
    volumenBajo: [],
    huecosSinEjercicio: [],
    cargasProvisionales: 0,
    diasSeguidos: [],
  };
  for (const a of avisos) {
    switch (a.tipo) {
      case 'modo-prudente':
        if (!r.prudente.includes(a.motivo)) r.prudente.push(a.motivo);
        break;
      case 'consultar-profesional':
        if (a.zona === 'salud') r.consultarPorSalud = true;
        else if (!r.zonas.includes(a.zona)) r.zonas.push(a.zona);
        break;
      case 'texto-no-reconocido':
        (a.campo === 'material' ? r.materialSinReconocer : r.limitacionesSinReconocer).push(a.texto);
        break;
      case 'dias-de-fuerza-limitados':
        r.diasLimitados = { pedidos: a.pedidos, programados: a.programados };
        break;
      case 'volumen-bajo':
        // RE8 del revisor: zona media y gemelos se quedan cortos casi siempre por tiempo; no se
        // avisa cada semana. Sí se avisa si no hay ningún ejercicio posible para ellos.
        if (a.causa === 'tiempo-o-topes' && GRUPOS_SIN_AVISO_POR_TIEMPO.includes(a.grupo)) break;
        r.volumenBajo.push(a);
        break;
      case 'hueco-sin-ejercicio':
        if (!r.huecosSinEjercicio.includes(a.hueco)) r.huecosSinEjercicio.push(a.hueco);
        break;
      case 'plan-incompleto':
        r.planIncompleto = { grupos: [...a.grupos], ejercicios: a.ejercicios, sinBandasNiMancuernas: a.sinBandasNiMancuernas };
        break;
      case 'cargas-provisionales':
        r.cargasProvisionales = a.ejercicios;
        break;
      case 'dias-seguidos':
        r.diasSeguidos.push(a.dias);
        break;
    }
  }
  return r;
}

/* --- Consultas sobre la semana --- */

export function sesionDelDia(semana: SemanaDeEntreno, dia: Dia): SesionDeEntreno | undefined {
  return semana.sesiones.find((s) => s.dia === dia);
}

/** Sesión con series: la que se puede hacer en modo sesión. */
export function esDeFuerza(sesion: SesionDeEntreno): boolean {
  return sesion.tipo !== 'cardio' && sesion.tipo !== 'descanso' && sesion.ejercicios.length > 0;
}

/** La siguiente sesión de fuerza después de `dia`, dando la vuelta a la semana. */
export function proximaSesion(semana: SemanaDeEntreno, dia: Dia): SesionDeEntreno | undefined {
  const desde = DIAS.indexOf(dia);
  for (let i = 1; i <= DIAS_POR_SEMANA; i++) {
    const candidata = sesionDelDia(semana, DIAS[(desde + i) % DIAS_POR_SEMANA] ?? 'lun');
    if (candidata && esDeFuerza(candidata)) return candidata;
  }
  return undefined;
}

/** Grupos con objetivo semanal, con sus series previstas y su rango (todo del motor). */
export function volumenConObjetivo(semana: SemanaDeEntreno): { grupo: GrupoMuscular; series: number; min: number; objetivo: number; max: number }[] {
  return GRUPOS_CON_OBJETIVO.map((grupo) => ({ grupo, series: semana.volumen[grupo], ...semana.rangos[grupo] }));
}

/* --- Cambios de la vida real (en memoria en esta versión) --- */

/** Ejercicios por los que se puede cambiar el `indice` de la sesión, según el motor, sin repetir uno que ya esté. */
export function opcionesDeCambio(ctx: ContextoDeEntreno, sesion: SesionDeEntreno, indice: number): EjercicioDelMotor[] {
  const actual = sesion.ejercicios[indice];
  if (actual === undefined) return [];
  const enLaSesion = new Set(sesion.ejercicios.map((e) => e.ejercicioId));
  return equivalentesDe(ctx, actual.ejercicioId, actual.hueco).filter((e) => !enLaSesion.has(e.id));
}

const EPSILON = 1e-9;

/**
 * La semana con unas sesiones nuevas: el volumen lo vuelve a contar el motor y los avisos de
 * volumen bajo se rehacen con los rangos que dio el motor. El motor no tiene una función que
 * rehaga los avisos de una semana ya generada; esto sigue su misma regla (generador.ts).
 * Del aviso de plan incompleto solo se quitan los grupos que con el cambio ya tienen ejercicio:
 * cambiar un ejercicio no cambia cuántos tiene cada sesión.
 */
function conSesiones(ctx: ContextoDeEntreno, semana: SemanaDeEntreno, sesiones: SesionDeEntreno[]): SemanaDeEntreno {
  const volumen = volumenDe(sesiones, ctx.porId);
  const anteriores = semana.avisos.filter((a): a is VolumenBajo => a.tipo === 'volumen-bajo');
  const conEjercicio = (grupo: GrupoMuscular): boolean =>
    sesiones.some((s) => s.ejercicios.some((e) => ctx.porId.get(e.ejercicioId)?.musculosPrincipales.some((m) => MUSCULOS_DE_GRUPO[grupo].includes(m)) ?? false));
  const avisos: AvisoDeEntreno[] = semana.avisos
    .filter((a) => a.tipo !== 'volumen-bajo')
    .map((a) => (a.tipo === 'plan-incompleto' ? { ...a, grupos: a.grupos.filter((g) => !conEjercicio(g)) } : a));
  if (!semana.descarga) {
    for (const grupo of GRUPOS_CON_OBJETIVO) {
      const antes = anteriores.find((a) => a.grupo === grupo);
      const minimo = semana.rangos[grupo].min;
      if (minimo === 0) {
        // Grupo sin ningún ejercicio posible: ningún cambio lo arregla; se mantiene el aviso del motor.
        if (antes) avisos.push({ ...antes, series: volumen[grupo] });
      } else if (volumen[grupo] < minimo - EPSILON) {
        avisos.push({ tipo: 'volumen-bajo', grupo, series: volumen[grupo], minimo, causa: antes?.causa ?? 'tiempo-o-topes' });
      }
    }
  }
  return { ...semana, sesiones, volumen, avisos };
}

/** Cambia un ejercicio de la sesión de `dia` por `nuevoId`, con `cambiarEjercicio` del motor. */
export function cambiarEnLaSemana(
  ctx: ContextoDeEntreno,
  semana: SemanaDeEntreno,
  dia: Dia,
  indice: number,
  nuevoId: string,
): { ok: true; semana: SemanaDeEntreno } | SinPlan {
  const sesion = sesionDelDia(semana, dia);
  if (sesion === undefined) return { ok: false, motivo: 'dia-no-valido' };
  const r = cambiarEjercicio(ctx, sesion, indice, nuevoId, { semanaDelBloque: semana.semanaDelBloque });
  if (!r.ok) return r;
  return { ok: true, semana: conSesiones(ctx, semana, semana.sesiones.map((s) => (s.dia === dia ? r.sesion : s))) };
}

/** Mueve la sesión de `desde` a `hasta` (o las intercambia), con `moverSesion` del motor. */
export function moverEnLaSemana(semana: SemanaDeEntreno, desde: Dia, hasta: Dia): { ok: true; semana: SemanaDeEntreno } | SinPlan {
  if (desde === hasta) return { ok: false, motivo: 'dia-no-valido', detalle: 'mismo día' };
  return moverSesion(semana, desde, hasta);
}

/** Fecha (AAAA-MM-DD) de cada día de la semana que empieza en `fechaLunes`. */
export function fechaDelDia(fechaLunes: string, dia: Dia): string {
  return sumarDias(fechaLunes, DIAS.indexOf(dia));
}
