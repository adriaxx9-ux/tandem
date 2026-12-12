/**
 * Puerta única por la que sale cualquier petición a la IA. Antes de llamar comprueba que
 * hay conexión, clave y tope con sitio; después apunta el gasto con los tokens devueltos.
 * Nada en esta carpeta llama a un conector sin pasar por aquí.
 */
import { leerClave, leerProveedor, type AlmacenDeAjustes } from './ajustes';
import { crearConector, type OpcionesDeConector } from './conectores';
import { ErrorDeIA, esErrorDeIA } from './errores';
import { comprobarTope, estadoDeGasto, estimarCoste, leerCambio, registrarUso, type EstadoDeGasto, type EstimacionDeCoste } from './gasto';
import { MODELOS, type Uso } from './modelos';
import { PROVEEDORES, type Buscar, type Conector, type Peticion, type Proveedor, type Respuesta } from './tipos';

export interface EntornoDeIA {
  ajustes: AlmacenDeAjustes;
  /** Fecha de hoy, AAAA-MM-DD. La capa de IA no lee el reloj. */
  hoy: string;
  /** Por defecto, lo que diga el navegador (`navigator.onLine`). */
  hayConexion?: () => boolean;
  buscar?: Buscar;
  esperar?: (ms: number) => Promise<void>;
  /** Solo para pruebas: sustituye a los conectores reales. */
  crearConector?: (proveedor: Proveedor, opciones: OpcionesDeConector) => Conector;
}

export type MotivoSinIA =
  | 'sin-conexion'
  | 'sin-clave'
  /** El usuario aún no ha fijado un tope mensual: sin tope no se gasta. */
  | 'sin-tope'
  | 'tope-alcanzado'
  /** Queda tope, pero esta petición podría pasarlo. */
  | 'no-cabe';

export type PeticionSinModelo = Omit<Peticion, 'modelo'>;

export type ResultadoDeLlamada =
  | { ok: true; respuesta: Respuesta; proveedor: Proveedor; costeEur: number; gasto: EstadoDeGasto }
  | { ok: false; causa: 'sin-ia'; motivo: MotivoSinIA; gasto: EstadoDeGasto }
  | { ok: false; causa: 'error'; error: ErrorDeIA; gasto: EstadoDeGasto };

function conexion(entorno: EntornoDeIA): boolean {
  if (entorno.hayConexion) return entorno.hayConexion();
  return typeof navigator === 'undefined' ? true : navigator.onLine !== false;
}

/** Proveedor elegido en Ajustes; si no se ha elegido, el primero que tenga clave guardada. */
export async function proveedorActivo(ajustes: AlmacenDeAjustes): Promise<{ proveedor: Proveedor; clave: string } | undefined> {
  const elegido = await leerProveedor(ajustes);
  for (const proveedor of elegido !== undefined ? [elegido] : PROVEEDORES) {
    const clave = await leerClave(ajustes, proveedor);
    if (clave !== undefined) return { proveedor, clave };
  }
  return undefined;
}

/** Por qué no se puede usar la IA ahora mismo, sin gastar nada. `undefined` si se puede intentar. */
export async function motivoSinIA(entorno: EntornoDeIA): Promise<MotivoSinIA | undefined> {
  if (!conexion(entorno)) return 'sin-conexion';
  if ((await proveedorActivo(entorno.ajustes)) === undefined) return 'sin-clave';
  const permiso = await comprobarTope(entorno.ajustes, entorno.hoy, 0);
  return permiso.permitido ? undefined : permiso.motivo;
}

/** Coste previsto de una petición con el proveedor activo, para avisar antes de enviarla. */
export async function estimar(entorno: EntornoDeIA, uso: Uso, peticion: PeticionSinModelo): Promise<EstimacionDeCoste | undefined> {
  const activo = await proveedorActivo(entorno.ajustes);
  if (activo === undefined) return undefined;
  return estimarCoste({ ...peticion, modelo: MODELOS[activo.proveedor][uso] }, activo.proveedor, await leerCambio(entorno.ajustes));
}

export async function llamar(entorno: EntornoDeIA, uso: Uso, peticion: PeticionSinModelo): Promise<ResultadoDeLlamada> {
  const { ajustes, hoy } = entorno;
  const sinIA = async (motivo: MotivoSinIA): Promise<ResultadoDeLlamada> => ({ ok: false, causa: 'sin-ia', motivo, gasto: await estadoDeGasto(ajustes, hoy) });

  if (!conexion(entorno)) return sinIA('sin-conexion');
  const activo = await proveedorActivo(ajustes);
  if (activo === undefined) return sinIA('sin-clave');

  const { proveedor, clave } = activo;
  const completa: Peticion = { ...peticion, modelo: MODELOS[proveedor][uso] };
  const estimacion = estimarCoste(completa, proveedor, await leerCambio(ajustes));
  const permiso = await comprobarTope(ajustes, hoy, estimacion.maximoEur);
  if (!permiso.permitido) return sinIA(permiso.motivo);

  const opciones: OpcionesDeConector = {
    clave,
    ...(entorno.buscar ? { buscar: entorno.buscar } : {}),
    ...(entorno.esperar ? { esperar: entorno.esperar } : {}),
  };
  const conector = (entorno.crearConector ?? crearConector)(proveedor, opciones);
  try {
    const respuesta = await conector.generar(completa);
    const { costeEur, estado } = await registrarUso(ajustes, hoy, completa.modelo, respuesta.uso);
    return { ok: true, respuesta, proveedor, costeEur, gasto: estado };
  } catch (causa) {
    const error = esErrorDeIA(causa) ? causa : new ErrorDeIA('respuesta-ilegible', { codigo: 'fallo-interno' });
    // Una respuesta inservible también se cobra: se apunta igual.
    if (error.uso !== undefined) await registrarUso(ajustes, hoy, completa.modelo, error.uso);
    if (error.tipo === 'sin-conexion') return sinIA('sin-conexion');
    return { ok: false, causa: 'error', error, gasto: await estadoDeGasto(ajustes, hoy) };
  }
}
