import { m } from 'motion/react';
import type { Dominio } from './dominio';
import { useMovimiento } from './movimiento';
import { MarcaVisto } from './MarcaVisto';
import './Casilla.css';

interface CasillaProps {
  marcada: boolean;
  alCambiar: (marcada: boolean) => void;
  /** Nombre accesible: qué se marca («Comida hecha: pollo con arroz»). */
  etiqueta: string;
  dominio?: Dominio;
  desactivada?: boolean;
}

/**
 * Casilla de 28 con zona de toque de 44 (02-interfaz.md, 6.24). Al marcarla,
 * el relleno crece con el muelle `toque` y el trazo de la marca se dibuja
 * (03-movimiento.md, 3.10). Desmarcar es lo inverso, en --mov-dur-rapida.
 */
export function Casilla({ marcada, alCambiar, etiqueta, dominio = 'neutro', desactivada = false }: CasillaProps) {
  const mov = useMovimiento();
  return (
    <m.button
      type="button"
      className="casilla"
      role="checkbox"
      aria-checked={marcada}
      aria-label={etiqueta}
      disabled={desactivada}
      data-dominio={dominio}
      onClick={() => alCambiar(!marcada)}
      whileTap={
        mov.reducido
          ? undefined
          : { scale: mov.t.escala.pestana, transition: { duration: mov.t.dur.toque, ease: mov.t.curva.entrar } }
      }
      transition={mov.muelle('toque')}
    >
      <span className="casilla__caja">
        <m.span
          className="casilla__relleno"
          initial={false}
          animate={mov.reducido ? { scale: 1, opacity: marcada ? 1 : 0 } : { scale: marcada ? 1 : 0, opacity: 1 }}
          transition={marcada ? mov.muelle('toque') : { duration: mov.t.dur.rapida, ease: mov.t.curva.salir }}
        />
        <span className="casilla__marca">
          <MarcaVisto visible={marcada} sinAnimarAlMontar />
        </span>
      </span>
    </m.button>
  );
}
