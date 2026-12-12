import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import type { Page, Route } from '@playwright/test';
import type { Perfil } from '../src/datos/perfil';
import { PERFIL_DE_PRUEBA } from '../src/datos/perfilDePrueba';

/*
 * Expertos y la sección «Expertos con IA» de Perfil (solo en el servidor de desarrollo).
 * Mientras la pestaña Expertos no esté montada en el armazón, se llega por una página de prueba
 * solo de desarrollo (src/pantallas/Expertos/prueba/prueba.html).
 * El proveedor de IA va SIEMPRE simulado con `page.route`: la prueba nunca sale a la red y la
 * clave es un texto falso evidente. Todos los datos son inventados.
 */

const PAGINA = '/src/pantallas/Expertos/prueba/prueba.html';
const CLAVE_FALSA = 'clave-falsa-de-prueba-no-es-real-XY12';
const URL_DE_CLAUDE = 'https://api.anthropic.com/**';

function fechaDentroDe(dias: number): string {
  const fecha = new Date();
  fecha.setDate(fecha.getDate() + dias);
  const dosCifras = (numero: number): string => String(numero).padStart(2, '0');
  return `${fecha.getFullYear()}-${dosCifras(fecha.getMonth() + 1)}-${dosCifras(fecha.getDate())}`;
}

const PERFIL: Perfil = {
  ...PERFIL_DE_PRUEBA,
  objetivo: { ...PERFIL_DE_PRUEBA.objetivo, fechaLimite: fechaDentroDe(150), fechaInicio: fechaDentroDe(0) },
};

async function enLaApp<T>(page: Page, cuerpo: string): Promise<T> {
  return page.evaluate(`(async () => { ${cuerpo} })()`) as Promise<T>;
}

async function abrirConPerfil(page: Page): Promise<void> {
  await page.goto(PAGINA);
  await enLaApp(page, `const bd = await import('/src/datos/bd.ts'); await bd.guardarPerfil(${JSON.stringify(PERFIL)}, new Date());`);
  await page.reload();
  await expect(page.getByRole('group', { name: 'Experto' })).toBeVisible({ timeout: 60_000 });
}

/** Respuesta con la forma de la API de mensajes de Claude; el texto es el JSON que piden las instrucciones. */
function respuestaDeClaude(mensaje: string, propuestas: unknown[] = []): string {
  return JSON.stringify({
    id: 'msg_prueba',
    type: 'message',
    role: 'assistant',
    model: 'claude-haiku-5-5',
    stop_reason: 'end_turn',
    stop_sequence: null,
    content: [{ type: 'text', text: JSON.stringify({ mensaje, propuestas, derivar: 'no', pasar_a: 'nadie', recordar: [] }) }],
    usage: { input_tokens: 1200, output_tokens: 150, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 },
  });
}

/** Claude simulado. Devuelve las peticiones recibidas (con sus cabeceras) para comprobarlas. */
async function simularClaude(page: Page, cuerpo: () => string): Promise<{ url: string; clave: string | undefined }[]> {
  const pedidos: { url: string; clave: string | undefined }[] = [];
  await page.route(URL_DE_CLAUDE, async (route: Route) => {
    const cabeceras = {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': '*',
      'access-control-allow-methods': 'POST, OPTIONS',
    };
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: cabeceras });
      return;
    }
    const url = route.request().url();
    pedidos.push({ url, clave: route.request().headers()['x-api-key'] });
    const body = url.endsWith('/count_tokens') ? JSON.stringify({ input_tokens: 1200 }) : cuerpo();
    await route.fulfill({ status: 200, headers: { ...cabeceras, 'content-type': 'application/json' }, body });
  });
  return pedidos;
}

/** Perfil > Expertos con IA: clave falsa de Claude y tope de 5 €. Vuelve a Expertos. */
async function configurarIA(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Perfil', exact: true }).click();
  const seccion = page.locator('#ajustes-ia');
  await expect(seccion).toBeVisible({ timeout: 30_000 });
  await seccion.getByRole('button', { name: 'Claude', exact: true }).click();
  await seccion.getByLabel('Clave de la IA (Claude)').fill(CLAVE_FALSA);
  await seccion.getByRole('button', { name: 'Guardar clave' }).click();
  await expect(seccion.locator('[data-prueba="clave-enmascarada"]')).toHaveText('••••XY12');
  await seccion.getByLabel('Tope de gasto al mes, en euros').fill('5');
  await seccion.getByRole('button', { name: 'Guardar tope' }).click();
  await expect(seccion.getByText(/Este mes llevas .* de 5/)).toBeVisible();
  await page.getByRole('button', { name: 'Expertos', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Escribe a Nuria' })).toBeVisible({ timeout: 30_000 });
}

async function escribir(page: Page, texto: string): Promise<void> {
  await page.getByRole('textbox', { name: 'Escribe a Nuria' }).fill(texto);
  await page.getByRole('button', { name: 'Enviar', exact: true }).click();
}

test('sin clave: respuesta preparada, avisos de 112 y 024 a la vista y ninguna llamada a la IA', async ({ page }) => {
  const pedidos = await simularClaude(page, () => respuestaDeClaude('No debería llegar'));
  await abrirConPerfil(page);

  await expect(page.getByText('Falta la clave de IA')).toBeVisible();
  const seguridad = page.getByRole('note').filter({ hasText: '112' });
  await expect(seguridad).toContainText('024');

  await page.getByRole('group', { name: 'Peticiones rápidas' }).getByRole('button', { name: '¿Cuánta agua me falta?' }).click();
  const chat = page.getByRole('log');
  await expect(chat.getByText('Respuesta preparada').first()).toBeVisible();
  await expect(chat).toContainText('¿Cuánta agua me falta?');
  expect(pedidos).toHaveLength(0);
});

test('con clave falsa y tope: un mensaje y su respuesta, con el gasto contado', async ({ page }) => {
  const pedidos = await simularClaude(page, () => respuestaDeClaude('Hoy vas bien. Te quedan la merienda y la cena.'));
  await abrirConPerfil(page);
  await configurarIA(page);

  await escribir(page, '¿Cómo voy hoy?');
  const chat = page.getByRole('log');
  await expect(chat.getByText('Hoy vas bien. Te quedan la merienda y la cena.')).toBeVisible({ timeout: 30_000 });
  await expect(chat).toContainText('¿Cómo voy hoy?');

  const mensajes = pedidos.filter((p) => p.url.endsWith('/v1/messages'));
  expect(mensajes.length).toBeGreaterThan(0);
  // La clave solo viaja en la cabecera hacia el proveedor (simulado).
  expect(mensajes.every((p) => p.clave === CLAVE_FALSA)).toBe(true);
  await expect(page.getByLabel(/^Gasto de IA este mes: .* de 5/)).toBeVisible();
});

test('una propuesta de la IA se comprueba, se acepta y queda guardada', async ({ page }) => {
  const mantener = { tipo: 'ajustar-plan', dia: '', comida: '', de: '', a: 'mantener', motivo: '', cantidad: 0 };
  await simularClaude(page, () => respuestaDeClaude('Si prefieres mantener unas semanas, te lo dejo preparado.', [mantener]));
  await abrirConPerfil(page);
  await configurarIA(page);

  await escribir(page, 'Prefiero mantener el peso unas semanas');
  const chat = page.getByRole('log');
  await expect(chat.getByText('Si prefieres mantener unas semanas, te lo dejo preparado.')).toBeVisible({ timeout: 30_000 });
  await expect(chat.getByText('Comprobado')).toBeVisible();

  await chat.getByRole('button', { name: 'Aplicar' }).click();
  await expect(page.getByText('Objetivo cambiado. El plan se ha calculado otra vez.')).toBeVisible({ timeout: 30_000 });
  await expect(chat.getByRole('button', { name: 'Aplicar' })).toHaveCount(0);

  const objetivo = await enLaApp<string>(page, `const bd = await import('/src/datos/bd.ts'); return (await bd.leerPerfil()).objetivo.tipo;`);
  expect(objetivo).toBe('mantener');

  // Tras recargar, la decisión sigue anotada y la propuesta ya no se puede volver a aplicar.
  await page.reload();
  await expect(page.getByRole('log').getByText('Si prefieres mantener unas semanas, te lo dejo preparado.')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole('log').getByRole('button', { name: 'Aplicar' })).toHaveCount(0);
});

test('la clave no aparece en la página ni en la copia de seguridad', async ({ page }) => {
  // Sin hoja de compartir: la copia sale como descarga normal y se puede leer aquí.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true });
  });
  await simularClaude(page, () => respuestaDeClaude('Hola.'));
  await abrirConPerfil(page);
  await configurarIA(page);
  await escribir(page, 'Hola');
  await expect(page.getByRole('log').getByText('Hola.', { exact: true })).toBeVisible({ timeout: 30_000 });

  const restoDeLaClave = CLAVE_FALSA.slice(0, -4);
  const enLaPagina = async (): Promise<string> =>
    page.evaluate(() => {
      const valores = [...document.querySelectorAll('input, textarea')].map((e) => (e as HTMLInputElement).value);
      return [document.documentElement.outerHTML, ...valores, JSON.stringify({ ...localStorage }), JSON.stringify({ ...sessionStorage })].join('\n');
    });
  expect(await enLaPagina()).not.toContain(restoDeLaClave);

  await page.getByRole('button', { name: 'Perfil', exact: true }).click();
  await expect(page.locator('#ajustes-ia')).toBeVisible({ timeout: 30_000 });
  expect(await enLaPagina()).not.toContain(restoDeLaClave);

  const descarga = page.waitForEvent('download');
  await page.locator('#copia-de-seguridad').getByRole('button', { name: 'Guardar copia' }).click();
  const archivo = await descarga;
  const ruta = await archivo.path();
  const copia = await readFile(ruta, 'utf8');
  expect(copia.length).toBeGreaterThan(100);
  expect(copia).toContain('"perfil"');
  expect(copia).not.toContain(restoDeLaClave);
  expect(copia).not.toContain('ia.clave');
});

test('foto del plato: la IA solo nombra y estima gramos; se corrige, se marca aproximado y se entrega', async ({ page }) => {
  const lectura = {
    reconocido: true,
    alimentos: [
      { nombre: 'arroz blanco', gramos: 180, confianza: 'alta' },
      { nombre: 'pechuga de pollo', gramos: 700, confianza: 'media' },
    ],
  };
  const pedidos = await simularClaude(page, () =>
    JSON.stringify({
      id: 'msg_foto',
      type: 'message',
      role: 'assistant',
      model: 'claude-haiku-5-5',
      stop_reason: 'end_turn',
      stop_sequence: null,
      content: [{ type: 'text', text: JSON.stringify(lectura) }],
      usage: { input_tokens: 900, output_tokens: 60, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 },
    }),
  );
  await abrirConPerfil(page);
  await configurarIA(page);
  await page.getByRole('button', { name: 'Foto', exact: true }).click();
  await page.getByRole('button', { name: 'Abrir foto del plato' }).click();
  const hoja = page.getByRole('dialog', { name: 'Foto del plato' });
  await expect(hoja.getByRole('button', { name: 'Hacer o elegir foto' })).toBeVisible({ timeout: 30_000 });

  // Una imagen pequeña hecha en el momento (un recorte de la propia página): no hay fotos reales en la prueba.
  const png = await page.screenshot({ clip: { x: 0, y: 0, width: 32, height: 32 } });
  await hoja.locator('input[type="file"]').setInputFiles({ name: 'plato.png', mimeType: 'image/png', buffer: png });

  await expect(hoja.getByText('Aproximado').first()).toBeVisible({ timeout: 30_000 });
  await expect(hoja.getByText(/≈ .* kcal · ≈ .* g de proteína/)).toBeVisible();
  // 700 g pasa del umbral del revisor (R4): se pide revisar.
  await expect(hoja.getByText('Revisa esta cantidad')).toBeVisible();
  expect(pedidos.some((p) => p.url.endsWith('/v1/messages') && p.clave === CLAVE_FALSA)).toBe(true);

  const gramosDelPollo = hoja.getByRole('textbox', { name: /^Gramos de Pechuga de pollo/ });
  await gramosDelPollo.fill('150');
  await gramosDelPollo.press('Enter');
  await expect(hoja.getByText('Revisa esta cantidad')).toHaveCount(0);

  await hoja.getByRole('button', { name: 'Guardar como aproximado' }).click();
  await expect(hoja).toHaveCount(0);
  const entregado = JSON.parse((await page.locator('[data-prueba="foto-entregada"]').textContent()) ?? '[]') as {
    gramos: number;
    aproximado?: boolean;
    por100g: { kcal: number };
  }[];
  expect(entregado).toHaveLength(2);
  expect(entregado.every((a) => a.aproximado === true && a.por100g.kcal > 0)).toBe(true);
  expect(entregado.map((a) => a.gramos)).toEqual([180, 150]);
});
