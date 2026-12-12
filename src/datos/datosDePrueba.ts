/**
 * Datos inventados para las pruebas de la capa de datos: una fila válida de cada tabla de la
 * versión 3 y una función que llena una base con todas, usando las mismas funciones que usarán
 * las pantallas. No corresponden a ninguna persona real. La app no importa este archivo.
 */
import type { Conversacion, Nota, PreguntaPendiente, RevisionGuardada } from '../ia/expertos/memoria';
import { GRUPOS } from '../motor/entreno/tipos';
import { guardarAjuste, guardarPerfil, type BaseTandem } from './bd';
import { guardarAlimentoPropio } from './dieta/alimentosPropios';
import type { AlimentoPropio, DiaDelPlanGuardado, PlanDeDieta } from './dieta/esquemas';
import { guardarPlanDeDieta } from './dieta/planDeDieta';
import { guardarChequeo } from './entreno/chequeo';
import type { AvanceDeSesion, FilaChequeo, PruebaDeNivel, SemanaDeEntrenoAGuardar, SesionHecha } from './entreno/esquemas';
import { guardarSemanaDeEntreno } from './entreno/plan';
import { guardarPruebaDeNivel } from './entreno/prueba';
import { empezarSesion } from './entreno/sesionEnCurso';
import { registrarSesion } from './entreno/sesiones';
import { crearAlmacenDeIA } from './ia/almacen';
import { PERFIL_DE_PRUEBA } from './perfilDePrueba';
import type { FilaMedidas, Pesaje, Revision } from './progreso/esquemas';
import { guardarFoto } from './progreso/fotos';
import { guardarMedidas } from './progreso/medidas';
import { registrarPesaje } from './progreso/pesajes';
import { registrarRevision } from './progreso/revisiones';
import { registrarAgua } from './registro/agua';
import { registrarCambio } from './registro/cambios';
import { registrarComida } from './registro/comidas';
import type { DiaDeSalud } from './salud/esquemas';
import { importarSalud } from './salud/salud';
import type { VidaReal } from './vidaReal/esquemas';
import { registrarVidaReal } from './vidaReal/vidaReal';

export const AHORA_DE_PRUEBA = new Date('2026-12-09T10:00:00.000Z');
/** Un miércoles. */
export const DIA_DE_PRUEBA = '2026-12-09';
export const LUNES_DE_PRUEBA = '2026-12-07';

/* --- Dieta --- */

const DIA_DEL_PLAN: DiaDelPlanGuardado = {
  objetivo: { kcal: 2330, proteinaG: 170, grasaG: 65, carbohidratosG: 266, kcalMinimo: 1500, proteinaMinimaPorComidaG: 20 },
  comidas: [
    {
      momento: 'desayuno',
      objetivo: { kcal: 580, proteinaG: 40, grasaG: 16, carbohidratosG: 66 },
      componentes: [{ alimentoId: 'apio', papel: 'verdura', contexto: 'ligero', gramos: 100 }],
    },
    {
      momento: 'comida',
      objetivo: { kcal: 930, proteinaG: 70, grasaG: 26, carbohidratosG: 106 },
      componentes: [
        { alimentoId: 'aceite-de-oliva', papel: 'grasa', contexto: 'principal', gramos: 10 },
        { alimentoId: 'apio', papel: 'verdura', contexto: 'principal', gramos: 150, opcional: true },
      ],
    },
  ],
};

export const PLAN_DE_DIETA_DE_PRUEBA: PlanDeDieta = {
  inicio: LUNES_DE_PRUEBA,
  semilla: 20261207,
  generador: 1,
  preferencias: PERFIL_DE_PRUEBA.comida,
  dias: Array.from({ length: 28 }, () => structuredClone(DIA_DEL_PLAN)),
  creado: '2026-12-07T08:00:00.000Z',
};

export const ALIMENTO_ESCANEADO: AlimentoPropio = {
  origen: 'open-food-facts',
  nombre: 'Yogur natural',
  marca: 'Marca inventada',
  codigoDeBarras: '8400000000017',
  por100g: { kcal: 61, proteinaG: 3.5, grasaG: 3.3, carbohidratosG: 4.7 },
  raciones: [{ nombre: '1 unidad', gramos: 125 }],
  alergenos: ['leche'],
  aproximado: false,
  obtenido: DIA_DE_PRUEBA,
};

export const ALIMENTO_DE_FOTO: AlimentoPropio = {
  origen: 'foto-ia',
  nombre: 'Guiso de la casa',
  por100g: { kcal: 120, proteinaG: 8, grasaG: 5, carbohidratosG: 10 },
  raciones: [],
  aproximado: true,
  obtenido: DIA_DE_PRUEBA,
};

/* --- Entrenamiento --- */

const SESION_DE_PRUEBA: SemanaDeEntrenoAGuardar['semana']['sesiones'][number] = {
  dia: 'mie',
  fecha: DIA_DE_PRUEBA,
  tipo: 'completo',
  variante: 'A',
  ejercicios: [
    {
      ejercicioId: 'press-banca-mancuernas',
      nombre: 'Press de banca con mancuernas',
      patron: 'empuje-horizontal',
      hueco: 'empuje-1',
      compuesto: true,
      series: 3,
      seriesDeAproximacion: 2,
      medida: 'repeticiones',
      minimo: 8,
      maximo: 12,
      objetivo: 10,
      rir: 2,
      descansoS: 120,
      carga: { tipo: 'kg', kg: 20, motivo: 'mantener' },
    },
    {
      ejercicioId: 'plancha',
      nombre: 'Plancha',
      patron: 'nucleo',
      hueco: 'nucleo-1',
      compuesto: false,
      series: 2,
      seriesDeAproximacion: 0,
      medida: 'segundos',
      minimo: 20,
      maximo: 45,
      objetivo: 30,
      rir: 2,
      descansoS: 60,
      carga: { tipo: 'peso-corporal' },
    },
  ],
  calentamiento: [{ ejercicioId: 'movilidad-hombros', nombre: 'Movilidad de hombros', segundos: 60 }],
  vueltaALaCalma: [],
  cardio: { modalidad: 'andar', minutos: 10, intensidad: 'moderada' },
  minutosDisponibles: 60,
  minutosEstimados: 42,
  descarga: false,
};

const ceros = Object.fromEntries(GRUPOS.map((g) => [g, 0])) as Record<(typeof GRUPOS)[number], number>;
const rangos = Object.fromEntries(GRUPOS.map((g) => [g, { min: 0, objetivo: 6, max: 20 }])) as SemanaDeEntrenoAGuardar['semana']['rangos'];

export const SEMANA_DE_ENTRENO_DE_PRUEBA: SemanaDeEntrenoAGuardar = {
  fechaLunes: LUNES_DE_PRUEBA,
  inicio: '2026-11-23',
  semilla: 20261123,
  bloques: 0,
  semanaDelBloque: 0,
  generador: 1,
  semana: {
    semilla: 20261123,
    semanaDelBloque: 0,
    descarga: false,
    fechaLunes: LUNES_DE_PRUEBA,
    sesiones: [SESION_DE_PRUEBA, { ...SESION_DE_PRUEBA, dia: 'vie', fecha: '2026-12-11', variante: 'B' }],
    volumen: { ...ceros, pecho: 3, abdomen: 2 },
    rangos,
    avisos: [
      { tipo: 'cargas-provisionales', ejercicios: 1 },
      { tipo: 'dias-seguidos', dias: ['mie', 'jue'] },
    ],
  },
};

export const PRUEBA_DE_NIVEL_DE_PRUEBA: PruebaDeNivel = {
  fecha: '2026-11-30',
  nivelDeclarado: 'intermedio',
  pesoKg: 80,
  prudente: false,
  resultados: {
    fecha: '2026-11-30',
    fuerza: [
      { ejercicioId: 'press-banca-mancuernas', kg: 22, repeticiones: 8, rir: 2 },
      { ejercicioId: 'plancha', segundos: 60 },
    ],
    resistencia: { minutos: 15 },
    movilidad: [{ id: 'tocar-pies', resultado: 'limitada' }],
  },
  valoracion: {
    fecha: '2026-11-30',
    nivel: 'intermedio',
    motivosDeNivel: [],
    referencias: [{ ejercicioId: 'press-banca-mancuernas', fecha: '2026-11-30', e1rmKg: 29.3, fuerzaRelativa: 0.37 }],
    minutosDeCardio: 15,
    zonasConMolestia: [],
    movilidadAMejorar: ['est-isquios'],
  },
  creada: '2026-11-30T18:00:00.000Z',
};

export const SESION_HECHA_DE_PRUEBA: SesionHecha = {
  fecha: '2026-12-07',
  dia: 'lun',
  tipo: 'completo',
  variante: 'A',
  descarga: false,
  empezada: '2026-12-07T18:00:00.000Z',
  terminada: '2026-12-07T18:50:00.000Z',
  completa: true,
  ejercicios: [
    {
      ejercicioId: 'press-banca-mancuernas',
      nombre: 'Press de banca con mancuernas',
      medida: 'repeticiones',
      seriesPrevistas: 3,
      minimo: 8,
      maximo: 12,
      objetivo: 10,
      rirObjetivo: 2,
      cargaPrevista: { tipo: 'kg', kg: 20, motivo: 'mantener' },
      series: [
        { kg: 20, repeticiones: 10, rir: 2 },
        { kg: 20, repeticiones: 10, rir: 2, nota: 'La última costó' },
        { kg: 20, repeticiones: 9, rir: 1 },
      ],
    },
    {
      ejercicioId: 'plancha',
      nombre: 'Plancha',
      medida: 'segundos',
      seriesPrevistas: 2,
      minimo: 20,
      maximo: 45,
      rirObjetivo: 2,
      series: [],
      saltado: true,
      molestia: { tipo: 'molestia', zona: 'lumbar' },
    },
  ],
  cardio: { modalidad: 'andar', minutos: 10 },
  valoracion: 4,
  nota: 'Bien',
  molestias: [{ tipo: 'agujetas', grupo: 'pecho' }],
};

export const SESION_EN_CURSO_DE_PRUEBA: AvanceDeSesion = {
  fecha: DIA_DE_PRUEBA,
  empezada: '2026-12-09T09:30:00.000Z',
  actualizada: '2026-12-09T09:41:00.000Z',
  sesion: SESION_DE_PRUEBA,
  semaforo: 'reducir',
  posicion: { ejercicio: 0, serie: 1 },
  fase: 'descanso',
  finDelDescanso: '2026-12-09T09:43:00.000Z',
  hechos: [{ series: [{ kg: 18, repeticiones: 10, rir: 3 }] }, { series: [] }],
};

export const CHEQUEO_DE_PRUEBA: FilaChequeo = {
  fecha: DIA_DE_PRUEBA,
  horasDeSueno: 6,
  origenDelSueno: 'manual',
  energia: 2,
  sensaciones: 3,
  molestias: [{ tipo: 'agujetas', grupo: 'cuadriceps' }],
  actualizado: '2026-12-09T08:00:00.000Z',
};

/* --- Progreso --- */

export const PESAJE_DE_PRUEBA: Pesaje = { fecha: DIA_DE_PRUEBA, hora: '07:40', pesoKg: 79.4, nota: 'En ayunas' };

export const MEDIDAS_DE_PRUEBA: FilaMedidas = { fecha: DIA_DE_PRUEBA, cm: { cintura: 84.5, cadera: 98 } };

export const REVISION_DE_PRUEBA: Revision = {
  experto: 'nuria',
  tipo: 'semanal',
  desde: '2026-11-30',
  hasta: '2026-12-06',
  fecha: '2026-12-07',
  respondida: '2026-12-07T09:00:00.000Z',
  estado: 'aceptada',
  ajusteDePlan: { fecha: '2026-12-07', pesoKg: 79.6, ritmoPctSemana: 0.5, ritmoDesde: '2026-12-07' },
  avisos: ['ritmo-por-encima-del-maximo'],
  detalle: { kcalAntes: 2330, kcalDespues: 2300, causa: null, ajustes: [{ clave: 'kcal', aceptado: true }] },
};

export const VIDA_REAL_DE_PRUEBA: VidaReal[] = [
  { tipo: 'dia-saltado', desde: '2026-12-05', hasta: '2026-12-05', creado: '2026-12-05T08:00:00.000Z' },
  { tipo: 'viaje', desde: '2026-12-20', hasta: '2026-12-27', detalle: { material: ['bandas'], minutos: 30 }, nota: 'Navidad', creado: '2026-12-09T08:00:00.000Z' },
  { tipo: 'enfermedad', desde: DIA_DE_PRUEBA, hasta: null, detalle: { gravedad: 'leve', seguimiento: [] }, creado: '2026-12-09T08:00:00.000Z' },
];

/** Una imagen mínima con la cabecera de un JPEG y `bytes` bytes en total. No es una foto de verdad: basta para las pruebas. */
export function imagenDePrueba(bytes = 64, relleno = 7): ArrayBuffer {
  const vista = new Uint8Array(bytes);
  vista.fill(relleno);
  vista.set([0xff, 0xd8, 0xff, 0xe0]);
  return vista.buffer;
}

/** Lo mismo con cabecera de PNG. */
export function imagenPngDePrueba(bytes = 32): ArrayBuffer {
  const vista = new Uint8Array(bytes);
  vista.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return vista.buffer;
}

/* --- Salud --- */

export const SALUD_DE_PRUEBA: DiaDeSalud[] = [
  { fecha: '2026-12-08', suenoHoras: 7.25, pulsoEnReposo: 58, caloriasActivas: 420, pasos: 8300, pesoKg: 79.8, entrenamientos: [] },
  {
    fecha: DIA_DE_PRUEBA,
    suenoHoras: 6,
    caloriasActivas: 510,
    entrenamientos: [{ hora: '18:05', tipo: 'Entrenamiento de fuerza', minutos: 52, kcal: 310 }],
  },
];

/* --- Memoria de los expertos (se guarda con el almacén de la IA, como lo hará la app) --- */

/** Con Nuria: una pregunta y una respuesta con todo lo que puede acompañar a un mensaje. */
export const CONVERSACION_CON_NURIA_DE_PRUEBA: Conversacion = {
  experto: 'nuria',
  mensajes: [
    { rol: 'usuario', texto: '¿Puedo cambiar la cena?', fecha: '2026-12-09T09:00:00.000Z' },
    {
      rol: 'experto',
      texto: 'Claro. Te propongo esto.',
      fecha: '2026-12-09T09:00:05.000Z',
      propuestas: [
        {
          estado: 'valida',
          resumen: 'Cena: merluza en vez de pollo.',
          accion: { tipo: 'cambiar-alimento', dia: DIA_DE_PRUEBA, comida: 'cena', de: 'pollo', a: 'merluza', motivo: 'Le apetece pescado', cantidad: 1 },
          decision: 'aceptada',
        },
        { estado: 'rechazada', explicacion: 'Saltarse la cena no encaja con el plan.' },
      ],
      avisos: ['Si tienes dolor en el pecho, llama al 112.'],
      pasarA: 'tomas',
    },
  ],
  resumen: 'Prefiere cenar ligero.',
  resumidos: 0,
};

/** Con Tomás: una respuesta preparada, sin IA. */
export const CONVERSACION_CON_TOMAS_DE_PRUEBA: Conversacion = {
  experto: 'tomas',
  mensajes: [
    { rol: 'usuario', texto: '¿Qué toca hoy?', fecha: '2026-12-09T09:10:00.000Z' },
    { rol: 'experto', texto: 'Hoy toca pierna.', fecha: '2026-12-09T09:10:00.000Z', preparada: true },
  ],
  resumen: '',
  resumidos: 0,
};

export const NOTAS_DE_PRUEBA: Nota[] = [{ texto: 'Entrena lunes, miércoles y viernes', experto: 'tomas', fecha: '2026-12-09T09:01:00.000Z' }];

export const PENDIENTES_DE_PRUEBA: PreguntaPendiente[] = [{ experto: 'nuria', texto: '¿Puedo tomar café por la tarde?', fecha: '2026-12-09T22:30:00.000Z' }];

export const REVISION_COMENTADA_DE_PRUEBA: RevisionGuardada = {
  experto: 'tomas',
  tipo: 'semanal',
  desde: '2026-11-30',
  hasta: '2026-12-06',
  resumen: 'Sesiones hechas: 3 de 4.',
  cambios: ['Sentadilla: de 60 a 62,5 kg.'],
  comentario: 'Buena semana.',
  porque: 'Has completado todas las series.',
  pregunta: '¿Lo dejo así?',
  origen: 'ia',
  fecha: '2026-12-07T08:00:00.000Z',
};
/** Su clave, como la da `claveDeRevision` en src/ia/expertos/revision.ts. */
export const CLAVE_DE_REVISION_COMENTADA_DE_PRUEBA = 'tomas:semanal:2026-11-30';

/** Ajustes de prueba: dos corrientes y un secreto (una clave de IA inventada). */
export const AJUSTE_SECRETO_DE_PRUEBA = { clave: 'secreto.ia.clave.claude', valor: 'clave-inventada-para-las-pruebas-000' } as const;

function exigir<T extends { ok: boolean }>(resultado: T, que: string): void {
  if (!resultado.ok) throw new Error(`No se pudo preparar la base de prueba (${que}): ${JSON.stringify(resultado)}`);
}

/** Lo que había en una base de la versión 1: perfil, ajustes y un borrador. */
export async function sembrarVersion1(base: BaseTandem): Promise<void> {
  await guardarPerfil(PERFIL_DE_PRUEBA, AHORA_DE_PRUEBA, base);
  await guardarAjuste('tema', 'oscuro', base);
  await guardarAjuste('agua.objetivoMl', 2000, base);
  await base.borradores.put({ id: 'cuestionario', datos: { paso: 3 }, actualizado: AHORA_DE_PRUEBA.toISOString() });
}

/** Lo que añadió la versión 2: comidas registradas, agua y un cambio del menú. */
export async function sembrarVersion2(base: BaseTandem): Promise<void> {
  exigir(
    await registrarComida(
      {
        fecha: DIA_DE_PRUEBA,
        comida: 0,
        momento: 'desayuno',
        estado: 'con-cambios',
        alimentos: [{ origen: 'base', alimentoId: 'apio', nombre: 'Apio', gramos: 120, por100g: { kcal: 14, proteinaG: 0.69, grasaG: 0.17, carbohidratosG: 2.97 } }],
        estimacion: null,
        aproximada: false,
        fuente: 'usuario',
      },
      base,
    ),
    'comida',
  );
  exigir(
    await registrarComida(
      { fecha: DIA_DE_PRUEBA, comida: 1, momento: 'comida', estado: 'fuera', alimentos: [], estimacion: { kcal: 850, proteinaG: 30 }, aproximada: true, fuente: 'usuario', nota: 'Menú del día' },
      base,
    ),
    'comida fuera',
  );
  exigir(await registrarAgua({ fecha: DIA_DE_PRUEBA, hora: '09:15', ml: 330 }, base), 'agua');
  exigir(
    await registrarCambio(
      {
        fecha: DIA_DE_PRUEBA,
        planInicio: LUNES_DE_PRUEBA,
        planSemilla: 20261207,
        comida: 0,
        momento: 'desayuno',
        cambio: { tipo: 'comida', semilla: 20261208 },
        resultado: { comidas: [{ momento: 'desayuno', componentes: [{ alimentoId: 'apio', papel: 'verdura', contexto: 'ligero', gramos: 100 }] }] },
      },
      base,
    ),
    'cambio',
  );
}

/** Una fila, o varias, en cada tabla que añade la versión 3 (con dos fotos). */
export async function sembrarVersion3(base: BaseTandem): Promise<void> {
  exigir(await guardarPlanDeDieta(PLAN_DE_DIETA_DE_PRUEBA, base), 'plan de dieta');
  exigir(await guardarAlimentoPropio(ALIMENTO_ESCANEADO, base), 'alimento escaneado');
  exigir(await guardarAlimentoPropio(ALIMENTO_DE_FOTO, base), 'alimento de foto');
  exigir(await guardarPruebaDeNivel(PRUEBA_DE_NIVEL_DE_PRUEBA, base), 'prueba de nivel');
  exigir(await guardarSemanaDeEntreno(SEMANA_DE_ENTRENO_DE_PRUEBA, AHORA_DE_PRUEBA, base), 'semana de entreno');
  exigir(await registrarSesion(SESION_HECHA_DE_PRUEBA, base), 'sesión hecha');
  exigir(await empezarSesion(SESION_EN_CURSO_DE_PRUEBA, base), 'sesión en curso');
  exigir(await guardarChequeo(CHEQUEO_DE_PRUEBA, base), 'chequeo');
  exigir(await registrarPesaje(PESAJE_DE_PRUEBA, base), 'pesaje');
  exigir(await guardarMedidas(MEDIDAS_DE_PRUEBA, base), 'medidas');
  exigir(await registrarRevision(REVISION_DE_PRUEBA, base), 'revisión');
  exigir(await guardarFoto({ fecha: DIA_DE_PRUEBA, vista: 'frente', ancho: 1200, alto: 1600, imagen: imagenDePrueba(5000, 1), miniatura: imagenDePrueba(200, 2) }, AHORA_DE_PRUEBA, base), 'foto');
  exigir(await guardarFoto({ fecha: DIA_DE_PRUEBA, vista: 'perfil', ancho: 600, alto: 800, imagen: imagenPngDePrueba(300), nota: 'De lado' }, AHORA_DE_PRUEBA, base), 'foto 2');
  for (const v of VIDA_REAL_DE_PRUEBA) exigir(await registrarVidaReal(v, base), `vida real: ${v.tipo}`);
  exigir(await importarSalud(SALUD_DE_PRUEBA, AHORA_DE_PRUEBA, base), 'salud');
  const almacen = crearAlmacenDeIA(base);
  await almacen.guardarConversacion(CONVERSACION_CON_NURIA_DE_PRUEBA);
  await almacen.guardarConversacion(CONVERSACION_CON_TOMAS_DE_PRUEBA);
  await almacen.guardarNotas(NOTAS_DE_PRUEBA);
  await almacen.guardarPendientes(PENDIENTES_DE_PRUEBA);
  await almacen.guardarRevision(CLAVE_DE_REVISION_COMENTADA_DE_PRUEBA, REVISION_COMENTADA_DE_PRUEBA);
  await guardarAjuste(AJUSTE_SECRETO_DE_PRUEBA.clave, AJUSTE_SECRETO_DE_PRUEBA.valor, base);
}

/** Una base con datos en todas las tablas. */
export async function llenarBase(base: BaseTandem): Promise<void> {
  await sembrarVersion1(base);
  await sembrarVersion2(base);
  await sembrarVersion3(base);
}

/** Todo el contenido de la base, tabla a tabla, para comparar un antes y un después. */
export async function contenidoDe(base: BaseTandem): Promise<Record<string, unknown[]>> {
  const contenido: Record<string, unknown[]> = {};
  for (const tabla of base.tables) contenido[tabla.name] = await tabla.toArray();
  return contenido;
}
