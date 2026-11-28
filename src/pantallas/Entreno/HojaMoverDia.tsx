import { m } from 'motion/react';
import { DIAS, type Dia, type SemanaDeEntreno } from '../../motor/entreno';
import { HojaInferior } from '../../ui/HojaInferior';
import { usePulsacion } from '../../ui/movimiento';
import { fechaDelDia, sesionDelDia } from './entrenoDePerfil';
import { conMayuscula, diaLargo } from './fechasDeEntreno';
import { TEXTOS, introDeMover, nombreDeSesion } from './textosDeEntreno';

interface HojaMoverDiaProps {
  abierta: boolean;
  alCerrar: () => void;
  semana: SemanaDeEntreno;
  desde: Dia;
  fechaLunes: string;
  alElegir: (hasta: Dia) => void;
}

/**
 * Hoja «Mover de día» (01-identidad-y-flujos.md, 6.3: no depende de arrastrar). Si el día
 * elegido ya tiene sesión, se intercambian, como hace `moverSesion` del motor.
 */
export function HojaMoverDia({ abierta, alCerrar, semana, desde, fechaLunes, alElegir }: HojaMoverDiaProps) {
  const sesion = sesionDelDia(semana, desde);
  if (sesion === undefined) return null;
  return (
    <HojaInferior abierta={abierta} alCerrar={alCerrar} titulo={TEXTOS.moverDeDia}>
      <div className="entreno-hoja">
        <p className="entreno-hoja__intro">{introDeMover(nombreDeSesion(sesion))}</p>
        <ul className="entreno-opciones">
          {DIAS.map((dia) => {
            const otra = sesionDelDia(semana, dia);
            const estado =
              dia === desde ? TEXTOS.moverAqui : otra ? `${nombreDeSesion(otra)}: ${TEXTOS.moverIntercambia}` : TEXTOS.moverLibre;
            return (
              <li key={dia}>
                <FilaDeDia
                  titulo={conMayuscula(diaLargo(fechaDelDia(fechaLunes, dia)))}
                  estado={estado}
                  desactivada={dia === desde}
                  alElegir={() => alElegir(dia)}
                />
              </li>
            );
          })}
        </ul>
      </div>
    </HojaInferior>
  );
}

function FilaDeDia({ titulo, estado, desactivada, alElegir }: { titulo: string; estado: string; desactivada: boolean; alElegir: () => void }) {
  const pulsacion = usePulsacion<HTMLButtonElement>('tarjeta');
  return (
    <m.button {...pulsacion} type="button" className="entreno-fila entreno-fila--opcion" disabled={desactivada} onClick={alElegir}>
      <span className="entreno-ejercicio__textos">
        <span className="entreno-ejercicio__nombre">{titulo}</span>
        <span className="entreno-ejercicio__apoyo">{estado}</span>
      </span>
    </m.button>
  );
}
