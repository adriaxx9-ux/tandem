import { SpeakerHighIcon, SpeakerSlashIcon } from '@phosphor-icons/react';
import { Chip } from '../../ui/Chip';
import { reproducir, useSonidoActivado } from '../../ui/sonido';
import type { NombreSonido } from '../../ui/sonido';
import { Seccion } from './Bloques';

/** Los ocho sonidos, para oírlos sueltos (03-movimiento.md, apartado 4.2). */
const SONIDOS: readonly { nombre: NombreSonido; etiqueta: string }[] = [
  { nombre: 'confirmacion', etiqueta: 'Confirmación' },
  { nombre: 'agua', etiqueta: 'Agua' },
  { nombre: 'serie', etiqueta: 'Serie' },
  { nombre: 'cuenta', etiqueta: 'Cuenta' },
  { nombre: 'fin-descanso', etiqueta: 'Fin del descanso' },
  { nombre: 'entreno-completado', etiqueta: 'Sesión completada' },
  { nombre: 'record', etiqueta: 'Récord' },
  { nombre: 'error', etiqueta: 'Error' },
];

export function SeccionSonidos() {
  const activado = useSonidoActivado();
  const Icono = activado ? SpeakerHighIcon : SpeakerSlashIcon;
  return (
    <Seccion
      id="sonidos"
      titulo="Sonidos"
      apoyo="Tonos cortos de la misma familia, generados por código. Lo que confirma sube; el error baja."
    >
      <div className="fila" role="group" aria-label="Sonidos sueltos">
        {SONIDOS.map(({ nombre, etiqueta }) => (
          <Chip
            key={nombre}
            icono={<Icono className="icono icono--s" aria-hidden="true" />}
            disabled={!activado}
            onClick={() => reproducir(nombre)}
          >
            {etiqueta}
          </Chip>
        ))}
      </div>
      <p className="nota">
        {activado
          ? 'Con el iPhone en silencio no se oyen: es lo previsto.'
          : 'Los sonidos están desactivados. Actívalos arriba, en «Sonidos», para oírlos.'}
      </p>
    </Seccion>
  );
}
