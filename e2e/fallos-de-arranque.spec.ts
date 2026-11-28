import { expect, test } from '@playwright/test';

/*
 * Lo que hace la app cuando no puede arrancar con normalidad (src/App.tsx):
 * la base de datos falla o no contesta, o una pantalla no llega a pintarse.
 * Los fallos se provocan desde fuera, sin tocar el código de la app.
 */

const BIENVENIDA = { name: 'Empezar', exact: true } as const;

test('si no se pueden leer los datos, se explica y «Reintentar» recarga la app', async ({ page }) => {
  // Solo la primera carga de la pestaña falla: si «Reintentar» recarga de verdad, la segunda ya funciona.
  await page.addInitScript(() => {
    if (sessionStorage.getItem('fallo-de-prueba') !== null) return;
    sessionStorage.setItem('fallo-de-prueba', 'hecho');
    IDBFactory.prototype.open = function abrirQueFalla(): IDBOpenDBRequest {
      throw new DOMException('Fallo provocado por la prueba', 'UnknownError');
    };
  });

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Algo ha fallado' })).toBeVisible();
  await expect(page.getByText(/No se han podido leer tus datos\. La app no ha borrado nada\./)).toBeVisible();
  await expect(page.getByRole('button', BIENVENIDA)).toHaveCount(0);

  await page.getByRole('button', { name: 'Reintentar' }).click();
  await expect(page.getByRole('button', BIENVENIDA)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('heading', { name: 'Algo ha fallado' })).toHaveCount(0);
});

test('si la base de datos no contesta en 10 segundos, deja de esperar y lo explica', async ({ page }) => {
  // Una petición de apertura que nunca termina: ni éxito ni error.
  await page.addInitScript(() => {
    IDBFactory.prototype.open = function abrirQueNoContesta(): IDBOpenDBRequest {
      const peticion = new EventTarget();
      Object.assign(peticion, { result: undefined, error: null, readyState: 'pending' });
      return peticion as IDBOpenDBRequest;
    };
  });

  await page.goto('/');
  // A los 5 segundos sigue esperando: el aviso no sale por otro fallo distinto de la espera.
  await page.waitForTimeout(5_000);
  await expect(page.getByRole('heading', { name: 'Algo ha fallado' })).toHaveCount(0);
  await expect(page.getByRole('button', BIENVENIDA)).toHaveCount(0);

  await expect(page.getByRole('heading', { name: 'Algo ha fallado' })).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText(/No se han podido leer tus datos/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reintentar' })).toBeVisible();
});

test('si una pantalla no se puede mostrar, la barrera de errores lo explica en vez de dejarla en blanco', async ({ page }) => {
  // El código del primer arranque no llega (como al abrir sin conexión una versión a medio descargar).
  const pantalla = '**/src/pantallas/PrimerArranque/PrimerArranque.tsx*';
  await page.route(pantalla, (ruta) => ruta.abort());

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Algo ha fallado' })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('Esta pantalla no se ha podido mostrar. Tus datos siguen guardados.')).toBeVisible();

  // Cuando vuelve a llegar, «Reintentar» recarga y la app arranca.
  await page.unroute(pantalla);
  await page.getByRole('button', { name: 'Reintentar' }).click();
  await expect(page.getByRole('button', BIENVENIDA)).toBeVisible({ timeout: 15_000 });
});
