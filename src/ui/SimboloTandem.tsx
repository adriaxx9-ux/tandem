import { m } from 'motion/react';
import { useMovimiento } from './movimiento';
import './SimboloTandem.css';

interface SimboloTandemProps {
  /**
   * `icono`: el icono de la app, con su fondo negro (siempre igual, sea cual sea el tema).
   * `color`: solo el anillo partido, en lima y naranja sobre la superficie actual.
   * `monocromo`: los tres elementos en el color de texto (arranque, estados vacíos).
   */
  variante?: 'icono' | 'color' | 'monocromo';
  /** Texto alternativo. Sin él, el símbolo es decorativo. */
  etiqueta?: string;
  /**
   * El anillo se dibuja al aparecer (bienvenida, 01-identidad-y-flujos.md, 7.1.1):
   * las dos mitades se trazan a la vez y el punto llega al final.
   * Con movimiento reducido, un fundido.
   */
  dibujar?: boolean;
}

const ENTRENO = 'M190.25 121.2A150 150 0 0 1 390.8 321.75';
const NUTRICION = 'M321.75 390.8A150 150 0 0 1 121.2 190.25';

/**
 * Símbolo de la app: anillo partido en dos mitades con un punto central.
 * Mismos trazados que `public/icono.svg` (02-interfaz.md, 5.1).
 */
export function SimboloTandem({ variante = 'color', etiqueta, dibujar = false }: SimboloTandemProps) {
  const mov = useMovimiento();
  const trazar = dibujar && !mov.reducido;
  // Como el primer llenado de un anillo (03-movimiento.md, 3.6): --mov-dur-datos con la curva de datos.
  const trazo = {
    initial: { pathLength: 0, opacity: 0 },
    animate: { pathLength: 1, opacity: 1 },
    transition: {
      pathLength: mov.curva('datos', 'datos', mov.t.dur.retardoCorto),
      opacity: { duration: mov.t.dur.toque, delay: mov.t.dur.retardoCorto, ease: 'linear' as const },
    },
  };

  return (
    <span
      className={`simbolo simbolo--${variante}`}
      // El icono lleva siempre los colores del tema oscuro: es la identidad.
      data-tema={variante === 'icono' ? 'oscuro' : undefined}
      role={etiqueta ? 'img' : undefined}
      aria-label={etiqueta}
      aria-hidden={etiqueta ? undefined : true}
    >
      {trazar ? (
        <svg viewBox="0 0 512 512" focusable="false">
          <m.path className="simbolo__entreno" d={ENTRENO} {...trazo} />
          <m.path className="simbolo__nutricion" d={NUTRICION} {...trazo} />
          <m.circle
            className="simbolo__punto"
            cx="256"
            cy="256"
            r="28"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ ...mov.muelle('vivo'), delay: mov.t.dur.retardoCorto + mov.t.dur.datos }}
          />
        </svg>
      ) : (
        <svg
          viewBox="0 0 512 512"
          focusable="false"
          className={dibujar ? 'simbolo__fundido' : undefined}
        >
          <path className="simbolo__entreno" d={ENTRENO} />
          <path className="simbolo__nutricion" d={NUTRICION} />
          <circle className="simbolo__punto" cx="256" cy="256" r="28" />
        </svg>
      )}
    </span>
  );
}
