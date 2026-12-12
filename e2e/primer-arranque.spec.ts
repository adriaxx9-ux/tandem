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
  await expect(page.getByRole('button', { name: 'Restaurar una copia' })).toBeEnabled();
  await page.getByRole('button', { name: 'Empezar', exact: true }).click();

  // Aviso de seguridad, con sus dos preguntas de salud.
  await estoyEn(page, 'Antes de empezar');
  const seguir = page.getByRole('button', { name: 'Continuar', exact: true });
  await expect(seguir).toBeDisabled();
  await page.getByRole('group', { name: /alguna de estas situaciones/ }).getByRole('button', { name: 'No' }).click();
  await page.getByRole('group', { name: /otra enfermedad crónica/ }).getByRole('button', { name: 'No' }).click();
  await page.getByRole('checkbox', { name: 'Lo he leído y lo entiendo' }).click();
  await seguir.click();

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
  await expect(page.getByText(/Al ritmo recomendado, el plazo sería de unas \d+\s+semanas/)).toBeVisible();
  await continuar(page);

  await estoyEn(page, '¿Cuándo te gustaría llegar a tu peso deseado?');
  await page.getByLabel('Fecha deseada').fill(fechaDentroDe(14));
  await expect(page.getByText(/Ese plazo es demasiado corto/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continuar', exact: true })).toBeDisabled();
  // La salida de un toque es el plazo al ritmo recomendado, no el más corto que la app admite.
  await expect(page.getByText(/El plazo más corto que la app admite es de unas \d+\s+semanas/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Usar el plazo seguro' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Usar esa fecha' }).click();
  // Ya no se dice «Plazo saludable»: el motor solo comprueba que el ritmo entra en lo que admite (apartado 19).
  await expect(page.getByText(/Ese plazo entra en el ritmo que la app admite/)).toBeVisible();
  await expect(page.getByText(/Plazo saludable/)).toHaveCount(0);
  // Al ritmo recomendado no hay nota de ritmo rápido.
  await expect(page.getByText(/Es más rápido que el ritmo recomendado/)).toHaveCount(0);
  await continuar(page);

  // Tramo C: comida.
  await estoyEn(page, '¿Tienes alguna alergia o intolerancia?');
  await page.getByRole('button', { name: 'Gluten' }).click();
  await page.getByLabel('Algo más').fill('kiwi');
  await page.getByRole('button', { name: 'Añadir' }).click();
  await expect(page.getByRole('button', { name: /^kiwi/ })).toHaveAttribute('aria-pressed', 'true');
  await continuar(page);

  await estoyEn(page, '¿Qué tipo de alimentación llevas?');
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
  await elegir(page, 'En el gimnasio');
  await continuar(page);

  await estoyEn(page, '¿Con qué material cuentas?');
  await page.getByRole('button', { name: 'Mancuernas' }).click();
  await continuar(page);

  await estoyEn(page, '¿Qué deportes o ejercicios te gustan?');
  await page.getByRole('button', { name: 'Saltar por ahora' }).click();

  await estoyEn(page, '¿Tienes alguna lesión o limitación?');
  await continuar(page);

  // Resumen.
  await estoyEn(page, 'Revisa tus respuestas');
  await expect(page.getByRole('button', { name: /^Nombre: Prueba/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Peso: 70,5\skg/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Alergias e intolerancias: Gluten, kiwi/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Días: Lunes, Miércoles, Viernes/ })).toBeVisible();
  await page.getByRole('button', { name: 'Calcular plan' }).click();

  // Resultado: las cifras del motor y «Cómo se calcula».
  await estoyEn(page, 'Tu plan de partida');
  await expect(page.getByText(/^Calorías al día: \d+ kilocalorías$/)).toBeAttached();
  await expect(page.getByText(/^Gasto diario estimado: \d+ kilocalorías$/)).toBeAttached();
  await expect(page.getByText(/^Proteína: \d+ gramos$/)).toBeAttached();
  await expect(page.getByText(/^Agua: \d,\d litros al día$/)).toBeAttached();
  // Con el plazo recomendado, perder 6,5 kg en 19 semanas son 0,34 kg por semana (antes, con el plazo más corto, 0,7).
  await expect(page.getByText(/^Ritmo orientativo: .0,3 kilos por semana$/)).toBeAttached();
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

/** Responde al aviso de seguridad y lo acepta. */
async function pasarElAviso(page: Page, requiereProfesional: boolean): Promise<void> {
  await estoyEn(page, 'Antes de empezar');
  const primera = page.getByRole('group', { name: /alguna de estas situaciones/ });
  await primera.getByRole('button', { name: requiereProfesional ? 'Sí' : 'No' }).click();
  await page.getByRole('group', { name: /otra enfermedad crónica/ }).getByRole('button', { name: 'No' }).click();
  await page.getByRole('checkbox', { name: 'Lo he leído y lo entiendo' }).check();
  await continuar(page);
}

/** Desde la bienvenida hasta la pregunta de la altura, con datos inventados. */
async function llegarALaAltura(page: Page, requiereProfesional = false): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: 'Empezar', exact: true }).click();
  await pasarElAviso(page, requiereProfesional);
  await estoyEn(page, 'Tu equipo');
  await continuar(page);
  await page.getByLabel('Nombre').fill('Prueba');
  await continuar(page);
  await elegir(page, 'Mujer');
  await continuar(page);
  await page.getByLabel('Fecha de nacimiento').fill('1990-05-20');
  await continuar(page);
  await estoyEn(page, '¿Cuánto mides?');
}

/** Desde la altura hasta la pregunta del objetivo, saltando la grasa. */
async function llegarAlObjetivo(page: Page): Promise<void> {
  await page.getByRole('textbox', { name: /Altura/ }).fill('168');
  await continuar(page);
  await page.getByRole('textbox', { name: /Peso/ }).fill('70,5');
  await continuar(page);
  await estoyEn(page, '¿Sabes tu porcentaje de grasa?');
  await page.getByRole('button', { name: 'Saltar por ahora' }).click();
  await elegir(page, 'Moderado');
  await continuar(page);
  await estoyEn(page, '¿Qué quieres conseguir?');
}

type PerfilDePrueba = typeof PERFIL_DE_PRUEBA;

/**
 * El perfil de prueba con una fecha deseada que no caduca con el paso de los días y fijada hoy:
 * ni avisa de plazo terminado (F2) ni invita a repetir el cuestionario por ser antiguo (F4).
 */
function perfilConPlazoVigente(): PerfilDePrueba {
  return {
    ...PERFIL_DE_PRUEBA,
    objetivo: { ...PERFIL_DE_PRUEBA.objetivo, fechaLimite: fechaDentroDe(200), fechaInicio: fechaDentroDe(0) },
  };
}

/** Archivo de copia de seguridad con ese perfil (o sin perfil). */
function copia(perfil: PerfilDePrueba | null, creada = '2026-11-20T09:00:00.000Z'): string {
  return JSON.stringify({
    formato: 'tandem-copia',
    version: 1,
    creada,
    datos: {
      perfil: perfil ? { perfil, actualizado: creada } : null,
      ajustes: [],
      borradores: [],
    },
  });
}

/** Entrega un archivo al selector que abre el botón indicado. */
async function elegirArchivo(page: Page, nombre: string, contenido: string, boton = 'Restaurar una copia'): Promise<void> {
  const selector = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: boton, exact: true }).click();
  await (await selector).setFiles({ name: nombre, mimeType: 'application/json', buffer: Buffer.from(contenido) });
}

/** Desde la bienvenida, entra en la app restaurando una copia con ese perfil. */
async function entrarConCopia(page: Page, perfil: PerfilDePrueba): Promise<void> {
  await page.goto('/');
  await elegirArchivo(page, 'tandem-2026-11-20.copia.json', copia(perfil));
  await expect(page.getByRole('navigation', { name: 'Secciones' })).toBeVisible({ timeout: 15_000 });
}

/** Abre Perfil y confirma que se quiere repetir el cuestionario. */
async function repetirDesdePerfil(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Perfil' }).click();
  await page.getByRole('button', { name: 'Repetir cuestionario' }).click();
  await page.getByRole('dialog', { name: '¿Repetir el cuestionario?' }).getByRole('button', { name: 'Repetir cuestionario' }).click();
}

test.describe('fallos encontrados por QA en la Fase 1', () => {
  const botonContinuar = (page: Page) => page.getByRole('button', { name: 'Continuar', exact: true });

  test('I2: una cifra tecleada fuera de rango avisa y no deja continuar; la de partida tampoco vale sin tocarla', async ({ page }) => {
    await llegarALaAltura(page);

    // Sin tocar el control no se acepta su posición de partida.
    await expect(botonContinuar(page)).toBeDisabled();
    await expect(page.getByText('Mueve la regla o escribe tu cifra para continuar.')).toBeVisible();

    // 400 cm: antes se guardaban 170 sin avisar.
    const altura = page.getByRole('textbox', { name: /Altura/ });
    await altura.fill('400');
    await expect(page.getByRole('alert')).toContainText('Escribe una cifra entre 120 y 230');
    await expect(botonContinuar(page)).toBeDisabled();
    // Al salir del campo lo escrito sigue a la vista, con su aviso.
    await altura.blur();
    await expect(altura).toHaveValue('400');
    await expect(botonContinuar(page)).toBeDisabled();

    await altura.fill('');
    await expect(botonContinuar(page)).toBeDisabled();

    await altura.fill('168');
    await expect(page.getByRole('alert')).toHaveCount(0);
    await continuar(page);

    // 705 kg: «70» era válido a mitad de escritura y antes se guardaba.
    await estoyEn(page, '¿Cuánto pesas ahora?');
    const peso = page.getByRole('textbox', { name: /Peso/ });
    await peso.pressSequentially('705');
    await expect(botonContinuar(page)).toBeDisabled();
    await peso.fill('70,5');
    await expect(botonContinuar(page)).toBeEnabled();
  });

  test('la grasa corporal no se inventa: continuar sin tocarla equivale a saltarla', async ({ page }) => {
    await llegarALaAltura(page);
    await page.getByRole('textbox', { name: /Altura/ }).fill('168');
    await continuar(page);
    await page.getByRole('textbox', { name: /Peso/ }).fill('70,5');
    await continuar(page);

    await estoyEn(page, '¿Sabes tu porcentaje de grasa?');
    await continuar(page);
    // No pregunta de dónde sale un porcentaje que nadie ha dado.
    await estoyEn(page, '¿Cuánto te mueves en una semana normal?');
    await page.getByRole('button', { name: 'Atrás' }).click();
    await estoyEn(page, '¿Sabes tu porcentaje de grasa?');

    // Si se pone una cifra, sí se pregunta cómo se midió.
    await page.getByRole('textbox', { name: /Grasa corporal/ }).fill('22');
    await continuar(page);
    await estoyEn(page, '¿De dónde sale ese porcentaje?');
  });

  test('I3: lo escrito en «Otro» no se pierde aunque no se pulse «Añadir»', async ({ page }) => {
    await llegarALaAltura(page);
    await llegarAlObjetivo(page);
    await elegir(page, 'Mantener');
    await continuar(page);

    await estoyEn(page, '¿Tienes alguna alergia o intolerancia?');
    await page.getByLabel('Algo más').fill('marisco crudo');
    await continuar(page);

    await estoyEn(page, '¿Qué tipo de alimentación llevas?');
    await page.getByRole('button', { name: 'Atrás' }).click();
    await estoyEn(page, '¿Tienes alguna alergia o intolerancia?');
    await expect(page.getByRole('button', { name: /^marisco crudo/ })).toHaveAttribute('aria-pressed', 'true');
  });

  test('I5: con una situación que requiere un profesional no se pregunta por peso objetivo ni plazo', async ({ page }) => {
    await llegarALaAltura(page, true);
    await llegarAlObjetivo(page);
    await elegir(page, 'Perder grasa');
    await continuar(page);

    // Antes aquí se pedía el peso deseado y la fecha, y se valoraba el plazo.
    await estoyEn(page, '¿Tienes alguna alergia o intolerancia?');
    await expect(page.getByText(/Ese plazo entra en el ritmo que la app admite/)).toHaveCount(0);
  });

  test('I1: tras calcular el plan al repetir, ya no se ofrece «Salir sin cambiar nada»', async ({ page }) => {
    // Se entra en la app restaurando una copia, para no recorrer el cuestionario dos veces.
    await entrarConCopia(page, perfilConPlazoVigente());
    await repetirDesdePerfil(page);

    const salir = page.getByRole('button', { name: 'Salir sin cambiar nada' });
    await pasarElAviso(page, false);
    await expect(salir).toBeVisible();

    // Todas las preguntas llegan respondidas: se avanza hasta el resumen.
    const resumen = page.getByRole('heading', { level: 1, name: 'Revisa tus respuestas' });
    for (let pasos = 0; pasos < 40 && !(await resumen.isVisible()); pasos += 1) {
      await continuar(page);
      await page.waitForTimeout(350);
    }
    await expect(resumen).toBeVisible();
    await expect(salir).toBeVisible();

    await page.getByRole('button', { name: 'Calcular plan' }).click();
    await estoyEn(page, 'Tu plan de partida');
    // El perfil nuevo ya está guardado: la salida «sin cambiar nada» desaparece.
    await expect(salir).toHaveCount(0);
    await page.getByRole('button', { name: 'Atrás' }).click();
    await expect(resumen).toBeVisible();
    await expect(salir).toHaveCount(0);
  });
});

test.describe('restaurar una copia de seguridad desde la bienvenida', () => {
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
    // Sin fecha de inicio ni pesajes, perdiendo, rige el plan de mantener hasta que se pese (planQueRige, P7).
    await expect(page.getByRole('heading', { name: 'Tu plan para mantenerte' })).toBeVisible();

    // En Perfil figura la fecha de la copia restaurada como última copia.
    await page.getByRole('button', { name: 'Perfil' }).click();
    await expect(page.getByText('Última copia: 20 de noviembre de 2026')).toBeVisible();

    // Y sigue ahí al recargar.
    await page.reload();
    await expect(page.getByRole('navigation', { name: 'Secciones' })).toBeVisible({ timeout: 15_000 });
  });
});

/** Identificadores de los borradores guardados en la base local de la app. */
async function borradoresGuardados(page: Page): Promise<string[]> {
  return page.evaluate(
    () =>
      new Promise<string[]>((resolver, rechazar) => {
        const apertura = indexedDB.open('tandem');
        apertura.onerror = () => rechazar(apertura.error);
        apertura.onsuccess = () => {
          const base = apertura.result;
          const lectura = base.transaction('borradores', 'readonly').objectStore('borradores').getAllKeys();
          lectura.onerror = () => rechazar(lectura.error);
          lectura.onsuccess = () => {
            base.close();
            resolver(lectura.result.map(String));
          };
        };
      }),
  );
}

test.describe('fallos menores de QA en la Fase 1', () => {
  const botonContinuar = (page: Page) => page.getByRole('button', { name: 'Continuar', exact: true });

  test('la fecha deseada tiene tope: el año 9999 no se da por bueno', async ({ page }) => {
    await llegarALaAltura(page);
    await llegarAlObjetivo(page);
    await elegir(page, 'Perder grasa');
    await continuar(page);
    await page.getByRole('textbox', { name: /Peso deseado/ }).fill('64');
    await continuar(page);

    await estoyEn(page, '¿Cuándo te gustaría llegar a tu peso deseado?');
    const fecha = page.getByLabel('Fecha deseada');
    await fecha.fill('9999-12-31');
    // Antes daba el plazo por bueno y dejaba continuar.
    await expect(page.getByText(/Esa fecha queda demasiado lejos/)).toBeVisible();
    await expect(page.getByText(/Ese plazo entra en el ritmo que la app admite/)).toHaveCount(0);
    await expect(botonContinuar(page)).toBeDisabled();

    await fecha.fill(fechaDentroDe(200));
    await expect(page.getByText(/Esa fecha queda demasiado lejos/)).toHaveCount(0);
    await expect(page.getByText(/Ese plazo entra en el ritmo que la app admite/)).toBeVisible();
    await expect(botonContinuar(page)).toBeEnabled();
  });

  test('un plazo entre el ritmo recomendado y el máximo deja continuar, con una nota y no en verde', async ({ page }) => {
    await llegarALaAltura(page);
    await llegarAlObjetivo(page);
    await elegir(page, 'Perder grasa');
    await continuar(page);
    await page.getByRole('textbox', { name: /Peso deseado/ }).fill('64');
    await continuar(page);

    // 6,5 kg de 70,5 en 14 semanas: un 0,66 % por semana, entre el recomendado (0,5 %) y el máximo (1 %).
    await estoyEn(page, '¿Cuándo te gustaría llegar a tu peso deseado?');
    await page.getByLabel('Fecha deseada').fill(fechaDentroDe(98));
    const recuadro = page.getByRole('status').filter({ hasText: 'Ese plazo entra en el ritmo que la app admite' });
    await expect(recuadro).toContainText(/Es más rápido que el ritmo recomendado: a ese ritmo, el plazo sería de unas \d+\s+semanas\./);
    await expect(recuadro).toHaveAttribute('data-estado', 'nota');
    await expect(botonContinuar(page)).toBeEnabled();
  });

  test('recargar justo después de escribir no pierde lo último escrito', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Empezar', exact: true }).click();
    await pasarElAviso(page, false);
    await estoyEn(page, 'Tu equipo');
    await continuar(page);

    await estoyEn(page, '¿Cómo te llamas?');
    await page.getByLabel('Nombre').fill('Prueba');
    // Antes se guardaba 250 ms después de teclear; ahora, al momento. Se recarga a los 50 ms: con la
    // espera antigua se perdía siempre. Sin ningún margen queda una carrera de pocos milisegundos (la
    // escritura en curso cuando la página se descarga), que solo evitaría un almacenamiento síncrono.
    await page.waitForTimeout(50);
    await page.reload();
    await estoyEn(page, '¿Cómo te llamas?');
    await expect(page.getByLabel('Nombre')).toHaveValue('Prueba');
  });

  test('al repetir el cuestionario, recargar a mitad lo retoma donde se dejó', async ({ page }) => {
    await entrarConCopia(page, perfilConPlazoVigente());
    await repetirDesdePerfil(page);
    await pasarElAviso(page, false);
    await estoyEn(page, '¿Cómo te llamas?');
    await continuar(page);
    await estoyEn(page, '¿Cuál es tu sexo?');

    await page.reload();
    // Antes volvía a la app y había que empezar las 25 pantallas otra vez.
    await estoyEn(page, '¿Cuál es tu sexo?');
    const salir = page.getByRole('button', { name: 'Salir sin cambiar nada' });
    await expect(salir).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Secciones' })).toHaveCount(0);
    // El borrador de la repetición va aparte del del primer arranque.
    expect(await borradoresGuardados(page)).toEqual(['repeticion']);

    // Al salir se borra, y al recargar se entra en la app sin retomar nada.
    await salir.click();
    await expect(page.getByRole('navigation', { name: 'Secciones' })).toBeVisible();
    expect(await borradoresGuardados(page)).toEqual([]);
    await page.reload();
    await expect(page.getByRole('navigation', { name: 'Secciones' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('heading', { name: 'Tu plan de partida' })).toBeVisible();
  });

  test('sin plan, Hoy dice cómo revisar las respuestas y lleva a hacerlo', async ({ page }) => {
    await entrarConCopia(page, { ...PERFIL_DE_PRUEBA, requiereProfesional: true, objetivo: { tipo: 'mantener' } });

    await expect(page.getByRole('heading', { name: 'Esto debe verlo un profesional' })).toBeVisible();
    // Sin plan no se promete «tus comidas».
    await expect(page.getByText('Tu día, aquí')).toHaveCount(0);
    await page.getByRole('button', { name: 'Repetir cuestionario' }).click();
    await estoyEn(page, 'Antes de empezar');
    await expect(page.getByRole('button', { name: 'Salir sin cambiar nada' })).toBeVisible();
  });

  test('desde Perfil, una copia sin perfil se rechaza sin borrar nada', async ({ page }) => {
    await entrarConCopia(page, perfilConPlazoVigente());
    await page.getByRole('button', { name: 'Perfil' }).click();
    await expect(page.getByText('Última copia: 20 de noviembre de 2026')).toBeVisible();

    await elegirArchivo(page, 'tandem-2026-11-25.copia.json', copia(null, '2026-11-25T09:00:00.000Z'), 'Restaurar copia');
    await expect(page.getByText('Esta copia no tiene tus respuestas')).toBeVisible();
    // No se llega a pedir confirmación ni se toca lo guardado.
    await expect(page.getByRole('dialog', { name: '¿Restaurar esta copia?' })).toHaveCount(0);
    await expect(page.getByText('Última copia: 20 de noviembre de 2026')).toBeVisible();

    await page.reload();
    await expect(page.getByRole('navigation', { name: 'Secciones' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('heading', { name: 'Tu plan de partida' })).toBeVisible();
    await page.getByRole('button', { name: 'Perfil' }).click();
    await expect(page.getByRole('heading', { name: 'Prueba' })).toBeVisible();
    await expect(page.getByText('Última copia: 20 de noviembre de 2026')).toBeVisible();
  });
});

test.describe('vigencia del objetivo (revisor científico, apartado 19, F2 y F4)', () => {
  /** El perfil de prueba (de 80 a 75 kg para el 1 de marzo de 2027) con el objetivo fijado el 27 de noviembre de 2026. */
  const conInicio: PerfilDePrueba = {
    ...PERFIL_DE_PRUEBA,
    objetivo: { ...PERFIL_DE_PRUEBA.objetivo, fechaInicio: '2026-11-27' },
  };
  const plazoTerminado =
    'El plazo que fijaste terminó el 1 de marzo de 2027. Las cifras siguen siendo las de entonces. Repite el cuestionario con tu peso de hoy.';

  test('F2: con el reloj adelantado más allá de la fecha deseada, Hoy avisa de que el plazo terminó', async ({ page }) => {
    // Dentro del plazo: ni aviso de plazo terminado ni invitación a repetir.
    await page.clock.setFixedTime(new Date('2027-01-10T10:00:00'));
    await entrarConCopia(page, conInicio);
    // Más de 28 días desde que se fijó el objetivo y sin pesajes: rige el plan de mantener hasta que se pese (P7).
    await expect(page.getByRole('heading', { name: 'Tu plan para mantenerte' })).toBeVisible();
    await expect(page.getByText('Aún no tienes ningún pesaje en la app. Pésate para que podamos comprobar que tu plan para perder grasa va bien; hasta entonces, te enseñamos tu plan para mantenerte.')).toBeVisible();
    await expect(page.getByText(/El plazo que fijaste terminó/)).toHaveCount(0);
    await expect(page.getByText(/versión anterior de la app/)).toHaveCount(0);

    // Pasada la fecha deseada: el plan sigue, con el aviso encima de las cifras.
    await page.clock.setFixedTime(new Date('2027-04-15T10:00:00'));
    await page.reload();
    await expect(page.getByRole('navigation', { name: 'Secciones' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(plazoTerminado)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Tu plan para mantenerte' })).toBeVisible();
    await expect(page.getByText(/^Calorías al día: \d+ kilocalorías$/)).toBeAttached();
    await expect(page.getByText(/versión anterior de la app/)).toHaveCount(0);

    // El aviso lleva a repetir el cuestionario.
    await page.getByRole('button', { name: 'Repetir cuestionario' }).click();
    await estoyEn(page, 'Antes de empezar');
  });

  test('F4: un perfil sin fecha de inicio recibe una invitación discreta a repetir el cuestionario', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2027-01-10T10:00:00'));
    await entrarConCopia(page, PERFIL_DE_PRUEBA);
    // Sin fecha de inicio ni pesajes, perdiendo, rige el plan de mantener hasta que se pese (P7), con el texto
    // de «aún no tienes ningún pesaje» (apartado 24, añadido); el aviso de pesaje va antes que la invitación F4.
    await expect(page.getByRole('heading', { name: 'Tu plan para mantenerte' })).toBeVisible();
    await expect(page.getByText('Aún no tienes ningún pesaje en la app. Pésate para que podamos comprobar que tu plan para perder grasa va bien; hasta entonces, te enseñamos tu plan para mantenerte.')).toBeVisible();
    await expect(
      page.getByText('Tu perfil viene de una versión anterior de la app. Repite el cuestionario para que el plan parta de tu peso de hoy.'),
    ).toBeVisible();
    await expect(page.getByText(/El plazo que fijaste terminó/)).toHaveCount(0);
    await page.getByRole('button', { name: 'Repetir cuestionario' }).click();
    await estoyEn(page, 'Antes de empezar');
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
