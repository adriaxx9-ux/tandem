import type { ReactNode } from 'react';
import { Tarjeta } from '../../ui/Tarjeta';

interface SeccionProps {
  id: string;
  titulo: string;
  apoyo?: string;
  children: ReactNode;
}

/** Sección de la página de muestra, con su título. */
export function Seccion({ id, titulo, apoyo, children }: SeccionProps) {
  return (
    <section className="seccion" aria-labelledby={`${id}-titulo`}>
      <header className="seccion__cabecera">
        <h2 id={`${id}-titulo`} className="seccion__titulo">
          {titulo}
        </h2>
        {apoyo && <p className="seccion__apoyo">{apoyo}</p>}
      </header>
      {children}
    </section>
  );
}

interface BloqueProps {
  titulo: string;
  children: ReactNode;
}

/** Grupo de piezas dentro de una sección, con un rótulo pequeño. */
export function Bloque({ titulo, children }: BloqueProps) {
  return (
    <div className="bloque">
      <h3 className="bloque__titulo">{titulo}</h3>
      {children}
    </div>
  );
}

interface DemoProps {
  numero: number;
  titulo: string;
  /** Qué enseña esta animación, en una línea. */
  apoyo: string;
  children: ReactNode;
}

/** Tarjeta de una de las ocho animaciones de la muestra. */
export function Demo({ numero, titulo, apoyo, children }: DemoProps) {
  return (
    <Tarjeta className="demo">
      <div className="demo__cabecera">
        <span className="demo__numero" aria-hidden="true">
          {numero}
        </span>
        <div className="demo__titulos">
          <h3 className="demo__titulo">{titulo}</h3>
          <p className="demo__apoyo">{apoyo}</p>
        </div>
      </div>
      {children}
    </Tarjeta>
  );
}
