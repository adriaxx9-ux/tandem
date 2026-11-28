import { useEffect, useState } from 'react';

/**
 * Pantalla siempre encendida durante el modo sesión (01-identidad-y-flujos.md, 7.4 y 9.3) con
 * la API Wake Lock, si el navegador la admite. iOS suelta el bloqueo al pasar a segundo plano,
 * así que se vuelve a pedir al volver. Si no se puede, no hay error: se devuelve
 * `no-disponible` para avisar al empezar.
 */
export type EstadoPantalla = 'pidiendo' | 'encendida' | 'no-disponible';

interface CerrojoDePantalla {
  release(): Promise<void>;
}

interface NavegadorConCerrojo {
  wakeLock?: { request(tipo: 'screen'): Promise<CerrojoDePantalla> };
}

export function usePantallaEncendida(activa: boolean): EstadoPantalla {
  const [estado, setEstado] = useState<EstadoPantalla>('pidiendo');

  useEffect(() => {
    if (!activa) return;
    const api = (navigator as NavegadorConCerrojo).wakeLock;
    if (api === undefined) {
      setEstado('no-disponible');
      return;
    }
    let vigente = true;
    let cerrojo: CerrojoDePantalla | null = null;

    const pedir = (): void => {
      if (document.visibilityState !== 'visible') return;
      api.request('screen').then(
        (nuevo) => {
          if (!vigente) {
            void nuevo.release().catch(() => undefined);
            return;
          }
          cerrojo = nuevo;
          setEstado('encendida');
        },
        () => {
          if (vigente) setEstado('no-disponible');
        },
      );
    };

    pedir();
    document.addEventListener('visibilitychange', pedir);
    return () => {
      vigente = false;
      document.removeEventListener('visibilitychange', pedir);
      if (cerrojo) void cerrojo.release().catch(() => undefined);
    };
  }, [activa]);

  return estado;
}
