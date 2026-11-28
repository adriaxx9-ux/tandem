import type { ReactNode } from 'react';
import { m } from 'motion/react';
import type { HTMLMotionProps } from 'motion/react';
import { CheckIcon } from '@phosphor-icons/react';
import type { DominioDato } from './dominio';
import { usePulsacion } from './movimiento';
import { IndicadorGiratorio } from './IndicadorGiratorio';
import './Chip.css';

type PropsNativas = Omit<
  HTMLMotionProps<'button'>,
  'children' | 'ref' | 'whileTap' | 'transition' | 'onTapStart' | 'onTap' | 'onTapCancel'
>;

interface ChipProps extends PropsNativas {
  /**
   * `accion`: ejecuta algo de un toque («+1 vaso»).
   * `seleccion`: se marca y desmarca (cuestionario, filtros).
   * `paso`: una de las cinco opciones en fila del chequeo diario.
   */
  variante?: 'accion' | 'seleccion' | 'paso';
  /** Dominio del icono (acción) o del estado seleccionado. En `paso`, por defecto, `cuerpo`. */
  dominio?: DominioDato;
  /** Icono de --icono-s a la izquierda (solo en `accion`). */
  icono?: ReactNode;
  seleccionado?: boolean;
  /** En `paso`: la opción habitual, con contorno como referencia sin estar elegida. */
  habitual?: boolean;
  /** En `seleccion`: 52 de alto y a todo el ancho. */
  grande?: boolean;
  /** En la ficha grande: una línea de apoyo bajo el texto. La ficha crece para que quepa. */
  descripcion?: string;
  /** El indicador giratorio sustituye al icono. */
  cargando?: boolean;
  children: ReactNode;
}

/** Chip: cápsula de un toque (02-interfaz.md, 6.13). */
export function Chip({
  variante = 'accion',
  dominio,
  icono,
  seleccionado = false,
  habitual = false,
  grande = false,
  descripcion,
  cargando = false,
  className,
  type = 'button',
  children,
  ...resto
}: ChipProps) {
  const pulsacion = usePulsacion<HTMLButtonElement>('boton');
  const conDescripcion = grande && descripcion !== undefined;
  const clases = [
    'chip',
    `chip--${variante}`,
    grande ? 'chip--grande' : '',
    conDescripcion ? 'chip--con-descripcion' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');
  const adorno = cargando ? (
    <IndicadorGiratorio />
  ) : variante === 'seleccion' && seleccionado ? (
    <CheckIcon className="icono icono--s" weight="bold" aria-hidden="true" />
  ) : variante === 'accion' ? (
    icono
  ) : null;

  return (
    <m.button
      {...resto}
      {...pulsacion}
      type={type}
      className={clases}
      data-dominio={dominio ?? (variante === 'paso' ? 'cuerpo' : 'neutro')}
      data-habitual={(habitual && !seleccionado) || undefined}
      aria-pressed={variante === 'accion' ? undefined : seleccionado}
      aria-busy={cargando || undefined}
    >
      {adorno && <span className="chip__adorno">{adorno}</span>}
      {conDescripcion ? (
        <span className="chip__lineas">
          <span className="chip__texto">{children}</span>
          <span className="chip__descripcion">{descripcion}</span>
        </span>
      ) : (
        <span className="chip__texto">{children}</span>
      )}
    </m.button>
  );
}
