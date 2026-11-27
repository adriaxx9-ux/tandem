/**
 * Escritura de cifras en pantalla (01-identidad-y-flujos.md, T6):
 * coma decimal, sin separador hasta cuatro cifras y espacio fino a partir de cinco.
 * Solo da formato: las cifras las calcula el motor.
 */

const ESPACIO_FINO = ' ';
const SIGNO_MENOS = '−';

const formateadores = new Map<string, Intl.NumberFormat>();

export function formatearCifra(valor: number, decimales = 0, conSigno = false): string {
  const clave = `${decimales}|${conSigno ? 1 : 0}`;
  let formateador = formateadores.get(clave);
  if (!formateador) {
    formateador = new Intl.NumberFormat('es-ES', {
      minimumFractionDigits: decimales,
      maximumFractionDigits: decimales,
      signDisplay: conSigno ? 'exceptZero' : 'auto',
    });
    formateadores.set(clave, formateador);
  }
  return formateador
    .formatToParts(valor)
    .map((parte) => {
      if (parte.type === 'group') return ESPACIO_FINO;
      if (parte.type === 'minusSign') return SIGNO_MENOS;
      return parte.value;
    })
    .join('');
}

/** Cuenta atrás en formato m:ss. */
export function formatearTiempo(segundos: number): string {
  const total = Math.max(0, Math.ceil(segundos));
  const minutos = Math.floor(total / 60);
  const resto = total % 60;
  return `${minutos}:${String(resto).padStart(2, '0')}`;
}
