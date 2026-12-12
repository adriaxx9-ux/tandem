/**
 * Formato de texto con el que el atajo «Tandem leer Salud» entrega los datos a la app.
 *
 * Una línea por dato, con los campos separados por punto y coma. La primera palabra dice qué
 * es. Lo escribe un atajo montado a mano, así que todo lo demás es tolerante:
 *
 *   TANDEM-SALUD;1
 *   peso;2026-12-08T07:31:00+01:00;72,4
 *   pulso;2026-12-08T00:00:00+01:00;58
 *   activas;2026-12-08T00:00:00+01:00;412,6
 *   pasos;2026-12-08T00:00:00+01:00;8.412
 *   sueno;2026-12-07T23:40:00+01:00;2026-12-08T07:05:00+01:00;Esencial
 *   entreno;2026-12-08T18:02:00+01:00;2026-12-08T18:50:00+01:00;Entrenamiento de fuerza
 *
 * - La cabecera «TANDEM-SALUD;1» es opcional, pero conviene: con ella la app distingue un
 *   portapapeles sin datos de Salud de un portapapeles con otra cosa.
 * - `peso`, `pulso`, `activas`, `pasos`: fecha y valor. El valor admite coma o punto decimal y
 *   la unidad detrás («72,4 kg»).
 * - `sueno`: comienzo, fin y, si se quiere, la fase («En la cama», «Esencial», «REM»…).
 * - `entreno`: comienzo; fin o duración; tipo (texto libre, opcional); calorías (opcional).
 * - Las fechas, mejor en ISO 8601; se entienden también «8/12/2026 7:31» y «8 dic 2026, 7:31».
 * - Las líneas vacías y las que empiezan por «#» no cuentan. Una métrica sin líneas significa
 *   que Salud no tiene ese dato (lo normal sin reloj para el pulso en reposo).
 */

export const CABECERA_DE_SALUD = 'TANDEM-SALUD';
export const VERSION_DEL_FORMATO = 1;
export const SEPARADOR = ';';

export const METRICAS = ['peso', 'pulso', 'activas', 'pasos', 'sueno', 'entrenos'] as const;
export type Metrica = (typeof METRICAS)[number];

/** Palabras con las que puede empezar una línea, ya en minúsculas y sin tildes. */
export const PALABRAS_CLAVE: Readonly<Record<string, Metrica>> = {
  peso: 'peso',
  weight: 'peso',
  pulso: 'pulso',
  'pulso en reposo': 'pulso',
  fc: 'pulso',
  activas: 'activas',
  calorias: 'activas',
  'calorias activas': 'activas',
  'energia activa': 'activas',
  pasos: 'pasos',
  steps: 'pasos',
  sueno: 'sueno',
  sleep: 'sueno',
  entreno: 'entrenos',
  entrenos: 'entrenos',
  entrenamiento: 'entrenos',
  workout: 'entrenos',
};

/** Nombres con los que deben guardarse los dos atajos: la app los llama por su nombre. */
export const ATAJO_DE_LECTURA = 'Tandem leer Salud';
export const ATAJO_DE_ESCRITURA = 'Tandem guardar en Salud';
