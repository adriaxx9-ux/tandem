import { expect, test } from '@playwright/test';
import type { Page, Route } from '@playwright/test';
import type { Perfil } from '../src/datos/perfil';
import { PERFIL_DE_PRUEBA } from '../src/datos/perfilDePrueba';
import { CEREALES, NO_ENCONTRADO } from '../src/escaner/respuestasDeEjemplo';

/*
 * Pantalla Dieta (solo en el servidor de desarrollo): plan guardado, registro del día, agua y
 * escáner. Open Food Facts va siempre simulado con `page.route`: la prueba nunca sale a la red.
 * Todos los datos son inventados: no corresponden a ninguna persona real.
 */

/** Fecha local dentro de unos días, en formato AAAA-MM-DD. */
function fechaDentroDe(dias: number): string {
  const fecha = new Date();
  fecha.setDate(fecha.getDate() + dias);
  const dosCifras = (numero: number): string => String(numero).padStart(2, '0');
  return `${fecha.getFullYear()}-${dosCifras(fecha.getMonth() + 1)}-${dosCifras(fecha.getDate())}`;
}

/** El perfil de prueba con el objetivo fijado hoy: el plan empieza el lunes de esta semana. */
const PERFIL: Perfil = {
  ...PERFIL_DE_PRUEBA,
  objetivo: { ...PERFIL_DE_PRUEBA.objetivo, fechaLimite: fechaDentroDe(150), fechaInicio: fechaDentroDe(0) },
};

/** Ejecuta código de la app en la página (los módulos los sirve Vite). Va como texto para que nadie lo transforme. */
async function enLaApp<T>(page: Page, cuerpo: string): Promise<T> {
  return page.evaluate(`(async () => { ${cuerpo} })()`) as Promise<T>;
}

async function guardarPerfil(page: Page): Promise<void> {
  await page.goto('/');
  await enLaApp(page, `const bd = await import('/src/datos/bd.ts'); await bd.guardarPerfil(${JSON.stringify(PERFIL)}, new Date());`);
  await page.reload();
}

async function abrirDieta(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Dieta', exact: true }).click();
  await expect(page.getByRole('heading', { level: 2, name: /^Hoy, / })).toBeVisible({ timeout: 60_000 });
}

async function contarPlanes(page: Page): Promise<number> {
  return enLaApp<number>(page, `const m = await import('/src/datos/dieta/planDeDieta.ts'); return (await m.leerPlanesDeDieta()).length;`);
}

/** Los alimentos de todas las comidas del día que se ve, como texto. */
async function menuVisible(page: Page): Promise<string[]> {
  return page.getByRole('list', { name: /^Alimentos de / }).allInnerTexts();
}

/** Open Food Facts simulado: responde con el cuerpo dado y deja pasar la consulta previa CORS. */
async function simularOpenFoodFacts(page: Page, cuerpo: string, estado = 200): Promise<string[]> {
  const pedidos: string[] = [];
  await page.route('https://world.openfoodfacts.org/**', async (route: Route) => {
    const cabeceras = {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': '*',
      'access-control-allow-methods': 'GET, OPTIONS',
    };
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: cabeceras });
      return;
    }
    pedidos.push(route.request().url());
    await route.fulfill({ status: estado, headers: { ...cabeceras, 'content-type': 'application/json' }, body: cuerpo });
  });
  return pedidos;
}

async function abrirEscanerFueraDeLasComidas(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Registrar comida', exact: true }).click();
  const hoja = page.getByRole('dialog', { name: 'Registrar comida' });
  await expect(hoja).toBeVisible();
  await hoja.getByRole('button', { name: 'Fuera de las comidas' }).click();
  await hoja.getByRole('button', { name: 'Escanear código' }).click();
  await expect(hoja.getByLabel('Código de barras')).toBeVisible({ timeout: 30_000 });
}

test('el plan se guarda: al recargar es el mismo, con su cambio, y se registra lo comido y el agua', async ({ page }) => {
  await guardarPerfil(page);
  await abrirDieta(page);
  await expect(page.getByText('Pendiente de revisión científica')).toHaveCount(0);
  await expect(page.getByText('Quedan hoy', { exact: true })).toBeVisible();
  expect(await contarPlanes(page)).toBe(1);

  // Cambiar una comida: se guarda.
  await page.getByRole('button', { name: /^Cambiar comida: / }).last().click();
  await expect(page.getByText('Comida cambiada. Lista de la compra actualizada')).toBeVisible();
  await expect(page.getByText('Cambiada', { exact: true })).toBeVisible();
  const menu = await menuVisible(page);

  // Recargar: mismo plan (no se regenera) y el cambio sigue.
  await page.reload();
  await abrirDieta(page);
  await expect(page.getByText('Cambiada', { exact: true })).toBeVisible();
  expect(await menuVisible(page)).toEqual(menu);
  expect(await contarPlanes(page)).toBe(1);

  // Marcar la primera comida como hecha, de un toque.
  await page.getByRole('button', { name: /^Marcar .* como hecha$/ }).first().click();
  await expect(page.getByText('Comida registrada')).toBeVisible();
  await expect(page.getByText('Hecha', { exact: true }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: /^Editar: / })).toHaveCount(1);

  // Un vaso de agua.
  await page.getByRole('button', { name: 'Añadir un vaso de agua, 250 mililitros' }).click();
  await expect(page.getByText('Agua añadida')).toBeVisible();

  // Todo sigue al recargar.
  await page.reload();
  await abrirDieta(page);
  await expect(page.getByRole('button', { name: /^Editar: / })).toHaveCount(1);
  const hoy = fechaDentroDe(0);
  const aguaMl = await enLaApp<number>(page, `const m = await import('/src/datos/registro/agua.ts'); return m.totalDeAgua(await m.leerAguaDelDia('${hoy}'));`);
  expect(aguaMl).toBe(250);
  const comidas = await enLaApp<{ estado: string; fuente: string }[]>(page, `const m = await import('/src/datos/registro/comidas.ts'); return (await m.leerComidasDelDia('${hoy}')).map((c) => ({ estado: c.estado, fuente: c.fuente }));`);
  expect(comidas).toEqual([{ estado: 'segun-plan', fuente: 'plan' }]);

  // La lista de la compra recuerda lo marcado.
  await page.getByRole('button', { name: /^Lista de la compra, semana/ }).click();
  const compra = page.getByRole('dialog', { name: 'Lista de la compra' });
  const primera = compra.getByRole('checkbox').first();
  await primera.click();
  await expect(primera).toBeChecked();
  await compra.getByRole('button', { name: 'Cerrar' }).click();
  await page.reload();
  await abrirDieta(page);
  await page.getByRole('button', { name: /^Lista de la compra, semana/ }).click();
  await expect(page.getByRole('dialog', { name: 'Lista de la compra' }).getByRole('checkbox').first()).toBeChecked();
});

test('escáner: un producto de Open Food Facts enseña sus alérgenos, avisa de la alergia y se registra', async ({ page }) => {
  const pedidos = await simularOpenFoodFacts(page, CEREALES);
  await guardarPerfil(page);
  await abrirDieta(page);
  await abrirEscanerFueraDeLasComidas(page);
  const hoja = page.getByRole('dialog', { name: 'Registrar comida' });

  await hoja.getByLabel('Código de barras').fill('3168930010265');
  await hoja.getByRole('button', { name: 'Buscar', exact: true }).click();

  // Alérgenos siempre a la vista, aviso por la alergia del perfil (frutos secos) y atribución.
  await expect(hoja.getByRole('region', { name: 'Alérgenos' })).toBeVisible();
  await expect(hoja.getByText(/puede chocar con tu alergia a frutos secos/)).toBeVisible();
  await expect(hoja.getByText('Datos de Open Food Facts, bajo licencia ODbL')).toBeVisible();
  expect(pedidos).toHaveLength(1);
  expect(pedidos[0]).toContain('/api/v2/product/3168930010265');

  await hoja.getByRole('button', { name: 'Añadir', exact: true }).click();
  await hoja.getByLabel('Gramos').fill('45');
  await hoja.getByRole('button', { name: 'Añadir', exact: true }).click();
  await expect(hoja.getByRole('list', { name: 'Esta comida' })).toContainText('Cruesli');
  await hoja.getByRole('button', { name: 'Guardar comida' }).click();
  await expect(page.getByText('Comida registrada')).toBeVisible();
  await expect(page.getByRole('list', { name: 'Fuera de las comidas' })).toContainText('Cruesli');

  const hoy = fechaDentroDe(0);
  const guardado = await enLaApp<{ propios: string[]; registro: { estado: string; origen: string; gramos: number }[] }>(
    page,
    `const p = await import('/src/datos/dieta/alimentosPropios.ts');
     const c = await import('/src/datos/registro/comidas.ts');
     const propios = (await p.leerAlimentosPropios()).map((a) => a.codigoDeBarras ?? '');
     const registro = (await c.leerComidasDelDia('${hoy}')).map((r) => ({ estado: r.estado, origen: r.alimentos[0].origen, gramos: r.alimentos[0].gramos }));
     return { propios, registro };`,
  );
  expect(guardado).toEqual({ propios: ['3168930010265'], registro: [{ estado: 'extra', origen: 'open-food-facts', gramos: 45 }] });
});

test('escáner: un producto que no está en Open Food Facts se añade a mano con la etiqueta', async ({ page }) => {
  await simularOpenFoodFacts(page, NO_ENCONTRADO, 404);
  await guardarPerfil(page);
  await abrirDieta(page);
  await abrirEscanerFueraDeLasComidas(page);
  const hoja = page.getByRole('dialog', { name: 'Registrar comida' });

  await hoja.getByLabel('Código de barras').fill('8480000109064');
  await hoja.getByRole('button', { name: 'Buscar', exact: true }).click();
  await expect(hoja.getByText(/no está en Open Food Facts/)).toBeVisible();
  await hoja.getByRole('button', { name: 'Añadir a mano' }).click();

  // Sin datos de alérgenos: se dice, y con alergias en el perfil, que no se puede asegurar nada.
  await expect(hoja.getByText('No hay datos de alérgenos de este producto. Míralos en el envase.')).toBeVisible();
  await expect(hoja.getByText(/No se puede asegurar que este producto no lleve nada de tus alergias/)).toBeVisible();
  await hoja.getByLabel('Nombre').fill('Bizcocho de la panadería');
  await hoja.getByLabel('Calorías (kcal)').fill('380');
  await hoja.getByLabel('Proteína (g)').fill('6,5');
  await hoja.getByLabel('Grasa (g)').fill('15');
  await hoja.getByLabel('Carbohidratos (g)').fill('55');
  await hoja.getByRole('button', { name: 'Guardar producto' }).click();
  await hoja.getByLabel('Gramos').fill('80');
  await hoja.getByRole('button', { name: 'Añadir', exact: true }).click();
  await hoja.getByRole('button', { name: 'Guardar comida' }).click();
  await expect(page.getByText('Comida registrada')).toBeVisible();
  await expect(page.getByRole('list', { name: 'Fuera de las comidas' })).toContainText('Bizcocho de la panadería');
});

for (const caso of [
  { nombre: '375 px de ancho', ancho: 375, alto: 812, tema: 'oscuro' },
  { nombre: 'tema claro', ancho: 440, alto: 956, tema: 'claro' },
] as const) {
  test(`sin desplazamiento horizontal: ${caso.nombre}`, async ({ page }, info) => {
    await page.setViewportSize({ width: caso.ancho, height: caso.alto });
    await page.addInitScript((tema) => localStorage.setItem('tandem.tema', tema), caso.tema);
    await guardarPerfil(page);
    await abrirDieta(page);
    await expect(page.locator('html')).toHaveAttribute('data-tema', caso.tema);
    const anchoDe = () =>
      page.evaluate(() => {
        const zona = document.querySelector('.armazon__desplazable');
        return { pagina: document.documentElement.scrollWidth, ventana: window.innerWidth, zona: zona ? zona.scrollWidth - zona.clientWidth : 0 };
      });
    let medida = await anchoDe();
    expect(medida.pagina).toBeLessThanOrEqual(medida.ventana);
    expect(medida.zona).toBeLessThanOrEqual(0);
    await page.screenshot({ path: info.outputPath('dieta.png'), fullPage: false });

    await page.getByRole('button', { name: 'Registrar comida', exact: true }).click();
    const hoja = page.getByRole('dialog', { name: 'Registrar comida' });
    await expect(hoja).toBeVisible();
    await hoja.getByRole('button', { name: 'Buscar alimento' }).click();
    await hoja.getByLabel('Alimento', { exact: true }).fill('pan');
    await hoja.getByRole('button', { name: /^Pan blanco de barra,/ }).click();
    await expect(hoja.getByLabel('Gramos')).toBeVisible();
    medida = await anchoDe();
    expect(medida.pagina).toBeLessThanOrEqual(medida.ventana);
    const hojaDesborda = await hoja.evaluate((el) => el.scrollWidth > el.clientWidth);
    expect(hojaDesborda).toBe(false);
    await page.screenshot({ path: info.outputPath('registrar.png'), fullPage: false });
  });
}
