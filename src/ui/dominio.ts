/**
 * Dominio de un componente con color (02-interfaz.md, 1.3.2).
 * El dominio elige el juego de cuatro variantes (relleno, trazo, tenue, sobre);
 * el componente no conoce colores concretos. Se aplica con data-dominio.
 */

/** Entrenamiento (lima), nutrición (naranja) o ninguno de los dos. */
export type Dominio = 'entreno' | 'nutricion' | 'neutro';

/** Además, agua y recuperación (azul hielo). Nunca en botones de acción. */
export type DominioDato = Dominio | 'cuerpo';

/** Además, lo destructivo y los avisos de seguridad. */
export type DominioCompleto = DominioDato | 'peligro';
