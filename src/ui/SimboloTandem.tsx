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
}

/**
 * Símbolo de la app: anillo partido en dos mitades con un punto central.
 * Mismos trazados que `public/icono.svg` (02-interfaz.md, 5.1).
 */
export function SimboloTandem({ variante = 'color', etiqueta }: SimboloTandemProps) {
  return (
    <span
      className={`simbolo simbolo--${variante}`}
      // El icono lleva siempre los colores del tema oscuro: es la identidad.
      data-tema={variante === 'icono' ? 'oscuro' : undefined}
      role={etiqueta ? 'img' : undefined}
      aria-label={etiqueta}
      aria-hidden={etiqueta ? undefined : true}
    >
      <svg viewBox="0 0 512 512" focusable="false">
        <path className="simbolo__entreno" d="M190.25 121.2A150 150 0 0 1 390.8 321.75" />
        <path className="simbolo__nutricion" d="M321.75 390.8A150 150 0 0 1 121.2 190.25" />
        <circle className="simbolo__punto" cx="256" cy="256" r="28" />
      </svg>
    </span>
  );
}
