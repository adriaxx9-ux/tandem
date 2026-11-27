import { SimboloTandem } from '../../ui/SimboloTandem';
import { Seccion } from './Bloques';

/** Identidad: nombre, icono e idea central (01-identidad-y-flujos.md, apartados 1 y 4). */
export function SeccionIdentidad() {
  return (
    <Seccion id="identidad" titulo="Identidad">
      <div className="identidad">
        <span className="identidad__icono">
          <SimboloTandem variante="icono" etiqueta="Icono de la app: un anillo partido en dos mitades, lima y naranja, con un punto en el centro" />
        </span>
        <div className="identidad__nombre">
          {/* El logotipo se guarda en minúsculas; las versales las pone el estilo. */}
          <p className="identidad__logotipo">Tándem</p>
        </div>
      </div>

      <div className="identidad__idea">
        <p className="identidad__lema">Dos expertos, un solo día</p>
        <p className="texto-apoyo">
          El entrenador y el nutricionista trabajan coordinados. Cada vez que abres la app, una sola respuesta: qué
          toca ahora y cómo va el día.
        </p>
      </div>

      <div className="identidad__variantes">
        <span className="identidad__simbolo">
          <SimboloTandem variante="color" />
        </span>
        <span className="identidad__simbolo">
          <SimboloTandem variante="monocromo" />
        </span>
        <p className="nota">El mismo anillo preside la pantalla Hoy. En un solo color, para el arranque y los estados vacíos.</p>
      </div>
    </Seccion>
  );
}
