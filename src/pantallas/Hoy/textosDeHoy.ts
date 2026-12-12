/**
 * Textos de la pantalla Hoy.
 *
 * NUEVO: los de este archivo los ha escrito el frontend y están pendientes del redactor
 * (docs/diseno/04-voz-y-expertos.md), salvo los marcados «04» o «01», que salen tal cual de esas
 * guías. Los avisos de seguridad no están aquí: salen literales de `TEXTOS_DE_SEGURIDAD` del motor
 * de progreso y no se tocan. Los marcados «revisor» tocan la salud: pendientes también del
 * revisor científico. Los textos de lo que solo existe en desarrollo (planes de dieta y
 * entrenamiento) están en textosDelDia.ts, para que no lleguen a la versión publicada.
 */
import { formatearFecha } from '../../ui/fecha';
import { formatearCifra } from '../../ui/formato';

export const T_HOY = {
  // Encabezado del plan según el plan que rige (planQueRige).
  planDePartida: 'Tu plan de partida', // ya aprobado
  planActual: 'Tu plan actual',
  planDeMantener: 'Tu plan para mantenerte',

  // «Tu día, aquí» ya aprobado (05-revision-de-textos.md, cambio 19).
  tuDiaTitulo: 'Tu día, aquí',
  tuDiaTexto: 'Aquí verás lo que toca en cada momento: tus comidas, tu sesión y el agua.',
  // NUEVO (pendiente del redactor): el primer día aún no hay planes guardados; se preparan al abrir cada pestaña.
  verMiDieta: 'Ver mi dieta',
  verMiEntreno: 'Ver mi entreno',

  peso: 'Peso',
  registrarPeso: 'Registrar peso', // 04
  pesoRegistrado: 'Peso registrado', // 04
  sinPesajes: 'Aún no hay pesajes.',

  revisionToca: 'Toca la revisión de la semana.',
  revisionFaltaPesaje: 'Toca la revisión de la semana. Para hacerla, antes registra tu peso.',
  verRevision: 'Ver revisión',

  copiaToca: 'Toca guardar una copia', // 04
  copiaNunca: 'Aún no tienes copia de seguridad', // 04
  copiaNuncaTexto: 'Todo lo que registras vive solo en este iPhone. Guardar una copia en Archivos lleva un momento.', // 04
  exportarCopia: 'Exportar copia', // 04
  recordarManana: 'Recordar mañana', // 04
  copiaGuardada: 'Copia guardada. Si puedes, déjala en iCloud Drive para tenerla fuera del iPhone.', // 04

  repetirCuestionario: 'Repetir cuestionario', // ya aprobado

  // Plan B de la vida real (01, 7.7).
  noPuedo: 'Hoy no puedo seguir el plan', // 01
  queHaCambiado: '¿Qué ha cambiado?', // 01
  diaSaltado: 'Hoy no sigo el plan',
  diaSaltadoExplica: 'Hoy no contará en las medias de la semana. Mañana, tu plan de siempre.',
  apuntar: 'Apuntar',
  apuntado: 'Apuntado',
  cancelar: 'Cancelar', // 04
  diaSaltadoActivo: 'Hoy no sigues el plan. Mañana, tu plan de siempre.',
  deshacer: 'Deshacer', // 04
  noSePudoGuardar: 'No se ha podido guardar',
} as const;

export function textoDeUltimoPesaje(fecha: string, kg: string): string {
  return `Último pesaje: ${kg} kg, el ${formatearFecha(fecha)}.`;
}

/** «Hace {dias} días de la última…» (04, recordatorio de copia). */
export function textoDeCopia(dias: number): string {
  return `Hace ${formatearCifra(dias)} días de la última. Tus datos solo están en este iPhone: si lo pierdes o borras la app, se van con él.`;
}

