/**
 * Registro del día en la pantalla Dieta: qué comida del plan está hecha, cómo se arma lo que se
 * guarda al registrar y qué dice el motor del resto del día. Código sin React.
 *
 * Aquí no se calcula ninguna cifra: lo consumido y lo que queda salen de `totalesDelDia` y
 * `aporteDe` (capa de datos, mismas sumas que el motor) y el reajuste, de `reajustarDia`.
 */
import { normalizarTexto, type CatalogoDeAlimentos } from '../../datos/alimentos/base';
import type { Alimento } from '../../datos/alimentos/tipos';
import { alimentoPropioComido } from '../../datos/dieta/alimentosPropios';
import type { FilaAlimentoPropio } from '../../datos/dieta/esquemas';
import { alimentoComido, comidaSegunPlan } from '../../datos/registro/comidas';
import { GRAMOS_MAXIMOS, type AlimentoComido, type ComidaRegistrada, type FilaComidaRegistrada } from '../../datos/registro/esquemas';
import { aporteDe, type TotalesDelDia } from '../../datos/registro/totalesDelDia';
import {
  reajustarDia,
  type AlimentoDelMotor,
  type AvisoDeReajuste,
  type Comida,
  type ContextoDeDieta,
  type DiaDeDieta,
  type Momento,
  type RegistroDelDia,
  type Totales,
} from '../../motor/dieta';
// No están en el punto de entrada del motor; son las mismas sumas que usa la capa de datos.
import { coincide } from '../../motor/dieta/texto';
import { CERO, restar, sumar } from '../../motor/dieta/totales';

/* --- Qué hay registrado --- */

/** Lo registrado un día (de una lista que puede traer más días). */
export function registrosDelDia<T extends Pick<ComidaRegistrada, 'fecha'>>(registros: readonly T[], fecha: string): T[] {
  return registros.filter((r) => r.fecha === fecha);
}

/** El registro de una comida del plan, si lo hay: misma posición y mismo momento. */
export function registroDeComida(
  dia: DiaDeDieta,
  delDia: readonly FilaComidaRegistrada[],
  indice: number,
): FilaComidaRegistrada | undefined {
  const momento = dia.comidas[indice]?.momento;
  if (momento === undefined) return undefined;
  return delDia.find((r) => r.comida === indice && r.momento === momento);
}

/** Lo registrado fuera de las comidas del plan: los extras y lo que ya no corresponde a ninguna. */
export function extrasDelDia(dia: DiaDeDieta, delDia: readonly FilaComidaRegistrada[]): FilaComidaRegistrada[] {
  return delDia.filter((r) => r.comida === null || registroDeComida(dia, delDia, r.comida) !== r);
}

/** Estado de un día en la tira de la semana: todas las comidas registradas, algunas o ninguna. */
export type EstadoDelDia = 'completo' | 'parcial' | 'pendiente';

export function estadoDelDia(dia: DiaDeDieta, delDia: readonly FilaComidaRegistrada[]): EstadoDelDia {
  const hechas = dia.comidas.filter((_, m) => registroDeComida(dia, delDia, m) !== undefined).length;
  if (hechas === 0) return delDia.length > 0 ? 'parcial' : 'pendiente';
  return hechas === dia.comidas.length ? 'completo' : 'parcial';
}

/* --- Lo que se guarda --- */

/** La comida del plan, hecha tal cual. `null` si algún alimento ya no está en la base. */
export function registroHecha(fecha: string, indice: number, comida: Comida, catalogo: CatalogoDeAlimentos): ComidaRegistrada | null {
  return comidaSegunPlan(fecha, indice, comida, (id) => catalogo.porId(id));
}

/** La comida del plan, saltada: no lleva nada. */
export function registroSaltada(fecha: string, indice: number, momento: Momento): ComidaRegistrada {
  return { fecha, comida: indice, momento, estado: 'saltada', alimentos: [], estimacion: null, aproximada: false, fuente: 'usuario' };
}

/** Los alimentos de una comida del plan, para partir de ellos y cambiar cantidades. */
export function bandejaDelPlan(comida: Comida, catalogo: CatalogoDeAlimentos): AlimentoComido[] | null {
  const alimentos: AlimentoComido[] = [];
  for (const c of comida.componentes) {
    const alimento = catalogo.porId(c.alimentoId);
    if (alimento === undefined) return null;
    alimentos.push(alimentoComido(alimento, c.gramos));
  }
  return alimentos;
}

/** ¿La bandeja tiene justo los alimentos y gramos de la comida del plan, en su orden? */
export function igualAlPlan(alimentos: readonly AlimentoComido[], comida: Comida): boolean {
  return (
    alimentos.length === comida.componentes.length &&
    alimentos.every((a, i) => a.alimentoId === comida.componentes[i]?.alimentoId && a.gramos === comida.componentes[i]?.gramos)
  );
}

/** A dónde va lo registrado: una comida del plan del día o fuera de las comidas (un extra). */
export type DestinoDelRegistro = { indice: number; comida: Comida } | 'extra';

/**
 * De dónde sale la bandeja: `plan` si se partió de la comida del plan, `libre` si se fue
 * añadiendo a mano o con el escáner, `foto` si la trajo la foto del plato (siempre aproximada).
 */
export type OrigenDeLaBandeja = 'plan' | 'libre' | 'foto';

export function registroDeBandeja(
  fecha: string,
  destino: DestinoDelRegistro,
  alimentos: readonly AlimentoComido[],
  origen: OrigenDeLaBandeja,
): ComidaRegistrada {
  const aproximada = origen === 'foto' || alimentos.some((a) => a.aproximado === true);
  const fuente = origen === 'foto' ? 'foto-ia' : 'usuario';
  if (destino === 'extra') {
    return { fecha, comida: null, momento: null, estado: 'extra', alimentos: [...alimentos], estimacion: null, aproximada, fuente };
  }
  const base = { fecha, comida: destino.indice, momento: destino.comida.momento, alimentos: [...alimentos], estimacion: null, aproximada };
  if (origen === 'plan' && igualAlPlan(alimentos, destino.comida) && !aproximada) {
    return { ...base, estado: 'segun-plan', fuente: 'plan' };
  }
  return { ...base, estado: origen === 'plan' ? 'con-cambios' : 'fuera', fuente };
}

/** Lo que aporta una bandeja, con las mismas sumas que la capa de datos y el motor. */
export function aporteDeLaBandeja(alimentos: readonly AlimentoComido[]): Totales {
  return sumar(alimentos.map(aporteDe));
}

/** Cuánto se ha pasado el día del objetivo (positivo si se ha pasado): para escribirlo con signo, «+120». */
export function excesoDelDia(totales: Pick<TotalesDelDia, 'consumido' | 'objetivo'>): Totales {
  return restar(totales.consumido, totales.objetivo);
}

/* --- Buscar alimentos --- */

export type OpcionDeAlimento = { tipo: 'base'; alimento: Alimento } | { tipo: 'propio'; fila: FilaAlimentoPropio };

/** Alimentos propios que el escáner o el usuario guardaron y cuyo nombre o marca llevan todas las palabras. */
function propiosQueCoinciden(texto: string, propios: readonly FilaAlimentoPropio[]): FilaAlimentoPropio[] {
  const palabras = normalizarTexto(texto).split(' ').filter((p) => p !== '');
  if (palabras.length === 0) return [];
  return propios.filter((p) => {
    const donde = normalizarTexto(`${p.nombre} ${p.marca ?? ''}`);
    return palabras.every((palabra) => donde.includes(palabra));
  });
}

/** Busca en los alimentos propios (primero) y en la base incluida. Sin texto, no devuelve nada. */
export function buscarAlimentos(
  texto: string,
  catalogo: CatalogoDeAlimentos,
  propios: readonly FilaAlimentoPropio[],
  limite = 20,
): OpcionDeAlimento[] {
  if (normalizarTexto(texto) === '') return [];
  const deLosPropios = propiosQueCoinciden(texto, propios).map((fila): OpcionDeAlimento => ({ tipo: 'propio', fila }));
  const deLaBase = catalogo.buscar(texto, { limite }).map((alimento): OpcionDeAlimento => ({ tipo: 'base', alimento }));
  return [...deLosPropios, ...deLaBase].slice(0, limite);
}

/** Lo que se guarda al comer esa cantidad de un alimento (sus cifras por 100 g, copiadas). */
export function alimentoComidoDe(opcion: OpcionDeAlimento, gramos: number): AlimentoComido {
  return opcion.tipo === 'base' ? alimentoComido(opcion.alimento, gramos) : alimentoPropioComido(opcion.fila, gramos);
}

export function nombreDeOpcion(opcion: OpcionDeAlimento): string {
  if (opcion.tipo === 'base') return opcion.alimento.nombre;
  return opcion.fila.marca === undefined ? opcion.fila.nombre : `${opcion.fila.nombre} (${opcion.fila.marca})`;
}

export function racionesDeOpcion(opcion: OpcionDeAlimento): readonly { nombre: string; gramos: number }[] {
  return opcion.tipo === 'base' ? opcion.alimento.raciones : opcion.fila.raciones;
}

/* --- Alergias --- */

/** Un producto de fuera (escaneado o guardado) con la forma que el motor sabe comparar con un texto. */
function comoAlimentoDelMotor(nombre: string, alergenos: readonly string[]): AlimentoDelMotor {
  return {
    // El nombre hace también de identificador: así las palabras de grupo por identificador
    // («pescado azul» → «salmon…») también lo abarcan. Sobra avisar de más.
    id: normalizarTexto(nombre).split(' ').join('-'),
    nombre,
    categoria: '',
    kcal: 0,
    proteinaG: 0,
    grasaG: 0,
    carbohidratosG: 0,
    dietas: [],
    alergenos,
  };
}

/**
 * Alergias del perfil con las que choca un alimento, con el mismo criterio que usa el motor
 * para quitarlo de los menús (alérgeno declarado, nombre o palabra de grupo). Sirve para avisar:
 * lo que se registra es lo que se ha comido.
 */
export function alergiasQueChocan(alergias: readonly string[], alimento: AlimentoDelMotor): string[] {
  return alergias.filter((alergia) => coincide(alimento, alergia, { porPalabras: true }));
}

/** Lo mismo con un producto de fuera: su nombre, los alérgenos que declara (y trazas) y otros textos. */
export function alergiasQueChocanConProducto(
  alergias: readonly string[],
  producto: { nombre: string; alergenos: readonly string[]; otros?: readonly string[] },
): string[] {
  const nombre = [producto.nombre, ...(producto.otros ?? [])].join(' ');
  return alergiasQueChocan(alergias, comoAlimentoDelMotor(nombre, producto.alergenos));
}

/** Alergias con las que choca una opción del buscador. En un propio sin alérgenos conocidos, solo por el nombre. */
export function alergiasDeOpcion(alergias: readonly string[], opcion: OpcionDeAlimento): string[] {
  if (opcion.tipo === 'base') return alergiasQueChocan(alergias, opcion.alimento);
  const { nombre, marca, alergenos } = opcion.fila;
  return alergiasQueChocanConProducto(alergias, { nombre: `${nombre} ${marca ?? ''}`, alergenos: alergenos ?? [] });
}

/* --- Reajuste del resto del día (docs/motor-dieta.md, apartado 9) --- */

export type ReajusteDelDia =
  /** Todo lo registrado es la comida del plan tal cual: no hay nada que reajustar. */
  | { estado: 'segun-el-plan' }
  /**
   * El motor solo sabe reajustar con alimentos de la base: con un producto escaneado, uno
   * propio o una estimación a ojo, no se reajusta (se dice) y lo pendiente queda como estaba.
   */
  | { estado: 'sin-reajuste'; motivo: 'alimentos-de-fuera' | 'el-motor-no-puede' }
  | {
      estado: 'listo';
      /** El aviso que hay que enseñar (T4), o `null` si el día cuadra. */
      aviso: AvisoDeReajuste | null;
      /** El día acaba bajo el mínimo calórico aunque lo pendiente suba al máximo. */
      bajoElMinimo: boolean;
      /** Comidas pendientes con otras cantidades para cuadrar el día, por posición. */
      reajustadas: ReadonlyMap<number, Comida>;
    };

/** Orden en que se elige el aviso que se enseña si el motor da varios. */
const PRIORIDAD_DE_AVISOS: readonly AvisoDeReajuste[] = [
  'por-encima-del-objetivo',
  'por-debajo-del-objetivo',
  'pendientes-sin-cambios',
  'sin-comidas-pendientes',
];

function mismaComida(a: Comida, b: Comida): boolean {
  return (
    a.componentes.length === b.componentes.length &&
    a.componentes.every((c, i) => c.alimentoId === b.componentes[i]?.alimentoId && c.gramos === b.componentes[i]?.gramos)
  );
}

/**
 * Lo que dice el motor del resto del día con lo registrado. Las comidas del plan registradas
 * van con lo que se comió de verdad (una saltada, sin nada). Lo registrado fuera de las comidas
 * se le pasa al motor como una comida más, ya hecha, al final del día: el motor no tiene sitio
 * para los extras (PENDIENTE: pedirlo al motor de dietas).
 */
export function reajusteDelDia(contexto: ContextoDeDieta, dia: DiaDeDieta, delDia: readonly FilaComidaRegistrada[]): ReajusteDelDia {
  const extras = extrasDelDia(dia, delDia);
  const deComidas = delDia.filter((r) => !extras.includes(r));
  if (extras.length === 0 && deComidas.every((r) => r.estado === 'segun-plan')) return { estado: 'segun-el-plan' };
  if (delDia.some((r) => r.estimacion !== null || r.alimentos.some((a) => a.origen !== 'base'))) {
    return { estado: 'sin-reajuste', motivo: 'alimentos-de-fuera' };
  }

  const comido: { comida: number; alimentos: { alimentoId: string; gramos: number }[] }[] = deComidas.flatMap((r) =>
    r.comida === null ? [] : [{ comida: r.comida, alimentos: r.alimentos.map((a) => ({ alimentoId: a.alimentoId, gramos: a.gramos })) }],
  );
  let paraElMotor = dia;
  const deFuera = extras.flatMap((r) => r.alimentos.map((a) => ({ alimentoId: a.alimentoId, gramos: a.gramos })));
  if (deFuera.length > 0) {
    const ultima = dia.comidas[dia.comidas.length - 1];
    if (ultima === undefined) return { estado: 'sin-reajuste', motivo: 'el-motor-no-puede' };
    const comidaDeExtras: Comida = { momento: ultima.momento, componentes: [], totales: { ...CERO }, objetivo: { ...CERO } };
    paraElMotor = { ...dia, comidas: [...dia.comidas, comidaDeExtras] };
    comido.push({ comida: dia.comidas.length, alimentos: deFuera });
  }
  const registro: RegistroDelDia = { comido, hechas: [] };
  const r = reajustarDia(contexto, paraElMotor, registro);
  if (!r.ok) return { estado: 'sin-reajuste', motivo: 'el-motor-no-puede' };

  const registradas = new Set(comido.map((c) => c.comida));
  const reajustadas = new Map<number, Comida>();
  for (const [m, comida] of dia.comidas.entries()) {
    const nueva = r.dia.comidas[m];
    if (registradas.has(m) || nueva === undefined || mismaComida(nueva, comida)) continue;
    reajustadas.set(m, nueva);
  }
  return {
    estado: 'listo',
    aviso: PRIORIDAD_DE_AVISOS.find((a) => r.avisos.includes(a)) ?? null,
    bajoElMinimo: r.dia.totales.kcal < dia.objetivo.kcalMinimo,
    reajustadas,
  };
}

/** El día con las comidas pendientes reajustadas por el motor (si se ha aceptado el reajuste). */
export function diaReajustado(dia: DiaDeDieta, reajustadas: ReadonlyMap<number, Comida>): DiaDeDieta {
  if (reajustadas.size === 0) return dia;
  return { ...dia, comidas: dia.comidas.map((c, m) => reajustadas.get(m) ?? c) };
}

/* --- Cantidades escritas por el usuario --- */

export type CantidadLeida = { ok: true; valor: number } | { ok: false; motivo: 'vacia' | 'no-es-cifra' | 'fuera-de-rango' };

/** Lee una cantidad escrita con coma o punto decimal («150», «12,5»), entre más de 0 y `maximo`. */
export function leerCantidad(texto: string, maximo: number): CantidadLeida {
  const limpio = texto.trim().replace(/\s/g, '').replace(',', '.');
  if (limpio === '') return { ok: false, motivo: 'vacia' };
  if (!/^\d+(\.\d+)?$/.test(limpio)) return { ok: false, motivo: 'no-es-cifra' };
  const valor = Number(limpio);
  if (!(valor > 0) || valor > maximo) return { ok: false, motivo: 'fuera-de-rango' };
  return { ok: true, valor };
}

/** Gramos de un alimento registrado: los mismos límites que la capa de datos. */
export function leerGramos(texto: string): CantidadLeida {
  return leerCantidad(texto, GRAMOS_MAXIMOS);
}
