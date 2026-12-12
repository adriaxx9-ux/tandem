import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { animate } from 'motion/react';

/**
 * Segundos que hay que mantener pulsado «Terminar sesión»: «pide mantener pulsado un segundo;
 * es la única acción de la app que lo exige» (01-identidad-y-flujos.md, 7.4, paso 8). No hay
 * token para esta espera: está pedido al diseñador de movimiento.
 */
export const SEGUNDOS_PARA_MANTENER = 1;

interface BotonMantenerProps {
  children: ReactNode;
  /** Instrucción que se lee con el botón: «Mantén pulsado un segundo». */
  ayuda: string;
  alCompletar: () => void;
  desactivado?: boolean;
}

/**
 * Botón de 64 que solo actúa tras mantenerlo pulsado un segundo. Mientras se mantiene, una capa
 * lima se llena de izquierda a derecha (solo `transform`: es información, como el anillo del
 * descanso, así que se mantiene con movimiento reducido). Soltar antes lo cancela. Con teclado,
 * mantener Intro o Espacio.
 */
export function BotonMantener({ children, ayuda, alCompletar, desactivado = false }: BotonMantenerProps) {
  const relleno = useRef<HTMLSpanElement>(null);
  const espera = useRef(0);
  const animacion = useRef<ReturnType<typeof animate> | null>(null);
  const idAyuda = useId();

  const cancelar = (): void => {
    window.clearTimeout(espera.current);
    animacion.current?.stop();
    animacion.current = null;
    if (relleno.current) relleno.current.style.transform = 'scaleX(0)';
  };

  const empezar = (): void => {
    if (desactivado || animacion.current) return;
    if (relleno.current) {
      animacion.current = animate(relleno.current, { scaleX: [0, 1] }, { duration: SEGUNDOS_PARA_MANTENER, ease: 'linear' });
    }
    espera.current = window.setTimeout(() => {
      animacion.current = null;
      alCompletar();
    }, SEGUNDOS_PARA_MANTENER * 1000);
  };

  useEffect(() => cancelar, []);

  const alPulsarTecla = (evento: KeyboardEvent<HTMLButtonElement>): void => {
    if ((evento.key === 'Enter' || evento.key === ' ') && !evento.repeat) {
      evento.preventDefault();
      empezar();
    }
  };
  const alSoltarTecla = (evento: KeyboardEvent<HTMLButtonElement>): void => {
    if (evento.key === 'Enter' || evento.key === ' ') cancelar();
  };

  return (
    <button
      type="button"
      className="mantener"
      disabled={desactivado}
      aria-describedby={idAyuda}
      onPointerDown={(evento) => {
        if (evento.button !== 0) return;
        evento.currentTarget.setPointerCapture?.(evento.pointerId);
        empezar();
      }}
      onPointerUp={cancelar}
      onPointerCancel={cancelar}
      onLostPointerCapture={cancelar}
      onKeyDown={alPulsarTecla}
      onKeyUp={alSoltarTecla}
      onBlur={cancelar}
      onContextMenu={(evento) => evento.preventDefault()}
    >
      <span ref={relleno} className="mantener__relleno" aria-hidden="true" />
      <span className="mantener__texto">{children}</span>
      <span id={idAyuda} className="mantener__ayuda">
        {ayuda}
      </span>
    </button>
  );
}
