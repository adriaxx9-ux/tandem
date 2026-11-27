import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
// Fuente de cifras: solo el subconjunto latino, pesos 600 (todo) y 700 (logotipo).
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import './styles/tokens.css';
import './styles/base.css';
import { App } from './App';
import { iniciarMovimiento } from './ui/movimiento';
import { iniciarSonido } from './ui/sonido';
import { iniciarTema } from './ui/tema';

// La app se actualiza sola cuando hay una versión nueva publicada.
registerSW({ immediate: true });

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
