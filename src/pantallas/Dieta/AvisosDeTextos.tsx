import { InfoIcon, WarningIcon } from '@phosphor-icons/react';
import type { TextosSinCoincidencia } from './dietaDePerfil';
import { TITULO_AVISO_ALERGIAS, avisoDeAlergias, avisoDeNoGustan } from './textosDeDieta';

/**
 * Lo que el perfil dice y ningún alimento de la app reconoce (docs/motor-dieta.md, apartado 4).
 * Las alergias van como aviso de seguridad: una palabra mal escrita no quita nada del plan.
 */
export function AvisosDeTextos({ textos }: { textos: TextosSinCoincidencia }) {
  if (textos.alergias.length === 0 && textos.noGustan.length === 0) return null;
  return (
    <>
      {textos.alergias.length > 0 && (
        <div className="dieta-aviso" role="alert" data-dominio="peligro">
          <WarningIcon className="icono icono--s dieta-aviso__icono" weight="bold" aria-hidden="true" />
          <div className="dieta-aviso__texto">
            <strong>{TITULO_AVISO_ALERGIAS}</strong>
            <span>{avisoDeAlergias(textos.alergias)}</span>
          </div>
        </div>
      )}
      {textos.noGustan.length > 0 && (
        <div className="dieta-aviso" role="note" data-dominio="neutro">
          <InfoIcon className="icono icono--s dieta-aviso__icono" aria-hidden="true" />
          <span className="dieta-aviso__texto">{avisoDeNoGustan(textos.noGustan)}</span>
        </div>
      )}
    </>
  );
}
