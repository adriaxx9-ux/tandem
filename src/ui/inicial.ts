/**
 * Inicial de un nombre para el avatar. Se toma el primer carácter tal como lo ve
 * una persona (un grafema): así un nombre que empieza por un emoji, una letra con
 * tilde compuesta o una bandera no se parte en medio y no sale un símbolo roto.
 */
const segmentador =
  typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter('es', { granularity: 'grapheme' }) : null;

export function inicialDe(nombre: string): string {
  const limpio = nombre.trim();
  if (limpio === '') return '';
  const primero = segmentador
    ? (segmentador.segment(limpio)[Symbol.iterator]().next().value?.segment ?? '')
    : // Sin `Intl.Segmenter` (Safari anterior a 14.1), al menos no se parte un par sustituto.
      (Array.from(limpio)[0] ?? '');
  return primero.toLocaleUpperCase('es-ES');
}
