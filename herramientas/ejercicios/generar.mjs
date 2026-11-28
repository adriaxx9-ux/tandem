/**
 * Genera la base de ejercicios incluida en la app.
 *
 * Lee la copia local de free-exercise-db (`datos-crudos/free-exercise-db/`), la selección
 * (`seleccion.txt`) y las traducciones (`instrucciones/*.txt`) y escribe:
 *
 *   - `src/datos/ejercicios/ejercicios.json`: la base que carga la app.
 *   - `herramientas/ejercicios/revision.tsv`: tabla de revisión, con el texto original de cada
 *     instrucción junto a su traducción y los datos copiados de la fuente.
 *
 * De la fuente se copian (traducidos con una tabla fija) los grupos musculares y el nivel,
 * salvo las correcciones de `correcciones.txt` (pedidas por el revisor científico, con motivo).
 * Nombre, patrón, familia, material, tipo y alternativas son clasificación de este proyecto.
 * Las instrucciones son traducción fiel salvo las marcadas en `instrucciones/*.txt` con
 * "@ <id> | texto propio: <motivo>", que se han reescrito; la marca pasa a la nota de revision.tsv.
 * Las imágenes NO se copian: su licencia no es clara (ver docs/datos-ejercicios.md). Solo se
 * anota su ruta en la fuente y se mide cuánto ocuparían.
 *
 * Uso (desde la carpeta del proyecto):
 *
 *   node herramientas/ejercicios/generar.mjs             genera los dos archivos
 *   node herramientas/ejercicios/generar.mjs --comprobar no escribe; falla si lo generado
 *                                                        no coincide con lo que hay en disco
 *
 * Sin dependencias: solo módulos nativos de Node.
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = join(AQUI, '..', '..');

const RUTA_FUENTE = join(RAIZ, 'datos-crudos', 'free-exercise-db');
const RUTA_FICHAS = join(RUTA_FUENTE, 'dist', 'exercises.json');
const RUTA_IMAGENES = join(RUTA_FUENTE, 'exercises');
const RUTA_SELECCION = join(AQUI, 'seleccion.txt');
const RUTA_INSTRUCCIONES = join(AQUI, 'instrucciones');
const RUTA_CORRECCIONES = join(AQUI, 'correcciones.txt');
const RUTA_REVISION = join(AQUI, 'revision.tsv');
const RUTA_SALIDA = join(RAIZ, 'src', 'datos', 'ejercicios', 'ejercicios.json');

/** Versión de la copia descargada (último commit del repositorio de origen). */
const FUENTE = {
  nombre: 'free-exercise-db',
  url: 'https://github.com/yuhonas/free-exercise-db',
  licencia: 'Unlicense (dominio público) para las fichas; imágenes no incluidas',
  version: 'f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5 (2026-09-27)',
};

/** Versión de la estructura del archivo generado. Sube si cambian los campos. */
const ESQUEMA = 1;

/** Tope de peso del archivo generado, para no engordar la app. */
const TAMANO_MAXIMO = 300_000;

/** Número máximo de alternativas por ejercicio. */
const MAX_ALTERNATIVAS = 5;

/** Longitud máxima de un paso de las instrucciones ("pasos cortos"). */
const MAX_PASO = 320;

// Estas listas deben coincidir con las de `src/datos/ejercicios/tipos.ts`.
// La prueba `ejercicios.test.ts` valida el archivo generado contra el esquema de la app.

/** Grupos musculares de la fuente y su identificador en la app (traducción 1 a 1). */
const MUSCULOS = {
  abdominals: 'abdominales',
  abductors: 'abductores',
  adductors: 'aductores',
  biceps: 'biceps',
  calves: 'gemelos',
  chest: 'pectoral',
  forearms: 'antebrazos',
  glutes: 'gluteos',
  hamstrings: 'isquiotibiales',
  lats: 'dorsales',
  'lower back': 'lumbares',
  'middle back': 'espalda-media',
  neck: 'cuello',
  quadriceps: 'cuadriceps',
  shoulders: 'hombros',
  traps: 'trapecios',
  triceps: 'triceps',
};
/** Orden en que se guardan los músculos: el de `MUSCULOS` en tipos.ts (de arriba abajo). */
const ORDEN_MUSCULOS = [
  'pectoral',
  'hombros',
  'triceps',
  'biceps',
  'antebrazos',
  'dorsales',
  'espalda-media',
  'trapecios',
  'lumbares',
  'abdominales',
  'gluteos',
  'cuadriceps',
  'isquiotibiales',
  'aductores',
  'abductores',
  'gemelos',
  'cuello',
];
if (ORDEN_MUSCULOS.length !== Object.keys(MUSCULOS).length || ORDEN_MUSCULOS.some((m) => !Object.values(MUSCULOS).includes(m))) {
  fallo('ORDEN_MUSCULOS y MUSCULOS no coinciden.');
}

const NIVELES = { beginner: 'principiante', intermediate: 'intermedio', expert: 'avanzado' };
const ORDEN_NIVELES = Object.values(NIVELES);

/** Tipo según la categoría de la fuente, salvo que la selección diga otra cosa. */
const TIPO_POR_CATEGORIA = {
  strength: 'fuerza',
  powerlifting: 'fuerza',
  strongman: 'fuerza',
  'olympic weightlifting': 'fuerza',
  plyometrics: 'pliometria',
  cardio: 'cardio',
  stretching: 'estiramiento',
};
const TIPOS = ['fuerza', 'pliometria', 'cardio', 'movilidad', 'estiramiento'];

const PATRONES = [
  'empuje-horizontal',
  'empuje-vertical',
  'traccion-horizontal',
  'traccion-vertical',
  'dominante-rodilla',
  'dominante-cadera',
  'nucleo',
  'acarreo',
  'aislamiento',
  'cardio',
  'movilidad',
];

const MATERIALES = [
  'peso-corporal',
  'mancuernas',
  'barra',
  'barra-z',
  'discos',
  'kettlebell',
  'maquina',
  'multipower',
  'polea',
  'bandas',
  'fitball',
  'rodillo',
  'rueda-abdominal',
  'comba',
  'banco',
  'banco-inclinable',
  'banco-scott',
  'banco-lumbares',
  'rack',
  'barra-dominadas',
  'paralelas',
  'cajon',
  'palo',
  'correa',
];

function fallo(mensaje) {
  console.error(`\nERROR: ${mensaje}\n`);
  process.exit(1);
}

const repetidos = (valores) => [...new Set(valores.filter((v, i) => valores.indexOf(v) !== i))];

// ---------------------------------------------------------------------------
// Lectura de la selección
// ---------------------------------------------------------------------------

function leerSeleccion() {
  const filas = [];
  readFileSync(RUTA_SELECCION, 'utf8')
    .split(/\r?\n/)
    .forEach((linea, indice) => {
      const donde = `seleccion.txt, línea ${indice + 1}`;
      const texto = linea.trim();
      if (texto === '' || texto.startsWith('#')) return;
      const campos = texto.split('|').map((t) => t.trim());
      if (campos.length !== 8) fallo(`${donde}: se esperan 8 columnas y hay ${campos.length}.`);
      const [origen, id, nombre, patron, familia, materialTexto, tipo, nota] = campos;

      if (!/^[0-9A-Za-z_-]+$/.test(origen)) fallo(`${donde}: origen no válido "${origen}".`);
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id) || id.length > 60) fallo(`${donde}: id no válido "${id}".`);
      if (nombre === '' || nombre.length > 90) fallo(`${donde}: nombre vacío o demasiado largo.`);
      if (!PATRONES.includes(patron)) fallo(`${donde}: patrón desconocido "${patron}".`);
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(familia)) fallo(`${donde}: familia no válida "${familia}".`);
      const material = materialTexto.split(',').map((t) => t.trim());
      for (const m of material) {
        if (!MATERIALES.includes(m)) fallo(`${donde}: material desconocido "${m}".`);
      }
      if (repetidos(material).length > 0) fallo(`${donde}: material repetido.`);
      if (material.includes('peso-corporal') && material[0] !== 'peso-corporal') {
        fallo(`${donde}: "peso-corporal", si aparece, va el primero.`);
      }
      if (tipo !== '-' && !TIPOS.includes(tipo)) fallo(`${donde}: tipo desconocido "${tipo}".`);

      filas.push({ origen, id, nombre, patron, familia, material, tipo, nota });
    });

  const ids = repetidos(filas.map((f) => f.id));
  if (ids.length > 0) fallo(`ids repetidos en la selección: ${ids.join(', ')}`);
  const origenes = repetidos(filas.map((f) => f.origen));
  if (origenes.length > 0) fallo(`ejercicios de la fuente usados dos veces: ${origenes.join(', ')}`);
  const nombres = repetidos(filas.map((f) => f.nombre.toLowerCase()));
  if (nombres.length > 0) fallo(`nombres repetidos en la selección: ${nombres.join(', ')}`);
  return filas;
}

// ---------------------------------------------------------------------------
// Lectura de las traducciones
// ---------------------------------------------------------------------------

/** Correcciones de nivel y músculos: Map de id a lista de { campo, valor, motivo }. */
function leerCorrecciones() {
  const correcciones = new Map();
  if (!existsSync(RUTA_CORRECCIONES)) return correcciones;
  readFileSync(RUTA_CORRECCIONES, 'utf8')
    .split(/\r?\n/)
    .forEach((linea, indice) => {
      const donde = `correcciones.txt, línea ${indice + 1}`;
      const texto = linea.trim();
      if (texto === '' || texto.startsWith('#')) return;
      const campos = texto.split('|').map((t) => t.trim());
      if (campos.length !== 4) fallo(`${donde}: se esperan 4 columnas y hay ${campos.length}.`);
      const [id, campo, valorTexto, motivo] = campos;
      if (motivo === '') fallo(`${donde}: falta el motivo.`);
      let valor;
      if (campo === 'nivel') {
        if (!ORDEN_NIVELES.includes(valorTexto)) fallo(`${donde}: nivel desconocido "${valorTexto}".`);
        valor = valorTexto;
      } else if (campo === 'principales' || campo === 'secundarios') {
        valor = valorTexto === '-' ? [] : valorTexto.split(',').map((t) => t.trim());
        for (const m of valor) if (!ORDEN_MUSCULOS.includes(m)) fallo(`${donde}: músculo desconocido "${m}".`);
        if (campo === 'principales' && valor.length === 0) fallo(`${donde}: hace falta al menos un músculo principal.`);
      } else {
        fallo(`${donde}: campo desconocido "${campo}".`);
      }
      const lista = correcciones.get(id) ?? [];
      lista.push({ campo, valor, motivo });
      correcciones.set(id, lista);
    });
  return correcciones;
}

function leerInstrucciones() {
  if (!existsSync(RUTA_INSTRUCCIONES)) fallo(`No encuentro la carpeta ${RUTA_INSTRUCCIONES}.`);
  const traducciones = new Map();
  const propios = new Map();
  const archivos = readdirSync(RUTA_INSTRUCCIONES)
    .filter((nombre) => nombre.endsWith('.txt'))
    .sort();
  for (const archivo of archivos) {
    let actual = null;
    readFileSync(join(RUTA_INSTRUCCIONES, archivo), 'utf8')
      .split(/\r?\n/)
      .forEach((linea, indice) => {
        const donde = `instrucciones/${archivo}, línea ${indice + 1}`;
        const texto = linea.trim();
        if (texto === '' || texto.startsWith('#')) return;
        if (texto.startsWith('@')) {
          const [cabeza, ...marca] = texto.slice(1).split('|');
          const origen = cabeza.trim();
          if (traducciones.has(origen)) fallo(`${donde}: "${origen}" ya está traducido en otro sitio.`);
          if (marca.length > 0) {
            const nota = marca.join('|').trim();
            if (!nota.startsWith('texto propio:') || nota.length <= 'texto propio:'.length) {
              fallo(`${donde}: tras "|" solo se admite "texto propio: <motivo>".`);
            }
            propios.set(origen, nota);
          }
          actual = [];
          traducciones.set(origen, actual);
          return;
        }
        if (actual === null) fallo(`${donde}: paso antes del primer "@".`);
        if (texto.length > MAX_PASO) fallo(`${donde}: paso de ${texto.length} caracteres; el tope es ${MAX_PASO}.`);
        if (!/[.:!?)]$/.test(texto)) fallo(`${donde}: el paso no termina en punto.`);
        actual.push(texto);
      });
  }
  return { traducciones, propios };
}

// ---------------------------------------------------------------------------
// Imágenes de la fuente: solo se miden, no se copian
// ---------------------------------------------------------------------------

function medirImagenes(rutas) {
  let bytes = 0;
  const faltan = [];
  for (const ruta of rutas) {
    const completa = join(RUTA_IMAGENES, ruta);
    if (existsSync(completa)) bytes += statSync(completa).size;
    else faltan.push(ruta);
  }
  return { bytes, faltan };
}

// ---------------------------------------------------------------------------
// Alternativas
// ---------------------------------------------------------------------------

/**
 * Alternativas de un ejercicio: otros de su misma familia que se hacen con otro material
 * principal o que son de menor nivel. Se prefiere variedad de material: primero uno por cada
 * material distinto (empezando por el peso corporal), de menor a mayor nivel; después, si
 * queda hueco, el resto.
 */
function calcularAlternativas(ejercicio, todos) {
  const nivel = ORDEN_NIVELES.indexOf(ejercicio.nivel);
  const candidatos = todos
    .filter(
      (otro) =>
        otro.id !== ejercicio.id &&
        otro.familia === ejercicio.familia &&
        (otro.material[0] !== ejercicio.material[0] || ORDEN_NIVELES.indexOf(otro.nivel) < nivel),
    )
    .map((otro, orden) => ({ otro, orden }))
    .sort(
      (a, b) =>
        // Primero la versión sin material, que se puede hacer en cualquier sitio.
        Number(b.otro.material[0] === 'peso-corporal') - Number(a.otro.material[0] === 'peso-corporal') ||
        ORDEN_NIVELES.indexOf(a.otro.nivel) - ORDEN_NIVELES.indexOf(b.otro.nivel) ||
        a.orden - b.orden,
    )
    .map(({ otro }) => otro);

  const elegidos = [];
  const materiales = new Set([ejercicio.material[0]]);
  for (const otro of candidatos) {
    if (elegidos.length < MAX_ALTERNATIVAS && !materiales.has(otro.material[0])) {
      elegidos.push(otro);
      materiales.add(otro.material[0]);
    }
  }
  for (const otro of candidatos) {
    if (elegidos.length < MAX_ALTERNATIVAS && !elegidos.includes(otro)) elegidos.push(otro);
  }
  return elegidos.map((otro) => otro.id);
}

// ---------------------------------------------------------------------------
// Composición del resultado
// ---------------------------------------------------------------------------

function componer(filas, fichas, { traducciones, propios }, correcciones) {
  const problemas = [];
  for (const id of correcciones.keys()) {
    if (!filas.some((f) => f.id === id)) problemas.push(`correcciones.txt: "${id}" no está en la selección.`);
  }
  const porOrigen = new Map(fichas.map((ficha) => [ficha.id, ficha]));
  const ejercicios = [];
  const revision = [];
  const imagenes = [];

  for (const fila of filas) {
    const ficha = porOrigen.get(fila.origen);
    if (ficha === undefined) {
      problemas.push(`${fila.id}: "${fila.origen}" no está en la fuente.`);
      continue;
    }
    const instruccionesFuente = (ficha.instructions ?? []).filter((t) => t.trim() !== '');
    if (instruccionesFuente.length === 0) problemas.push(`${fila.id}: la fuente no trae instrucciones.`);
    const pasos = traducciones.get(fila.origen);
    if (pasos === undefined || pasos.length === 0) problemas.push(`${fila.id}: falta la traducción de "${fila.origen}".`);

    const traducir = (lista, campo) =>
      lista.map((musculo) => {
        const traducido = MUSCULOS[musculo];
        if (traducido === undefined) problemas.push(`${fila.id}: músculo desconocido en ${campo}: "${musculo}".`);
        return traducido;
      });
    const propias = correcciones.get(fila.id) ?? [];
    const corregido = (campo) => propias.find((c) => c.campo === campo)?.valor;
    const principales = corregido('principales') ?? traducir(ficha.primaryMuscles ?? [], 'primaryMuscles');
    // Un músculo que la fuente da como principal no se repite como secundario.
    const secundarios = (corregido('secundarios') ?? traducir(ficha.secondaryMuscles ?? [], 'secondaryMuscles')).filter(
      (m) => !principales.includes(m),
    );
    if (principales.length === 0) problemas.push(`${fila.id}: la fuente no da músculo principal.`);
    const nivel = corregido('nivel') ?? NIVELES[ficha.level];
    if (nivel === undefined) problemas.push(`${fila.id}: nivel desconocido "${ficha.level}".`);
    const tipo = fila.tipo === '-' ? TIPO_POR_CATEGORIA[ficha.category] : fila.tipo;
    if (tipo === undefined) problemas.push(`${fila.id}: categoría desconocida "${ficha.category}".`);
    const rutasImagenes = ficha.images ?? [];
    imagenes.push(...rutasImagenes);

    ejercicios.push({
      id: fila.id,
      nombre: fila.nombre,
      musculosPrincipales: ORDEN_MUSCULOS.filter((m) => principales.includes(m)),
      musculosSecundarios: ORDEN_MUSCULOS.filter((m) => secundarios.includes(m)),
      material: fila.material,
      nivel,
      tipo,
      patron: fila.patron,
      familia: fila.familia,
      instrucciones: pasos ?? [],
      alternativas: [],
      origen: {
        id: ficha.id,
        nombre: ficha.name,
        material: ficha.equipment ?? null,
        categoria: ficha.category,
        imagenes: rutasImagenes,
      },
    });
    const notas = [
      fila.nota,
      ...propias.map((c) => `CORREGIDO ${c.campo}: ${c.motivo}`),
      ...(propios.has(fila.origen) ? [propios.get(fila.origen).replace('texto propio:', 'TEXTO PROPIO:')] : []),
    ].filter((n) => n !== '');
    revision.push({ fila, ficha, instruccionesFuente, pasos: pasos ?? [], nota: notas.join(' · ') });
  }

  const sobrantes = [...traducciones.keys()].filter((origen) => !filas.some((f) => f.origen === origen));
  if (sobrantes.length > 0) problemas.push(`traducciones de ejercicios que no están en la selección: ${sobrantes.join(', ')}`);

  if (problemas.length > 0) {
    fallo(`Hay ${problemas.length} problema(s):\n  - ${problemas.join('\n  - ')}`);
  }

  for (const ejercicio of ejercicios) ejercicio.alternativas = calcularAlternativas(ejercicio, ejercicios);

  // Un ejercicio por línea: el archivo pesa poco y los cambios se ven bien en Git.
  const json =
    `{"esquema":${ESQUEMA},"fuente":${JSON.stringify(FUENTE)},"ejercicios":[\n` +
    ejercicios.map((e) => JSON.stringify(e)).join(',\n') +
    '\n]}\n';

  const limpio = (texto) => String(texto).replace(/[\t\r\n]+/g, ' ');
  const cabecera = [
    'id',
    'nombre',
    'origen',
    'nombre en la fuente',
    'material en la fuente',
    'categoria en la fuente',
    'nivel',
    'musculos principales',
    'musculos secundarios',
    'material',
    'tipo',
    'patron',
    'familia',
    'alternativas',
    'instrucciones en la fuente',
    'instrucciones traducidas',
    'nota',
  ].join('\t');
  const filasTsv = revision.map(({ fila, ficha, instruccionesFuente, pasos, nota }) => {
    const ejercicio = ejercicios.find((e) => e.id === fila.id);
    return [
      fila.id,
      fila.nombre,
      ficha.id,
      ficha.name,
      ficha.equipment ?? '',
      ficha.category,
      ejercicio.nivel,
      ejercicio.musculosPrincipales.join(', '),
      ejercicio.musculosSecundarios.join(', '),
      fila.material.join(', '),
      ejercicio.tipo,
      fila.patron,
      fila.familia,
      ejercicio.alternativas.join(', '),
      instruccionesFuente.map((t, i) => `${i + 1}) ${t}`).join(' '),
      pasos.map((t, i) => `${i + 1}) ${t}`).join(' '),
      nota,
    ]
      .map(limpio)
      .join('\t');
  });
  const tsv = `${cabecera}\n${filasTsv.join('\n')}\n`;

  return { ejercicios, json, tsv, imagenes };
}

// ---------------------------------------------------------------------------

function huella(texto) {
  return createHash('sha256').update(texto, 'utf8').digest('hex');
}

function principal() {
  const soloComprobar = process.argv.includes('--comprobar');
  if (!existsSync(RUTA_FICHAS)) {
    fallo(`No encuentro ${RUTA_FICHAS}.\nHace falta la copia de free-exercise-db (ver docs/datos-ejercicios.md).`);
  }
  const fichas = JSON.parse(readFileSync(RUTA_FICHAS, 'utf8'));
  const filas = leerSeleccion();
  const instrucciones = leerInstrucciones();
  const correcciones = leerCorrecciones();
  const { ejercicios, json, tsv, imagenes } = componer(filas, fichas, instrucciones, correcciones);

  console.log(`Ejercicios: ${ejercicios.length} (de ${fichas.length} en la fuente)`);
  const contar = (clave) => {
    const cuenta = new Map();
    for (const e of ejercicios) {
      for (const valor of [].concat(clave(e))) cuenta.set(valor, (cuenta.get(valor) ?? 0) + 1);
    }
    return [...cuenta.entries()].map(([k, v]) => `${k} ${v}`).join(', ');
  };
  console.log(`  Por músculo principal: ${contar((e) => e.musculosPrincipales)}`);
  console.log(`  Por material principal: ${contar((e) => e.material[0])}`);
  console.log(`  Por nivel: ${contar((e) => e.nivel)}`);
  console.log(`  Por tipo: ${contar((e) => e.tipo)}`);
  console.log(`  Sin alternativas: ${ejercicios.filter((e) => e.alternativas.length === 0).length}`);

  const { bytes: bytesImagenes, faltan } = medirImagenes(imagenes);
  console.log(
    `Imágenes de la selección en la fuente (no se copian): ${imagenes.length} archivos, ${bytesImagenes} bytes` +
      (faltan.length > 0 ? `; faltan ${faltan.length}` : ''),
  );

  const bytes = Buffer.byteLength(json, 'utf8');
  console.log(`Tamaño de ejercicios.json: ${bytes} bytes`);
  if (bytes >= TAMANO_MAXIMO) fallo(`ejercicios.json pesaría ${bytes} bytes; el tope es ${TAMANO_MAXIMO}.`);
  console.log(`Huella SHA-256 de ejercicios.json: ${huella(json)}`);

  if (soloComprobar) {
    const enDisco = existsSync(RUTA_SALIDA) ? readFileSync(RUTA_SALIDA, 'utf8') : '';
    const tablaEnDisco = existsSync(RUTA_REVISION) ? readFileSync(RUTA_REVISION, 'utf8') : '';
    if (enDisco !== json || tablaEnDisco !== tsv) {
      fallo('Lo que hay en disco no coincide con lo que genera el guion. Ejecútalo sin --comprobar.');
    }
    console.log('Comprobado: lo que hay en disco coincide con lo que genera el guion.');
    return;
  }

  writeFileSync(RUTA_SALIDA, json, 'utf8');
  writeFileSync(RUTA_REVISION, tsv, 'utf8');
  console.log(`Escrito: ${RUTA_SALIDA}`);
  console.log(`Escrito: ${RUTA_REVISION}`);
}

principal();
