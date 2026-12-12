/**
 * Junta lo leído de Salud en una ficha por día, con la forma que espera el almacén de la app
 * (`DiaDeSalud`, en `src/datos/salud/esquemas.ts`). Código puro; no importa nada de `src/datos/`.
 */
import type { DatosDeSalud } from './lectura';

export interface EntrenamientoLeido {
  hora?: string;
  /** Nunca vacío: si Salud no da el tipo, «Entrenamiento». */
  tipo: string;
  minutos: number;
  kcal?: number;
}

export interface DiaLeidoDeSalud {
  fecha: string;
  /** Horas de la noche que acaba ese día, con dos decimales. */
  suenoHoras?: number;
  /**
   * La cifra de sueño es tiempo en la cama, no tiempo dormido (lo normal sin reloj). El almacén
   * todavía no guarda este dato: quien lo use debe decidir qué hacer con él.
   */
  suenoSoloEnCama?: true;
  pulsoEnReposo?: number;
  caloriasActivas?: number;
  pasos?: number;
  /** Si hay varios pesos en el día, el primero (el de por la mañana). */
  pesoKg?: number;
  entrenamientos: EntrenamientoLeido[];
}

export const TIPO_DE_ENTRENO_SIN_NOMBRE = 'Entrenamiento';

/** Una ficha por cada día con algún dato, de más antiguo a más reciente. */
export function agruparPorDia(datos: DatosDeSalud): DiaLeidoDeSalud[] {
  const dias = new Map<string, DiaLeidoDeSalud>();
  const delDia = (fecha: string): DiaLeidoDeSalud => {
    let dia = dias.get(fecha);
    if (!dia) {
      dia = { fecha, entrenamientos: [] };
      dias.set(fecha, dia);
    }
    return dia;
  };

  // `datos.peso` llega ordenado por hora: el primero de cada día es el más temprano.
  for (const peso of datos.peso) {
    const dia = delDia(peso.fecha);
    if (dia.pesoKg === undefined) dia.pesoKg = peso.kg;
  }
  for (const pulso of datos.pulso) delDia(pulso.fecha).pulsoEnReposo = pulso.lpm;
  for (const activas of datos.activas) delDia(activas.fecha).caloriasActivas = activas.kcal;
  for (const pasos of datos.pasos) delDia(pasos.fecha).pasos = pasos.pasos;
  for (const noche of datos.sueno) {
    const dia = delDia(noche.fecha);
    dia.suenoHoras = Math.round((noche.minutos / 60) * 100) / 100;
    if (noche.precision === 'en-cama') dia.suenoSoloEnCama = true;
  }
  for (const entreno of datos.entrenos) {
    delDia(entreno.fecha).entrenamientos.push({
      ...(entreno.hora === null ? {} : { hora: entreno.hora }),
      tipo: entreno.tipo === '' ? TIPO_DE_ENTRENO_SIN_NOMBRE : entreno.tipo,
      minutos: entreno.minutos,
      ...(entreno.kcal === undefined ? {} : { kcal: entreno.kcal }),
    });
  }

  return [...dias.values()].sort((a, b) => a.fecha.localeCompare(b.fecha));
}
