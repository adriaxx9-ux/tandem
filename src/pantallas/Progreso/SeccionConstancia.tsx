import { useMemo } from 'react';
import {
  diasConRegistroDe,
  lunesDe,
  rachaDeRegistro,
  rachaDeSemanas,
  resumenSemanal,
  semanasDeSesiones,
  TEXTOS_DE_SEGURIDAD,
} from '../../motor/progreso';
import type { DiaRegistrado } from '../../motor/progreso';
import { Interruptor } from '../../ui/Interruptor';
import { NotaDeAviso } from '../../ui/NotaDeAviso';
import { Tarjeta } from '../../ui/Tarjeta';
import { sumarDias } from '../../ui/fecha';
import { formatearCifra } from '../../ui/formato';
import { T_CONSTANCIA, textoDeDias, textoDeSemanas } from './textosDeProgreso';

// NUEVO: los rótulos de las filas de esta sección son del frontend, pendientes del redactor.

function Fila({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="progreso-fila">
      <span className="progreso-fila__rotulo">{rotulo}</span>
      <span className="progreso-fila__valor">{valor}</span>
    </div>
  );
}

interface SeccionConstanciaProps {
  hoy: string;
  /** Un día por fecha, hasta hoy (`diasRegistrados`). */
  dias: readonly DiaRegistrado[];
  rachasOcultas: boolean;
  alCambiarRachas: (ocultas: boolean) => void;
}

/**
 * Constancia: cómo fue la semana pasada (solo semanas terminadas, RP4) y las rachas, que se
 * pueden ocultar (P8). Las rachas no avisan de que se van a perder ni celebran comer menos.
 * Los recuentos, medias y rachas los calcula el motor de progreso.
 */
export function SeccionConstancia({ hoy, dias, rachasOcultas, alCambiarRachas }: SeccionConstanciaProps) {
  const calculo = useMemo(() => {
    const semana = resumenSemanal(dias, sumarDias(lunesDe(hoy), -7), hoy);
    const semanas = semanasDeSesiones(dias);
    return {
      semana,
      registro: rachaDeRegistro(diasConRegistroDe(dias), hoy),
      sesiones: rachaDeSemanas(semanas, hoy),
      conSesiones: semanas.some((s) => s.previstas > 0),
      hayAlgo: dias.some((d) => d.objetivo !== null || d.comidas.length > 0 || d.aguaMl > 0 || d.sesion.prevista || d.sesion.hecha || d.saltado === true),
    };
  }, [dias, hoy]);
  const { semana, registro, sesiones, conSesiones, hayAlgo } = calculo;
  const conDieta = semana.dias.some((d) => d.comidas.previstas > 0);

  return (
    <section className="progreso-seccion" aria-labelledby="progreso-constancia">
      <h2 id="progreso-constancia" className="progreso__titulo">
        {T_CONSTANCIA.titulo}
      </h2>

      <Tarjeta titulo={T_CONSTANCIA.semanaPasada}>
        {!hayAlgo ? (
          <p className="progreso-texto progreso-texto--apoyo">{T_CONSTANCIA.sinRegistrosTexto}</p>
        ) : (
          <div className="progreso-filas">
            {conDieta && <Fila rotulo="Días con todas las comidas registradas" valor={`${formatearCifra(semana.diasCompletos)} de ${formatearCifra(semana.dias.length)}`} />}
            {semana.mediaDiaria !== null && semana.pctMedio !== null && (
              <Fila
                rotulo="Calorías de media"
                valor={`${formatearCifra(Math.round(semana.mediaDiaria.kcal))} kcal · ${formatearCifra(Math.round(semana.pctMedio.kcal))} % del objetivo`}
              />
            )}
            {semana.sesiones.previstas > 0 && (
              <Fila rotulo="Sesiones hechas" valor={`${formatearCifra(semana.sesiones.hechas)} de ${formatearCifra(semana.sesiones.previstas)}`} />
            )}
            {semana.agua.diasConObjetivo > 0 && (
              <Fila rotulo="Días con el agua cumplida" valor={`${formatearCifra(semana.agua.diasCumplidos)} de ${formatearCifra(semana.agua.diasConObjetivo)}`} />
            )}
            {semana.diasSaltados > 0 && <Fila rotulo="Días fuera del plan" valor={textoDeDias(semana.diasSaltados)} />}
          </div>
        )}
      </Tarjeta>

      {semana.avisos.includes('dias-bajo-el-minimo') && (
        <NotaDeAviso variante="seguridad">
          <p>{T_CONSTANCIA.diasBajoElMinimo}</p>
        </NotaDeAviso>
      )}
      {semana.avisos.includes('varios-dias-sin-cumplir') && (
        <NotaDeAviso>
          <p>{T_CONSTANCIA.variosDiasSinCumplir}</p>
        </NotaDeAviso>
      )}

      <Tarjeta>
        <Interruptor
          etiqueta={T_CONSTANCIA.mostrarRachas}
          descripcion={T_CONSTANCIA.mostrarRachasAyuda}
          activado={!rachasOcultas}
          alCambiar={(activado) => alCambiarRachas(!activado)}
        />
        {!rachasOcultas && (
          <div className="progreso-filas" role="group" aria-label="Rachas">
            {registro.mejor === 0 ? (
              <p className="progreso-texto progreso-texto--apoyo">{T_CONSTANCIA.rachaVacia}</p>
            ) : (
              <>
                <Fila rotulo={T_CONSTANCIA.rachaDeRegistro} valor={textoDeDias(registro.actual)} />
                <Fila rotulo={T_CONSTANCIA.mejorRacha} valor={textoDeDias(registro.mejor)} />
              </>
            )}
            {conSesiones && (
              <>
                <Fila rotulo={T_CONSTANCIA.rachaDeSemanas} valor={textoDeSemanas(sesiones.actual)} />
                <p className="progreso-texto progreso-texto--apoyo">{TEXTOS_DE_SEGURIDAD['racha-de-semanas'].texto}</p>
              </>
            )}
          </div>
        )}
      </Tarjeta>
    </section>
  );
}
