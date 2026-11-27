import type { ReactNode } from 'react';
import { m } from 'motion/react';
import type { HTMLMotionProps } from 'motion/react';
import type { Dominio } from './dominio';
import { usePulsacion } from './movimiento';
import { IndicadorGiratorio } from './IndicadorGiratorio';
import './Boton.css';

type PropsNativas = Omit<
  HTMLMotionProps<'button'>,
  'children' | 'ref' | 'whileTap' | 'transition' | 'onTapStart' | 'onTap' | 'onTapCancel'
>;

interface PropsComunes extends PropsNativas {
  /**
   * Dominio del botón. En el principal elige el relleno (por defecto, neutro:
   * blanco con texto negro). En el secundario y el de texto es opcional y tiñe
   * el contorno o el texto con el color del dominio.
   */
  dominio?: Dominio;
  /** Compacto (44), normal (52) o sesión (72). */
  tamano?: 'compacto' | 'normal' | 'sesion';
  /** Sustituye el texto por el indicador giratorio, conserva el ancho y no admite toques. */
  cargando?: boolean;
  /** A todo el ancho del contenido: el botón principal de una pantalla. */
  anchoCompleto?: boolean;
}

interface PropsConTexto extends PropsComunes {
  variante?: 'principal' | 'secundario' | 'texto' | 'destructivo';
  /** Icono opcional a la izquierda del texto. */
  icono?: ReactNode;
  /** Texto en una línea, sin punto final, hasta 22 caracteres. */
  children: ReactNode;
}

interface PropsDeIcono extends PropsComunes {
  variante: 'icono';
  icono: ReactNode;
  /** Nombre accesible: un icono sin texto lo lleva siempre. */
  etiqueta: string;
  /** Con fondo, para cuando va sobre una tarjeta; los botones − y + del modo sesión lo llevan siempre. */
  conFondo?: boolean;
  children?: never;
}

export type BotonProps = PropsConTexto | PropsDeIcono;

/** Botón en cápsula (02-interfaz.md, 6.3). La respuesta al toque empieza en `pointerdown` (3.5). */
export function Boton(props: BotonProps) {
  const pulsacion = usePulsacion<HTMLButtonElement>('boton');

  if (props.variante === 'icono') {
    const {
      variante: _variante,
      icono,
      etiqueta,
      conFondo = false,
      dominio,
      tamano = 'normal',
      cargando = false,
      anchoCompleto: _anchoCompleto,
      className,
      disabled,
      type = 'button',
      ...resto
    } = props;
    return (
      <m.button
        {...resto}
        {...pulsacion}
        type={type}
        className={unir('boton', 'boton--icono', `boton--${tamano}`, className)}
        data-dominio={dominio}
        data-con-fondo={conFondo || tamano === 'sesion' || undefined}
        data-cargando={cargando || undefined}
        aria-label={etiqueta}
        aria-busy={cargando || undefined}
        disabled={disabled || cargando}
      >
        <span className="boton__contenido">{icono}</span>
        {cargando && (
          <span className="boton__espera">
            <IndicadorGiratorio />
          </span>
        )}
      </m.button>
    );
  }

  const {
    variante = 'principal',
    icono,
    dominio,
    tamano = 'normal',
    cargando = false,
    anchoCompleto = false,
    className,
    disabled,
    type = 'button',
    children,
    ...resto
  } = props;

  return (
    <m.button
      {...resto}
      {...pulsacion}
      type={type}
      className={unir(
        'boton',
        `boton--${variante}`,
        `boton--${tamano}`,
        anchoCompleto ? 'boton--ancho' : undefined,
        className,
      )}
      data-dominio={variante === 'destructivo' ? 'peligro' : (dominio ?? (variante === 'principal' ? 'neutro' : undefined))}
      data-cargando={cargando || undefined}
      aria-busy={cargando || undefined}
      disabled={disabled || cargando}
    >
      <span className="boton__contenido">
        {icono}
        <span className="boton__texto">{children}</span>
      </span>
      {cargando && (
        <span className="boton__espera">
          <IndicadorGiratorio />
        </span>
      )}
    </m.button>
  );
}

function unir(...clases: (string | undefined)[]): string {
  return clases.filter(Boolean).join(' ');
}
