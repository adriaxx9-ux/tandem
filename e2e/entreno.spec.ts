import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { PERFIL_DE_PRUEBA } from '../src/datos/perfilDePrueba';

/*
 * Pestaña Entreno (solo en el servidor de desarrollo hasta que el revisor apruebe el motor).
 * Todos los datos de esta prueba son inventados: no corresponden a ninguna persona real.
 */

type PerfilDePrueba = typeof PERFIL_DE_PRUEBA;

/** Fecha local dentro de unos días, en formato AAAA-MM-DD. */
function fechaDentroDe(dias: number): string {
  const fecha = new Date();
  fecha.setDate(fecha.getDate() + dias);
  const dosCifras = (numero: number): string => String(numero).padStart(2, '0');
  return `${fecha.getFullYear()}-${dosCifras(fecha.getMonth() + 1)}-${dosCifras(fecha.getDate())}`;
}

/** El perfil de prueba con el plazo vigente, para que nada avise de plazo terminado. */
function perfil(cambio: Partial<PerfilDePrueba['entreno']> = {}): PerfilDePrueba {
  return {
    ...PERFIL_DE_PRUEBA,
    objetivo: { ...PERFIL_DE_PRUEBA.objetivo, fechaLimite: fechaDentroDe(200), fechaInicio: fechaDentroDe(0) },
    entreno: { ...PERFIL_DE_PRUEBA.entreno, ...cambio },
  };
}

function copia(p: PerfilDePrueba): string {
  const creada = '2026-11-20T09:00:00.000Z';
  return JSON.stringify({
    formato: 'tandem-copia',
    version: 1,
    creada,
    datos: { perfil: { perfil: p, actualizado: creada }, ajustes: [], borradores: [] },
  });
}

/** Entra en la app restaurando una copia con ese perfil y abre Entreno. */
async function entrarEnEntreno(page: Page, p: PerfilDePrueba): Promise<void> {
  await page.goto('/');
  const selector = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Restaurar una copia', exact: true }).click();
  await (await selector).setFiles({ name: 'tandem-2026-11-20.copia.json', mimeType: 'application/json', buffer: Buffer.from(copia(p)) });
  await expect(page.getByRole('navigation', { name: 'Secciones' })).toBeVisible({ timeout: 15_000 });
  await abrirEntreno(page);
}

async function abrirEntreno(page: Page): Promise<void> {
  await page.getByRole('navigation', { name: 'Secciones' }).getByRole('button', { name: /^Entreno/ }).click();
}

function tira(page: Page): Locator {
  return page.getByRole('group', { name: 'Días de la semana' });
}

/** Elige el primer día de la semana con sesión de fuerza sin hacer. Devuelve su posición en la tira. */
async function elegirDiaDeFuerza(page: Page): Promise<number> {
  await expect(tira(page)).toBeVisible({ timeout: 30_000 });
  const dias = tira(page).getByRole('button');
  const total = await dias.count();
  for (let i = 0; i < total; i++) {
    const etiqueta = (await dias.nth(i).getAttribute('aria-label')) ?? '';
    if (!/descanso|cardio|hecha/i.test(etiqueta)) {
      await dias.nth(i).click();
      await expect(dias.nth(i)).toHaveAttribute('aria-pressed', 'true');
      return i;
    }
  }
  throw new Error('La semana no tiene ninguna sesión de fuerza');
}

/** Empieza la sesión del día elegido y pasa el calentamiento. Devuelve el diálogo del modo sesión. */
async function empezarSesion(page: Page): Promise<Locator> {
  await page.getByRole('button', { name: 'Empezar sesión' }).click();
  const sesion = page.getByRole('dialog', { name: /modo sesión$/ });
  const siguiente = sesion.getByRole('button', { name: /^(Empezar ejercicios|Serie hecha)$/ });
  await expect(siguiente).toBeVisible();
  if ((await siguiente.textContent()) === 'Empezar ejercicios') await siguiente.click();
  await expect(sesion.getByRole('button', { name: 'Serie hecha' })).toBeVisible();
  return sesion;
}

/** Mantiene pulsado un botón el tiempo que pide (1 s) y un poco más. */
async function mantenerPulsado(page: Page, boton: Locator): Promise<void> {
  await boton.scrollIntoViewIfNeeded();
  await boton.hover();
  await page.mouse.down();
  await page.waitForTimeout(1_400);
  await page.mouse.up();
}

async function sinDesplazamientoHorizontal(page: Page, selector: string): Promise<void> {
  const desborde = await page.evaluate((sel) => {
    const elementos = [document.documentElement, ...Array.from(document.querySelectorAll<HTMLElement>(sel))];
    return elementos.map((e) => e.scrollWidth - e.clientWidth).filter((d) => d > 1);
  }, selector);
  expect(desborde).toEqual([]);
}

test.describe('Entreno', () => {
  test('el plan de la semana se ve y es el mismo al recargar', async ({ page }) => {
    await entrarEnEntreno(page, perfil());
    const i = await elegirDiaDeFuerza(page);
    const ejercicios = page.locator('.entreno-ejercicios');
    await expect(ejercicios).toBeVisible();
    const antes = await ejercicios.innerText();
    await expect(page.getByRole('button', { name: 'Empezar sesión' })).toBeVisible();
    await expect(page.getByText('Para enseguida si notas dolor', { exact: false }).first()).toBeVisible();

    await page.reload();
    await abrirEntreno(page);
    await expect(tira(page)).toBeVisible({ timeout: 30_000 });
    await tira(page).getByRole('button').nth(i).click();
    await expect(ejercicios).toBeVisible();
    expect(await ejercicios.innerText()).toBe(antes);
  });

  test('una sesión se guarda tras cada serie: recargar a mitad deja seguirla y, al terminar, queda hecha', async ({ page }) => {
    await entrarEnEntreno(page, perfil());
    const i = await elegirDiaDeFuerza(page);
    const sesion = await empezarSesion(page);
    await expect(sesion.getByText(/^Serie 1 de \d+$/)).toBeVisible();
    // «Cuándo parar» y los controles de la serie, a la vista.
    await expect(sesion.getByText('Para enseguida si notas dolor', { exact: false }).first()).toBeVisible();
    await sesion.getByRole('button', { name: 'Serie hecha' }).click();

    // Descanso: la pregunta del margen y el temporizador.
    await expect(page.getByRole('button', { name: 'Saltar descanso' })).toBeVisible();
    await sesion.getByRole('button', { name: '1 o 2' }).click();
    await expect(sesion.getByRole('button', { name: '1 o 2' })).toHaveAttribute('aria-pressed', 'true');

    // iOS cierra la app a mitad de la sesión.
    await page.reload();
    await abrirEntreno(page);
    await expect(page.getByText('Tienes una sesión a medias')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText('1 serie apuntada', { exact: false })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Empezar sesión' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Seguir', exact: true }).click();

    await expect(page.getByRole('dialog')).toBeVisible();
    const saltar = page.getByRole('button', { name: 'Saltar descanso' });
    if (await saltar.isVisible()) await saltar.click();
    await expect(page.getByRole('dialog').getByText(/^Serie 2 de \d+$/)).toBeVisible();

    // Terminar antes de tiempo: Salir → mantener pulsado «Terminar sesión».
    await page.getByRole('dialog').getByRole('button', { name: 'Salir', exact: true }).click();
    await mantenerPulsado(page, page.getByRole('dialog').getByRole('button', { name: /Terminar sesión/ }));
    await expect(page.getByRole('heading', { name: 'Sesión terminada' })).toBeVisible();
    await page.getByRole('dialog').getByRole('button', { name: /^4$/ }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Guardar sesión' }).click();

    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByText('Sesión guardada')).toBeVisible();
    await expect(page.getByText('Tienes una sesión a medias')).toHaveCount(0);
    await tira(page).getByRole('button').nth(i).click();
    await expect(tira(page).getByRole('button').nth(i)).toHaveAttribute('aria-label', /hecha/);
    await expect(page.getByRole('button', { name: 'Empezar sesión' })).toHaveCount(0);

    // Sigue registrada al recargar.
    await page.reload();
    await abrirEntreno(page);
    await expect(tira(page)).toBeVisible({ timeout: 30_000 });
    await expect(tira(page).getByRole('button').nth(i)).toHaveAttribute('aria-label', /hecha/);
  });

  test('con una limitación grave no hay plan ni se puede empezar una sesión', async ({ page }) => {
    await entrarEnEntreno(page, perfil({ limitaciones: ['embarazada de 5 meses'] }));
    await expect(page.getByRole('heading', { name: 'Esto debe verlo un profesional' })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('button', { name: 'Empezar sesión' })).toHaveCount(0);
    await expect(tira(page)).toHaveCount(0);
  });

  test('a 375 px de ancho no hay desplazamiento horizontal en el plan, la sesión ni la prueba de nivel', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await entrarEnEntreno(page, perfil());
    await elegirDiaDeFuerza(page);
    await sinDesplazamientoHorizontal(page, '.armazon__desplazable, .entreno');

    await page.getByRole('button', { name: 'Hacer prueba de nivel' }).click();
    await expect(page.getByRole('dialog', { name: 'Prueba de nivel' })).toBeVisible();
    await expect(page.getByRole('dialog').getByText('Para enseguida si notas dolor', { exact: false })).toBeVisible();
    await sinDesplazamientoHorizontal(page, '.sesion__columna');
    await page.getByRole('dialog').getByRole('button', { name: 'Salir', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Salir', exact: true }).last().click();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    const sesion = await empezarSesion(page);
    await sinDesplazamientoHorizontal(page, '.sesion__columna');
    // Los controles de la serie caben enteros en la pantalla, sin desplazarse (QA, 12 de diciembre).
    for (const nombre of ['Serie hecha', 'Tengo una molestia', 'Saltar ejercicio']) {
      await expect(sesion.getByRole('button', { name: nombre })).toBeInViewport({ ratio: 1 });
    }
    await sesion.getByRole('button', { name: 'Serie hecha' }).click();
    await expect(page.getByRole('button', { name: 'Saltar descanso' })).toBeVisible();
    await sinDesplazamientoHorizontal(page, '.sesion__columna');
  });
});
