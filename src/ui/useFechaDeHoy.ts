import { useEffect, useState } from 'react';
import { fechaLocalDeHoy } from './fecha';

/**
 * La fecha de hoy (AAAA-MM-DD, hora local). Se vuelve a leer al regresar a la
 * app, para que una pantalla abierta desde ayer no siga en ayer.
 */
export function useFechaDeHoy(): string {
  const [hoy, setHoy] = useState(() => fechaLocalDeHoy());

  useEffect(() => {
    const actualizar = (): void => {
      if (document.visibilityState === 'visible') setHoy(fechaLocalDeHoy());
    };
    document.addEventListener('visibilitychange', actualizar);
    return () => document.removeEventListener('visibilitychange', actualizar);
  }, []);

  return hoy;
}
