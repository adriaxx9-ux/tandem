/**
 * Genera la base de alimentos incluida en la app.
 *
 * Lee la selección (`seleccion.txt`) y los dos JSON de USDA FoodData Central que hay
 * en `datos-crudos/` y escribe:
 *
 *   - `src/datos/alimentos/alimentos.json`: la base que carga la app.
 *   - `herramientas/alimentos/correspondencias.tsv`: tabla de revisión (qué alimento de
 *     USDA hay detrás de cada alimento de la app y qué cifras se han copiado).
 *
 * Los valores nutricionales se copian tal cual, con sus decimales. Si a un alimento de la
 * selección le falta un dato imprescindible, el guion se detiene y lo dice: no se rellena nada.
 *
 * Uso (desde la carpeta del proyecto):
 *
 *   node herramientas/alimentos/generar.mjs             genera los dos archivos
 *   node herramientas/alimentos/generar.mjs --comprobar no escribe; falla si lo generado
 *                                                       no coincide con lo que hay en disco
 *
 * Sin dependencias: solo módulos nativos de Node.
 */
import { createHash } from 'node:crypto';
import { closeSync, existsSync, openSync, readFileSync, readSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = join(AQUI, '..', '..');

const RUTA_SELECCION = join(AQUI, 'seleccion.txt');
const RUTA_CORRESPONDENCIAS = join(AQUI, 'correspondencias.tsv');
const RUTA_SALIDA = join(RAIZ, 'src', 'datos', 'alimentos', 'alimentos.json');

/** Conjuntos de datos de partida. El orden no importa: un fdcId solo existe en uno. */
const CONJUNTOS = [
  {
    clave: 'sr-legacy',
    nombre: 'USDA FoodData Central, SR Legacy',
    publicacion: '2018-04',
    archivo: join(RAIZ, 'datos-crudos', 'usda-sr-legacy', 'FoodData_Central_sr_legacy_food_json_2018-04.json'),
  },
  {
    clave: 'foundation',
    nombre: 'USDA FoodData Central, Foundation Foods',
    publicacion: '2025-04-24',
    archivo: join(RAIZ, 'datos-crudos', 'usda-foundation', 'FoodData_Central_foundation_food_json_2025-04-24.json'),
  },
];

/** Versión de la estructura del archivo generado. Sube si cambian los campos. */
const ESQUEMA = 1;

/** Tope de peso del archivo generado, para no engordar la app. */
const TAMANO_MAXIMO = 300_000;

// Estas listas deben coincidir con las de `src/datos/alimentos/tipos.ts` y `src/datos/perfil.ts`.
// La prueba `alimentos.test.ts` valida el archivo generado contra el esquema de la app.
const CATEGORIAS = [
  'verduras',
  'patatas',
  'frutas',
  'legumbres',
  'cereales',
  'carnes',
  'pescados',
  'huevos',
  'lacteos',
  'frutos-secos',
  'aceites',
  'despensa',
  'bebidas',
];
const ESTADOS = [
  'crudo',
  'seco',
  'cocido',
  'asado',
  'plancha',
  'frito',
  'tostado',
  'conserva',
  'congelado',
  'curado',
  'ahumado',
  'desecado',
  'listo',
];
/** De menos a más estricta. Un alimento apto para una dieta lo es también para las anteriores. */
const DIETAS = ['omnivora', 'pescetariana', 'vegetariana', 'vegana'];
const ALERGENOS = [
  'gluten',
  'crustaceos',
  'huevo',
  'pescado',
  'cacahuete',
  'soja',
  'leche',
  'frutos-secos',
  'apio',
  'mostaza',
  'sesamo',
  'sulfitos',
  'altramuces',
  'moluscos',
];

/**
 * Números de nutriente de FoodData Central que se copian.
 * - Energía: 1008 "Energy" (kcal). Algunos alimentos de Foundation Foods no lo traen; para
 *   ellos se usa 2047 "Energy (Atwater General Factors)" y se anota en las correspondencias.
 * - Fibra: solo 1079 "Fiber, total dietary". No se usa 2033 (método AOAC 2011.25), que da
 *   cifras no comparables con las demás.
 */
const NUTRIENTE = {
  energia: 1008,
  energiaAtwaterGeneral: 2047,
  proteina: 1003,
  grasa: 1004,
  carbohidratos: 1005,
  fibra: 1079,
};

function fallo(mensaje) {
  console.error(`\nERROR: ${mensaje}\n`);
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Lectura de la selección
// ---------------------------------------------------------------------------

function leerRaciones(texto, donde) {
  const raciones = texto
    .split(';')
    .map((trozo) => trozo.trim())
    .filter((trozo) => trozo !== '')
    .map((trozo) => {
      const corte = trozo.lastIndexOf('=');
      if (corte < 1) fallo(`${donde}: ración mal escrita "${trozo}" (se espera nombre=gramos).`);
      const nombre = trozo.slice(0, corte).trim();
      const gramos = Number(trozo.slice(corte + 1).trim());
      if (nombre === '' || !Number.isFinite(gramos) || gramos <= 0) {
        fallo(`${donde}: ración mal escrita "${trozo}".`);
      }
      return { nombre, gramos };
    });
  if (raciones.length < 1 || raciones.length > 2) fallo(`${donde}: debe haber una o dos raciones.`);
  return raciones;
}

function leerSeleccion() {
  const lineas = readFileSync(RUTA_SELECCION, 'utf8').split(/\r?\n/);
  const filas = [];
  let categoria = null;
  let racionesPorDefecto = null;

  lineas.forEach((linea, indice) => {
    const donde = `seleccion.txt, línea ${indice + 1}`;
    const texto = linea.trim();
    if (texto === '') return;
    if (texto.startsWith('##')) {
      const [nombre, raciones = ''] = texto.slice(2).split('|').map((t) => t.trim());
      if (!CATEGORIAS.includes(nombre)) fallo(`${donde}: categoría desconocida "${nombre}".`);
      categoria = nombre;
      racionesPorDefecto = leerRaciones(raciones, donde);
      return;
    }
    if (texto.startsWith('#')) return;

    const campos = texto.split('|').map((t) => t.trim());
    if (campos.length !== 8) fallo(`${donde}: se esperan 8 columnas y hay ${campos.length}.`);
    if (categoria === null) fallo(`${donde}: alimento antes de la primera sección.`);
    const [id, nombre, estado, fdcIdTexto, dieta, alergenosTexto, racionesTexto, nota] = campos;

    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) fallo(`${donde}: id no válido "${id}".`);
    if (nombre === '') fallo(`${donde}: falta el nombre.`);
    if (!ESTADOS.includes(estado)) fallo(`${donde}: estado desconocido "${estado}".`);
    const fdcId = Number(fdcIdTexto);
    if (!Number.isInteger(fdcId) || fdcId <= 0) fallo(`${donde}: fdcId no válido "${fdcIdTexto}".`);
    const nivel = DIETAS.indexOf(dieta);
    if (nivel < 0) fallo(`${donde}: dieta desconocida "${dieta}".`);
    const alergenos =
      alergenosTexto === '-' ? [] : alergenosTexto.split(',').map((t) => t.trim()).filter((t) => t !== '');
    if (alergenosTexto !== '-' && alergenos.length === 0) fallo(`${donde}: alérgenos vacíos (usa un guion).`);
    for (const alergeno of alergenos) {
      if (!ALERGENOS.includes(alergeno)) fallo(`${donde}: alérgeno desconocido "${alergeno}".`);
    }
    if (new Set(alergenos).size !== alergenos.length) fallo(`${donde}: alérgeno repetido.`);

    filas.push({
      id,
      nombre,
      categoria,
      estado,
      fdcId,
      // Apto para la dieta indicada y para todas las menos estrictas.
      dietas: DIETAS.slice(0, nivel + 1),
      // En el orden de la lista oficial, para que el resultado no dependa de cómo se escriba.
      alergenos: ALERGENOS.filter((a) => alergenos.includes(a)),
      raciones: racionesTexto === '' ? racionesPorDefecto : leerRaciones(racionesTexto, donde),
      nota,
    });
  });

  const repetidos = (valores) => valores.filter((v, i) => valores.indexOf(v) !== i);
  const idsRepetidos = repetidos(filas.map((f) => f.id));
  if (idsRepetidos.length > 0) fallo(`ids repetidos en la selección: ${idsRepetidos.join(', ')}`);
  const fdcRepetidos = repetidos(filas.map((f) => f.fdcId));
  if (fdcRepetidos.length > 0) fallo(`fdcId usados dos veces en la selección: ${fdcRepetidos.join(', ')}`);
  const pares = repetidos(filas.map((f) => `${f.nombre} (${f.estado})`));
  if (pares.length > 0) fallo(`nombre y estado repetidos en la selección: ${pares.join(', ')}`);

  return filas;
}

// ---------------------------------------------------------------------------
// Lectura de los JSON de USDA
// ---------------------------------------------------------------------------

/**
 * Recorre un JSON con la forma `{"Clave": [ {...}, {...}, ... ]}` sin cargarlo entero en
 * memoria (el de SR Legacy pesa más de 200 MB) y llama a `alVer` con cada objeto de la lista.
 */
function recorrerAlimentos(ruta, alVer) {
  const descriptor = openSync(ruta, 'r');
  const bloque = Buffer.allocUnsafe(8 * 1024 * 1024);
  let profundidad = 0;
  let enCadena = false;
  let escapado = false;
  /** Trozos del objeto que se está leyendo, cuando ocupa más de un bloque. */
  let trozos = [];
  let dentro = false;

  try {
    for (;;) {
      const leidos = readSync(descriptor, bloque, 0, bloque.length, null);
      if (leidos === 0) break;
      let inicio = dentro ? 0 : -1;
      for (let i = 0; i < leidos; i += 1) {
        const byte = bloque[i];
        if (enCadena) {
          if (escapado) escapado = false;
          else if (byte === 0x5c) escapado = true; // barra invertida
          else if (byte === 0x22) enCadena = false; // comillas
          continue;
        }
        if (byte === 0x22) {
          enCadena = true;
        } else if (byte === 0x7b || byte === 0x5b) {
          // llave o corchete de apertura
          if (profundidad === 2 && byte === 0x7b) {
            dentro = true;
            inicio = i;
          }
          profundidad += 1;
        } else if (byte === 0x7d || byte === 0x5d) {
          profundidad -= 1;
          if (dentro && profundidad === 2) {
            trozos.push(Buffer.from(bloque.subarray(inicio, i + 1)));
            alVer(JSON.parse(Buffer.concat(trozos).toString('utf8')));
            trozos = [];
            dentro = false;
            inicio = -1;
          }
        }
      }
      if (dentro) trozos.push(Buffer.from(bloque.subarray(inicio, leidos)));
    }
  } finally {
    closeSync(descriptor);
  }
  if (profundidad !== 0 || dentro) fallo(`El archivo ${ruta} está incompleto o no es JSON válido.`);
}

/** Devuelve la cantidad por 100 g del nutriente pedido, o `undefined` si la fuente no la da. */
function cantidad(alimento, numero) {
  for (const dato of alimento.foodNutrients ?? []) {
    if (dato.nutrient?.id === numero && typeof dato.amount === 'number') return dato.amount;
  }
  return undefined;
}

function buscarEnUsda(fdcIdsPedidos) {
  const encontrados = new Map();
  for (const conjunto of CONJUNTOS) {
    if (!existsSync(conjunto.archivo)) {
      fallo(`No encuentro ${conjunto.archivo}.\nDescarga el conjunto "${conjunto.nombre}" (ver docs/datos-alimentos.md).`);
    }
    recorrerAlimentos(conjunto.archivo, (alimento) => {
      if (!fdcIdsPedidos.has(alimento.fdcId)) return;
      if (encontrados.has(alimento.fdcId)) fallo(`El fdcId ${alimento.fdcId} aparece en dos conjuntos.`);
      const energia = cantidad(alimento, NUTRIENTE.energia);
      encontrados.set(alimento.fdcId, {
        conjunto: conjunto.clave,
        descripcion: alimento.description,
        nutrienteDeEnergia: energia !== undefined ? NUTRIENTE.energia : NUTRIENTE.energiaAtwaterGeneral,
        kcal: energia ?? cantidad(alimento, NUTRIENTE.energiaAtwaterGeneral),
        proteinaG: cantidad(alimento, NUTRIENTE.proteina),
        grasaG: cantidad(alimento, NUTRIENTE.grasa),
        carbohidratosG: cantidad(alimento, NUTRIENTE.carbohidratos),
        fibraG: cantidad(alimento, NUTRIENTE.fibra),
      });
    });
  }
  return encontrados;
}

// ---------------------------------------------------------------------------
// Composición del resultado
// ---------------------------------------------------------------------------

function componer(filas, usda) {
  const problemas = [];
  const alimentos = [];
  const correspondencias = [];

  for (const fila of filas) {
    const dato = usda.get(fila.fdcId);
    if (dato === undefined) {
      problemas.push(`${fila.id}: el fdcId ${fila.fdcId} no está en ninguno de los dos conjuntos.`);
      continue;
    }
    for (const campo of ['kcal', 'proteinaG', 'grasaG', 'carbohidratosG']) {
      if (dato[campo] === undefined) problemas.push(`${fila.id} (fdcId ${fila.fdcId}): la fuente no da ${campo}.`);
      else if (dato[campo] < 0) problemas.push(`${fila.id} (fdcId ${fila.fdcId}): ${campo} negativo en la fuente.`);
    }
    if (dato.fibraG !== undefined && dato.fibraG < 0) {
      problemas.push(`${fila.id} (fdcId ${fila.fdcId}): fibra negativa en la fuente.`);
    }

    alimentos.push({
      id: fila.id,
      nombre: fila.nombre,
      categoria: fila.categoria,
      estado: fila.estado,
      kcal: dato.kcal,
      proteinaG: dato.proteinaG,
      grasaG: dato.grasaG,
      carbohidratosG: dato.carbohidratosG,
      ...(dato.fibraG !== undefined ? { fibraG: dato.fibraG } : {}),
      raciones: fila.raciones,
      dietas: fila.dietas,
      alergenos: fila.alergenos,
      origen: { fdcId: fila.fdcId, conjunto: dato.conjunto },
    });
    correspondencias.push(
      [
        fila.id,
        fila.nombre,
        fila.categoria,
        fila.estado,
        fila.fdcId,
        dato.conjunto,
        dato.descripcion,
        dato.nutrienteDeEnergia,
        dato.kcal,
        dato.proteinaG,
        dato.grasaG,
        dato.carbohidratosG,
        dato.fibraG ?? '',
        fila.dietas.at(-1),
        fila.alergenos.join(', '),
        fila.raciones.map((r) => `${r.nombre}=${r.gramos}`).join('; '),
        fila.nota,
      ].join('\t'),
    );
  }

  if (problemas.length > 0) {
    fallo(
      `Hay ${problemas.length} alimento(s) de la selección sin datos completos. ` +
        `Quítalos de seleccion.txt o elige otro fdcId:\n  - ${problemas.join('\n  - ')}`,
    );
  }

  const fuentes = {};
  for (const conjunto of CONJUNTOS) {
    fuentes[conjunto.clave] = { nombre: conjunto.nombre, publicacion: conjunto.publicacion };
  }

  // Un alimento por línea: el archivo pesa poco y los cambios se ven bien en Git.
  const json =
    `{"esquema":${ESQUEMA},"fuentes":${JSON.stringify(fuentes)},"alimentos":[\n` +
    alimentos.map((a) => JSON.stringify(a)).join(',\n') +
    '\n]}\n';

  const cabecera = [
    'id',
    'nombre',
    'categoria',
    'estado',
    'fdcId',
    'conjunto',
    'descripcion en USDA',
    'nutriente de energia',
    'kcal',
    'proteinaG',
    'grasaG',
    'carbohidratosG',
    'fibraG',
    'dieta mas estricta',
    'alergenos',
    'raciones',
    'nota',
  ].join('\t');
  const tsv = `${cabecera}\n${correspondencias.join('\n')}\n`;

  return { alimentos, json, tsv };
}

// ---------------------------------------------------------------------------

function huella(texto) {
  return createHash('sha256').update(texto, 'utf8').digest('hex');
}

function principal() {
  const soloComprobar = process.argv.includes('--comprobar');
  const filas = leerSeleccion();
  const usda = buscarEnUsda(new Set(filas.map((f) => f.fdcId)));
  const { alimentos, json, tsv } = componer(filas, usda);

  const porCategoria = new Map();
  for (const alimento of alimentos) {
    porCategoria.set(alimento.categoria, (porCategoria.get(alimento.categoria) ?? 0) + 1);
  }
  console.log(`Alimentos: ${alimentos.length}`);
  for (const categoria of CATEGORIAS) console.log(`  ${categoria}: ${porCategoria.get(categoria) ?? 0}`);
  const bytes = Buffer.byteLength(json, 'utf8');
  console.log(`Tamaño de alimentos.json: ${bytes} bytes`);
  if (bytes >= TAMANO_MAXIMO) fallo(`alimentos.json pesaría ${bytes} bytes; el tope es ${TAMANO_MAXIMO}.`);
  console.log(`Huella SHA-256 de alimentos.json: ${huella(json)}`);

  if (soloComprobar) {
    const enDisco = existsSync(RUTA_SALIDA) ? readFileSync(RUTA_SALIDA, 'utf8') : '';
    const tablaEnDisco = existsSync(RUTA_CORRESPONDENCIAS) ? readFileSync(RUTA_CORRESPONDENCIAS, 'utf8') : '';
    if (enDisco !== json || tablaEnDisco !== tsv) {
      fallo('Lo que hay en disco no coincide con lo que genera el guion. Ejecútalo sin --comprobar.');
    }
    console.log('Comprobado: lo que hay en disco coincide con lo que genera el guion.');
    return;
  }

  writeFileSync(RUTA_SALIDA, json, 'utf8');
  writeFileSync(RUTA_CORRESPONDENCIAS, tsv, 'utf8');
  console.log(`Escrito: ${RUTA_SALIDA}`);
  console.log(`Escrito: ${RUTA_CORRESPONDENCIAS}`);
}

principal();
