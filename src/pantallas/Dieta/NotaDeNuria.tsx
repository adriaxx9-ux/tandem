import type { ReactNode } from 'react';
import { AvatarExperto, EXPERTOS } from '../../ui/AvatarExperto';

interface NotaDeNuriaProps {
  children: ReactNode;
  /** Uno o dos botones de texto del dominio («Reajustar», «Dejarlo así»). */
  acciones?: ReactNode;
}

/**
 * Nota de experto de la nutricionista (02-interfaz.md, 6.19): filete naranja, avatar y nombre,
 * texto en primera persona y acciones opcionales. Una como máximo por pantalla. Aún no abre el
 * chat (llega en la Fase 5): por eso no es pulsable entera.
 */
export function NotaDeNuria({ children, acciones }: NotaDeNuriaProps) {
  const nuria = EXPERTOS.nutricionista;
  return (
    <section className="dieta-nota-experto" data-dominio="nutricion" aria-label={`Nota de ${nuria.nombre}`}>
      <span className="dieta-nota-experto__filete" aria-hidden="true" />
      <div className="dieta-nota-experto__cuerpo">
        <p className="dieta-nota-experto__cabecera">
          <AvatarExperto experto="nutricionista" tamano="s" decorativo />
          <span>{nuria.nombre}</span>
        </p>
        <div className="dieta-nota-experto__texto" aria-live="polite">
          {children}
        </div>
        {acciones && <div className="dieta-nota-experto__acciones">{acciones}</div>}
      </div>
    </section>
  );
}
