import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { PERFIL_DE_PRUEBA } from '../src/datos/perfilDePrueba';

/* Todos los datos de esta prueba son inventados: no corresponden a ninguna persona real. */

/** Fecha local dentro de unos días, en formato AAAA-MM-DD. */
function fechaDentroDe(dias: number): string {
  const fecha = new Date();
  fecha.setDate(fecha.getDate() + dias);
  const dosCifras = (numero: number): string => String(numero).padStart(2, '0');
  return `${fecha.getFullYear()}-${dosCifras(fecha.getMonth() + 1)}-${dosCifras(fecha.getDate())}`;
}

/** Espera a que esté en pantalla el paso con ese título. */
async function estoyEn(page: Page, titulo: string | RegExp): Promise<void> {
  await expect(page.getByRole('heading', { level: 1, name: titulo })).toBeVisible();
}

async function continuar(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Continuar', exact: true }).click();
}

/** Marca una ficha por el principio de su nombre (las grandes llevan además una línea de apoyo). */
async function elegir(page: Page, nombre: string): Promise<void> {
  await page.getByRole('button', { name: new RegExp(`^${nombre}`) }).click();
}

test('recorre el primer arranque hasta el resultado y, al recargar, entra con el perfil guardado', async ({ page }) => {
  await page.goto('/');

  // Bienvenida.
  await expect(page.getByText('Tu nutricionista y tu entrenador, en un solo lugar.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Tengo una copia de seguridad' })).toBeEnabled();
  await page.getByRole('button', { name: 'Empezar', exact: true }).click();

  // Aviso de seguridad, con sus dos preguntas de salud.
  await estoyEn(page, 'Antes de empezar');
  const entendido = page.getByRole('button', { name: 'Entendido' });
  await expect(entendido).toBeDisabled();
  await page.getByRole('group', { name: /alguna de estas situaciones/ }).getByRole('button', { name: 'No' }).click();
  await page.getByRole('group', { name: /otra enfermedad crónica/ }).getByRole('button', { name: 'No' }).click();
  await page.getByRole('checkbox', { name: 'Lo he leído y lo entiendo' }).click();
  await entendido.click();

  // Los dos expertos.
  await estoyEn(page, 'Tu equipo');
  await expect(page.getByText('Soy Nuria, tu nutricionista')).toBeVisible();
  await expect(page.getByText('Soy Tomás. Me ocupo de tus entrenos')).toBeVisible();
  await continuar(page);

  // Tramo A: tú.
  await estoyEn(page, '¿Cómo te llamas?');
  await expect(page.getByRole('button', { name: 'Continuar', exact: true })).toBeDisabled();
  await page.getByLabel('Nombre').fill('Prueba');
  await continuar(page);

  await estoyEn(page, '¿Cuál es tu sexo?');
  await elegir(page, 'Mujer');
  await continuar(page);

  await estoyEn(page, '¿Cuándo naciste?');
  await page.getByLabel('Fecha de nacimiento').fill('1990-05-20');
  await continuar(page);

  await estoyEn(page, '¿Cuánto mides?');
  await page.getByRole('textbox', { name: /Altura/ }).fill('168');
  await continuar(page);

  // Retomar donde se dejó: al recargar a mitad, se sigue en la misma pregunta y con lo ya respondido.
  await estoyEn(page, '¿Cuánto pesas ahora?');
  await page.reload();
  await estoyEn(page, '¿Cuánto pesas ahora?');
  await page.getByRole('button', { name: 'Atrás' }).click();
  await estoyEn(page, '¿Cuánto mides?');
  await expect(page.getByRole('textbox', { name: /Altura/ })).toHaveValue('168');
  await continuar(page);

  await estoyEn(page, '¿Cuánto pesas ahora?');
  await page.getByRole('textbox', { name: /Peso/ }).fill('70,5');
  await continuar(page);

  await estoyEn(page, '¿Sabes tu porcentaje de grasa?');
  await page.getByRole('button', { name: 'Saltar por ahora' }).click();

  await estoyEn(page, '¿Cuánto te mueves en una semana normal?');
  await elegir(page, 'Moderado');
  await continuar(page);

  // Tramo B: objetivo. Un plazo demasiado corto no deja continuar y ofrece el plazo seguro.
  await estoyEn(page, '¿Qué quieres conseguir?');
  await elegir(page, 'Perder grasa');
  await continuar(page);

  await estoyEn(page, '¿Qué peso te gustaría alcanzar?');
  await page.getByRole('textbox', { name: /Peso deseado/ }).fill('64');
  await expect(page.getByRole('slider', { name: 'Peso deseado' })).toHaveValue('64');
  await expect(page.getByText(/Al ritmo recomendado serían unas \d+\s+semanas/)).toBeVisible();
  await continuar(page);

  await estoyEn(page, '¿Para cuándo?');
  await page.getByLabel('Fecha límite').fill(fechaDentroDe(14));
  await expect(page.getByText(/Ese plazo es demasiado corto/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continuar', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Usar el plazo seguro' }).click();
  await expect(page.getByText(/Plazo saludable/)).toBeVisible();
  await continuar(page);

  // Tramo C: comida.
  await estoyEn(page, '¿Tienes alguna alergia o intolerancia?');
  await page.getByRole('button', { name: 'Gluten' }).click();
  await page.getByLabel('Otro').fill('kiwi');
  await page.getByRole('button', { name: 'Añadir' }).click();
  await expect(page.getByRole('button', { name: /^kiwi/ })).toHaveAttribute('aria-pressed', 'true');
  await continuar(page);

  await estoyEn(page, '¿Qué tipo de dieta sigues?');
  await elegir(page, 'Omnívora');
  await continuar(page);

  await estoyEn(page, '¿Cuántas comidas haces al día?');
  await continuar(page);

  await estoyEn(page, '¿Qué te gusta comer?');
  await page.getByRole('button', { name: 'Pollo' }).click();
  await continuar(page);

  await estoyEn(page, '¿Y qué prefieres no ver en el plato?');
  await page.getByRole('button', { name: 'Saltar por ahora' }).click();

  await estoyEn(page, '¿Qué presupuesto tienes para la compra?');
  await elegir(page, 'Medio');
  await continuar(page);

  await estoyEn(page, '¿Cuánto tiempo tienes para cocinar?');
  await continuar(page);

  // Tramo D: entrenamiento.
  await estoyEn(page, '¿Cuánta experiencia tienes entrenando?');
  await elegir(page, 'Principiante');
  await continuar(page);

  await estoyEn(page, '¿Qué días puedes entrenar?');
  await expect(page.getByRole('button', { name: 'Continuar', exact: true })).toBeDisabled();
  for (const dia of ['Lunes', 'Miércoles', 'Viernes']) {
    await page.getByRole('button', { name: dia, exact: true }).click();
  }
  await continuar(page);

  await estoyEn(page, '¿Cuánto tiempo tienes para cada sesión?');
  await continuar(page);

  await estoyEn(page, '¿Dónde vas a entrenar?');
  await elegir(page, 'Gimnasio');
  await continuar(page);

  await estoyEn(page, '¿Con qué material cuentas?');
  await page.getByRole('button', { name: 'Mancuernas' }).click();
  await continuar(page);

  await estoyEn(page, '¿Qué deportes o ejercicios te gustan?');
  await page.getByRole('button', { name: 'Saltar por ahora' }).click();

  await estoyEn(page, '¿Tienes alguna lesión o limitación?');
  await continuar(page);

  // Resumen.
  await estoyEn(page, 'Esto es lo que he entendido');
  await expect(page.getByRole('button', { name: /^Nombre: Prueba/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Peso: 70,5\skg/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Alergias e intolerancias: Gluten, kiwi/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Días: Lunes, Miércoles, Viernes/ })).toBeVisible();
  await page.getByRole('button', { name: 'Calcular mi plan' }).click();

  // Resultado: las cifras del motor y «Cómo se calcula».
  await estoyEn(page, 'Tu plan de partida');
  await expect(page.getByText(/^Calorías al día: \d+ kilocalorías$/)).toBeAttached();
  await expect(page.getByText(/^Gasto estimado: \d+ kilocalorías al día$/)).toBeAttached();
  await expect(page.getByText(/^Proteína: \d+ gramos$/)).toBeAttached();
  await expect(page.getByText(/^Agua: \d,\d litros al día$/)).toBeAttached();
  await expect(page.getByText(/Orientación general, no consejo médico/)).toBeVisible();
  await page.getByRole('button', { name: 'Cómo se calcula' }).click();
  const hoja = page.getByRole('dialog', { name: 'Cómo se calcula' });
  await expect(hoja.getByText(/fórmula de Mifflin-St Jeor/)).toBeVisible();
  await hoja.getByRole('button', { name: 'Cerrar' }).click();
  await expect(hoja).toBeHidden();

  await page.getByRole('button', { name: 'Entrar en la app' }).click();

  // La app, con sus cinco pestañas y el plan en Hoy.
  const barra = page.getByRole('navigation', { name: 'Secciones' });
  await expect(barra).toBeVisible();
  await expect(barra.getByRole('button')).toHaveCount(5);
  await expect(page.getByRole('heading', { name: 'Tu plan de partida' })).toBeVisible();

  // Al recargar, entra directamente con el perfil guardado.
  await page.reload();
  await expect(page.getByRole('navigation', { name: 'Secciones' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Tu plan de partida' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Empezar', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Perfil' })).toBeVisible();
});

test.describe('restaurar una copia de seguridad desde la bienvenida', () => {
  /** Entrega un archivo al selector que abre el botón «Tengo una copia de seguridad». */
  async function elegirArchivo(page: Page, nombre: string, contenido: string): Promise<void> {
    const selector = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Tengo una copia de seguridad' }).click();
    await (await selector).setFiles({ name: nombre, mimeType: 'application/json', buffer: Buffer.from(contenido) });
  }

  function copia(perfil: typeof PERFIL_DE_PRUEBA | null): string {
    return JSON.stringify({
      formato: 'tandem-copia',
      version: 1,
      creada: '2026-11-20T09:00:00.000Z',
      datos: {
        perfil: perfil ? { perfil, actualizado: '2026-11-20T09:00:00.000Z' } : null,
        ajustes: [],
        borradores: [],
      },
    });
  }

  test('un archivo que no es una copia se rechaza y se puede seguir con el cuestionario', async ({ page }) => {
    await page.goto('/');
    await elegirArchivo(page, 'notas.json', '{"hola":"mundo"}');

    await expect(page.getByText('Este archivo no es una copia válida')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Empezar', exact: true })).toBeEnabled();
    await expect(page.getByRole('navigation', { name: 'Secciones' })).toHaveCount(0);
  });

  test('una copia sin perfil no sustituye nada', async ({ page }) => {
    await page.goto('/');
    await elegirArchivo(page, 'tandem-2026-11-20.copia.json', copia(null));

    await expect(page.getByText('Esta copia no tiene tus respuestas')).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Secciones' })).toHaveCount(0);
  });

  test('una copia válida entra directamente en la app con el perfil restaurado', async ({ page }) => {
    await page.goto('/');
    await elegirArchivo(page, 'tandem-2026-11-20.copia.json', copia(PERFIL_DE_PRUEBA));

    await expect(page.getByRole('navigation', { name: 'Secciones' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('heading', { name: 'Tu plan de partida' })).toBeVisible();

    // En Perfil figura la fecha de la copia restaurada como última copia.
    await page.getByRole('button', { name: 'Perfil' }).click();
    await expect(page.getByText('Última copia: 20 de noviembre de 2026')).toBeVisible();

    // Y sigue ahí al recargar.
    await page.reload();
    await expect(page.getByRole('navigation', { name: 'Secciones' })).toBeVisible({ timeout: 15_000 });
  });
});

test.describe('en un iPhone, dentro de Safari y sin instalar', () => {
  test.use({
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  });

  test('solo se ve la guía de instalación', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: 'Instala Tándem en tu iPhone' })).toBeVisible();
    await expect(page.getByText('Elige «Añadir a pantalla de inicio»')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Empezar', exact: true })).toHaveCount(0);
  });
});
