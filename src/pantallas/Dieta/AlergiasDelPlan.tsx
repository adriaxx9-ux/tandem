import { WarningIcon } from '@phosphor-icons/react';
import { claveDeAlergia, type AlergiasDelPlan as Alergias } from './dietaDePerfil';
import { TEXTOS, detalleDeAlergia, resumenDeAlergia } from './textosDeDieta';

/**
 * D3 y T2 (docs/referencias.md, apartado 17): por cada alergia, qué alimentos de los menús
 * quita, para que el usuario vea si falta alguno; y que la app no sustituye a la etiqueta.
 * No calcula nada: lo da el motor.
 */
export function AlergiasDelPlan({ alergias }: { alergias: Alergias }) {
  if (alergias.quitados.length === 0) return null;
  const confirmadas = new Set(alergias.confirmadas.map(claveDeAlergia));
  return (
    <div className="dieta-aviso" role="note" data-dominio="peligro">
      <WarningIcon className="icono icono--s dieta-aviso__icono" weight="bold" aria-hidden="true" />
      <div className="dieta-aviso__texto">
        <strong>{TEXTOS.alergiasTitulo}</strong>
        <ul className="dieta-alergias__lista">
          {alergias.quitados.map((q) => {
            const confirmada = confirmadas.has(claveDeAlergia(q.alergia));
            return (
              <li key={q.alergia}>
                {confirmada ? (
                  <span>{resumenDeAlergia(q, true)}</span>
                ) : (
                  <details>
                    <summary>{resumenDeAlergia(q, false)}</summary>
                    <p className="dieta-alergias__detalle">{detalleDeAlergia(q)}</p>
                  </details>
                )}
              </li>
            );
          })}
        </ul>
        <span>{TEXTOS.alergiasNota}</span>
        {alergias.avisoCacahuete && <span>{TEXTOS.alergiaCacahuete}</span>}
      </div>
    </div>
  );
}
