import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
// Fuente de cifras: solo el subconjunto latino, pesos 600 (todo) y 700 (logotipo).
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import './styles/tokens.css';
import './styles/base.css';
import { App } from './App';
import { cuandoNoHayaSesion } from './pantallas/Entreno/recargaEnSesion';
import { iniciarMovimiento } from './ui/movimiento';
import { iniciarSonido } from './ui/sonido';
import { iniciarTema } from './ui/tema';

// La app se actualiza sola cuando hay una versión nueva publicada.
registerSW({ immediate: true });

// Se ha medido que, al publicarse una versión nueva, el service worker se actualiza en segundo plano
// pero la página abierta puede quedarse en la antigua hasta la siguiente apertura. Por eso se recarga
// de forma explícita cuando cambia el service worker que la controla. Solo si ya había uno (no en la
// primera instalación) y una sola vez, para no entrar en un bucle de recargas.
// Nunca a mitad de un entrenamiento: con el modo sesión o la prueba de nivel abiertos, la recarga
// espera a que terminen (src/pantallas/Entreno/recargaEnSesion.ts). Lo hecho ya está guardado tras
// cada serie, pero recargar cerraría la pantalla de la serie en curso.
if ('serviceWorker' in navigator) {
  const yaHabiaVersion = navigator.serviceWorker.controller !== null;
  let recargando = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!yaHabiaVersion || recargando) return;
    recargando = true;
    cuandoNoHayaSesion(() => window.location.reload());
  });
}

// Preferencias de interfaz guardadas en el dispositivo, aplicadas antes de pintar:
// tema (oscuro por defecto), movimiento (y lectura de sus tokens) y sonido.
iniciarTema();
iniciarMovimiento();
iniciarSonido();

const raiz = document.getElementById('raiz');
if (!raiz) throw new Error('Falta el elemento raíz');

createRoot(raiz).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
