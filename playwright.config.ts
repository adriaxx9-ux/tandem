import { defineConfig } from '@playwright/test';

const PUERTO = 4175;

/**
 * Pruebas de extremo a extremo: WebKit (el motor de Safari) con la pantalla del
 * iPhone de referencia, 440 × 956. Se lanzan con `npm run test:e2e`.
 *
 * El navegador de prueba se presenta como Safari de escritorio y sin pantalla
 * táctil a propósito: en un iPhone sin instalar, la app solo enseña la guía de
 * instalación y no deja empezar el cuestionario. La prueba de esa guía fija
 * por su cuenta la identificación de un iPhone.
 */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PUERTO}`,
    locale: 'es-ES',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'webkit-iphone',
      use: { browserName: 'webkit', viewport: { width: 440, height: 956 }, hasTouch: false },
    },
  ],
  webServer: {
    command: `npm run dev -- --port ${PUERTO} --strictPort`,
    url: `http://localhost:${PUERTO}`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
