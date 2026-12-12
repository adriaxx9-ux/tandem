/**
 * Lo que Nuria y Tomás necesitan saber, leído del dispositivo y calculado por el motor:
 * el bloque de datos del chat (`DatosDelContexto`), los planes con los que se validan las
 * propuestas (`EntornoDeAcciones`) y las cifras de las respuestas preparadas.
 *
 * Aquí no se calcula ninguna cifra: se piden al motor (plan base, dieta, entreno) y a la capa
 * de datos (lo registrado hoy). Este archivo solo se carga con `import()` desde la pantalla.
 *
 * Los planes de dieta y de entreno solo se leen si `planes` lo permite: hasta que el revisor
 * apruebe sus motores, esas pestañas solo existen en desarrollo (CLAUDE.md), y los expertos
 * no deben hablar de planes que el usuario aún no puede ver.
 */
import { cargarCatalogo as cargarAlimentos } from '../../datos/alimentos/base';
import { cargarCatalogo as cargarEjercicios } from '../../datos/ejercicios/base';
import { datosFisicosDe, edadEnFecha, type Perfil } from '../../datos/perfil';
import { leerAguaDelDia, totalDeAgua } from '../../datos/registro/agua';
import { leerComidasDelDia } from '../../datos/registro/comidas';
import type { IdentidadDePlan } from '../../datos/registro/menu';
import { totalesDelDia } from '../../datos/registro/totalesDelDia';
import type { DatosDelContexto, EntornoDeAcciones } from '../../ia';
import type { ContextoDeDieta, DiaDeDieta } from '../../motor/dieta';
import type { EntradaDePlan } from '../../motor/plan';
import { abrirPlanDeDieta } from '../Dieta/planGuardado';
import { NOMBRE_DEL_MOMENTO } from '../Dieta/textosDeDieta';
import { diaDeHoyDe, esDeFuerza, proximaSesion, sesionDelDia } from '../Entreno/entrenoDePerfil';
import { cargarPlan, type EntrenoConPlan } from '../Entreno/guardadoDeEntreno';
import { NOMBRE_DEL_DIA, nombreDeSesion, rango } from '../Entreno/textosDeEntreno';
import { planDePerfil } from '../Plan/planDePerfil';
import type { FuenteDeHuecos } from './huecos';

/** Mililitros de un vaso, como en el registro de agua de Dieta (04-voz-y-expertos.md: «+1 vaso · 250 ml»). */
const ML_POR_VASO = 250;

export interface PlanesVisibles {
  dieta: boolean;
  entreno: boolean;
}

/** Por defecto, los mismos planes que enseña la app: los dos (motores aprobados por el revisor científico). */
export const PLANES_POR_DEFECTO: PlanesVisibles = { dieta: true, entreno: true };

export interface DatosDeExpertos {
  datos: Omit<DatosDelContexto, 'notas' | 'resumen'>;
  /** Planes vigentes, sin las protecciones (esas salen de la conversación al validar). */
  acciones: EntornoDeAcciones;
  fuente: FuenteDeHuecos;
  /** Para guardar los cambios de dieta. */
  dieta?: {
    plan: IdentidadDePlan;
    dias: readonly DiaDeDieta[];
    /** Contexto del motor de cada día: un día pasado de un plan rehecho tras una revisión lleva el de su objetivo. */
    contextoDelDia: (dia: Pick<DiaDeDieta, 'objetivo'>) => ContextoDeDieta;
  };
  /** Para guardar los cambios de entreno. */
  entreno?: { entreno: EntrenoConPlan; pruebaId: number | undefined };
}

/**
 * Entrada del plan base tal como sale del perfil. El ritmo no hace falta: la validación de
 * «ajustar plan» no hereda el anterior (src/ia/acciones.ts).
 */
export function entradaDePlan(perfil: Perfil, hoy: string): EntradaDePlan {
  const { tipo, pesoDeseadoKg } = perfil.objetivo;
  return {
    fisicos: datosFisicosDe(perfil, hoy),
    actividad: perfil.actividad,
    objetivo: tipo,
    saludDelicada: perfil.saludDelicada,
    requiereProfesional: perfil.requiereProfesional,
    ...(tipo !== 'mantener' && pesoDeseadoKg !== undefined ? { pesoDeseadoKg } : {}),
  };
}

function datosDelPerfil(perfil: Perfil, hoy: string): DatosDeExpertos['datos'] {
  return {
    hoy,
    persona: {
      sexo: perfil.sexo,
      edad: edadEnFecha(perfil.fechaNacimiento, hoy),
      alturaCm: perfil.alturaCm,
      pesoKg: perfil.pesoKg,
      actividad: perfil.actividad,
      saludDelicada: perfil.saludDelicada,
      requiereProfesional: perfil.requiereProfesional,
    },
    objetivo: {
      tipo: perfil.objetivo.tipo,
      ...(perfil.objetivo.pesoDeseadoKg !== undefined ? { pesoDeseadoKg: perfil.objetivo.pesoDeseadoKg } : {}),
      ...(perfil.objetivo.fechaLimite !== undefined ? { fechaLimite: perfil.objetivo.fechaLimite } : {}),
    },
    comida: {
      dieta: perfil.comida.dieta,
      comidasAlDia: perfil.comida.comidasAlDia,
      minutosDeCocina: perfil.comida.minutosDeCocina,
      alergias: perfil.comida.alergias,
      gustan: perfil.comida.gustan,
      noGustan: perfil.comida.noGustan,
    },
    entreno: {
      experiencia: perfil.entreno.experiencia,
      dias: perfil.entreno.dias,
      minutosPorSesion: perfil.entreno.minutosPorSesion,
      lugar: perfil.entreno.lugar,
      material: perfil.entreno.material,
      limitaciones: perfil.entreno.limitaciones,
    },
  };
}

async function anadirDieta(r: DatosDeExpertos, perfil: Perfil, hoy: string, ahora: Date, aguaObjetivoMl: number): Promise<void> {
  const catalogo = await cargarAlimentos();
  const abierto = await abrirPlanDeDieta(perfil, hoy, catalogo, { ahora });
  if (!abierto.ok) return;
  const semilla = abierto.plan.semilla;
  r.datos.dieta = abierto.dias;
  // Para el chat, el contexto de hoy en adelante (lo que proponen los expertos). Al aplicar una
  // propuesta, `entornoParaLaPropuesta` usa el del día que nombra: cada día tiene su objetivo.
  r.acciones.dieta = { contexto: abierto.contexto, dias: abierto.dias, semilla };
  r.dieta = { plan: { inicio: abierto.inicio, semilla }, dias: abierto.dias, contextoDelDia: abierto.contextoDelDia };

  const diaDeHoy = abierto.dias.find((d) => d.fecha === hoy);
  const [registros, agua] = await Promise.all([leerComidasDelDia(hoy), leerAguaDelDia(hoy)]);
  if (diaDeHoy !== undefined) {
    const t = totalesDelDia(hoy, diaDeHoy, registros);
    r.fuente.dieta = {
      objetivo: t.objetivo,
      consumido: t.consumido,
      queda: t.queda,
      pendientes: t.comidasPendientes.flatMap((i) => {
        const comida = diaDeHoy.comidas[i];
        return comida === undefined ? [] : [{ nombre: NOMBRE_DEL_MOMENTO[comida.momento].toLowerCase(), proteinaG: comida.totales.proteinaG }];
      }),
    };
  }
  r.fuente.agua = { objetivoMl: aguaObjetivoMl, registradaMl: totalDeAgua(agua), mlPorVaso: ML_POR_VASO };
}

async function anadirEntreno(r: DatosDeExpertos, perfil: Perfil, hoy: string, ahora: Date): Promise<void> {
  const catalogo = await cargarEjercicios();
  const cargado = await cargarPlan(perfil, hoy, catalogo, ahora);
  if (!cargado.entreno.ok) return;
  const entreno = cargado.entreno;
  r.datos.semana = entreno.semana;
  r.acciones.entreno = { contexto: entreno.contexto, semana: entreno.semana };
  r.entreno = { entreno, pruebaId: cargado.prueba?.id };

  const dia = diaDeHoyDe(hoy);
  const deHoy = sesionDelDia(entreno.semana, dia);
  const proxima = proximaSesion(entreno.semana, dia);
  const hecha = cargado.hechasEstaSemana.some((s) => s.fecha === hoy);
  const primero = deHoy?.ejercicios[0];
  r.fuente.entreno = {
    ...(deHoy !== undefined && esDeFuerza(deHoy) && !hecha
      ? {
          hoy: {
            nombre: nombreDeSesion(deHoy),
            ejercicios: deHoy.ejercicios.length,
            minutos: deHoy.minutosEstimados,
            ...(primero !== undefined
              ? {
                  primero: {
                    nombre: primero.nombre,
                    series: primero.series,
                    repeticiones: rango(primero),
                    ...(primero.carga.tipo === 'kg' ? { kg: primero.carga.kg } : {}),
                  },
                }
              : {}),
          },
        }
      : {}),
    ...(proxima !== undefined ? { proxima: { dia: NOMBRE_DEL_DIA[proxima.dia], nombre: nombreDeSesion(proxima) } } : {}),
  };
}

/**
 * Lee y calcula todo lo que necesitan los expertos para la fecha `hoy`. Si una parte falla
 * (por ejemplo, un plan que no se puede abrir), los expertos siguen con lo demás.
 */
export async function cargarDatosDeExpertos(perfil: Perfil, hoy: string, ahora: Date, planes: PlanesVisibles = PLANES_POR_DEFECTO): Promise<DatosDeExpertos> {
  const r: DatosDeExpertos = { datos: datosDelPerfil(perfil, hoy), acciones: {}, fuente: {} };

  let aguaObjetivoMl: number | undefined;
  try {
    const base = planDePerfil(perfil, hoy);
    if (base.ok) {
      r.datos.plan = base.plan;
      r.acciones.plan = { entrada: entradaDePlan(perfil, hoy) };
      const entrenaHoy = (perfil.entreno.dias as readonly string[]).includes(diaDeHoyDe(hoy));
      aguaObjetivoMl = entrenaHoy ? base.aguaConEntrenoMl : base.plan.aguaMl;
    } else {
      r.datos.sinPlan = base.motivo;
    }
  } catch {
    // Datos fuera de los límites del motor: los expertos siguen sin plan.
  }

  const tareas: Promise<void>[] = [];
  if (planes.dieta && r.datos.plan !== undefined && aguaObjetivoMl !== undefined) {
    tareas.push(anadirDieta(r, perfil, hoy, ahora, aguaObjetivoMl).catch(() => undefined));
  }
  if (planes.entreno) tareas.push(anadirEntreno(r, perfil, hoy, ahora).catch(() => undefined));
  await Promise.all(tareas);
  return r;
}

/**
 * El entorno de acciones para revalidar una propuesta concreta: si es de dieta y nombra un día del
 * plan, con el contexto del motor de ESE día (`contextoDelDia`), no con el de hoy. Tras una revisión
 * semanal Dieta puede rehacer el menú desde hoy, y los días anteriores conservan su propio objetivo.
 */
export function entornoParaLaPropuesta(datos: DatosDeExpertos, json: unknown): EntornoDeAcciones {
  const { acciones, dieta } = datos;
  if (acciones.dieta === undefined || dieta === undefined || typeof json !== 'object' || json === null) return acciones;
  const fecha = (json as { dia?: unknown }).dia;
  if (typeof fecha !== 'string') return acciones;
  const dia = dieta.dias.find((d) => d.fecha === fecha.trim());
  return dia === undefined ? acciones : { ...acciones, dieta: { ...acciones.dieta, contexto: dieta.contextoDelDia(dia) } };
}
