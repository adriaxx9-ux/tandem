import { useId } from 'react';
import { m } from 'motion/react';
import { BarbellIcon, BowlFoodIcon, ChartLineUpIcon, ChatsCircleIcon, HouseIcon } from '@phosphor-icons/react';
import type { Icon } from '@phosphor-icons/react';
import type { Dominio } from './dominio';
import { useMovimiento } from './movimiento';
import './BarraNavegacion.css';

export type Pestana = 'hoy' | 'dieta' | 'entreno' | 'progreso' | 'expertos';

interface DatosPestana {
  id: Pestana;
  etiqueta: string;
  Icono: Icon;
  /** Color cuando está activa: Dieta naranja, Entreno lima, el resto texto principal. */
  dominio: Dominio;
}

/** Las cinco pestañas, en su orden (01-identidad-y-flujos.md, 5.1). Entreno va en el centro. */
export const PESTANAS: readonly DatosPestana[] = [
  { id: 'hoy', etiqueta: 'Hoy', Icono: HouseIcon, dominio: 'neutro' },
  { id: 'dieta', etiqueta: 'Dieta', Icono: BowlFoodIcon, dominio: 'nutricion' },
  { id: 'entreno', etiqueta: 'Entreno', Icono: BarbellIcon, dominio: 'entreno' },
  { id: 'progreso', etiqueta: 'Progreso', Icono: ChartLineUpIcon, dominio: 'neutro' },
  { id: 'expertos', etiqueta: 'Expertos', Icono: ChatsCircleIcon, dominio: 'neutro' },
];

interface BarraNavegacionProps {
  activa: Pestana;
  alCambiar: (pestana: Pestana) => void;
  /** Tocar la pestaña ya activa: vuelve al inicio de la sección y sube arriba del todo. */
  alRepetir?: (pestana: Pestana) => void;
  /** Punto de aviso, sin números (en Expertos, cuando hay una revisión lista). */
  avisos?: Partial<Record<Pestana, boolean>>;
}

/**
 * Barra de navegación inferior de cinco pestañas (02-interfaz.md, 6.15).
 * La pestaña activa se distingue por el icono relleno, el indicador y el color;
 * el indicador se desliza con el muelle `interfaz` (03-movimiento.md, 3.2).
 */
export function BarraNavegacion({ activa, alCambiar, alRepetir, avisos }: BarraNavegacionProps) {
  const mov = useMovimiento();
  const id = useId();

  return (
    <nav className="barra-nav" aria-label="Secciones">
      {PESTANAS.map(({ id: pestana, etiqueta, Icono, dominio }) => {
        const esActiva = pestana === activa;
        const conAviso = avisos?.[pestana] === true;
        return (
          <m.button
            key={pestana}
            type="button"
            className="barra-nav__pestana"
            data-dominio={dominio}
            aria-current={esActiva ? 'page' : undefined}
            onClick={() => (esActiva ? alRepetir?.(pestana) : alCambiar(pestana))}
            whileTap="pulsado"
          >
            {esActiva && (
              <m.span
                // Con movimiento reducido el indicador cambia de sitio sin deslizarse.
                layoutId={mov.reducido ? undefined : `${id}-indicador`}
                className="barra-nav__indicador"
                transition={mov.muelle('interfaz')}
              />
            )}
            <m.span
              className="barra-nav__icono"
              variants={{
                pulsado: mov.reducido
                  ? {}
                  : {
                      scale: mov.t.escala.pestana,
                      transition: { duration: mov.t.dur.toque, ease: mov.t.curva.entrar },
                    },
              }}
              transition={mov.muelle('toque')}
            >
              <Icono className="icono icono--m" weight={esActiva ? 'fill' : 'regular'} aria-hidden="true" />
              {conAviso && <span className="barra-nav__aviso" />}
            </m.span>
            <span className="barra-nav__etiqueta">{etiqueta}</span>
            {conAviso && <span className="solo-lector">, hay novedades</span>}
          </m.button>
        );
      })}
    </nav>
  );
}
