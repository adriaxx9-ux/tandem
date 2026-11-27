import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent as EventoTeclado, PointerEvent as EventoPuntero, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { m, motionValue, useMotionValueEvent, useTransform } from 'motion/react';
import type { HTMLMotionProps } from 'motion/react';
import { XIcon } from '@phosphor-icons/react';
import { useArrastre, usePanelDeslizante } from './arrastre';
import { Boton } from './Boton';
import { useMovimiento } from './movimiento';
import './HojaInferior.css';

/**
 * Progreso de la hoja abierta: 0 cerrada, 1 abierta del todo. Va ligado al
 * arrastre, no a un temporizador (03-movimiento.md, 3.4). Solo hay una hoja a la vez.
 */
const progresoHoja = motionValue(0);

type FondoDeHojaProps = Omit<HTMLMotionProps<'div'>, 'style' | 'ref'>;

/**
 * Envoltorio de la pantalla que queda detrás de una hoja: se encoge hasta
 * --mov-escala-fondo-hoja siguiendo el progreso de la hoja y deja de ser
 * interactiva mientras está abierta.
 */
export function FondoDeHoja({ children, ...resto }: FondoDeHojaProps) {
  const mov = useMovimiento();
  const ref = useRef<HTMLDivElement>(null);
  const escala = useTransform(progresoHoja, [0, 1], [1, mov.t.escala.fondoHoja]);

  useMotionValueEvent(progresoHoja, 'change', (valor) => {
    ref.current?.toggleAttribute('inert', valor > 0);
  });

  return (
    <m.div {...resto} ref={ref} style={{ scale: escala }}>
      {children}
    </m.div>
  );
}

interface HojaInferiorProps {
  abierta: boolean;
  /** Se llama al cerrar: botón Cerrar, toque en el velo, tecla Escape o arrastre hacia abajo. */
  alCerrar: () => void;
  titulo: string;
  children: ReactNode;
  /** Acción principal, fija abajo dentro de la hoja. */
  pie?: ReactNode;
}

const ENFOCABLES = 'button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

/**
 * Hoja inferior (02-interfaz.md, 6.14; 03-movimiento.md, 3.4). Sube desde abajo
 * con el muelle `interfaz`; se arrastra 1:1 desde el asa y la cabecera (y desde
 * el contenido si no necesita desplazarse); se cierra al soltar por debajo del
 * umbral o con velocidad, tocando el velo, con el botón Cerrar o con Escape.
 */
export function HojaInferior({ abierta, alCerrar, titulo, children, pie }: HojaInferiorProps) {
  const hoja = useRef<HTMLDivElement>(null);
  const contenido = useRef<HTMLDivElement>(null);
  const idTitulo = useId();
  const [contenidoDesplazable, setContenidoDesplazable] = useState(false);
  const panel = usePanelDeslizante(abierta, hoja, 'y');
  const { montado, posicion, presencia } = panel;

  // El velo y la pantalla de detrás siguen el progreso de la hoja.
  const actualizarProgreso = (): void => {
    const total = panel.recorrido();
    const abierto = total > 0 ? 1 - posicion.get() / total : 1;
    progresoHoja.set(Math.max(0, Math.min(1, abierto)) * presencia.get());
  };
  useMotionValueEvent(posicion, 'change', actualizarProgreso);
  useMotionValueEvent(presencia, 'change', actualizarProgreso);

  useEffect(() => {
    if (!montado) progresoHoja.set(0);
    return () => progresoHoja.set(0);
  }, [montado]);

  // ¿El contenido necesita desplazarse? Si no, toda la hoja sirve para arrastrar.
  useLayoutEffect(() => {
    if (!montado) return;
    const zona = contenido.current;
    if (!zona) return;
    const medir = (): void => setContenidoDesplazable(zona.scrollHeight > zona.clientHeight + 1);
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(zona);
    return () => observador.disconnect();
  }, [montado]);

  // Foco: entra en la hoja al abrir y vuelve a donde estaba al cerrar.
  useEffect(() => {
    if (!montado) return;
    const anterior = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    hoja.current?.focus({ preventScroll: true });
    return () => anterior?.focus({ preventScroll: true });
  }, [montado]);

  const arrastre = useArrastre({
    eje: 'y',
    posicion,
    recorrido: panel.recorrido,
    alSoltar: (completar, velocidad) => panel.soltar(completar, velocidad, alCerrar),
    puedeEmpezar: (evento: EventoPuntero<HTMLElement>) => {
      if (!(evento.target instanceof Element)) return false;
      // Desde el contenido solo se arrastra si no hay nada que desplazar.
      return !contenidoDesplazable || evento.target.closest('.hoja__cabecera') !== null;
    },
  });

  const alTeclear = (evento: EventoTeclado<HTMLDivElement>): void => {
    if (evento.key === 'Escape') {
      evento.stopPropagation();
      alCerrar();
      return;
    }
    if (evento.key !== 'Tab') return;
    // El foco no sale de la hoja mientras está abierta.
    const elementos = Array.from(evento.currentTarget.querySelectorAll<HTMLElement>(ENFOCABLES));
    const primero = elementos[0];
    const ultimo = elementos[elementos.length - 1];
    if (!primero || !ultimo) return;
    if (evento.shiftKey && (document.activeElement === primero || document.activeElement === evento.currentTarget)) {
      evento.preventDefault();
      ultimo.focus();
    } else if (!evento.shiftKey && document.activeElement === ultimo) {
      evento.preventDefault();
      primero.focus();
    }
  };

  if (!montado) return null;

  return createPortal(
    <div className="hoja-capa">
      <m.div className="hoja-capa__velo" style={{ opacity: progresoHoja }} onClick={alCerrar} aria-hidden="true" />
      <m.div
        ref={hoja}
        className="hoja"
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        tabIndex={-1}
        style={{ y: posicion, opacity: presencia }}
        data-arrastre-total={!contenidoDesplazable || undefined}
        onKeyDown={alTeclear}
        {...arrastre}
      >
        <div className="hoja__cabecera">
          <span className="hoja__asa" aria-hidden="true" />
          <h2 id={idTitulo} className="hoja__titulo">
            {titulo}
          </h2>
          <Boton
            variante="icono"
            etiqueta="Cerrar"
            icono={<XIcon className="icono icono--m" aria-hidden="true" />}
            onClick={alCerrar}
          />
        </div>
        <div ref={contenido} className="hoja__contenido">
          {children}
        </div>
        {pie && <div className="hoja__pie">{pie}</div>}
      </m.div>
    </div>,
    document.body,
  );
}
