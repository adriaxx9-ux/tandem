import { useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { animate, useInView } from 'motion/react';
import type { Dominio } from './dominio';
import { formatearCifra } from './formato';
import { useMovimiento } from './movimiento';
import './Cifra.css';

/** Como máximo 4 cifras contando a la vez (03-movimiento.md, 3.8). */
const MAXIMO_CONTANDO = 4;
/** Los cambios de menos de 3 unidades no cuentan: fundido. */
const CAMBIO_MINIMO = 3;
let contando = 0;

interface CifraProps {
  /** Valor que da el motor. `null` muestra una raya (estado vacío). */
  valor: number | null;
  /** Héroe (una por pantalla), bloque (hasta tres en fila) o fila. */
  nivel?: 'heroe' | 'bloque' | 'fila';
  unidad?: string;
  /** Rótulo de hasta dos palabras, en minúsculas («Quedan hoy»): las versales las pone el estilo. */
  etiqueta?: string;
  /** La etiqueta va debajo de la cifra en lugar de encima. */
  etiquetaDebajo?: boolean;
  decimales?: number;
  /** Muestra siempre el signo (cambios y excesos: «+120»). */
  conSigno?: boolean;
  /** Estimado por la IA: lleva «≈» delante. Además debe acompañarse de la etiqueta «Aproximado». */
  aproximado?: boolean;
  /** Logro (récord, objetivo cumplido): la cifra toma el acento del dominio. Solo entonces. */
  logro?: Dominio;
  /** Icono que acompaña al logro (trofeo o visto). */
  iconoLogro?: ReactNode;
  /** Cuenta hasta su valor al aparecer y al cambiar. Por defecto, sí en héroe y bloque; nunca en listas. */
  contar?: boolean;
  /** Retardo del primer conteo, en segundos (para ir a la vez que su anillo). */
  retardo?: number;
  centrada?: boolean;
  /** Lectura para lectores de pantalla. Por defecto: «Etiqueta: valor unidad». */
  lectura?: string;
}

/**
 * Cifra con unidad (02-interfaz.md, 6.8) que cuenta hasta su valor
 * (03-movimiento.md, 3.8). El conteo escribe directamente en el DOM, sin
 * renderizar React en cada fotograma, y el último fotograma es exactamente el
 * valor recibido. El valor final está en el texto accesible desde el principio.
 */
export function Cifra({
  valor,
  nivel = 'bloque',
  unidad,
  etiqueta,
  etiquetaDebajo = false,
  decimales = 0,
  conSigno = false,
  aproximado = false,
  logro,
  iconoLogro,
  contar = nivel !== 'fila',
  retardo = 0,
  centrada = false,
  lectura,
}: CifraProps) {
  const mov = useMovimiento();
  const raiz = useRef<HTMLSpanElement>(null);
  const nodo = useRef<HTMLSpanElement>(null);
  const mostrado = useRef<number>(contar ? 0 : (valor ?? 0));
  const haContado = useRef(false);
  const enVista = useInView(raiz, { once: true, amount: 0.5 });

  const { reducido } = mov;
  const { datos, lenta, rapida } = mov.t.dur;
  const curvaDatos = mov.t.curva.datos;

  useLayoutEffect(() => {
    const elemento = nodo.current;
    if (!elemento) return;
    if (valor === null) {
      elemento.textContent = '—';
      return;
    }
    const escribir = (v: number): void => {
      mostrado.current = v;
      elemento.textContent = formatearCifra(v, decimales, conSigno);
    };

    const desde = mostrado.current;
    const cuenta = contar && !reducido;

    // Hasta que la cifra es visible por primera vez, espera en su valor de partida.
    if (cuenta && !enVista && !haContado.current) {
      escribir(desde);
      return;
    }

    if (!cuenta || Math.abs(valor - desde) < CAMBIO_MINIMO || contando >= MAXIMO_CONTANDO) {
      const cambia = desde !== valor || !haContado.current;
      escribir(valor);
      haContado.current = true;
      if (!cambia) return;
      const fundido = animate(elemento, { opacity: [0, 1] }, { duration: rapida, ease: 'linear' });
      return () => fundido.complete();
    }

    contando += 1;
    let liberado = false;
    const liberar = (): void => {
      if (liberado) return;
      liberado = true;
      contando -= 1;
    };
    const primera = !haContado.current;
    const control = animate(desde, valor, {
      duration: primera ? datos : lenta,
      ease: curvaDatos,
      delay: primera ? retardo : 0,
      onUpdate: escribir,
      onComplete: () => {
        // El último fotograma es exactamente el valor del motor.
        escribir(valor);
        haContado.current = true;
        liberar();
      },
    });
    return () => {
      control.stop();
      liberar();
    };
  }, [valor, decimales, conSigno, contar, retardo, enVista, reducido, datos, lenta, rapida, curvaDatos]);

  const textoFinal = valor === null ? 'sin dato' : formatearCifra(valor, decimales, conSigno);
  const textoAccesible =
    lectura ??
    `${etiqueta ? `${etiqueta}: ` : ''}${aproximado ? 'unos ' : ''}${textoFinal}${unidad ? ` ${unidad}` : ''}`;

  const rotulo = etiqueta ? <span className="cifra__etiqueta">{etiqueta}</span> : null;

  return (
    <span
      ref={raiz}
      className={`cifra cifra--${nivel}${centrada ? ' cifra--centrada' : ''}`}
      data-dominio={logro}
      data-logro={logro ? '' : undefined}
      data-vacia={valor === null || undefined}
    >
      <span className="solo-lector">{textoAccesible}</span>
      {!etiquetaDebajo && rotulo && <span aria-hidden="true">{rotulo}</span>}
      <span className="cifra__linea" aria-hidden="true">
        {aproximado && <span className="cifra__aproximado">≈</span>}
        <span ref={nodo} className="cifra__valor" />
        {unidad && <span className="cifra__unidad">{unidad}</span>}
        {logro && iconoLogro && <span className="cifra__logro">{iconoLogro}</span>}
      </span>
      {etiquetaDebajo && rotulo && <span aria-hidden="true">{rotulo}</span>}
    </span>
  );
}
