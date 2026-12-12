/**
 * Lo que la pantalla Dieta hace con un producto escaneado: ver si choca con las alergias del
 * perfil y prepararlo para guardarlo como alimento propio. Código sin React.
 *
 * Del escáner solo se importan tipos: su código (y el lector) se descarga con `import()` al
 * abrirlo, nunca con la pantalla.
 */
import type { Alergeno } from '../../datos/alimentos/tipos';
import type { AlimentoPropio } from '../../datos/dieta/esquemas';
import { KCAL_MAXIMAS_POR_100G } from '../../datos/registro/esquemas';
import type { AlimentoEscaneado, InformacionDeAlergenos } from '../../escaner/tipos';
import { alergiasQueChocanConProducto } from './registroDelDia';

/** Largo máximo del nombre de una ración de un alimento propio (docs/datos.md). */
const LARGO_DE_LA_RACION = 60;

/**
 * Qué decir de las alergias del perfil ante un producto:
 * - `choca`: declara (o puede llevar) algo a lo que el perfil es alérgico, o su nombre lo nombra.
 * - `sin-saber`: el perfil tiene alergias y el producto no da datos de alérgenos o no declara
 *   ninguno: no se puede asegurar nada, hay que mirar el envase.
 * - `sin-choque`: el producto declara sus alérgenos y ninguno coincide (nunca es una garantía:
 *   el bloque de alérgenos del escáner ya lo recuerda).
 * - `sin-alergias`: el perfil no tiene alergias.
 */
export type AlergiasDelProducto =
  | { estado: 'choca'; alergias: string[] }
  | { estado: 'sin-saber' | 'sin-choque' | 'sin-alergias' };

export function alergiasDelProducto(
  alergiasDelPerfil: readonly string[],
  producto: { nombre?: string | undefined; marca?: string | undefined; alergenos: InformacionDeAlergenos },
): AlergiasDelProducto {
  if (alergiasDelPerfil.length === 0) return { estado: 'sin-alergias' };
  const { contiene, trazas, otros, estado } = producto.alergenos;
  const chocan = alergiasQueChocanConProducto(alergiasDelPerfil, {
    nombre: [producto.nombre ?? '', producto.marca ?? ''].join(' '),
    alergenos: [...contiene, ...trazas],
    otros,
  });
  if (chocan.length > 0) return { estado: 'choca', alergias: chocan };
  return { estado: estado === 'declarados' ? 'sin-choque' : 'sin-saber' };
}

function racionesValidas(raciones: readonly { nombre: string; gramos: number }[]): { nombre: string; gramos: number }[] {
  return raciones.slice(0, 4).map((r) => ({ nombre: r.nombre.slice(0, LARGO_DE_LA_RACION), gramos: r.gramos }));
}

/** El producto completo de Open Food Facts, listo para `guardarAlimentoPropio`. */
export function alimentoPropioDelEscaneado(alimento: AlimentoEscaneado, hoy: string): AlimentoPropio {
  return { ...alimento, raciones: racionesValidas(alimento.raciones), obtenido: hoy };
}

/** Alérgenos que se guardan con un producto: los declarados; ninguno si no declara; sin el campo si no se sabe. */
export function alergenosAGuardar(alergenos: InformacionDeAlergenos | undefined): Alergeno[] | undefined {
  if (alergenos === undefined || alergenos.estado === 'sin-datos') return undefined;
  return [...new Set([...alergenos.contiene, ...alergenos.trazas])];
}

/* --- Añadir a mano con la etiqueta --- */

export interface EtiquetaEscrita {
  nombre: string;
  kcal: string;
  proteina: string;
  grasa: string;
  carbohidratos: string;
}

export type CampoDeEtiqueta = keyof EtiquetaEscrita;

export type EtiquetaLeida =
  | { ok: true; alimento: AlimentoPropio }
  | { ok: false; errores: Partial<Record<CampoDeEtiqueta, 'vacio' | 'no-es-cifra' | 'fuera-de-rango' | 'macros-de-mas'>> };

/** Una cifra de la etiqueta: con coma o punto decimal, de 0 a `maximo`. */
export function leerCifraDeEtiqueta(texto: string, maximo: number): { ok: true; valor: number } | { ok: false; motivo: 'vacio' | 'no-es-cifra' | 'fuera-de-rango' } {
  const limpio = texto.trim().replace(/\s/g, '').replace(',', '.');
  if (limpio === '') return { ok: false, motivo: 'vacio' };
  if (!/^\d+(\.\d+)?$/.test(limpio)) return { ok: false, motivo: 'no-es-cifra' };
  const valor = Number(limpio);
  return valor <= maximo ? { ok: true, valor } : { ok: false, motivo: 'fuera-de-rango' };
}

/**
 * Lo escrito a mano desde la etiqueta (cifras por 100 g), comprobado con los mismos topes que
 * la capa de datos. Se guarda con origen `usuario`: las cifras las ha copiado el usuario.
 */
export function leerEtiqueta(
  escrita: EtiquetaEscrita,
  extra: { hoy: string; codigoDeBarras?: string | undefined; marca?: string | undefined; alergenos?: Alergeno[] | undefined },
): EtiquetaLeida {
  const errores: Extract<EtiquetaLeida, { ok: false }>['errores'] = {};
  const nombre = escrita.nombre.trim().slice(0, 120);
  if (nombre === '') errores.nombre = 'vacio';
  const kcal = leerCifraDeEtiqueta(escrita.kcal, KCAL_MAXIMAS_POR_100G);
  const proteina = leerCifraDeEtiqueta(escrita.proteina, 100);
  const grasa = leerCifraDeEtiqueta(escrita.grasa, 100);
  const carbohidratos = leerCifraDeEtiqueta(escrita.carbohidratos, 100);
  if (!kcal.ok) errores.kcal = kcal.motivo;
  if (!proteina.ok) errores.proteina = proteina.motivo;
  if (!grasa.ok) errores.grasa = grasa.motivo;
  if (!carbohidratos.ok) errores.carbohidratos = carbohidratos.motivo;
  if (!kcal.ok || !proteina.ok || !grasa.ok || !carbohidratos.ok || nombre === '') return { ok: false, errores };
  // Mismo margen de redondeo que la capa de datos (101 g de macros por 100 g).
  if (proteina.valor + grasa.valor + carbohidratos.valor > 101) return { ok: false, errores: { carbohidratos: 'macros-de-mas' } };
  const marca = extra.marca?.trim().slice(0, 80);
  return {
    ok: true,
    alimento: {
      origen: 'usuario',
      nombre,
      ...(marca ? { marca } : {}),
      ...(extra.codigoDeBarras !== undefined ? { codigoDeBarras: extra.codigoDeBarras } : {}),
      por100g: { kcal: kcal.valor, proteinaG: proteina.valor, grasaG: grasa.valor, carbohidratosG: carbohidratos.valor },
      raciones: [{ nombre: '100 g', gramos: 100 }],
      ...(extra.alergenos !== undefined ? { alergenos: extra.alergenos } : {}),
      aproximado: false,
      obtenido: extra.hoy,
    },
  };
}
