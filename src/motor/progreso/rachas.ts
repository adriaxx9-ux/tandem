/**
 * Rachas: días seguidos con registro y semanas seguidas con las sesiones previstas hechas.
 *
 * Regla del hueco (criterio propio, docs/motor-progreso.md, apartado 5): un día en blanco
 * aislado no rompe la racha, pero tampoco suma; como mucho se perdona uno cada siete días.
 * Dos días en blanco seguidos sí la cierran. Con las semanas, lo mismo: una semana incompleta
 * aislada no rompe, como mucho una cada cuatro. El día (o la semana) en curso nunca rompe nada:
 * todavía no ha terminado.
 *
 * El motor solo da números. No hay «racha perdida» ni mensajes: una racha que se cierra
 * vuelve a 0 y queda la mejor marca.
 *
 * P8 (docs/referencias.md, apartado 22): la racha cuenta apuntar y entrenar, nunca «cumplir»
 * calorías, comer menos ni el peso. Ningún dato de aquí sirve para avisar de que «vas a perder la
 * racha»: `pendiente` solo dice que hoy aún no cuenta, y la pantalla no debe usarlo como amenaza.
 * Un descanso por enfermedad, dolor o viaje (`descansoPor`) no es una sesión prevista: no rompe
 * la racha de semanas.
 */
import { diasEntre, exigirFecha, lunesDe, sumarDias } from './fechas';
import { sesionPrevista, type DiaRegistrado } from './tipos';

/** Días que deben pasar entre dos días en blanco perdonados. */
export const DIAS_ENTRE_PERDONES = 7;
/** Semanas que deben pasar entre dos semanas incompletas perdonadas. */
export const SEMANAS_ENTRE_PERDONES = 4;

export interface Racha {
  /** Días (o semanas) cumplidos en la racha en curso. Los huecos perdonados no suman. 0 si no hay racha. */
  actual: number;
  /** Primer día (o lunes de la primera semana) de la racha en curso. */
  desde: string | null;
  /** Huecos perdonados dentro de la racha en curso. */
  perdonados: number;
  /**
   * El día de hoy (o esta semana) aún no cuenta: la racha sigue viva a la espera de lo que se haga.
   * No es un aviso: nunca debe convertirse en «vas a perder la racha» (P8).
   */
  pendiente: boolean;
  /** La racha más larga que ha habido, contando la actual. */
  mejor: number;
}

interface Cadena {
  inicio: number;
  fin: number;
  cumplidas: number;
  perdonadas: number;
  ultimoPerdon: number | null;
}

function hayPerdon(cadena: Cadena, hueco: number, entrePerdones: number): boolean {
  return cadena.ultimoPerdon === null || hueco - cadena.ultimoPerdon >= entrePerdones;
}

/** Agrupa posiciones cumplidas (enteros en orden, sin repetir) en cadenas, perdonando huecos sueltos. */
function cadenas(posiciones: readonly number[], entrePerdones: number): Cadena[] {
  const lista: Cadena[] = [];
  let actual: Cadena | null = null;
  for (const p of posiciones) {
    if (actual !== null && p - actual.fin === 1) {
      actual.fin = p;
      actual.cumplidas += 1;
    } else if (actual !== null && p - actual.fin === 2 && hayPerdon(actual, p - 1, entrePerdones)) {
      actual.fin = p;
      actual.cumplidas += 1;
      actual.perdonadas += 1;
      actual.ultimoPerdon = p - 1;
    } else {
      actual = { inicio: p, fin: p, cumplidas: 1, perdonadas: 0, ultimoPerdon: null };
      lista.push(actual);
    }
  }
  return lista;
}

/**
 * La racha en curso vista desde la posición `enCurso` (hoy, o esta semana), que todavía puede
 * cumplirse. Devuelve la cadena viva, o `null` si la última ya se cerró.
 */
function cadenaViva(lista: readonly Cadena[], enCurso: number, entrePerdones: number): Cadena | null {
  const ultima = lista[lista.length - 1];
  if (ultima === undefined) return null;
  const distancia = enCurso - ultima.fin;
  if (distancia <= 1) return ultima;
  // Ayer (o la semana pasada) quedó en blanco: sigue viva solo si ese hueco aún se puede perdonar.
  if (distancia === 2 && hayPerdon(ultima, enCurso - 1, entrePerdones)) return ultima;
  return null;
}

const ORIGEN = '2000-01-03'; // Un lunes cualquiera, para numerar días y semanas.

/**
 * Días seguidos con registro hasta `hoy`. `diasConRegistro` son las fechas en las que el usuario
 * apuntó algo (ver `diasConRegistroDe`); las repetidas y las posteriores a hoy no cuentan.
 */
export function rachaDeRegistro(diasConRegistro: readonly string[], hoy: string): Racha {
  exigirFecha(hoy);
  const hoyN = diasEntre(ORIGEN, hoy);
  const posiciones = [...new Set(diasConRegistro)]
    .map((f) => {
      exigirFecha(f);
      return diasEntre(ORIGEN, f);
    })
    .filter((n) => n <= hoyN)
    .sort((a, b) => a - b);
  const lista = cadenas(posiciones, DIAS_ENTRE_PERDONES);
  const viva = cadenaViva(lista, hoyN, DIAS_ENTRE_PERDONES);
  const mejor = Math.max(0, ...lista.map((c) => c.cumplidas));
  if (viva === null) return { actual: 0, desde: null, perdonados: 0, pendiente: false, mejor };
  return { actual: viva.cumplidas, desde: sumarDias(ORIGEN, viva.inicio), perdonados: viva.perdonadas, pendiente: viva.fin < hoyN, mejor };
}

/**
 * Fechas que cuentan como «día con registro»: alguna comida apuntada, agua, una sesión hecha o
 * el aviso de que ese día no se seguía el plan. Decir «hoy no» también es registrar: así nadie
 * tiene motivo para callárselo. Los pesajes y las medidas puede añadirlos quien llama.
 */
export function diasConRegistroDe(dias: readonly DiaRegistrado[]): string[] {
  return dias.filter((d) => d.comidas.length > 0 || d.aguaMl > 0 || d.sesion.hecha || d.saltado === true).map((d) => d.fecha);
}

export interface SemanaDeSesiones {
  /** Cualquier día de la semana; se toma su lunes. */
  lunes: string;
  /** Sesiones previstas tras los cambios de la vida real: un descanso por enfermedad o viaje no es una sesión prevista. */
  previstas: number;
  hechas: number;
}

/** Sesiones previstas y hechas de cada semana, a partir de los días. */
export function semanasDeSesiones(dias: readonly DiaRegistrado[]): SemanaDeSesiones[] {
  const porLunes = new Map<string, SemanaDeSesiones>();
  for (const d of dias) {
    const lunes = lunesDe(d.fecha);
    const s = porLunes.get(lunes) ?? { lunes, previstas: 0, hechas: 0 };
    if (sesionPrevista(d.sesion)) s.previstas += 1;
    if (d.sesion.hecha) s.hechas += 1;
    porLunes.set(lunes, s);
  }
  return [...porLunes.values()].sort((a, b) => (a.lunes < b.lunes ? -1 : 1));
}

/**
 * Semanas seguidas con todas las sesiones previstas hechas. Las semanas sin sesiones previstas
 * (o que no vienen en la lista) ni suman ni rompen. La semana en curso suma en cuanto se
 * completa y, mientras tanto, no rompe.
 */
export function rachaDeSemanas(semanas: readonly SemanaDeSesiones[], hoy: string): Racha {
  exigirFecha(hoy);
  const estaSemana = lunesDe(hoy);
  const porLunes = new Map<string, SemanaDeSesiones>();
  for (const s of semanas) {
    exigirFecha(s.lunes);
    const lunes = lunesDe(s.lunes);
    if (lunes <= estaSemana && s.previstas > 0) porLunes.set(lunes, { ...s, lunes });
  }
  const conPlan = [...porLunes.values()].sort((a, b) => (a.lunes < b.lunes ? -1 : 1));
  const cumplida = (s: SemanaDeSesiones): boolean => s.hechas >= s.previstas;
  // La semana en curso, si aún no está completa, no entra: ocupa la posición «en curso».
  const cerradas = conPlan.filter((s) => s.lunes < estaSemana || cumplida(s));
  const posiciones = cerradas.flatMap((s, i) => (cumplida(s) ? [i] : []));
  const lista = cadenas(posiciones, SEMANAS_ENTRE_PERDONES);
  const ultimaCerrada = cerradas[cerradas.length - 1];
  const enCursoCumplida = ultimaCerrada !== undefined && ultimaCerrada.lunes === estaSemana;
  const enCurso = enCursoCumplida ? cerradas.length - 1 : cerradas.length;
  const viva = cadenaViva(lista, enCurso, SEMANAS_ENTRE_PERDONES);
  const mejor = Math.max(0, ...lista.map((c) => c.cumplidas));
  if (viva === null) return { actual: 0, desde: null, perdonados: 0, pendiente: false, mejor };
  return { actual: viva.cumplidas, desde: cerradas[viva.inicio]!.lunes, perdonados: viva.perdonadas, pendiente: viva.fin < enCurso, mejor };
}
