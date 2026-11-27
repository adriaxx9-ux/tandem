import { Interruptor } from '../../ui/Interruptor';
import { SelectorSegmentado } from '../../ui/SelectorSegmentado';
import type { OpcionSegmentada } from '../../ui/SelectorSegmentado';
import { Tarjeta } from '../../ui/Tarjeta';
import { elSistemaPideReducir, fijarModoMovimiento, useMovimiento } from '../../ui/movimiento';
import { fijarSonidoActivado, useSonidoActivado } from '../../ui/sonido';
import { fijarTema, useTema } from '../../ui/tema';
import type { Tema } from '../../ui/tema';

const TEMAS: readonly OpcionSegmentada<Tema>[] = [
  { valor: 'oscuro', etiqueta: 'Oscuro' },
  { valor: 'claro', etiqueta: 'Claro' },
  { valor: 'auto', etiqueta: 'Automático' },
];

interface ControlesProps {
  fotogramas: boolean;
  alCambiarFotogramas: (visible: boolean) => void;
}

/** Controles de la muestra: tema, sonido, movimiento reducido y contador de fotogramas. */
export function Controles({ fotogramas, alCambiarFotogramas }: ControlesProps) {
  const tema = useTema();
  const sonido = useSonidoActivado();
  const mov = useMovimiento();

  return (
    <Tarjeta className="controles">
      <div className="controles__tema">
        <span className="controles__rotulo" aria-hidden="true">
          Tema
        </span>
        <SelectorSegmentado etiqueta="Tema" opciones={TEMAS} valor={tema} alCambiar={fijarTema} />
      </div>
      <div className="controles__filas">
        <Interruptor
          etiqueta="Sonidos"
          descripcion="Con el iPhone en silencio, la app no suena"
          activado={sonido}
          alCambiar={fijarSonidoActivado}
        />
        <Interruptor
          etiqueta="Movimiento reducido"
          descripcion="Solo fundidos: sin desplazamientos ni rebotes"
          activado={mov.reducido}
          // Al apagarlo, si el iPhone pide reducir movimiento hay que forzar el completo.
          alCambiar={(reducido) =>
            fijarModoMovimiento(reducido ? 'reducido' : elSistemaPideReducir() ? 'completo' : 'auto')
          }
        />
        <Interruptor
          etiqueta="Contador de fotogramas"
          descripcion="Muestra arriba los fotogramas por segundo"
          activado={fotogramas}
          alCambiar={alCambiarFotogramas}
        />
      </div>
    </Tarjeta>
  );
}
