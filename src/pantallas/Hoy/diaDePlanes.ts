/**
 * Lo que Hoy enseña de los planes de dieta y de entrenamiento guardados. Se carga con `import()`
 * (PantallaHoy.tsx). No genera
 * ningún plan: solo lee los que ya guardaron esas pantallas. Las cifras las suma la capa de datos.
 */
import { leerPlanDeDietaVigente } from '../../datos/dieta/planDeDieta';
import { leerSemanaDeEntreno } from '../../datos/entreno/plan';
import { leerSesionesDelDia } from '../../datos/entreno/sesiones';
import { leerAguaDelDia, totalDeAgua } from '../../datos/registro/agua';
import { leerComidasDelDia, registrarComida } from '../../datos/registro/comidas';
import { consumidoEn } from '../../datos/registro/totalesDelDia';
import type { Cantidades, ComidaDelDia, Macro, ObjetivoDelDia } from '../../motor/progreso';
import { NOMBRE_DEL_MOMENTO } from '../Dieta/textosDeDieta';
import { nombreDeSesion } from '../Entreno/textosDeEntreno';
import { lunesDe } from '../../motor/progreso';
import { sumarDias } from '../../ui/fecha';

const DIAS = ['lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom'] as const;
const MACROS: readonly Macro[] = ['proteinaG', 'grasaG', 'carbohidratosG'];
const CERO: Cantidades = { kcal: 0, proteinaG: 0, grasaG: 0, carbohidratosG: 0 };

export interface ComidaPendiente {
  posicion: number;
  momento: string;
  nombre: string;
  /** Lo que el plan pretendía para esa comida. */
  objetivo: Cantidades;
}

export interface DiaDePlanes {
  /** El día del plan de dieta guardado, o `null` si no hay plan que cubra hoy. */
  dieta: { objetivo: ObjetivoDelDia; comidas: { momento: string; kcal: number }[] } | null;
  /** Nombre de cada comida del plan, por posición. */
  nombres: string[];
  registrado: (ComidaDelDia & { comida: number | null })[];
  /** Lo consumido hoy, sumado por la capa de datos. Los macros que no se saben cuentan 0. */
  consumido: Cantidades;
  macrosDesconocidos: Macro[];
  pendientes: ComidaPendiente[];
  /** `undefined`: no hay semana de entrenamiento guardada. `null`: hoy se descansa. */
  sesion: { tipo: string; minutos: number; hecha: boolean; nombre: string } | null | undefined;
  aguaMl: number;
}

function sumar(a: Cantidades, b: Cantidades): Cantidades {
  return { kcal: a.kcal + b.kcal, proteinaG: a.proteinaG + b.proteinaG, grasaG: a.grasaG + b.grasaG, carbohidratosG: a.carbohidratosG + b.carbohidratosG };
}

export async function leerDiaDePlanes(hoy: string): Promise<DiaDePlanes> {
  const lunes = lunesDe(hoy);
  const [plan, comidas, semana, sesionesHechas, agua] = await Promise.all([
    leerPlanDeDietaVigente(hoy),
    leerComidasDelDia(hoy),
    leerSemanaDeEntreno(lunes),
    leerSesionesDelDia(hoy),
    leerAguaDelDia(hoy),
  ]);

  const indice = plan === null ? -1 : Math.round((Date.parse(`${hoy}T00:00:00Z`) - Date.parse(`${plan.inicio}T00:00:00Z`)) / 86_400_000);
  const diaDelPlan = plan?.dias[indice];
  const registrado = comidas.map((c) => {
    const desconocidos = c.estimacion === null ? [] : MACROS.filter((m) => c.estimacion?.[m] === undefined);
    return {
      estado: c.estado,
      comida: c.comida,
      consumido: consumidoEn(c),
      ...(desconocidos.length > 0 ? { macrosDesconocidos: desconocidos } : {}),
      ...(c.aproximada ? { aproximada: true } : {}),
    };
  });
  const conRegistro = new Set(comidas.map((c) => c.comida));
  const pendientes: ComidaPendiente[] =
    diaDelPlan === undefined
      ? []
      : diaDelPlan.comidas
          .map((c, posicion) => ({ posicion, momento: c.momento, nombre: NOMBRE_DEL_MOMENTO[c.momento], objetivo: c.objetivo }))
          .filter((c) => !conRegistro.has(c.posicion));

  let sesion: DiaDePlanes['sesion'];
  if (semana !== null) {
    const deHoy = semana.semana.sesiones.find(
      (s) => s.tipo !== 'descanso' && (s.fecha ?? sumarDias(semana.fechaLunes, DIAS.indexOf(s.dia))) === hoy,
    );
    sesion = deHoy === undefined ? null : { tipo: deHoy.tipo, minutos: deHoy.minutosEstimados, hecha: sesionesHechas.length > 0, nombre: nombreDeSesion(deHoy) };
  }

  return {
    dieta:
      diaDelPlan === undefined
        ? null
        : { objetivo: diaDelPlan.objetivo, comidas: diaDelPlan.comidas.map((c) => ({ momento: c.momento, kcal: c.objetivo.kcal })) },
    nombres: diaDelPlan === undefined ? [] : diaDelPlan.comidas.map((c) => NOMBRE_DEL_MOMENTO[c.momento]),
    registrado,
    consumido: registrado.reduce((total, r) => sumar(total, r.consumido), CERO),
    macrosDesconocidos: [...new Set(registrado.flatMap((r) => r.macrosDesconocidos ?? []))],
    pendientes,
    sesion,
    aguaMl: totalDeAgua(agua),
  };
}

/** Apunta una comida fuera de casa con una estimación de calorías (siempre aproximada). */
export async function apuntarComidaFuera(hoy: string, comida: ComidaPendiente, kcal: number): Promise<boolean> {
  const r = await registrarComida({
    fecha: hoy,
    comida: comida.posicion,
    momento: comida.momento,
    estado: 'fuera',
    alimentos: [],
    estimacion: { kcal },
    aproximada: true,
    fuente: 'usuario',
  });
  return r.ok;
}
