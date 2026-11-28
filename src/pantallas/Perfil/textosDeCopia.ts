import type { MotivoDeRechazo } from '../../datos/copia';

/** Mensaje de problema con la copia de seguridad: un título y una explicación. */
export interface Problema {
  titulo: string;
  cuerpo: string;
}

// Textos de 04-voz-y-expertos.md, apartado 4.4.
export const ARCHIVO_NO_VALIDO: Problema = {
  titulo: 'Este archivo no es una copia válida',
  cuerpo:
    'No se ha cambiado nada: tus datos siguen como estaban. Elige un archivo exportado desde esta app. Su nombre termina en .json.',
};

export const VERSION_MAS_NUEVA: Problema = {
  titulo: 'Esta copia es de una versión más nueva',
  cuerpo: 'Actualiza la app y vuelve a restaurarla. Tus datos actuales no se han tocado.',
};

// Textos propios del director de proyecto, pendientes de que los valide el redactor.
export const NO_SE_PUDO_GUARDAR: Problema = {
  titulo: 'No se ha podido guardar la copia',
  cuerpo: 'No se ha cambiado nada. Inténtalo otra vez.',
};

export const COPIA_SIN_PERFIL: Problema = {
  titulo: 'Esta copia no tiene tus respuestas',
  cuerpo: 'Es una copia válida, pero se hizo antes de terminar el cuestionario. No se ha cambiado nada: empieza desde aquí.',
};

export function problemaDe(motivo: MotivoDeRechazo): Problema {
  return motivo === 'version-no-compatible' ? VERSION_MAS_NUEVA : ARCHIVO_NO_VALIDO;
}
