import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

/** Cada cuánto se actualiza la lectura, en ms. Es lógica de medida, no un tiempo de diseño. */
const VENTANA_MS = 500;

/**
 * Contador de fotogramas por segundo (03-movimiento.md, 5.1.12): no hay Mac
 * para el inspector de Safari, así que se mide en el propio iPhone. Escribe en
 * el DOM directamente, sin renderizar React.
 */
export function ContadorFotogramas() {
  const valor = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let fotogramas = 0;
    let inicio = performance.now();
    let peticion = 0;
    const medir = (ahora: number): void => {
      fotogramas += 1;
      const transcurrido = ahora - inicio;
      if (transcurrido >= VENTANA_MS) {
        if (valor.current) valor.current.textContent = String(Math.round((fotogramas * 1000) / transcurrido));
        fotogramas = 0;
        inicio = ahora;
      }
      peticion = requestAnimationFrame(medir);
    };
    peticion = requestAnimationFrame(medir);
    return () => cancelAnimationFrame(peticion);
  }, []);

  return createPortal(
    <div className="fotogramas" aria-hidden="true">
      <span ref={valor} className="fotogramas__valor">
        –
      </span>
      <span className="fotogramas__unidad">fps</span>
    </div>,
    document.body,
  );
}
