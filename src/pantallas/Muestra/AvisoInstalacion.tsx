import { useState } from 'react';
import { ExportIcon, PlusSquareIcon, XIcon } from '@phosphor-icons/react';
import { Boton } from '../../ui/Boton';
import { SimboloTandem } from '../../ui/SimboloTandem';
import { Tarjeta } from '../../ui/Tarjeta';
import { abiertaEnSafariSinInstalar } from '../../ui/instalacion';

/**
 * Aviso de instalación (01-identidad-y-flujos.md, 7.1.0): los pasos para
 * añadir la app a la pantalla de inicio. Se puede cerrar.
 */
export function AvisoInstalacion() {
  const [visible, setVisible] = useState(abiertaEnSafariSinInstalar);
  if (!visible) return null;

  return (
    <Tarjeta className="instalacion">
      <div className="instalacion__cabecera">
        <span className="instalacion__icono">
          <SimboloTandem variante="icono" />
        </span>
        <div className="instalacion__titulos">
          <h2 className="instalacion__titulo">Instala Tándem en tu iPhone</h2>
          <p className="instalacion__apoyo">Se abre a pantalla completa y funciona sin conexión.</p>
        </div>
        <Boton
          variante="icono"
          etiqueta="Cerrar"
          icono={<XIcon className="icono icono--m" aria-hidden="true" />}
          onClick={() => setVisible(false)}
        />
      </div>
      <ol className="instalacion__pasos">
        <li className="instalacion__paso">
          <span className="instalacion__numero" aria-hidden="true">
            1
          </span>
          <span className="instalacion__texto">
            Toca Compartir
            <ExportIcon className="icono icono--s instalacion__glifo" aria-hidden="true" />
            en Safari. Si no lo ves, está en el menú de los tres puntos.
          </span>
        </li>
        <li className="instalacion__paso">
          <span className="instalacion__numero" aria-hidden="true">
            2
          </span>
          <span className="instalacion__texto">
            Elige «Añadir a pantalla de inicio»
            <PlusSquareIcon className="icono icono--s instalacion__glifo" aria-hidden="true" />
          </span>
        </li>
        <li className="instalacion__paso">
          <span className="instalacion__numero" aria-hidden="true">
            3
          </span>
          <span className="instalacion__texto">Abre Tándem desde su icono.</span>
        </li>
      </ol>
    </Tarjeta>
  );
}
