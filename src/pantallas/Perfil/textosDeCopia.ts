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
    // «Guardar copia», no «exportar» (05-revision-de-textos.md, apartado 4).
    'No se ha cambiado nada: tus datos siguen como estaban. Elige una copia guardada desde esta app. Su nombre termina en .json.',
};

export const VERSION_MAS_NUEVA: Problema = {
  titulo: 'Esta copia es de una versión más nueva',
  cuerpo: 'Actualiza la app y vuelve a restaurarla. Tus datos actuales no se han tocado.',
};

// Textos del redactor (05-revision-de-textos.md, cambios 9 y 8).
export const NO_SE_PUDO_GUARDAR: Problema = {
  titulo: 'No se ha podido guardar la copia',
  cuerpo: 'Tus datos siguen en este iPhone. Inténtalo de nuevo.',
};

export const COPIA_SIN_PERFIL: Problema = {
  titulo: 'Esta copia no tiene tus respuestas',
  cuerpo:
    'Se guardó antes de terminar el cuestionario, así que no hay datos que recuperar. No se ha cambiado nada. Si tienes otra copia, elígela.',
};

// Texto del redactor (05-revision-de-textos.md, cambio 1): el archivo ya se había validado,
// así que el fallo no es del archivo y no hay que invitar a desecharlo.
export const NO_SE_PUDO_RESTAURAR: Problema = {
  titulo: 'No se ha podido restaurar la copia',
  cuerpo: 'No se ha cambiado nada: tus datos siguen como estaban. Inténtalo de nuevo.',
};

export function problemaDe(motivo: MotivoDeRechazo): Problema {
  return motivo === 'version-no-compatible' ? VERSION_MAS_NUEVA : ARCHIVO_NO_VALIDO;
}

// NUEVO (pendiente del redactor): la copia con fotos pasaría del tamaño que la app sabe leer.
export const COPIA_DEMASIADO_GRANDE: Problema = {
  titulo: 'La copia con fotos es demasiado grande',
  cuerpo: 'No se ha guardado nada. Guárdala sin fotos o borra algunas fotos y vuelve a probar.',
};

// NUEVO (pendiente del redactor): algo guardado no tiene la forma esperada (src/datos/copia.ts).
export const COPIA_NO_VALIDA: Problema = {
  titulo: 'Hoy no se ha podido hacer la copia',
  cuerpo: 'Tus datos siguen en este iPhone, pero no tienes copia nueva. Es un fallo de la app: coméntalo para que se revise.',
};
