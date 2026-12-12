import { useId } from 'react';
import type { TextareaHTMLAttributes } from 'react';
import type { Dominio } from './dominio';
import './CampoTexto.css';
import './AreaDeTexto.css';

type PropsNativas = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange' | 'id' | 'className'>;

interface AreaDeTextoProps extends PropsNativas {
  /** Rótulo encima del campo, siempre visible. */
  rotulo: string;
  /** El rótulo ya está escrito en la pantalla: se deja solo para lectores de pantalla. */
  rotuloOculto?: boolean;
  valor: string;
  alCambiar: (valor: string) => void;
  /** Texto de ayuda bajo el campo. */
  ayuda?: string;
  /** Color del contorno con foco. */
  dominio?: Dominio;
}

/**
 * Campo de texto de varias líneas: el mismo aspecto que `CampoTexto` (02-interfaz.md, 6.10),
 * para textos largos (una pregunta al experto, un texto pegado). Crece hacia abajo con el texto
 * dinámico; el alto mínimo es de dos controles.
 */
export function AreaDeTexto({ rotulo, rotuloOculto = false, valor, alCambiar, ayuda, dominio = 'neutro', rows = 3, ...resto }: AreaDeTextoProps) {
  const id = useId();
  const idNota = `${id}-nota`;

  return (
    <div className="campo" data-dominio={dominio}>
      <label className={rotuloOculto ? 'solo-lector' : 'campo__rotulo'} htmlFor={id}>
        {rotulo}
      </label>
      <textarea
        {...resto}
        id={id}
        rows={rows}
        className="campo__entrada area-de-texto"
        value={valor}
        onChange={(evento) => alCambiar(evento.target.value)}
        aria-describedby={ayuda ? idNota : undefined}
      />
      {ayuda && (
        <p id={idNota} className="campo__nota">
          {ayuda}
        </p>
      )}
    </div>
  );
}
