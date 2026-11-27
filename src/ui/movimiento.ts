/**
 * Movimiento (docs/diseno/03-movimiento.md).
 *
 * - Los tokens de movimiento viven en tokens.css. Aquí se leen una vez al
 *   arrancar (y de nuevo solo si cambia el modo de movimiento, porque el modo
 *   reducido redefine parte de ellos en CSS) y se convierten a lo que pide
 *   Motion: segundos, curvas como cuatro números y muelles como objetos.
 *   No hay una segunda copia de los valores.
 * - Movimiento reducido: preferencia del iPhone más el ajuste propio
 *   (automático, reducido o completo), aplicado con data-movimiento en <html>.
 */
import { useRef, useSyncExternalStore } from 'react';
import { animate } from 'motion/react';
import type { Transition } from 'motion/react';
import { guardarPreferencia, leerPreferencia } from './preferencias';

export type ModoMovimiento = 'auto' | 'reducido' | 'completo';
export type NombreMuelle = 'toque' | 'interfaz' | 'vivo' | 'celebracion';
export type NombreCurva = 'entrar' | 'salir' | 'mover' | 'datos';
export type Curva = [number, number, number, number];

export interface Muelle {
  type: 'spring';
  stiffness: number;
  damping: number;
  mass: number;
}

/** Tokens de movimiento ya convertidos. Duraciones en segundos, distancias en píxeles. */
export interface TokensMovimiento {
  dur: {
    toque: number;
    rapida: number;
    media: number;
    lenta: number;
    datos: number;
    ciclo: number;
    escalon: number;
    escalonLargo: number;
    retardoCorto: number;
    retardoDescanso: number;
    esperaFinDescanso: number;
    esperaEscribiendo: number;
    celebracionAnillo: number;
    celebracionMarca: number;
    celebracionTitulo: number;
    celebracionCifras: number;
    celebracionBoton: number;
    avisoDeshacer: number;
    avisoInformativo: number;
    avisoError: number;
  };
  curva: Record<NombreCurva, Curva>;
  muelle: Record<NombreMuelle, Muelle>;
  escala: {
    boton: number;
    tarjeta: number;
    pestana: number;
    fondoHoja: number;
    burbuja: number;
    pulsoAnillo: number;
    ola: number;
    pulsoCifra: number;
    llamada: number;
    puntoSerie: number;
    titulo: number;
  };
  opacidad: {
    atenuado: number;
    brillo: number;
    destello: number;
  };
  dist: {
    corta: number;
    media: number;
    interruptor: number;
    particulasMin: number;
    particulasMax: number;
    /** Porcentaje (negativo) que se desplaza la pantalla anterior al entrar un detalle. */
    paralajeDetalle: number;
  };
  gesto: {
    umbral: number;
    velocidad: number;
    resistencia: number;
    holgura: number;
  };
}

export interface Movimiento {
  modo: ModoMovimiento;
  /** Si ahora mismo se aplica la versión reducida (por el iPhone o por el ajuste propio). */
  reducido: boolean;
  /** Valor de `reducedMotion` para `MotionConfig`. */
  configMotion: 'user' | 'always' | 'never';
  t: TokensMovimiento;
  /** Transición de muelle. Con movimiento reducido, todo muelle pasa a fundido de --mov-dur-rapida. */
  muelle: (nombre: NombreMuelle) => Transition;
  /** Transición con duración y curva de tokens, y retardo opcional en segundos. */
  curva: (duracion: keyof TokensMovimiento['dur'], curva: NombreCurva, retardo?: number) => Transition;
}

const CLAVE = 'tandem.movimiento';
const MODOS = ['auto', 'reducido', 'completo'] as const;
const NOMBRES_MUELLE = ['toque', 'interfaz', 'vivo', 'celebracion'] as const;

function leerTokens(): TokensMovimiento {
  const estilo = getComputedStyle(document.documentElement);

  const crudo = (nombre: string): string => {
    const valor = estilo.getPropertyValue(nombre).trim();
    if (valor === '') throw new Error(`Falta el token ${nombre} en tokens.css`);
    return valor;
  };
  const numero = (nombre: string): number => {
    const valor = Number.parseFloat(crudo(nombre));
    if (Number.isNaN(valor)) throw new Error(`El token ${nombre} no es un número`);
    return valor;
  };
  const segundos = (nombre: string): number => {
    const texto = crudo(nombre);
    const valor = numero(nombre);
    return texto.endsWith('ms') ? valor / 1000 : valor;
  };
  const curva = (nombre: string): Curva => {
    const partes = crudo(nombre).match(/-?\d*\.?\d+/g)?.map(Number) ?? [];
    const [a, b, c, d] = partes;
    if (a === undefined || b === undefined || c === undefined || d === undefined || partes.length !== 4) {
      throw new Error(`El token ${nombre} no es una curva cubic-bezier`);
    }
    return [a, b, c, d];
  };
  const muelle = (nombre: NombreMuelle): Muelle => ({
    type: 'spring',
    stiffness: numero(`--mov-muelle-${nombre}-rigidez`),
    damping: numero(`--mov-muelle-${nombre}-amortiguacion`),
    mass: numero(`--mov-muelle-${nombre}-masa`),
  });

  const muelles = {} as Record<NombreMuelle, Muelle>;
  for (const nombre of NOMBRES_MUELLE) muelles[nombre] = muelle(nombre);

  return {
    dur: {
      toque: segundos('--mov-dur-toque'),
      rapida: segundos('--mov-dur-rapida'),
      media: segundos('--mov-dur-media'),
      lenta: segundos('--mov-dur-lenta'),
      datos: segundos('--mov-dur-datos'),
      ciclo: segundos('--mov-dur-ciclo'),
      escalon: segundos('--mov-escalon'),
      escalonLargo: segundos('--mov-escalon-largo'),
      retardoCorto: segundos('--mov-retardo-corto'),
      retardoDescanso: segundos('--mov-retardo-descanso'),
      esperaFinDescanso: segundos('--mov-espera-fin-descanso'),
      esperaEscribiendo: segundos('--mov-espera-escribiendo'),
      celebracionAnillo: segundos('--mov-celebracion-anillo'),
      celebracionMarca: segundos('--mov-celebracion-marca'),
      celebracionTitulo: segundos('--mov-celebracion-titulo'),
      celebracionCifras: segundos('--mov-celebracion-cifras'),
      celebracionBoton: segundos('--mov-celebracion-boton'),
      avisoDeshacer: segundos('--aviso-dur-deshacer'),
      avisoInformativo: segundos('--aviso-dur-informativo'),
      avisoError: segundos('--aviso-dur-error'),
    },
    curva: {
      entrar: curva('--mov-curva-entrar'),
      salir: curva('--mov-curva-salir'),
      mover: curva('--mov-curva-mover'),
      datos: curva('--mov-curva-datos'),
    },
    muelle: muelles,
    escala: {
      boton: numero('--mov-escala-boton'),
      tarjeta: numero('--mov-escala-tarjeta'),
      pestana: numero('--mov-escala-pestana'),
      fondoHoja: numero('--mov-escala-fondo-hoja'),
      burbuja: numero('--mov-escala-burbuja'),
      pulsoAnillo: numero('--mov-escala-pulso-anillo'),
      ola: numero('--mov-escala-ola'),
      pulsoCifra: numero('--mov-escala-pulso-cifra'),
      llamada: numero('--mov-escala-llamada'),
      puntoSerie: numero('--mov-escala-punto-serie'),
      titulo: numero('--mov-escala-titulo'),
    },
    opacidad: {
      atenuado: numero('--opacidad-atenuado'),
      brillo: numero('--mov-opacidad-brillo'),
      destello: numero('--mov-opacidad-destello'),
    },
    dist: {
      corta: numero('--mov-dist-corta'),
      media: numero('--mov-dist-media'),
      interruptor: numero('--interruptor-recorrido'),
      particulasMin: numero('--mov-particulas-dist-min'),
      particulasMax: numero('--mov-particulas-dist-max'),
      paralajeDetalle: numero('--mov-paralaje-detalle'),
    },
    gesto: {
      umbral: numero('--mov-gesto-umbral'),
      velocidad: numero('--mov-gesto-velocidad'),
      resistencia: numero('--mov-gesto-resistencia'),
      holgura: numero('--mov-gesto-holgura'),
    },
  };
}

let modo: ModoMovimiento = 'auto';
let estado: Movimiento | null = null;
let consulta: MediaQueryList | null = null;
const oyentes = new Set<() => void>();

function construir(): Movimiento {
  const elSistemaLoPide = consulta?.matches ?? false;
  const reducido = modo === 'reducido' || (modo === 'auto' && elSistemaLoPide);
  const t = leerTokens();
  const fundido: Transition = { duration: t.dur.rapida, ease: 'linear' };
  return {
    modo,
    reducido,
    configMotion: modo === 'auto' ? 'user' : modo === 'reducido' ? 'always' : 'never',
    t,
    muelle: (nombre) => (reducido ? fundido : t.muelle[nombre]),
    curva: (duracion, curva, retardo = 0) => ({
      duration: t.dur[duracion],
      ease: t.curva[curva],
      delay: reducido ? 0 : retardo,
    }),
  };
}

function recalcular(): void {
  document.documentElement.setAttribute('data-movimiento', modo);
  estado = construir();
  oyentes.forEach((avisar) => avisar());
}

/** Lee el ajuste guardado y los tokens. Se llama una vez al arrancar, con tokens.css ya cargado. */
export function iniciarMovimiento(): void {
  if (estado) return;
  modo = leerPreferencia(CLAVE, MODOS, 'auto');
  consulta = window.matchMedia('(prefers-reduced-motion: reduce)');
  consulta.addEventListener('change', recalcular);
  recalcular();
}

function obtener(): Movimiento {
  if (!estado) iniciarMovimiento();
  if (!estado) throw new Error('No se han podido leer los tokens de movimiento');
  return estado;
}

/** Estado actual del movimiento, para usar fuera de React. */
export function movimientoActual(): Movimiento {
  return obtener();
}

export function fijarModoMovimiento(nuevo: ModoMovimiento): void {
  obtener();
  if (nuevo === modo) return;
  modo = nuevo;
  guardarPreferencia(CLAVE, nuevo);
  recalcular();
}

/** Si el iPhone pide reducir movimiento, con independencia del ajuste propio. */
export function elSistemaPideReducir(): boolean {
  obtener();
  return consulta?.matches ?? false;
}

function suscribir(avisar: () => void): () => void {
  oyentes.add(avisar);
  return () => {
    oyentes.delete(avisar);
  };
}

export function useMovimiento(): Movimiento {
  return useSyncExternalStore(suscribir, obtener);
}

/**
 * Respuesta a la pulsación (3.5): escala al pulsar en --mov-dur-toque y vuelta
 * con el muelle `toque`. Las tarjetas añaden la capa --color-pulsado; con
 * movimiento reducido no hay escala y solo queda la capa.
 * El componente pinta la capa con `[data-pulsado]::after`.
 */
export function usePulsacion<T extends HTMLElement>(tipo: 'boton' | 'tarjeta') {
  const mov = useMovimiento();
  const ref = useRef<T>(null);
  const conCapa = tipo === 'tarjeta' || mov.reducido;
  const escala = tipo === 'boton' ? mov.t.escala.boton : mov.t.escala.tarjeta;

  const marcar = (pulsado: boolean): void => {
    const elemento = ref.current;
    if (!elemento) return;
    elemento.toggleAttribute('data-pulsado', pulsado && conCapa);
  };

  return {
    ref,
    whileTap: mov.reducido
      ? undefined
      : { scale: escala, transition: { duration: mov.t.dur.toque, ease: mov.t.curva.entrar } },
    transition: mov.muelle('toque'),
    onTapStart: () => marcar(true),
    onTap: () => marcar(false),
    onTapCancel: () => marcar(false),
  };
}

/**
 * Pulso (escala 1 → pico → 1): sube en --mov-dur-toque y vuelve con un muelle.
 * Con movimiento reducido no hace nada.
 */
export function pulso(elemento: Element | null, pico: number, nombre: NombreMuelle = 'vivo'): void {
  const mov = obtener();
  if (!elemento || mov.reducido || pico === 1) return;
  void animate(elemento, { scale: pico }, { duration: mov.t.dur.toque, ease: mov.t.curva.entrar }).then(() => {
    animate(elemento, { scale: 1 }, mov.t.muelle[nombre]);
  });
}
