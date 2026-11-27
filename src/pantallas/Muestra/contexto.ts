import { createContext, useContext } from 'react';
import type { DominioDato } from '../../ui/dominio';
import type { Pestana } from '../../ui/BarraNavegacion';

export interface DatosAviso {
  variante: 'deshacer' | 'informativo' | 'error';
  texto: string;
  dominio?: DominioDato;
  alDeshacer?: () => void;
  alReintentar?: () => void;
}

interface ContextoMuestra {
  /** Pestaña activa de la barra inferior de demostración. */
  pestana: Pestana;
  irAPestana: (pestana: Pestana) => void;
  /** Muestra un aviso breve. Uno cada vez: el nuevo sustituye al anterior. */
  mostrarAviso: (aviso: DatosAviso) => void;
}

export const ContextoDeMuestra = createContext<ContextoMuestra | null>(null);

export function useMuestra(): ContextoMuestra {
  const contexto = useContext(ContextoDeMuestra);
  if (!contexto) throw new Error('useMuestra se usa dentro de la página de muestra');
  return contexto;
}
