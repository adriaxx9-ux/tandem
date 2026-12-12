import { CheckIcon, WarningCircleIcon } from '@phosphor-icons/react';
import type { PropuestaGuardada } from '../../ia';
import { Boton } from '../../ui/Boton';
import type { Dominio } from '../../ui/dominio';
import { EtiquetaEstado } from '../../ui/EtiquetaEstado';
import { BOTONES, PROPUESTA, SELLO_COMPROBADO } from './textosDeExpertos';

interface TarjetaDePropuestaProps {
  propuesta: PropuestaGuardada;
  dominio: Dominio;
  aplicando: boolean;
  /** Qué pasó al intentar aplicarla (ya no vale, no se pudo guardar…). */
  problema?: string;
  /** Otra propuesta se está aplicando: esta espera. */
  desactivada: boolean;
  alAplicar: () => void;
  alDescartar: () => void;
}

/**
 * Tarjeta de propuesta (01-identidad-y-flujos.md, 6.5): lo que cambiaría, con las cifras del
 * motor, el sello «Comprobado» y los botones para aplicarla o dejarla. Las rechazadas solo
 * explican por qué. Nada se aplica sin pulsar «Aplicar», y al pulsarlo se vuelve a validar.
 */
export function TarjetaDePropuesta({ propuesta, dominio, aplicando, problema, desactivada, alAplicar, alDescartar }: TarjetaDePropuestaProps) {
  const rechazada = propuesta.estado === 'rechazada';
  const pendiente = !rechazada && propuesta.accion !== undefined && propuesta.decision === undefined;

  let sello = SELLO_COMPROBADO;
  if (propuesta.estado === 'corregida') sello = PROPUESTA.corregida;
  if (rechazada) sello = PROPUESTA.rechazada;

  return (
    <section className="propuesta" data-dominio={dominio} data-rechazada={rechazada || undefined} aria-label={PROPUESTA.etiqueta}>
      <div className="propuesta__cabecera">
        <EtiquetaEstado
          variante={rechazada ? 'neutra' : 'dominio'}
          dominio={dominio}
          icono={rechazada ? <WarningCircleIcon className="icono icono--xs" aria-hidden="true" /> : <CheckIcon className="icono icono--xs" aria-hidden="true" />}
        >
          {sello}
        </EtiquetaEstado>
        {propuesta.decision === 'aceptada' && <span className="propuesta__decision">{PROPUESTA.aplicada}</span>}
        {propuesta.decision === 'descartada' && <span className="propuesta__decision">{PROPUESTA.descartada}</span>}
      </div>

      {propuesta.resumen !== undefined && <p className="propuesta__resumen">{propuesta.resumen}</p>}
      {propuesta.explicacion !== undefined && <p className="propuesta__explicacion">{propuesta.explicacion}</p>}

      {problema !== undefined && (
        <p className="propuesta__problema" role="alert">
          {problema}
        </p>
      )}

      {pendiente && (
        <div className="propuesta__botones">
          <Boton tamano="compacto" dominio={dominio} cargando={aplicando} disabled={desactivada || aplicando} onClick={alAplicar}>
            {BOTONES.aplicar}
          </Boton>
          <Boton tamano="compacto" variante="texto" disabled={desactivada || aplicando} onClick={alDescartar}>
            {BOTONES.ahoraNo}
          </Boton>
        </div>
      )}
    </section>
  );
}
