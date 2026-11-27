import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { animate, useInView, useMotionValue, useMotionValueEvent } from 'motion/react';
import { CheckIcon } from '@phosphor-icons/react';
import type { DominioDato } from './dominio';
import { pulso, useMovimiento } from './movimiento';
import './Anillo.css';

interface AnilloProps {
  /** Progreso: 0 vacío, 1 completo. Por encima de 1 se muestra la marca de desbordamiento (sin rojo). */
  valor: number;
  dominio: DominioDato;
  /** Pequeño (44) o mediano (120). */
  tamano?: 's' | 'm';
  /** Lectura para VoiceOver, con el valor en texto: «Proteína: 92 de 140 gramos». */
  lectura: string;
  /** Día de descanso: solo la pista, atenuada. */
  desactivado?: boolean;
  /** Contenido del centro: una cifra de bloque con su etiqueta, o un icono en el pequeño. */
  children?: ReactNode;
}

/**
 * Anillo de progreso (02-interfaz.md, 6.6). Se llena desde las doce en sentido
 * horario la primera vez que es visible y en cada cambio de valor (03-movimiento.md, 3.6).
 */
export function Anillo({ valor, dominio, tamano = 'm', lectura, desactivado = false, children }: AnilloProps) {
  const mov = useMovimiento();
  const raiz = useRef<HTMLDivElement>(null);
  const giro = useRef<HTMLDivElement>(null);
  const relleno = useRef<SVGCircleElement>(null);
  const brillo = useRef<SVGCircleElement>(null);
  const enVista = useInView(raiz, { once: true, amount: 0.5 });
  const progreso = useMotionValue(0);
  const yaLleno = useRef(false);
  const [asentado, setAsentado] = useState(false);

  const objetivo = desactivado ? 0 : Math.max(0, Math.min(valor, 1));

  const pintar = (v: number): void => {
    const trazo = relleno.current;
    if (!trazo) return;
    // Con pathLength="1", el trazo visible mide `v` vueltas. A cero se oculta:
    // un trazo de longitud cero con extremos redondos dibujaría un punto.
    trazo.style.strokeDasharray = `${Math.max(0, Math.min(v, 1))} 2`;
    trazo.style.opacity = v > 0.001 ? '1' : '0';
  };

  useMotionValueEvent(progreso, 'change', pintar);
  useLayoutEffect(() => pintar(progreso.get()));

  const { reducido } = mov;
  const { datos, lenta, rapida, retardoCorto } = mov.t.dur;
  const curvaDatos = mov.t.curva.datos;
  const { pulsoAnillo } = mov.t.escala;
  const opacidadBrillo = mov.t.opacidad.brillo;

  useEffect(() => {
    if (!enVista) return;
    setAsentado(false);

    if (reducido) {
      // Versión reducida: aparece en su valor final con un fundido.
      progreso.set(objetivo);
      yaLleno.current = true;
      setAsentado(true);
      const fundido = giro.current ? animate(giro.current, { opacity: [0, 1] }, { duration: rapida, ease: 'linear' }) : null;
      return () => fundido?.complete();
    }

    const primera = !yaLleno.current;
    const control = animate(progreso, objetivo, {
      duration: primera ? datos : lenta,
      ease: curvaDatos,
      delay: primera ? retardoCorto : 0,
      onComplete: () => {
        yaLleno.current = true;
        setAsentado(true);
        if (objetivo >= 1) {
          // Al llegar al 100 %: un pulso y una capa de brillo.
          pulso(giro.current, pulsoAnillo, 'vivo');
          if (brillo.current) {
            animate(brillo.current, { opacity: [0, opacidadBrillo, 0] }, { duration: lenta, ease: 'linear' });
          }
        }
      },
    });
    return () => control.stop();
  }, [enVista, objetivo, reducido, datos, lenta, rapida, retardoCorto, curvaDatos, pulsoAnillo, opacidadBrillo, progreso]);

  const completo = asentado && !desactivado && valor === 1;
  const desbordado = asentado && !desactivado && valor > 1;

  return (
    <div
      ref={raiz}
      className={`anillo anillo--${tamano}`}
      data-dominio={dominio}
      data-desactivado={desactivado || undefined}
      role="img"
      aria-label={lectura}
    >
      <div ref={giro} className="anillo__dibujo">
        <svg className="anillo__svg" aria-hidden="true" focusable="false">
          <circle className="anillo__pista" cx="50%" cy="50%" r="50%" />
          <circle ref={relleno} className="anillo__relleno" cx="50%" cy="50%" r="50%" pathLength={1} />
          <circle ref={brillo} className="anillo__brillo" cx="50%" cy="50%" r="50%" />
        </svg>
        {completo && tamano !== 's' && (
          <span className="anillo__fin anillo__fin--visto">
            <CheckIcon weight="bold" size="100%" aria-hidden="true" />
          </span>
        )}
        {desbordado && <span className="anillo__fin anillo__fin--desborde" />}
      </div>
      {children && <div className="anillo__centro">{children}</div>}
    </div>
  );
}
