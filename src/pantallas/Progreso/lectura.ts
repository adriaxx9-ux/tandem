/**
 * Lo que Hoy y Progreso leen de la base. Solo lee y junta: las cifras las calcula el motor.
 * Estas funciones solo se usan desde pantallas que se cargan aparte (`lazy`), así que la
 * validación de la capa de datos no engorda el arranque.
 */
import { bd, guardarAjuste, leerAjuste } from '../../datos/bd';
import { leerPlanesDeDieta } from '../../datos/dieta/planDeDieta';
import { leerSemanasDeEntrenoEntre } from '../../datos/entreno/plan';
import { leerSesionesEntre } from '../../datos/entreno/sesiones';
import type { FilaFoto, FilaMedidas, FilaPesaje, FilaRevision } from '../../datos/progreso/esquemas';
import { leerFotos } from '../../datos/progreso/fotos';
import { leerMedidas } from '../../datos/progreso/medidas';
import { leerPesajes, pesosParaElMotor } from '../../datos/progreso/pesajes';
import { leerAjusteDePlanVigente, leerRevisiones } from '../../datos/progreso/revisiones';
import { aguaPorDia, leerAguaEntre } from '../../datos/registro/agua';
import { leerComidasEntre } from '../../datos/registro/comidas';
import { consumidoEn } from '../../datos/registro/totalesDelDia';
import { leerSaludEntre } from '../../datos/salud/salud';
import { leerVidaRealEntre } from '../../datos/vidaReal/vidaReal';
import type { Macro, Pesaje } from '../../motor/progreso';
import { sumarDias } from '../../ui/fecha';
import type { ComidaParaConstancia, PlanDeDietaParaConstancia, SemanaParaConstancia, TramoDeVidaReal } from './constancia';
import { fechasConSesionPrevista } from './constancia';
import type { AjusteLeido } from './planQueRigeDePerfil';

/** Ajuste guardado: el usuario ha ocultado las rachas (P8). Se guarda en la base y va en la copia. */
export const AJUSTE_RACHAS_OCULTAS = 'progreso.rachasOcultas';

/** Primer día que se mira para los pesos de Salud (no hay datos anteriores). */
const DESDE_SIEMPRE = '2000-01-01';

export interface BaseDeProgreso {
  /** Instante del último cambio del perfil: decide si el ajuste de la última revisión sigue valiendo. */
  perfilActualizado: string | undefined;
  /** Pesajes apuntados a mano, del más antiguo al más reciente. */
  pesajes: FilaPesaje[];
  /** Los pesos para el motor: los apuntados y, los días sin ninguno, el de Salud. */
  pesos: Pesaje[];
  ajusteLeido: AjusteLeido | null;
  revisiones: FilaRevision[];
}

/** Lo que necesitan las dos pantallas para saber qué plan rige y si toca revisión. */
export async function leerBaseDeProgreso(hoy: string): Promise<BaseDeProgreso> {
  const [fila, pesajes, salud, ajusteLeido, revisiones] = await Promise.all([
    bd.perfil.get('yo'),
    leerPesajes(),
    leerSaludEntre(DESDE_SIEMPRE, hoy),
    leerAjusteDePlanVigente(),
    leerRevisiones(),
  ]);
  return {
    perfilActualizado: fila?.actualizado,
    pesajes,
    pesos: pesosParaElMotor(pesajes, salud).map(({ fecha, pesoKg }) => ({ fecha, pesoKg })),
    ajusteLeido,
    revisiones,
  };
}

export async function leerRachasOcultas(): Promise<boolean> {
  return (await leerAjuste(AJUSTE_RACHAS_OCULTAS)) === true;
}

export async function guardarRachasOcultas(ocultas: boolean): Promise<void> {
  await guardarAjuste(AJUSTE_RACHAS_OCULTAS, ocultas);
}

export interface DatosDeConstancia {
  comidas: ComidaParaConstancia[];
  aguaPorDia: Map<string, number>;
  planesDeDieta: PlanDeDietaParaConstancia[];
  sesionesPrevistas: Set<string>;
  sesionesHechas: Set<string>;
  vidaReal: TramoDeVidaReal[];
}

const MACROS: readonly Macro[] = ['proteinaG', 'grasaG', 'carbohidratosG'];

/** Lo registrado entre dos días, en la forma que pide `diasRegistrados`. */
export async function leerDatosDeConstancia(desde: string, hasta: string): Promise<DatosDeConstancia> {
  const [comidas, agua, planes, semanas, sesiones, vidaReal] = await Promise.all([
    leerComidasEntre(desde, hasta),
    leerAguaEntre(desde, hasta),
    leerPlanesDeDieta(),
    leerSemanasDeEntrenoEntre(sumarDias(desde, -6), hasta),
    leerSesionesEntre(desde, hasta),
    leerVidaRealEntre(desde, hasta),
  ]);
  const semanasParaConstancia: SemanaParaConstancia[] = semanas.map((s) => ({ fechaLunes: s.fechaLunes, sesiones: s.semana.sesiones }));
  return {
    comidas: comidas.map((c): ComidaParaConstancia => {
      const desconocidos = c.estimacion === null ? [] : MACROS.filter((m) => c.estimacion?.[m] === undefined);
      return {
        fecha: c.fecha,
        comida: c.comida,
        estado: c.estado,
        consumido: consumidoEn(c),
        ...(desconocidos.length > 0 ? { macrosDesconocidos: desconocidos } : {}),
        ...(c.aproximada ? { aproximada: true } : {}),
      };
    }),
    aguaPorDia: aguaPorDia(agua),
    planesDeDieta: planes.map((p) => ({ id: p.id, inicio: p.inicio, dias: p.dias })),
    sesionesPrevistas: fechasConSesionPrevista(semanasParaConstancia),
    sesionesHechas: new Set(sesiones.map((s) => s.fecha)),
    vidaReal: vidaReal.map((v) => ({ tipo: v.tipo, desde: v.desde, hasta: v.hasta })),
  };
}

export async function leerMedidasYFotos(): Promise<{ medidas: FilaMedidas[]; fotos: FilaFoto[] }> {
  const [medidas, fotos] = await Promise.all([leerMedidas(), leerFotos()]);
  return { medidas, fotos };
}
