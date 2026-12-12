/**
 * Textos de las pantallas de Dieta. Escritos por el frontend con la voz de
 * 04-voz-y-expertos.md: PENDIENTES de que los revise el redactor (y los que hablan de salud,
 * el revisor científico). Van juntos aquí para que se puedan revisar de una vez.
 * Los marcados T1 a T5 y D1/D3 responden a docs/referencias.md, apartado 17; D10 y R8, al
 * apartado 20; S4, al apartado 19.
 */
import type { Dieta } from '../../datos/alimentos/tipos';
import {
  MAXIMO_DE_PLATOS_DE_HUEVO_EN_7_DIAS,
  PLATOS_DE_HUEVO_RECOMENDADOS_EN_7_DIAS,
  type AlimentosQuitados,
  type AvisoDeReajuste,
  type Momento,
  type MotivoSinDieta,
  type Papel,
} from '../../motor/dieta';
import type { MotivoSinPlan } from '../../motor/plan';
import type { Culpable, Hueco } from './dietaDePerfil';

export const NOMBRE_DEL_MOMENTO: Record<Momento, string> = {
  desayuno: 'Desayuno',
  'media-manana': 'Media mañana',
  comida: 'Comida',
  merienda: 'Merienda',
  cena: 'Cena',
  'antes-de-dormir': 'Antes de dormir',
};

/** Con artículo, para usarlo en una frase: «la merienda se queda sin…». */
const MOMENTO_EN_FRASE: Record<Momento, string> = {
  desayuno: 'el desayuno',
  'media-manana': 'el tentempié de media mañana',
  comida: 'la comida',
  merienda: 'la merienda',
  cena: 'la cena',
  'antes-de-dormir': 'lo de antes de dormir',
};

const PAPEL_EN_FRASE: Record<Papel, string> = {
  proteina: 'proteína (carne, pescado, huevo, legumbre o tofu)',
  hidrato: 'carbohidratos (pan, cereales o patata)',
  verdura: 'verdura',
  fruta: 'fruta',
  grasa: 'grasa (aceite, aguacate o frutos secos)',
  lacteo: 'lácteo o bebida vegetal',
  otro: 'otros alimentos',
};

const NOMBRE_DE_LA_DIETA: Readonly<Record<string, string>> & Record<Dieta, string> = {
  omnivora: 'omnívora',
  pescetariana: 'pescetariana',
  vegetariana: 'vegetariana',
  vegana: 'vegana',
};

export const TEXTOS = {
  revisionTitulo: 'Pendiente de revisión científica',
  revisionTexto:
    'Vista de desarrollo. Los menús salen de un motor que aún no ha aprobado el revisor científico. Esta pantalla no está en la versión publicada.',
  cargando: 'Preparando tu dieta…',
  errorTitulo: 'Algo ha fallado',
  errorTexto: 'No se ha perdido nada. Inténtalo de nuevo.',
  calorias: 'Calorías del plan',
  semanaAnterior: 'Semana anterior',
  semanaSiguiente: 'Semana siguiente',
  diasDeLaSemana: 'Días de la semana',
  cambiarComida: 'Cambiar comida',
  cambiarAlimento: 'Cambiar alimento',
  cambiada: 'Cambiada',
  compraTitulo: 'Lista de la compra',
  compraNota:
    'Los gramos son de la parte que se come, en crudo, en seco o escurrido. Compra algo más por la piel, los huesos o lo que se tira al limpiar.',
  compraVacia: 'La lista está vacía',
  compraVaciaTexto: 'Se rellena sola cuando haya plan para la semana.',
  alternativasVacias: 'No hay otro alimento que encaje aquí sin descuadrar la comida.',
  verMas: 'Ver más opciones',
  avisoAlimento: 'Alimento cambiado',
  avisoComida: 'Comida cambiada. Lista de la compra actualizada',
  avisoSinOtraComida: 'No hay otra comida que cuadre con tus cifras',
  avisoSinCambio: 'Ese cambio descuadra el día. No se ha aplicado',
  fuente:
    'Datos de alimentos: U.S. Department of Agriculture, Agricultural Research Service. FoodData Central, 2019. fdc.nal.usda.gov.',
  repetirCuestionario: 'Repetir cuestionario',
  reintentar: 'Reintentar',
  // T1: gramos en crudo o en seco; lo de origen animal y la legumbre, siempre cocinado.
  notaGramos:
    'Los gramos son en crudo o en seco, salvo lo que ya se compra cocido. La carne, el pescado, el huevo y la legumbre se comen siempre cocinados.',
  // T5: coste y tiempo son una clasificación propia.
  notaCosteYTiempo:
    'El presupuesto y el tiempo de cocina se tienen en cuenta con una clasificación aproximada de la app, no con precios ni tiempos medidos.',
  // T3: dieta vegana y bebidas vegetales.
  notaVegana:
    'Con alimentación vegana necesitas vitamina B12 de un suplemento o de alimentos enriquecidos. Tu médico o dietista-nutricionista te indicará cuál.',
  notaBebidaVegetal:
    'Las bebidas vegetales no equivalen a la leche en proteína ni en calcio. Mejor si están enriquecidas con calcio.',
  // D3 y T2: lo que quitan las alergias.
  alergiasTitulo: 'Lo que quitan tus alergias',
  alergiasEtiqueta: 'Etiqueta y trazas',
  alergiasNota: 'Esto no sustituye a leer la etiqueta. La app no tiene en cuenta las trazas.',
  alergiaCacahuete:
    'La alergia al cacahuete no quita los frutos secos, que son otro alérgeno. Pregunta a tu alergólogo si debes evitarlos y, si es así, añádelos a tus alergias.',
  // D1: alergias sin reconocer.
  corregirAlergias: 'Corregir alergias',
  notaConfirmacion: 'La confirmación dura hasta que cierres la app.',
  avisoCambioNoValido: 'Ese cambio no pasa las comprobaciones. No se ha aplicado',
} as const;

/*
 * --- NUEVO (registro del día, agua, escáner y plan guardado) ---
 * Todo lo de este bloque es nuevo y está PENDIENTE del redactor. Los marcados «SALUD» hablan
 * de alergias o de cuánto comer: PENDIENTES también del revisor científico. Interfaz
 * impersonal; las notas de Nuria, en primera persona y con tuteo (04-voz-y-expertos.md).
 */
export const TEXTOS_DEL_REGISTRO = {
  // Resumen del día
  quedanHoy: 'Quedan hoy',
  quedaron: 'Quedaron',
  porEncima: 'Por encima',
  comido: 'Comido',
  aproximado: 'Aproximado',
  // Tarjeta de comida
  pendiente: 'Pendiente',
  hecha: 'Hecha',
  conCambios: 'Con cambios',
  fueraDelPlan: 'Fuera del plan',
  saltada: 'Saltada',
  reajustada: 'Reajustada',
  editar: 'Editar',
  // Botón fijo y hoja de registro
  registrarComida: 'Registrar comida',
  queComida: '¿Qué comida es?',
  fueraDeLasComidas: 'Fuera de las comidas',
  comoEnElPlan: 'Como en el plan',
  partirDelPlan: 'Partir del plan',
  laHeSaltado: 'La he saltado',
  buscarAlimento: 'Buscar alimento',
  escanearCodigo: 'Escanear código',
  fotoDelPlato: 'Foto del plato',
  buscarRotulo: 'Alimento',
  buscarAyuda: 'Escribe su nombre. Salen primero los que ya escaneaste.',
  sinResultados: 'No encuentro ese alimento. Prueba con otra palabra o escanea el envase.',
  escaneado: 'Escaneado',
  gramos: 'Gramos',
  gramosAyuda: 'De la parte que se come',
  anadir: 'Añadir',
  estaComida: 'Esta comida',
  bandejaVacia: 'Aún no has añadido nada.',
  quitar: 'Quitar',
  guardarComida: 'Guardar comida',
  borrarRegistro: 'Borrar registro',
  confirmarBorrado: '¿Borrar este registro? No se puede deshacer.',
  borrar: 'Borrar',
  cancelar: 'Cancelar',
  yaRegistrada: 'Ya está registrada. Puedes corregirla o borrarla.',
  extrasTitulo: 'Fuera de las comidas',
  diaFuturo: 'Lo que comas este día se podrá registrar cuando llegue.',
  vacioTitulo: 'Hoy no has registrado nada',
  vacioTexto: 'Marca una comida del plan o añade lo que hayas tomado.',
  // Errores de cantidad
  errorGramos: {
    vacia: 'Escribe los gramos. Por ejemplo, 150.',
    'no-es-cifra': 'Solo cifras, con coma para los decimales.',
    'fuera-de-rango': 'Tiene que ser más de 0 y hasta 3000 g. Repásalo.',
  },
  // Avisos breves (hasta 50 caracteres, sin punto final)
  avisoRegistrada: 'Comida registrada',
  avisoBorrada: 'Registro borrado',
  avisoAgua: 'Agua añadida',
  avisoNoGuardado: 'No se ha podido guardar. Prueba otra vez',
  avisoCambioNoGuardado: 'El cambio no se ha guardado. Prueba otra vez',
  // Agua
  aguaTitulo: 'Agua',
  aguaVaso: '+1 vaso · 250 ml',
  aguaOtra: 'Otra cantidad',
  aguaRotulo: 'Mililitros',
  aguaAyuda: 'Un vaso son unos 250 ml; una botella pequeña, 500 ml',
  aguaAnadir: 'Añadir agua',
  aguaErrores: {
    vacia: 'Escribe los mililitros. Por ejemplo, 330.',
    'no-es-cifra': 'Solo cifras enteras, sin decimales.',
    'fuera-de-rango': 'Tiene que ser de 1 a 3000 ml. Repásalo.',
  },
  aguaConEntreno: 'Día de entreno: el objetivo sube',
  // Escáner (lo demás, en TEXTOS_DE_ESCANER de src/escaner)
  escanerTitulo: 'Escanear código',
  leerOtro: 'Leer otro código',
  anadirAMano: 'Añadir a mano',
  datosDelEnvase: 'Datos del envase, por 100 g',
  nombreDelProducto: 'Nombre',
  kcalPor100: 'Calorías (kcal)',
  proteinaPor100: 'Proteína (g)',
  grasaPor100: 'Grasa (g)',
  carbohidratosPor100: 'Carbohidratos (g)',
  errorEtiqueta: {
    vacio: 'Falta este dato. Cópialo del envase.',
    'no-es-cifra': 'Solo cifras, con coma para los decimales.',
    'fuera-de-rango': 'Esa cifra no puede ser por 100 g. Repásala.',
    'macros-de-mas': 'Proteína, grasa y carbohidratos suman más de 100 g. Repásalos.',
  },
  guardarProducto: 'Guardar producto',
  productoNoGuardado: 'No se ha podido guardar el producto. Prueba otra vez.',
  // Foto del plato
  fotoAproximada: 'Lo que sale de la foto es aproximado: revisa los gramos antes de guardar.',
  // Reajuste (nota de Nuria)
  reajustePregunta: 'Lo que has registrado se aparta del plan. ¿Reajusto lo que queda del día?',
  reajustar: 'Reajustar',
  dejarloAsi: 'Dejarlo así',
  // SALUD: sin reajuste, no se dice nada de comer más o menos.
  reajusteSinDatos:
    'Con productos escaneados o escritos a mano aún no sé reajustar el resto del día. Lo que queda se mantiene como estaba en el plan.',
  reajusteNoPosible: 'Hoy no he podido reajustar lo que queda. Se mantiene como estaba en el plan.',
  // Plan guardado
  planNuevoPorPerfil: 'Tu perfil ha cambiado: el plan de estas cuatro semanas es nuevo.',
  // NUEVO (para el redactor): el objetivo cambia por una revisión semanal aceptada (motivo
  // 'plan-revisado' de planGuardado.ts). Redacción dada por el director de proyecto.
  planRevisado: 'Tu objetivo diario ha cambiado con la revisión semanal. El menú se ha rehecho desde hoy.',
  planSinGuardar:
    'El plan no se ha podido guardar en el iPhone. Se enseña igual; si vuelve a pasar, mira si queda espacio libre.',
  cambiosSinAplicar: 'Algún cambio que hiciste ya no encaja con el plan y no se enseña.',
} as const;

/** NUEVO. Etiqueta accesible del botón «Hecha» de una comida. */
export function etiquetaDeHecha(momento: Momento): string {
  return `Marcar ${MOMENTO_EN_FRASE[momento]} como hecha`;
}

/** NUEVO. Comida a la que va lo registrado, para el título de la bandeja. */
export function nombreDelDestino(momento: Momento | null): string {
  return momento === null ? TEXTOS_DEL_REGISTRO.fueraDeLasComidas : NOMBRE_DEL_MOMENTO[momento];
}

/**
 * NUEVO. SALUD. Aviso cuando un alimento o producto choca con las alergias del perfil.
 * Coincide por alérgeno declarado, por el nombre o por una palabra de grupo (como al quitar de los menús).
 */
export function textoDeAlergiaQueChoca(alergias: readonly string[]): string {
  return `Ojo: puede chocar con tu alergia a ${lista(alergias.map(nombreAlergia))}. Compruébalo en el envase y, si lo lleva o tienes dudas, no lo tomes.`;
}

/** NUEVO. SALUD. El producto no dice qué alérgenos lleva y el perfil tiene alergias. */
export const TEXTO_ALERGIAS_SIN_SABER =
  'No se puede asegurar que este producto no lleve nada de tus alergias. Compruébalo en el envase y, si tienes dudas, no lo tomes.';

/**
 * NUEVO. D10 (docs/referencias.md, apartado 20): el huevo como plato sale más de lo
 * recomendado (entre 3 y 7 veces en 7 días). Las cifras salen del motor. Nota impersonal. No se
 * presenta como límite de salud: es variedad. PENDIENTE del revisor científico.
 */
export const TEXTO_HUEVO_POR_ENCIMA = `Para que el menú cuadre con tus alergias, tu tipo de alimentación y lo que no te gusta, estos días el huevo sale como plato más de ${PLATOS_DE_HUEVO_RECOMENDADOS_EN_7_DIAS} veces en una semana. No había más variedad. Si prefieres menos, cambia alguno de esos platos cuando haya otra opción.`;

/* --- D1: alergias escritas que no coinciden con ningún alimento --- */

export function textoAlergiasSinReconocer(textos: readonly string[]): TextoSinDieta {
  const cuales = lista(textos.map(entreComillas));
  const escrito = textos.length === 1 ? 'Tal como está escrito, no quita' : 'Tal como están escritos, no quitan';
  return {
    titulo: 'Revisa tus alergias',
    parrafos: [
      `Ningún alimento de la app coincide con ${cuales}, de tus alergias. ${escrito} nada del plan.`,
      'Para no arriesgar, no se enseñan menús hasta aclararlo. Si está mal escrito, corrígelo en el cuestionario.',
      // R8: el polen se trata como LTP o látex. «Puede afectar», porque no siempre afecta a alimentos.
      'Si no es un alimento (por ejemplo, un medicamento), confírmalo. Si es una alergia que puede afectar a varios alimentos, como LTP, polen, látex o anisakis, la app no sabe cuáles quitar: pregunta a tu alergólogo antes de seguir un menú.',
    ],
  };
}

export function botonConfirmarAlergias(textos: readonly string[]): string {
  return textos.length === 1 ? `«${textos[0] ?? ''}» no es un alimento` : 'No son alimentos';
}

/* --- D3: lo que quita cada alergia --- */

export function resumenDeAlergia(q: AlimentosQuitados, confirmada: boolean): string {
  const n = q.enLosMenus.length;
  if (confirmada) return `${entreComillas(nombreAlergia(q.alergia))}: confirmado que no es un alimento.`;
  if (n === 0) return `${entreComillas(nombreAlergia(q.alergia))}: los menús no tenían ningún alimento así.`;
  return `${entreComillas(nombreAlergia(q.alergia))}: quita ${n} ${n === 1 ? 'alimento' : 'alimentos'} de los menús.`;
}

export function detalleDeAlergia(q: AlimentosQuitados): string {
  if (q.enLosMenus.length === 0) {
    return q.enLaBase > 0
      ? `Coincide con ${q.enLaBase} ${q.enLaBase === 1 ? 'alimento' : 'alimentos'} de la app que los menús no usan.`
      : 'No coincide con ningún alimento de la app.';
  }
  return `${q.enLosMenus.map((a) => a.nombre).join(', ')}.`;
}

/* --- T4: día reajustado con lo comido de verdad (para cuando haya registro) --- */

export function textoDeReajuste(aviso: AvisoDeReajuste, bajoElMinimo: boolean): string {
  switch (aviso) {
    case 'por-encima-del-objetivo':
      return 'Hoy el día queda por encima de tu objetivo. Es normal que pase. Mañana se sigue el plan tal cual, sin comer menos.';
    case 'por-debajo-del-objetivo':
      return bajoElMinimo
        ? 'Hoy el día queda por debajo de lo mínimo que conviene comer. Mejor añadir algo más hoy, como un tentempié de tu plan. Mañana se sigue el plan tal cual.'
        : 'Hoy el día queda algo por debajo de tu objetivo. No pasa nada. Mañana se sigue el plan tal cual, sin comer más.';
    case 'pendientes-sin-cambios':
      return 'Lo que queda del día se mantiene como estaba en el plan.';
    case 'sin-comidas-pendientes':
      return 'No quedan comidas por hacer hoy.';
  }
}

export const TEXTO_PLAN_NO_VALIDO: TextoSinDieta = {
  titulo: 'No se ha podido preparar la dieta',
  parrafos: [
    'El plan que ha salido no pasa las comprobaciones de la app, así que no se enseña.',
    'Revisa tus datos en el cuestionario. Si todo está bien, el fallo es de la app.',
  ],
};

/** Cierre común de los dos textos de «faltan alimentos» por poca variedad (D10). */
const QUE_HACER_SIN_VARIEDAD =
  'Si algo no es correcto, repite el cuestionario. Quitar algo de lo que no te gusta puede bastar. Las alergias no se quitan para cuadrar el plan.';

/**
 * D10, condición del visto bueno: hay plan, pero solo repitiendo el huevo como plato más de lo
 * recomendado, y no se enseña. Las cifras salen del motor. No se presenta como límite de salud:
 * ninguna fuente leída lo respalda (docs/referencias.md, apartado 20).
 */
export const TEXTO_PLAN_POCO_VARIADO: TextoSinDieta = {
  titulo: 'Faltan alimentos para un menú variado',
  parrafos: [
    `Con tus alergias, tu tipo de alimentación y lo que no te gusta, el menú solo sale repitiendo mucho algún alimento: por ejemplo, huevo como plato más de ${PLATOS_DE_HUEVO_RECOMENDADOS_EN_7_DIAS} veces en una semana.`,
    'Por ahora la app no enseña un menú tan repetido.',
    QUE_HACER_SIN_VARIEDAD,
  ],
};

/** Línea de apoyo bajo el título (04, 4.1): «Plan de diciembre · semana 2». */
export function lineaDeApoyo(mes: string, semana: number): string {
  return `Plan de ${mes} · semana ${semana}`;
}

/** Explicación del cambio de un alimento en la hoja. */
export function introDelCambio(nombre: string): string {
  return `Elige por qué cambiar ${nombre}. Los gramos de la comida se reajustan para que las cifras sigan cuadrando.`;
}

/* --- Sin plan --- */

export interface TextoSinDieta {
  titulo: string;
  parrafos: string[];
}

/**
 * Por qué no hay plan base. Los dos avisos de peso bajo llevan la misma redacción que el
 * cuestionario y la pantalla del plan (S4 de 05-revision-de-textos.md, aprobado en
 * docs/referencias.md, apartado 19); textosDeDieta.test.ts comprueba que siguen iguales. En los
 * otros dos, la primera frase es la del plan y la segunda dice lo que pasa en esta pantalla.
 */
const SIN_PLAN_BASE: Record<MotivoSinPlan, string> = {
  'requiere-profesional':
    'Has indicado una situación en la que la dieta debe pautarla un profesional. Por eso la app no prepara menús.',
  'peso-muy-bajo': 'Tu peso es muy bajo para tu altura. En esta situación la app no prepara menús.',
  'perder-con-peso-bajo': 'Tu peso actual ya es bajo para tu altura. En ese caso la app no planifica una pérdida de peso.',
  'peso-deseado-bajo': 'El peso deseado es bajo para tu altura. La app no planifica una pérdida de peso hasta ahí.',
};

/** Título y cierre del «sin plan base»: los mismos que en la pantalla del plan (S5). */
export const TITULO_SIN_PLAN_BASE = 'Esto debe verlo un profesional';
export const CIERRE_SIN_PLAN_BASE =
  'Habla con tu médico o con un dietista-nutricionista colegiado. Si algún dato no es correcto, repite el cuestionario desde Perfil.';

export function textoSinPlanBase(motivo: MotivoSinPlan): TextoSinDieta {
  return { titulo: TITULO_SIN_PLAN_BASE, parrafos: [SIN_PLAN_BASE[motivo], CIERRE_SIN_PLAN_BASE] };
}

export const TEXTO_DATOS_FUERA_DE_RANGO: TextoSinDieta = {
  titulo: 'No se ha podido preparar la dieta',
  parrafos: ['Algún dato de tu perfil queda fuera de lo que la app admite. Repite el cuestionario para revisarlo.'],
};

/** Alérgenos de la lista, en minúscula para usarlos en una frase (las etiquetas son las del cuestionario). */
const ALERGENO_EN_FRASE: Readonly<Record<string, string>> = {
  gluten: 'gluten',
  crustaceos: 'crustáceos',
  huevo: 'huevo',
  pescado: 'pescado',
  cacahuete: 'cacahuete',
  soja: 'soja',
  leche: 'leche',
  'frutos-secos': 'frutos secos',
  apio: 'apio',
  mostaza: 'mostaza',
  sesamo: 'sésamo',
  sulfitos: 'sulfitos',
  altramuces: 'altramuces',
  moluscos: 'moluscos',
};

function nombreAlergia(texto: string): string {
  return ALERGENO_EN_FRASE[texto] ?? texto;
}

function entreComillas(texto: string): string {
  return `«${texto}»`;
}

function lista(textos: readonly string[]): string {
  if (textos.length <= 1) return textos.join('');
  return `${textos.slice(0, -1).join(', ')} y ${textos[textos.length - 1] ?? ''}`;
}

function fraseDeCulpables(culpables: readonly Culpable[]): string | null {
  const alergias = culpables.filter((c) => c.tipo === 'alergia').map((c) => entreComillas(nombreAlergia(c.texto)));
  const noGustan = culpables.filter((c) => c.tipo === 'no-gusta').map((c) => entreComillas(c.texto));
  const dieta = culpables.find((c) => c.tipo === 'dieta');
  const partes: string[] = [];
  if (alergias.length > 0) partes.push(`${alergias.length === 1 ? 'tu alergia' : 'tus alergias'} ${lista(alergias)}`);
  if (noGustan.length > 0) partes.push(`${lista(noGustan)}, que has puesto en lo que no te gusta`);
  if (dieta) {
    partes.push(`la alimentación ${NOMBRE_DE_LA_DIETA[dieta.texto] ?? dieta.texto}`);
  }
  if (partes.length === 0) return null;
  return `Lo provoca ${lista(partes)}.`;
}

export function textoSinDieta(
  motivo: MotivoSinDieta,
  hueco: Hueco | undefined,
  culpables: readonly Culpable[],
): TextoSinDieta {
  if (motivo === 'catalogo-insuficiente') {
    const queFalta = hueco
      ? `Con tus alergias, tu tipo de alimentación y lo que no te gusta, ${MOMENTO_EN_FRASE[hueco.momento]} se queda sin ${lista(hueco.papeles.map((p) => PAPEL_EN_FRASE[p]))}.`
      : 'Con tus alergias, tu tipo de alimentación y lo que no te gusta, alguna comida del día se queda sin alimentos.';
    const causa = fraseDeCulpables(culpables);
    return {
      titulo: 'Faltan alimentos para tu dieta',
      parrafos: [
        queFalta,
        ...(causa ? [causa] : []),
        'Si algo no es correcto, repite el cuestionario. Las alergias no se quitan para cuadrar el plan.',
      ],
    };
  }
  if (motivo === 'variedad-insuficiente') {
    // D10: con el techo del huevo (o con otro límite de cada 7 días) no se llena la semana.
    return {
      titulo: 'Faltan alimentos para tu dieta',
      parrafos: [
        `Con tus alergias, tu tipo de alimentación y lo que no te gusta, quedan muy pocos alimentos distintos para alguna comida. Para llenar la semana, alguno tendría que repetirse más de lo que la app admite: por ejemplo, más de ${MAXIMO_DE_PLATOS_DE_HUEVO_EN_7_DIAS} platos de huevo en una semana.`,
        QUE_HACER_SIN_VARIEDAD,
      ],
    };
  }
  if (motivo === 'objetivo-no-cuadra') {
    return {
      titulo: 'Tus cifras no cuadran con el menú',
      parrafos: [
        'Con los alimentos que puedes comer no sale un día que cuadre con tus calorías y tu proteína.',
        'Suele pasar con objetivos muy altos y pocas comidas al día, o con una dieta sin carne, pescado, huevo ni lácteos. Más comidas al día o menos restricciones en lo que no te gusta pueden ayudar.',
      ],
    };
  }
  return {
    titulo: 'No se ha podido preparar la dieta',
    parrafos: ['Algún dato de tu perfil no encaja con lo que necesita el plan. Repite el cuestionario para revisarlo.'],
  };
}

/* --- Textos del perfil que no coinciden con ningún alimento --- */

export function avisoDeAlergias(textos: readonly string[]): string {
  const cuales = lista(textos.map(entreComillas));
  return textos.length === 1
    ? `Ningún alimento de la app coincide con ${cuales}, de tus alergias, así que no se ha quitado nada por esa palabra. Si es algo que no debes tomar, revisa cómo está escrito.`
    : `Ningún alimento de la app coincide con ${cuales}, de tus alergias, así que no se ha quitado nada por esas palabras. Si es algo que no debes tomar, revisa cómo está escrito.`;
}

export function avisoDeNoGustan(textos: readonly string[]): string {
  return `No se ha reconocido ${lista(textos.map(entreComillas))}, de lo que no te gusta. Puede que no esté en la app o que esté escrito de otra forma.`;
}

export const TITULO_AVISO_ALERGIAS = 'Alergias sin reconocer';
