/**
 * Huecos de las respuestas preparadas (src/ia/expertos/preparadas.ts): las cifras y nombres
 * que piden sus plantillas, ya calculados por el motor y la capa de datos. Aquí solo se les da
 * formato y se elige la variante de cada petición. Código puro, sin React ni base de datos.
 *
 * Una petición rápida solo se enseña si su plantilla se puede rellenar entera: nunca un texto
 * con huecos. Las de salud se enseñan siempre (04-voz-y-expertos.md, 3.8).
 */
import type { Experto, PeticionRapida, RespuestaPreparada } from '../../ia';
import { formatearCifra } from '../../ui/formato';

/** Lo que hace falta para rellenar las plantillas. Cada parte falta si no hay de dónde sacarla. */
export interface FuenteDeHuecos {
  dieta?: {
    /** Objetivo del día del plan, lo consumido y lo que queda (`totalesDelDia`). */
    objetivo: { kcal: number; proteinaG: number };
    consumido: { kcal: number; proteinaG: number };
    queda: { kcal: number; proteinaG: number };
    /** Comidas del plan de hoy aún sin registro, en orden, con su nombre ya escrito. */
    pendientes: readonly { nombre: string; proteinaG: number }[];
  };
  agua?: { objetivoMl: number; registradaMl: number; mlPorVaso: number };
  entreno?: {
    /** La sesión de hoy, o nada si hoy es de descanso. */
    hoy?: {
      nombre: string;
      ejercicios: number;
      minutos: number;
      /** El primer ejercicio, si se puede decir con kilos (si no, la plantilla no vale). */
      primero?: { nombre: string; series: number; repeticiones: string; kg?: number };
    };
    proxima?: { dia: string; nombre: string };
  };
  /** Calorías de mantenimiento validadas por el motor (pasar a mantenimiento). */
  mantenimientoKcal?: number;
}

/** Peticiones que hablan de salud: se enseñan siempre, aunque falten datos. */
export const PETICIONES_DE_SALUD: readonly string[] = ['me-duele', 'me-encuentro-mal', 'medicacion-o-diagnostico', 'pregunta-libre'];

function entero(valor: number): string {
  return formatearCifra(Math.round(valor));
}

function litros(ml: number): string {
  return formatearCifra(ml / 1000, 1);
}

/** Las cifras con el formato de la app (coma decimal, espacio fino). Solo se ponen las que tienen sentido. */
export function huecosDe(fuente: FuenteDeHuecos): Record<string, string> {
  const h: Record<string, string> = {};
  const d = fuente.dieta;
  if (d !== undefined) {
    h.kcal_objetivo = entero(d.objetivo.kcal);
    h.kcal_consumidas = entero(d.consumido.kcal);
    h.proteina_g = entero(d.objetivo.proteinaG);
    h.proteina_consumida_g = entero(d.consumido.proteinaG);
    // «Te quedan…» y «te faltan…» solo si de verdad queda algo.
    if (d.queda.kcal >= 1) h.kcal_restantes = entero(d.queda.kcal);
    if (d.queda.proteinaG >= 1) h.proteina_restante_g = entero(d.queda.proteinaG);
    if (d.pendientes.length > 0) {
      h.comidas_restantes = String(d.pendientes.length);
      h.lista_comidas_restantes = d.pendientes.map((p) => p.nombre).join(', ');
      const siguiente = d.pendientes[0];
      if (siguiente !== undefined) {
        h.comida_siguiente = siguiente.nombre;
        h.proteina_comida_g = entero(siguiente.proteinaG);
      }
    }
  }
  const a = fuente.agua;
  if (a !== undefined) {
    h.agua_objetivo_l = litros(a.objetivoMl);
    h.agua_registrada_l = litros(a.registradaMl);
    const faltan = a.objetivoMl - a.registradaMl;
    if (faltan > 0 && a.mlPorVaso > 0) {
      h.agua_restante_l = litros(faltan);
      h.vasos_restantes = String(Math.ceil(faltan / a.mlPorVaso));
    }
  }
  const e = fuente.entreno;
  if (e?.hoy !== undefined) {
    h.sesion_nombre = e.hoy.nombre;
    h.sesion_num_ejercicios = String(e.hoy.ejercicios);
    h.sesion_duracion_min = entero(e.hoy.minutos);
    const p = e.hoy.primero;
    if (p !== undefined) {
      h.ejercicio = p.nombre;
      h.series = String(p.series);
      h.repeticiones = p.repeticiones;
      if (p.kg !== undefined) h.carga_sugerida_kg = formatearCifra(p.kg, Number.isInteger(p.kg) ? 0 : 1);
    }
  }
  if (e?.proxima !== undefined) {
    h.proxima_sesion_dia = e.proxima.dia;
    h.proxima_sesion_nombre = e.proxima.nombre;
  }
  if (fuente.mantenimientoKcal !== undefined) h.kcal_mantenimiento = entero(fuente.mantenimientoKcal);
  return h;
}

/** Qué variante de la plantilla toca ahora, según los datos y el experto con el que se habla. */
export function varianteDe(id: string, experto: Experto, fuente: FuenteDeHuecos): string {
  switch (id) {
    case 'que-me-queda':
      return fuente.dieta !== undefined && fuente.dieta.pendientes.length === 0 ? 'nada' : 'principal';
    case 'que-toca':
      return fuente.entreno !== undefined && fuente.entreno.hoy === undefined ? 'descanso' : 'principal';
    case 'me-encuentro-mal':
      return experto;
    default:
      return 'principal';
  }
}

type Responder = (id: string, variante: string, huecos: Readonly<Record<string, string>>) => RespuestaPreparada;

/** Las peticiones que se pueden contestar ahora: las de salud siempre; las demás, solo si no falta ningún dato. */
export function peticionesDisponibles(
  peticiones: readonly PeticionRapida[],
  experto: Experto,
  fuente: FuenteDeHuecos,
  responder: Responder,
): PeticionRapida[] {
  const huecos = huecosDe(fuente);
  return peticiones.filter((p) => PETICIONES_DE_SALUD.includes(p.id) || responder(p.id, varianteDe(p.id, experto, fuente), huecos).ok);
}

/**
 * Variante que corresponde a cada botón de una respuesta preparada (la de «Me duele algo»).
 * `undefined`: el botón no lleva a otra plantilla y lo atiende la pantalla.
 */
export const VARIANTE_DEL_BOTON: Readonly<Record<string, string>> = {
  Agujetas: 'agujetas',
  'Molestia al moverme': 'molestia',
  'Dolor fuerte o que no se va': 'dolor-fuerte',
};
