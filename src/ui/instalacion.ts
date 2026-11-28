/**
 * Detección de la instalación en la pantalla de inicio (01-identidad-y-flujos.md, 7.1.0).
 */

interface NavegadorDeApple extends Navigator {
  /** Propio de Safari en iOS: true si la página se abrió desde el icono de la pantalla de inicio. */
  standalone?: boolean;
}

/** Abierta en Safari de un iPhone o iPad y sin instalar. En escritorio nunca. */
export function abiertaEnSafariSinInstalar(): boolean {
  const agente = navigator.userAgent;
  // El iPad se presenta como un Mac: se le reconoce por la pantalla táctil.
  const esIPhoneOIPad = /iPhone|iPad|iPod/.test(agente) || (/Macintosh/.test(agente) && navigator.maxTouchPoints > 1);
  // Otros navegadores de iOS (Chrome, Firefox, Edge) añaden su marca al agente.
  const esSafari = /Safari/.test(agente) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA/.test(agente);
  const navegador: NavegadorDeApple = navigator;
  const instalada = window.matchMedia('(display-mode: standalone)').matches || navegador.standalone === true;
  return esIPhoneOIPad && esSafari && !instalada;
}
