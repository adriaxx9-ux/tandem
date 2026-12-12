import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { PERFIL_DE_PRUEBA } from '../src/datos/perfilDePrueba';

/*
 * Hoy y Progreso: registrar el peso, la revisión semanal (aceptada y rechazada), ocultar las
 * rachas y el aspecto a 375 px en tema claro. Las fechas se simulan con el reloj de Playwright.
 * Todos los datos son inventados: no corresponden a ninguna persona real.
 */

const INICIO = '2027-02-01';
/** El perfil de prueba (80 kg) queriendo llegar a 70 kg, sin fecha límite, con el objetivo fijado el 1 de febrero. */
const PERFIL = { ...PERFIL_DE_PRUEBA, objetivo: { tipo: 'perder-grasa', pesoDeseadoKg: 70, fechaInicio: INICIO } };
/** Tres semanas perdiendo más deprisa de lo que la app admite: la revisión propone comer más. */
const PESAJES: readonly (readonly [string, string])[] = [
  ['2027-02-01', '80'],
  ['2027-02-04', '79,4'],
  ['2027-02-08', '78,6'],
  ['2027-02-11', '78'],
  ['2027-02-15', '77,3'],
  ['2027-02-18', '76,8'],
  ['2027-02-22', '76,1'],
];
/** TEXTOS_DE_SEGURIDAD['ritmo-por-encima-del-maximo'], con sus huecos rellenos. */
const AVISO_DE_RITMO =
  /^Estás perdiendo peso más deprisa de lo que la app admite \([\d,]+ % por semana; el máximo es [\d,]+ %\)\. Te proponemos comer más: [\d.\s]+ kcal al día\. No es un fallo tuyo: el cálculo de partida es una estimación\.$/;
const KCAL_DEL_PLAN = /^Calorías al día: \d+ kilocalorías$/;

/** Archivo de copia de seguridad (formato 1) con ese perfil. */
function copia(perfil: object, creada = '2026-11-20T09:00:00.000Z'): string {
  return JSON.stringify({
    formato: 'tandem-copia',
    version: 1,
    creada,
    datos: { perfil: { perfil, actualizado: creada }, ajustes: [], borradores: [] },
  });
}

/** Desde la bienvenida, entra en la app restaurando una copia con ese perfil. */
async function entrarConCopia(page: Page, perfil: object): Promise<void> {
  await page.goto('/');
  const selector = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Restaurar una copia', exact: true }).click();
  await (await selector).setFiles({ name: 'tandem-2026-11-20.copia.json', mimeType: 'application/json', buffer: Buffer.from(copia(perfil)) });
  await expect(page.getByRole('navigation', { name: 'Secciones' })).toBeVisible({ timeout: 15_000 });
}

/** «lunes, 8 de febrero», como la fecha de arriba de Hoy. */
function diaDeHoy(fecha: string): string {
  return new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${fecha}T12:00:00`));
}

/**
 * Pasa a otro día con la app abierta, como al volver a ella al día siguiente: la app relee la fecha
 * al hacerse visible (useFechaDeHoy). Sin recargar, a propósito: el reloj simulado de Playwright
 * adelanta performance.now() respecto a las animaciones en cada recarga (ver `irA`).
 */
async function irAlDia(page: Page, fecha: string): Promise<void> {
  await page.clock.setFixedTime(new Date(`${fecha}T09:00:00`));
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(page.getByText(diaDeHoy(fecha), { exact: true })).toBeVisible();
}

/** Lo que tiene que verse cuando la pestaña ya ha entrado. */
const SENAL_DE_PESTANA = {
  Hoy: (page: Page) => page.getByRole('button', { name: 'Registrar peso' }),
  Progreso: (page: Page) => page.getByRole('heading', { name: 'Peso', exact: true }),
} as const;

/**
 * Cambia de pestaña. Tras una recarga, el reloj simulado de Playwright deja performance.now() por
 * delante de document.timeline (sigue contando desde la primera carga), y la animación de salida de
 * la pestaña quedaría programada segundos más tarde. En un iPhone no pasa: aquí se dan por
 * terminadas las animaciones pendientes hasta que la pestaña entra.
 */
async function irA(page: Page, pestana: keyof typeof SENAL_DE_PESTANA): Promise<void> {
  await page.getByRole('navigation', { name: 'Secciones' }).getByRole('button', { name: pestana }).click();
  await expect(async () => {
    await page.evaluate(() => {
      for (const animacion of document.getAnimations()) {
        try {
          animacion.finish();
        } catch {
          // Una animación infinita no se puede terminar: no es la del cambio de pestaña.
        }
      }
    });
    await expect(SENAL_DE_PESTANA[pestana](page)).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 15_000 });
}

/** Registra el peso desde el botón de Hoy. */
async function pesarseDesdeHoy(page: Page, kilos: string): Promise<void> {
  await page.getByRole('button', { name: 'Registrar peso' }).click();
  const hoja = page.getByRole('dialog', { name: 'Registrar peso' });
  await hoja.getByLabel('Peso en kilos').fill(kilos);
  await hoja.getByRole('button', { name: 'Guardar' }).click();
  // La hoja solo se cierra si el pesaje se ha guardado.
  await expect(hoja).toBeHidden();
  const conUnDecimal = kilos.includes(',') ? kilos : `${kilos},0`;
  await expect(page.getByText(new RegExp(`^Último pesaje: ${conUnDecimal} kg, el `))).toBeVisible();
}

/** Tres semanas de pesajes, cada uno en su día; acaba el 22 de febrero en Hoy. */
async function tresSemanasDePesajes(page: Page): Promise<void> {
  await page.clock.setFixedTime(new Date(`${INICIO}T09:00:00`));
  await entrarConCopia(page, PERFIL);
  for (const [indice, [fecha, kilos]] of PESAJES.entries()) {
    if (indice > 0) await irAlDia(page, fecha);
    await pesarseDesdeHoy(page, kilos);
  }
}

async function kcalDelPlan(page: Page): Promise<number> {
  const texto = await page.getByText(KCAL_DEL_PLAN).textContent();
  return Number(/\d+/.exec(texto ?? '')?.[0]);
}

test('el peso registrado desde Hoy aparece en Progreso', async ({ page }) => {
  await page.clock.setFixedTime(new Date(`${INICIO}T09:00:00`));
  await entrarConCopia(page, PERFIL);
  await expect(page.getByRole('heading', { name: 'Tu plan de partida' })).toBeVisible();
  await expect(page.getByText('Aún no hay pesajes.')).toBeVisible();

  await pesarseDesdeHoy(page, '80,4');
  await expect(page.getByText('Peso registrado')).toBeVisible();
  await expect(page.getByText('Último pesaje: 80,4 kg, el 1 de febrero de 2027.')).toBeVisible();

  await irA(page, 'Progreso');
  const pesajes = page.getByRole('listitem').filter({ hasText: '80,4 kg' });
  await expect(pesajes).toHaveCount(1);
  await expect(pesajes).toContainText('1 de febrero de 2027');
  await expect(page.getByText('Tendencia: 80,4 kilos')).toBeAttached();
  await expect(page.getByRole('heading', { name: 'Peso', exact: true })).toBeVisible();
});

test.describe('revisión semanal', () => {
  test.slow();

  test('aceptada: el plan cambia en Hoy y los avisos siguen a la vista en Progreso', async ({ page }) => {
    await tresSemanasDePesajes(page);
    await expect(page.getByRole('heading', { name: 'Tu plan de partida' })).toBeVisible();
    const antes = await kcalDelPlan(page);

    // Hoy recuerda la revisión y lleva a Progreso.
    await expect(page.getByText('Toca la revisión de la semana.')).toBeVisible();
    await page.getByRole('button', { name: 'Ver revisión' }).click();

    const revision = page.getByRole('region', { name: 'Revisión de la semana' });
    await expect(revision).toBeVisible();
    await expect(revision.getByText(AVISO_DE_RITMO)).toBeVisible();
    await expect(revision.getByRole('table')).toBeVisible();
    await revision.getByRole('button', { name: 'Aceptar cambios' }).click();
    await expect(page.getByText('Cambios aplicados desde el 22 de febrero de 2027')).toBeVisible();
    // Ya respondida: no se puede volver a responder, pero el aviso de seguridad sigue a la vista (P9).
    await expect(page.getByRole('button', { name: 'Aceptar cambios' })).toHaveCount(0);
    await expect(page.getByText(AVISO_DE_RITMO)).toBeVisible();

    // El gráfico de peso con sus pesajes.
    await expect(page.getByRole('figure')).toBeVisible();
    await expect(page.getByRole('listitem').filter({ hasText: '76,1 kg' })).toHaveCount(1);

    // En Hoy rige el plan nuevo, con más calorías, y la revisión ya no se recuerda.
    await irA(page, 'Hoy');
    await expect(page.getByRole('heading', { name: 'Tu plan actual' })).toBeVisible();
    expect(await kcalDelPlan(page)).toBeGreaterThan(antes);
    await expect(page.getByText('Toca la revisión de la semana.')).toHaveCount(0);

    // Y sigue así al recargar.
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Tu plan actual' })).toBeVisible({ timeout: 15_000 });
    expect(await kcalDelPlan(page)).toBeGreaterThan(antes);
  });

  test('rechazada: el plan no cambia y el aviso de seguridad sigue a la vista', async ({ page }) => {
    await tresSemanasDePesajes(page);
    const antes = await kcalDelPlan(page);
    await irA(page, 'Progreso');

    const revision = page.getByRole('region', { name: 'Revisión de la semana' });
    await expect(revision.getByText(AVISO_DE_RITMO)).toBeVisible();
    await revision.getByRole('button', { name: 'Dejar como está' }).click();
    await expect(page.getByText('Tu plan sigue como estaba')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Dejar como está' })).toHaveCount(0);
    await expect(page.getByText(AVISO_DE_RITMO)).toBeVisible();

    // Tras recargar, el aviso sigue ahí (P9) y el plan de Hoy es el de siempre.
    await page.reload();
    await expect(page.getByRole('navigation', { name: 'Secciones' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('heading', { name: 'Tu plan de partida' })).toBeVisible();
    expect(await kcalDelPlan(page)).toBe(antes);
    await irA(page, 'Progreso');
    await expect(page.getByText(AVISO_DE_RITMO)).toBeVisible();
  });
});

test('el recordatorio de la copia se puede dejar para mañana', async ({ page }) => {
  // La copia restaurada es del 20 de noviembre: el 1 de febrero toca guardar otra.
  await page.clock.setFixedTime(new Date(`${INICIO}T09:00:00`));
  await entrarConCopia(page, PERFIL);
  const recordatorio = page.getByText('Toca guardar una copia');
  await expect(recordatorio).toBeVisible();
  await expect(page.getByRole('button', { name: 'Exportar copia' })).toBeVisible();

  await page.getByRole('button', { name: 'Recordar mañana' }).click();
  await expect(recordatorio).toHaveCount(0);

  await irAlDia(page, '2027-02-02');
  await expect(recordatorio).toBeVisible();
});

test('las rachas se pueden ocultar y siguen ocultas al volver', async ({ page }) => {
  await page.clock.setFixedTime(new Date(`${INICIO}T09:00:00`));
  await entrarConCopia(page, PERFIL);
  await irA(page, 'Progreso');

  const rachas = page.getByRole('group', { name: 'Rachas' });
  const interruptor = page.getByRole('switch', { name: 'Mostrar rachas' });
  await expect(rachas).toBeVisible();
  await expect(interruptor).toBeChecked();

  await interruptor.click();
  await expect(interruptor).not.toBeChecked();
  await expect(rachas).toHaveCount(0);

  await page.reload();
  await expect(page.getByRole('navigation', { name: 'Secciones' })).toBeVisible({ timeout: 15_000 });
  await irA(page, 'Progreso');
  await expect(page.getByRole('switch', { name: 'Mostrar rachas' })).not.toBeChecked();
  await expect(rachas).toHaveCount(0);

  await page.getByRole('switch', { name: 'Mostrar rachas' }).click();
  await expect(rachas).toBeVisible();
});

test.describe('en un iPhone pequeño y en tema claro', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test('Hoy y Progreso caben sin desplazamiento lateral', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('tandem.tema', 'claro'));
    await page.clock.setFixedTime(new Date(`${INICIO}T09:00:00`));
    await entrarConCopia(page, PERFIL);
    await pesarseDesdeHoy(page, '80');
    await irAlDia(page, '2027-02-08');
    await pesarseDesdeHoy(page, '78,6');
    await expect(page.locator('html')).toHaveAttribute('data-tema', 'claro');

    const sinDesbordes = async (): Promise<void> => {
      const anchos = await page.evaluate(() => {
        const zona = document.querySelector('.armazon__desplazable');
        return {
          pagina: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          zona: zona === null ? 0 : zona.scrollWidth - zona.clientWidth,
        };
      });
      expect(anchos).toEqual({ pagina: 0, zona: 0 });
    };

    await expect(page.getByRole('button', { name: 'Registrar peso' })).toBeVisible();
    await sinDesbordes();
    await irA(page, 'Progreso');
    await expect(page.getByRole('heading', { name: 'Peso', exact: true })).toBeVisible();
    await expect(page.getByRole('figure')).toBeVisible();
    await sinDesbordes();
  });
});
