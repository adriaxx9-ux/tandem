/**
 * Comidas registradas: lo que el usuario come en cada comida del día.
 *
 * Una fila por comida del plan y día (hecha según el plan, con cambios, fuera o saltada), más
 * las que hagan falta para los extras. Todo lo que entra se valida con `esquemaComidaRegistrada`.
 * Ninguna función lee el reloj: la fecha va dentro de lo que se registra o como parámetro.
 */
import type { AlimentoDelMotor, Comida } from '../../motor/dieta';
import { bd, type BaseTandem } from '../bd';
import {
  detalleDe,
  esquemaComidaRegistrada,
  esquemaFecha,
  fallo,
  type AlimentoComido,
  type ComidaRegistrada,
  type FilaComidaRegistrada,
  type ResultadoDeRegistro,
} from './esquemas';

function comprobarFecha(fecha: string): void {
  if (!esquemaFecha.safeParse(fecha).success) throw new RangeError(`Fecha no válida: ${fecha}`);
}

/** Orden de lectura: por día, por posición en el plan (los extras al final) y por orden de registro. */
function ordenar(filas: FilaComidaRegistrada[]): FilaComidaRegistrada[] {
  const posicion = (f: FilaComidaRegistrada): number => f.comida ?? Number.MAX_SAFE_INTEGER;
  return filas.sort((a, b) => a.fecha.localeCompare(b.fecha) || posicion(a) - posicion(b) || a.id - b.id);
}

/** Copia las cifras por 100 g de un alimento de la base, tal cual, junto a los gramos comidos. */
export function alimentoComido(alimento: AlimentoDelMotor, gramos: number): AlimentoComido {
  return {
    origen: 'base',
    alimentoId: alimento.id,
    nombre: alimento.nombre,
    gramos,
    por100g: {
      kcal: alimento.kcal,
      proteinaG: alimento.proteinaG,
      grasaG: alimento.grasaG,
      carbohidratosG: alimento.carbohidratosG,
    },
  };
}

/**
 * Lo que se registra al marcar una comida del plan como hecha tal cual: los alimentos y gramos
 * que tenía el plan en ese momento. Devuelve null si algún alimento no está en la base.
 */
export function comidaSegunPlan(
  fecha: string,
  indice: number,
  comida: Comida,
  porId: (id: string) => AlimentoDelMotor | undefined,
): ComidaRegistrada | null {
  const alimentos: AlimentoComido[] = [];
  for (const c of comida.componentes) {
    const alimento = porId(c.alimentoId);
    if (alimento === undefined) return null;
    alimentos.push(alimentoComido(alimento, c.gramos));
  }
  return {
    fecha,
    comida: indice,
    momento: comida.momento,
    estado: 'segun-plan',
    alimentos,
    estimacion: null,
    aproximada: false,
    fuente: 'plan',
  };
}

/** ¿Hay otra fila (distinta de `salvoId`) para esa comida del plan ese día? */
async function ocupada(base: BaseTandem, fecha: string, comida: number | null, salvoId?: number): Promise<boolean> {
  if (comida === null) return false;
  const filas = await base.comidasRegistradas.where('[fecha+comida]').equals([fecha, comida]).toArray();
  return filas.some((f) => f.id !== salvoId);
}

/**
 * Registra una comida. Si esa comida del plan ya tiene registro ese día, no se duplica:
 * devuelve `ya-registrada` y hay que corregir la que hay.
 */
export async function registrarComida(entrada: unknown, base: BaseTandem = bd): Promise<ResultadoDeRegistro<FilaComidaRegistrada>> {
  const validada = esquemaComidaRegistrada.safeParse(entrada);
  if (!validada.success) return fallo('datos-no-validos', detalleDe(validada.error));
  const datos = validada.data;
  return base.transaction('rw', base.comidasRegistradas, async () => {
    if (await ocupada(base, datos.fecha, datos.comida)) return fallo('ya-registrada');
    const id = await base.comidasRegistradas.add(datos);
    return { ok: true as const, valor: { ...datos, id } };
  });
}

/** Sustituye por completo una comida ya registrada (por ejemplo, para cambiar los gramos o el estado). */
export async function corregirComida(
  id: number,
  entrada: unknown,
  base: BaseTandem = bd,
): Promise<ResultadoDeRegistro<FilaComidaRegistrada>> {
  const validada = esquemaComidaRegistrada.safeParse(entrada);
  if (!validada.success) return fallo('datos-no-validos', detalleDe(validada.error));
  const datos = validada.data;
  return base.transaction('rw', base.comidasRegistradas, async () => {
    if ((await base.comidasRegistradas.get(id)) === undefined) return fallo('no-existe');
    if (await ocupada(base, datos.fecha, datos.comida, id)) return fallo('ya-registrada');
    const fila: FilaComidaRegistrada = { ...datos, id };
    await base.comidasRegistradas.put(fila);
    return { ok: true as const, valor: fila };
  });
}

export async function borrarComida(id: number, base: BaseTandem = bd): Promise<ResultadoDeRegistro<FilaComidaRegistrada>> {
  return base.transaction('rw', base.comidasRegistradas, async () => {
    const fila = await base.comidasRegistradas.get(id);
    if (fila === undefined) return fallo('no-existe');
    await base.comidasRegistradas.delete(id);
    return { ok: true as const, valor: fila };
  });
}

/** Lo registrado un día, en el orden de las comidas del plan y con los extras al final. */
export async function leerComidasDelDia(fecha: string, base: BaseTandem = bd): Promise<FilaComidaRegistrada[]> {
  comprobarFecha(fecha);
  return ordenar(await base.comidasRegistradas.where('fecha').equals(fecha).toArray());
}

/** Lo registrado entre dos días, ambos incluidos (una semana, el último mes…). */
export async function leerComidasEntre(desde: string, hasta: string, base: BaseTandem = bd): Promise<FilaComidaRegistrada[]> {
  comprobarFecha(desde);
  comprobarFecha(hasta);
  if (desde > hasta) return [];
  return ordenar(await base.comidasRegistradas.where('fecha').between(desde, hasta, true, true).toArray());
}
