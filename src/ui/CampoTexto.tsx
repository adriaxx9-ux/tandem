import { useId } from 'react';
import type { InputHTMLAttributes } from 'react';
import { CalendarBlankIcon, WarningCircleIcon } from '@phosphor-icons/react';
import type { Dominio } from './dominio';
import './CampoTexto.css';

type PropsNativas = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'id' | 'className'>;

interface CampoTextoProps extends PropsNativas {
  /** Rótulo encima del campo, siempre visible. */
  rotulo: string;
  /** El rótulo ya está escrito en la pantalla (la pregunta): se deja solo para lectores de pantalla. */
  rotuloOculto?: boolean;
  valor: string;
  alCambiar: (valor: string) => void;
  /** Texto de ayuda bajo el campo. */
  ayuda?: string;
  /** Mensaje de error de dos frases: qué pasa y qué hacer. Sustituye a la ayuda. */
  error?: string;
  /** Color del contorno con foco. */
  dominio?: Dominio;
}

/**
 * Campo de texto (02-interfaz.md, 6.10). También sirve para fechas
 * (`type="date"`): iOS abre entonces su selector nativo.
 */
export function CampoTexto({
  rotulo,
  rotuloOculto = false,
  valor,
  alCambiar,
  ayuda,
  error,
  dominio = 'neutro',
  type = 'text',
  ...resto
}: CampoTextoProps) {
  const id = useId();
  const idNota = `${id}-nota`;
  const nota = error ?? ayuda;

  return (
    <div className="campo" data-dominio={dominio} data-error={error ? '' : undefined} data-tipo={type}>
      <label className={rotuloOculto ? 'solo-lector' : 'campo__rotulo'} htmlFor={id}>
        {rotulo}
      </label>
      <div className="campo__caja">
        <input
          {...resto}
          id={id}
          type={type}
          className="campo__entrada"
          value={valor}
          onChange={(evento) => alCambiar(evento.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={nota ? idNota : undefined}
        />
        {error ? (
          <WarningCircleIcon className="icono icono--s campo__adorno campo__adorno--aviso" aria-hidden="true" />
        ) : (
          // Una fecha vacía se ve en Safari como un campo en blanco: el icono dice que es una fecha.
          type === 'date' && <CalendarBlankIcon className="icono icono--s campo__adorno" aria-hidden="true" />
        )}
      </div>
      {nota && (
        <p id={idNota} className="campo__nota" role={error ? 'alert' : undefined}>
          {nota}
        </p>
      )}
    </div>
  );
}
