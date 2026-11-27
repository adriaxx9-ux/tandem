import { useState } from 'react';
import { m } from 'motion/react';
import type { Dominio } from './dominio';
import { useMovimiento } from './movimiento';
import './Particulas.css';

/** Tope de partículas por pantalla (03-movimiento.md, 5.1.5). */
const MAXIMO = 36;

interface ParticulasProps {
  /** 24 en entrenamiento completado, 12 en un récord, 18 en un hito. */
  cantidad: number;
  dominio?: Dominio;
  /** Partículas pequeñas (récord dentro de la sesión). */
  pequenas?: boolean;
  /** Se llama cuando la última ha desaparecido, para retirar el componente. */
  alTerminar?: () => void;
}

/**
 * Partículas de celebración (03-movimiento.md, 3.15 a 3.17): salen del centro
 * de su contenedor en ángulos repartidos, con solo transform y opacity.
 * Con movimiento reducido no pinta nada.
 */
export function Particulas({ cantidad, dominio = 'entreno', pequenas = false, alTerminar }: ParticulasProps) {
  const mov = useMovimiento();
  const total = Math.min(cantidad, MAXIMO);
  const { particulasMin, particulasMax } = mov.t.dist;

  // Destinos fijados al montar: ángulos repartidos y distancia al azar dentro del rango de tokens.
  const [destinos] = useState(() =>
    Array.from({ length: total }, (_, i) => {
      const angulo = (i / total) * 2 * Math.PI;
      const distancia = particulasMin + Math.random() * (particulasMax - particulasMin);
      return { x: Math.cos(angulo) * distancia, y: Math.sin(angulo) * distancia };
    }),
  );

  if (mov.reducido) return null;

  return (
    <span className="particulas" data-dominio={dominio} data-pequenas={pequenas || undefined} aria-hidden="true">
      {destinos.map((destino, i) => (
        <m.span
          key={i}
          className="particulas__una"
          initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
          animate={{ x: destino.x, y: destino.y, scale: 0, opacity: 0 }}
          transition={mov.curva('datos', 'entrar')}
          onAnimationComplete={i === total - 1 ? alTerminar : undefined}
        />
      ))}
    </span>
  );
}
