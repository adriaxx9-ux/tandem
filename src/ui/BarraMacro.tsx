import { useRef } from 'react';
import { m, useInView } from 'motion/react';
import { CheckIcon } from '@phosphor-icons/react';
import type { DominioDato } from './dominio';
import { formatearCifra } from './formato';
import { useMovimiento } from './movimiento';
import './BarraMacro.css';

interface BarraMacroProps {
  /** Rótulo en minúsculas («Proteína»); las versales las pone el estilo. */
  etiqueta: string;
  /** Registrado. */
  valor: number;
  objetivo: number;
  unidad: string;
  /** Las tres barras de Dieta son naranja; el volumen semanal, lima; el agua, azul hielo. */
  dominio: DominioDato;
  decimales?: number;
  /** Retardo del primer llenado, en segundos (las tres barras de Dieta van escalonadas 80 ms). */
  retardo?: number;
  /** Lectura para VoiceOver. Por defecto: «Proteína: 92 de 140 g». */
  lectura?: string;
}

/**
 * Barra de macros (02-interfaz.md, 6.7). El relleno se mueve con translateX
 * dentro de un recorte; nunca se anima el ancho (03-movimiento.md, 3.7).
 * Pasarse del objetivo no es un error: sin rojo ni aviso.
 */
export function BarraMacro({ etiqueta, valor, objetivo, unidad, dominio, decimales = 0, retardo = 0, lectura }: BarraMacroProps) {
  const mov = useMovimiento();
  const raiz = useRef<HTMLDivElement>(null);
  const enVista = useInView(raiz, { once: true, amount: 0.5 });
  const yaLlena = useRef(false);

  const proporcion = objetivo > 0 ? Math.max(0, valor / objetivo) : 0;
  const cumplido = valor === objetivo && objetivo > 0;
  const porEncima = proporcion > 1;
  // Por encima del objetivo, la barra entera representa lo registrado y un corte marca dónde estaba el objetivo.
  const lleno = Math.min(proporcion, 1) * 100;
  const corte = porEncima ? (objetivo / valor) * 100 : 100;

  const destino = enVista ? `${lleno - 100}%` : '-100%';
  const primera = !yaLlena.current;
  const transicion = mov.curva(primera ? 'datos' : 'lenta', 'datos', primera ? retardo : 0);

  const registrado = formatearCifra(valor, decimales);
  const meta = formatearCifra(objetivo, decimales);

  return (
    <div
      ref={raiz}
      className="barra-macro"
      data-dominio={dominio}
      role="img"
      aria-label={lectura ?? `${etiqueta}: ${registrado} de ${meta} ${unidad}`}
    >
      <div className="barra-macro__linea" aria-hidden="true">
        <span className="barra-macro__etiqueta">{etiqueta}</span>
        <span className="barra-macro__valor">
          {cumplido && <CheckIcon className="icono icono--xs barra-macro__visto" weight="bold" />}
          <span className="barra-macro__registrado">{registrado}</span>
          <span className="barra-macro__objetivo">
            {' '}
            / {meta}&nbsp;{unidad}
          </span>
        </span>
      </div>
      <div className="barra-macro__pista" aria-hidden="true">
        <m.div
          className="barra-macro__relleno"
          initial={mov.reducido ? { x: `${lleno - 100}%`, opacity: 0 } : { x: '-100%', opacity: 1 }}
          animate={{ x: mov.reducido ? `${lleno - 100}%` : destino, opacity: enVista ? 1 : mov.reducido ? 0 : 1 }}
          transition={mov.reducido ? { duration: mov.t.dur.rapida, ease: 'linear' } : transicion}
          onAnimationComplete={() => {
            if (enVista) yaLlena.current = true;
          }}
        />
        {porEncima && <span className="barra-macro__exceso" style={{ insetInlineStart: `${corte}%` }} />}
      </div>
    </div>
  );
}
