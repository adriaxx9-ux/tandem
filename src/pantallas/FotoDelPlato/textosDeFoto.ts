/**
 * Textos de la foto del plato. Los de docs/diseno/04-voz-y-expertos.md, apartado 7, se citan;
 * los que dependen de la capa de IA (aviso antes de la foto, texto bajo el resultado, plato no
 * reconocido) los da src/ia/. Los marcados «NUEVO» están pendientes del redactor.
 */
import { formatearCifra } from '../../ui/formato';

/** 04-voz-y-expertos.md, apartado 7. */
export const FOTO = {
  titulo: 'Foto del plato',
  aproximado: 'Aproximado',
  explicacion:
    'Las cifras de esta comida son una estimación por foto, no una medida. Sirven para no dejar el día en blanco. Para afinar, registra los alimentos con su peso.',
  guardar: 'Guardar como aproximado',
  ajustar: 'Ajustar cantidades',
  descartar: 'Descartar',
  // 04-voz-y-expertos.md, 4.1 (Dieta).
  buscar: 'Buscar alimento',
  // NUEVO
  hacerFoto: 'Hacer o elegir foto',
  // NUEVO
  otraFoto: 'Probar otra foto',
  // NUEVO
  aMano: 'Registrar a mano',
  // NUEVO
  mirando: 'Mirando el plato',
  // NUEVO
  gramos: (nombre: string) => `Gramos de ${nombre}`,
  // NUEVO
  alimento: (nombre: string) => `Qué alimento es: ${nombre}`,
  // NUEVO
  quitar: (nombre: string) => `Quitar ${nombre}`,
  // NUEVO (R4 del revisor, apartado 23 de docs/referencias.md): cantidad grande o poco segura.
  revisar: 'Revisa esta cantidad',
  // NUEVO
  sinCasar: 'La IA también ha visto esto, pero no está en la base. Añádelo a mano si lo has comido:',
  // NUEVO
  descartados: 'Se ha dejado fuera algo que la IA no ha descrito bien.',
  // NUEVO
  alergia: (alergias: readonly string[]) => `Ojo: puede llevar ${alergias.join(', ')}, que tienes en tus alergias.`,
  // NUEVO
  // C5 del revisor científico (apartado 24 de docs/referencias.md), literal: siempre que el perfil tenga alergias.
  sinAlergenos: 'La foto no sirve para saber si un plato lleva algo de tus alergias: no ve los ingredientes.',
  vacia: 'No queda ningún alimento. Prueba otra foto o regístralo a mano.',
  // NUEVO
  noSePudo: 'No se ha podido preparar la foto. Prueba con otra.',
  // NUEVO
  total: 'Total del plato',
};

/** «≈ 487 kcal» (04-voz-y-expertos.md, 7). Solo da formato: la cifra la calcula el código. */
export function kcalAproximadas(kcal: number): string {
  return `≈ ${formatearCifra(Math.round(kcal))} kcal`;
}

/** «≈ 32 g de proteína». */
export function proteinaAproximada(gramos: number): string {
  return `≈ ${formatearCifra(Math.round(gramos))} g de proteína`;
}


/**
 * NUEVO (pendiente del redactor; QA, 12 de diciembre): el aviso «sin IA» de la capa de IA habla de las
 * peticiones rápidas del chat, que en la foto no existen. Se quita esa frase y se dice qué se puede hacer aquí.
 */
export function avisoSinIAEnLaFoto(aviso: string): string {
  const sinPeticiones = aviso.replace(/\s*(?:Funcionan las peticiones rápidas|Nuria y Tomás responden con las peticiones rápidas)\./u, '').trim();
  return `${sinPeticiones} Puedes registrar el plato a mano.`;
}
