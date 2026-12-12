import { WarningCircleIcon } from '@phosphor-icons/react';
import { NOMBRE_DE_ALERGENO, TEXTOS_DE_ESCANER as T } from './textosDeEscaner';
import type { InformacionDeAlergenos } from './tipos';
import './EscanerDeCodigos.css';

interface AlergenosDelProductoProps {
  alergenos: InformacionDeAlergenos;
}

function enLista(elementos: readonly string[]): string {
  return new Intl.ListFormat('es-ES', { style: 'long', type: 'conjunction' }).format(elementos);
}

/**
 * Bloque de alérgenos de un producto escaneado. Se enseña SIEMPRE que se enseña el producto,
 * también cuando está incompleto: si no declara ninguno o no hay datos, lo dice.
 */
export function AlergenosDelProducto({ alergenos }: AlergenosDelProductoProps) {
  const { estado, contiene, trazas, otros } = alergenos;
  return (
    <section className="alergenos-producto" data-dominio={estado === 'declarados' ? 'peligro' : 'neutro'} aria-label={T.alergenos.titulo}>
      <h3 className="alergenos-producto__titulo">
        <WarningCircleIcon className="icono icono--s" aria-hidden="true" /> {T.alergenos.titulo}
      </h3>
      {contiene.length > 0 && (
        <p className="alergenos-producto__fila">
          <span className="alergenos-producto__rotulo">{T.alergenos.contiene}: </span>
          {enLista(contiene.map((alergeno) => NOMBRE_DE_ALERGENO[alergeno]))}
        </p>
      )}
      {trazas.length > 0 && (
        <p className="alergenos-producto__fila">
          <span className="alergenos-producto__rotulo">{T.alergenos.trazas}: </span>
          {enLista(trazas.map((alergeno) => NOMBRE_DE_ALERGENO[alergeno]))}
        </p>
      )}
      {otros.length > 0 && (
        <p className="alergenos-producto__fila">
          <span className="alergenos-producto__rotulo">{T.alergenos.otros}: </span>
          {enLista(otros)}
        </p>
      )}
      {estado !== 'declarados' && <p className="alergenos-producto__fila">{T.alergenos[estado]}</p>}
      <p className="alergenos-producto__nota">{T.alergenos.recordatorio}</p>
    </section>
  );
}
