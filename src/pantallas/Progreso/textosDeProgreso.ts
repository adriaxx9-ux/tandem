/**
 * Textos de la pantalla Progreso.
 *
 * NUEVO: todos los de este archivo los ha escrito el frontend y están pendientes del redactor
 * (docs/diseno/04-voz-y-expertos.md), salvo los marcados «04», que salen tal cual de esa guía.
 * Los avisos de seguridad no están aquí: salen literales de `TEXTOS_DE_SEGURIDAD` del motor de
 * progreso (apartado 22 de docs/referencias.md) y no se tocan.
 */
import type { MotivoDeRevision } from '../../motor/progreso';
import type { Objetivo } from '../../motor/tipos';
import { formatearFecha } from '../../ui/fecha';
import { formatearCifra } from '../../ui/formato';

export const T = {
  // Peso. Los textos del estado vacío son de 04 (apartado de estados vacíos).
  tituloPeso: 'Peso',
  sinPesajesTitulo: 'Aún no hay pesajes',
  sinPesajesTexto: 'Registra el primero. Con unos días de datos verás la tendencia.',
  registrarPeso: 'Registrar peso', // 04
  pesoRegistrado: 'Peso registrado', // 04
  tendencia: 'Tendencia',
  rango: 'Rango del gráfico',
  sinPesajesEnRango: 'No hay pesajes en este periodo.',
  ultimosPesajes: 'Últimos pesajes',
  borrarPesaje: 'Borrar pesaje',
  borrarTitulo: '¿Borrar este registro?', // 04
  borrarTexto: 'No se puede deshacer.', // 04
  borrar: 'Borrar', // 04
  cancelar: 'Cancelar', // 04
  borrado: 'Borrado',
  noSePudoGuardar: 'No se ha podido guardar',

  // Revisión semanal.
  tituloRevision: 'Revisión de la semana',
  faltaPesaje: 'Para revisar tu plan hace falta un pesaje de estos últimos días.',
  planSigueIgual: 'Tu plan sigue igual.',
  cambioPequeno: 'El cambio de esta semana es tan pequeño que no merece la pena tocar el plan.',
  pesoDeTendencia: 'Peso de tendencia',
  ahora: 'Ahora',
  propuesta: 'Propuesta',
  calorias: 'Calorías',
  proteina: 'Proteína',
  carbohidratos: 'Carbohidratos',
  grasa: 'Grasa',
  agua: 'Agua',
  aceptarCambios: 'Aceptar cambios', // 04
  dejarComoEsta: 'Dejar como está', // 04
  entendido: 'Entendido',
  planComoEstaba: 'Tu plan sigue como estaba',
  guardado: 'Guardado', // 04
  yaRespondida: 'Esta revisión ya estaba respondida',
  sinPlanEnParada: 'Con tus datos de ahora la app no prepara ningún plan. Consulta a tu médico o a un dietista-nutricionista colegiado. Si algún dato no es correcto, repite el cuestionario desde Perfil.',
  noSePudoMantener: 'No se ha podido actualizar tu objetivo. Repite el cuestionario desde Perfil.',
  tablaRevision: 'Tu plan ahora y la propuesta',
} as const;

/** «Cambios aplicados desde el {fecha}» (04, avisos breves). */
export function cambiosAplicados(fecha: string): string {
  return `Cambios aplicados desde el ${formatearFecha(fecha)}`;
}

/** Por qué cambia el plan en la revisión. */
export function textoDelMotivo(motivo: MotivoDeRevision, objetivo: Objetivo): string {
  switch (motivo) {
    case 'peso-actualizado':
      return 'Tu peso ha cambiado: el plan se ajusta a tu peso de ahora.';
    case 'ritmo-por-encima-del-maximo':
      return objetivo === 'ganar-musculo'
        ? 'Tu peso sube más deprisa de lo que la app admite: te proponemos comer algo menos.'
        : 'Tu peso baja más deprisa de lo que la app admite: te proponemos comer más.';
    case 'ritmo-recuperado':
      return 'Tu peso se ha frenado: el plan vuelve poco a poco hacia el ritmo que elegiste.';
    case 'objetivo-alcanzado':
      return 'Has llegado al peso que buscabas. Te proponemos pasar a mantenerlo.';
    case 'sin-cambios':
      return T.planSigueIgual;
  }
}

/** Tras un afloje: el ritmo que se espera, nunca como promesa (regla del apartado 22). */
export function textoDelRitmoEsperado(pct: number): string {
  return `Lo que se espera ahora: en torno al ${formatearCifra(pct, pct < 0.1 ? 2 : 1)} % de tu peso por semana. Es una estimación, no una promesa.`;
}

export function textoDeProximaRevision(fecha: string): string {
  return `Próxima revisión: ${formatearFecha(fecha)}.`;
}

export function textoDeUltimaRevision(fecha: string, estado: 'aceptada' | 'rechazada', fueUnaPropuesta: boolean): string {
  if (!fueUnaPropuesta) return `Última revisión: ${formatearFecha(fecha)}.`;
  return `Última revisión: ${formatearFecha(fecha)}. ${estado === 'aceptada' ? 'Aceptaste la propuesta.' : 'Dejaste el plan como estaba.'}`;
}

export const T_CONSTANCIA = {
  titulo: 'Constancia',
  semanaPasada: 'La semana pasada',
  sinRegistrosTitulo: 'Aún no hay registros',
  sinRegistrosTexto: 'Cuando registres comidas, agua o sesiones, aquí verás tu constancia.',
  mostrarRachas: 'Mostrar rachas',
  mostrarRachasAyuda: 'Si prefieres no verlas, ocúltalas. Tus registros no cambian.',
  rachaDeRegistro: 'Días seguidos registrando',
  rachaDeSemanas: 'Semanas seguidas con tus sesiones',
  mejorRacha: 'Tu racha más larga',
  rachaVacia: 'Tu racha empieza el día que registres algo.',
  // Avisos de la semana (resumenSemanal). Pendientes también del revisor científico.
  variosDiasSinCumplir: 'La semana pasada costó seguir el plan varios días. Es normal: si se repite, cuéntaselo a Nuria para buscar lo que lo complica.',
  diasBajoElMinimo:
    'Varios días de la semana pasada quedaron por debajo del mínimo de seguridad. Si fue porque no lo apuntaste todo, no pasa nada. Si de verdad comiste tan poco, vuelve a tu plan: comer menos no acelera nada. Y si te cuesta, coméntalo con un profesional.',
} as const;

export function textoDeDias(n: number): string {
  return n === 1 ? '1 día' : `${formatearCifra(n)} días`;
}

export function textoDeSemanas(n: number): string {
  return n === 1 ? '1 semana' : `${formatearCifra(n)} semanas`;
}

export const T_MEDIDAS = {
  titulo: 'Medidas',
  vacioTitulo: 'Sin medidas todavía',
  vacioTexto: 'Mide cintura, cadera y lo que quieras seguir. Una vez al mes basta.',
  anadir: 'Añadir medidas', // 04
  guardar: 'Guardar',
  guardadas: 'Guardado', // 04
  ayuda: 'En centímetros. Apunta solo lo que hayas medido hoy.',
  faltaAlguna: 'Escribe al menos una medida.',
  dentroDelMargen: 'Dentro del margen de la cinta',
  nombres: { cintura: 'Cintura', cadera: 'Cadera', pecho: 'Pecho', brazo: 'Brazo', muslo: 'Muslo' },
} as const;

export function errorDeMedida(min: number, max: number): string {
  return `Escribe una cifra entre ${formatearCifra(min)} y ${formatearCifra(max)} cm.`;
}

export function textoDesde(fecha: string): string {
  return `desde el ${formatearFecha(fecha)}`;
}

export const T_FOTOS = {
  titulo: 'Fotos',
  vacioTitulo: 'Sin fotos todavía', // 04
  vacioTexto: 'Se guardan solo en este iPhone. Sirven para ver cambios que la báscula no cuenta.', // 04
  anadir: 'Añadir foto', // 04
  privacidad: 'Las fotos se guardan solo en este iPhone. Antes de guardarlas se reducen y se les quitan los datos de ubicación.',
  vista: 'Vista',
  elegir: 'Elegir foto',
  guardada: 'Foto guardada',
  noSePudo: 'No se ha podido guardar la foto',
  comparar: 'Comparar',
  antes: 'Antes',
  despues: 'Después',
  borrarFoto: 'Borrar foto',
  borrarTitulo: '¿Borrar esta foto?',
  verFoto: 'Ver foto',
  vistas: { frente: 'Frente', perfil: 'Perfil', espalda: 'Espalda', otra: 'Otra' },
} as const;
