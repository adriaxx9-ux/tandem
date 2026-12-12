import { useState } from 'react';
import type { SesionDeEntreno } from '../../motor/entreno';
import { Boton } from '../../ui/Boton';
import { HojaInferior } from '../../ui/HojaInferior';
import { Contador } from './Contador';
import { MINUTOS_DE_CARDIO_MAXIMOS } from './sesionEnCurso';
import { TEXTOS, minutosTexto } from './textosDeEntreno';

interface HojaCardioProps {
  abierta: boolean;
  alCerrar: () => void;
  sesion: SesionDeEntreno;
  alGuardar: (minutos: number) => void;
}

/** «Marcar como hecha» una sesión de cardio: los minutos hechos de verdad, con los previstos ya puestos. */
export function HojaCardio({ abierta, alCerrar, sesion, alGuardar }: HojaCardioProps) {
  const [minutos, setMinutos] = useState(sesion.cardio?.minutos ?? 0);
  return (
    <HojaInferior
      abierta={abierta}
      alCerrar={alCerrar}
      titulo={TEXTOS.cardioHojaTitulo}
      pie={
        <Boton dominio="entreno" anchoCompleto disabled={minutos === 0} onClick={() => alGuardar(minutos)}>
          {TEXTOS.guardar}
        </Boton>
      }
    >
      <div className="entreno-hoja">
        <p className="entreno-hoja__intro">{TEXTOS.cardioHojaTexto}</p>
        <Contador
          etiqueta={TEXTOS.minutos}
          valor={minutosTexto(minutos)}
          orden={minutos}
          etiquetaBajar={TEXTOS.menosMinutos}
          etiquetaSubir={TEXTOS.masMinutos}
          bajarDesactivado={minutos === 0}
          subirDesactivado={minutos >= MINUTOS_DE_CARDIO_MAXIMOS}
          alBajar={() => setMinutos((n) => Math.max(0, n - 1))}
          alSubir={() => setMinutos((n) => Math.min(MINUTOS_DE_CARDIO_MAXIMOS, n + 1))}
        />
      </div>
    </HojaInferior>
  );
}
