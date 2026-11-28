import { InfoIcon, WarningIcon } from '@phosphor-icons/react';
import type { TextoDeAviso } from './textosDeEntreno';

/**
 * Avisos del motor en bloque. Los de seguridad se leen siempre completos, con el color de
 * peligro y su icono (01-identidad-y-flujos.md, A4 y A10); el resto, neutros.
 */
export function AvisosDeEntreno({ avisos }: { avisos: readonly TextoDeAviso[] }) {
  if (avisos.length === 0) return null;
  return (
    <>
      {avisos.map((a) => (
        <div
          key={a.clave}
          className="entreno-aviso"
          role={a.seguridad ? 'alert' : 'note'}
          data-dominio={a.seguridad ? 'peligro' : 'neutro'}
        >
          {a.seguridad ? (
            <WarningIcon className="icono icono--s entreno-aviso__icono" weight="bold" aria-hidden="true" />
          ) : (
            <InfoIcon className="icono icono--s entreno-aviso__icono" aria-hidden="true" />
          )}
          <div className="entreno-aviso__texto">
            <strong>{a.titulo}</strong>
            <span>{a.texto}</span>
          </div>
        </div>
      ))}
    </>
  );
}

/** Aviso fijo arriba: el motor de entrenamiento está pendiente de revisión científica. */
export function AvisoDeRevision({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <div className="entreno-aviso" role="note" data-dominio="peligro">
      <WarningIcon className="icono icono--s entreno-aviso__icono" weight="bold" aria-hidden="true" />
      <div className="entreno-aviso__texto">
        <strong>{titulo}</strong>
        <span>{texto}</span>
      </div>
    </div>
  );
}
