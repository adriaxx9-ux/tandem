import { useEffect, useId, useRef, useState } from 'react';
import { CalendarPlusIcon } from '@phosphor-icons/react';
import type { SemanaDeEntreno } from '../../motor/entreno';
import { Boton } from '../../ui/Boton';
import { HojaInferior } from '../../ui/HojaInferior';
import { sesionesParaCalendario } from './chequeoYCalendario';
import { esHoraValida, guardarHoraDelCalendario, leerHoraDelCalendario, HORA_DEL_CALENDARIO_POR_DEFECTO } from './guardadoDeEntreno';
import { TEXTOS } from './textosDeEntreno';

type ModuloCalendario = typeof import('../../calendario');

interface HojaCalendarioProps {
  abierta: boolean;
  alCerrar: () => void;
  semana: SemanaDeEntreno;
  fechaLunes: string;
  /** Resultado para el aviso breve de la pantalla. */
  alTerminar: (texto: string, variante: 'informativo' | 'error') => void;
}

/**
 * «Añadir la semana al calendario»: un archivo .ics con las sesiones de la semana, a la hora
 * elegida (se recuerda en el dispositivo), que se abre con la hoja de compartir del iPhone. El
 * módulo del calendario se carga al abrir la hoja, para que el toque del botón llegue a la hoja
 * de compartir sin esperas (iOS solo la abre durante un toque).
 */
export function HojaCalendario({ abierta, alCerrar, semana, fechaLunes, alTerminar }: HojaCalendarioProps) {
  const [hora, setHora] = useState(HORA_DEL_CALENDARIO_POR_DEFECTO);
  const [listo, setListo] = useState(false);
  const modulo = useRef<ModuloCalendario | null>(null);
  const idHora = useId();

  useEffect(() => {
    if (!abierta) return;
    let vigente = true;
    void leerHoraDelCalendario().then((h) => {
      if (vigente) setHora(h);
    });
    import('../../calendario').then(
      (m) => {
        modulo.current = m;
        if (vigente) setListo(true);
      },
      () => {
        if (vigente) setListo(false);
      },
    );
    return () => {
      vigente = false;
    };
  }, [abierta]);

  const anadir = (): void => {
    const m = modulo.current;
    if (m === null || !esHoraValida(hora)) return;
    const sesiones = sesionesParaCalendario(semana, fechaLunes, hora);
    if (sesiones.length === 0) {
      alTerminar(TEXTOS.calendarioSinSesiones, 'informativo');
      alCerrar();
      return;
    }
    const ics = m.generarIcs(m.eventosDeLaSemana({ sesiones }), { generadoEl: new Date() });
    if (!ics.ok) {
      alTerminar(TEXTOS.calendarioError, 'error');
      return;
    }
    // Primero la hoja de compartir (necesita el toque); después se recuerda la hora.
    const entrega = m.entregarCalendario(ics.texto, `tandem-entreno-${fechaLunes}.ics`);
    void guardarHoraDelCalendario(hora);
    entrega.then(
      (resultado) => {
        if (resultado === 'cancelado') return;
        alTerminar(resultado === 'compartido' ? TEXTOS.calendarioAnadido : TEXTOS.calendarioDescargado, 'informativo');
        alCerrar();
      },
      () => alTerminar(TEXTOS.calendarioError, 'error'),
    );
  };

  return (
    <HojaInferior
      abierta={abierta}
      alCerrar={alCerrar}
      titulo={TEXTOS.calendarioTitulo}
      pie={
        <Boton
          dominio="entreno"
          anchoCompleto
          cargando={!listo}
          disabled={!esHoraValida(hora)}
          icono={<CalendarPlusIcon className="icono icono--s" aria-hidden="true" />}
          onClick={anadir}
        >
          {TEXTOS.calendarioAnadir}
        </Boton>
      }
    >
      <div className="entreno-hoja">
        <p className="entreno-hoja__intro">{TEXTOS.calendarioTexto}</p>
        <label className="entreno-hora" htmlFor={idHora}>
          <span className="entreno-hora__rotulo">{TEXTOS.calendarioHora}</span>
          <input
            id={idHora}
            className="entreno-hora__campo"
            type="time"
            step={900}
            value={hora}
            onChange={(evento) => setHora(evento.target.value)}
          />
        </label>
      </div>
    </HojaInferior>
  );
}
