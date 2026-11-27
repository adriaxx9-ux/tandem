/**
 * Preferencias de interfaz (tema, sonido, movimiento) guardadas en el dispositivo.
 * No son datos personales: por eso van en localStorage y no en la base de datos.
 */

export function leerPreferencia<T extends string>(clave: string, validos: readonly T[], porDefecto: T): T {
  try {
    const guardado = localStorage.getItem(clave);
    const encontrado = validos.find((valor) => valor === guardado);
    return encontrado ?? porDefecto;
  } catch {
    // Almacenamiento no disponible (navegación privada): se usa el valor por defecto.
    return porDefecto;
  }
}

export function guardarPreferencia(clave: string, valor: string): void {
  try {
    localStorage.setItem(clave, valor);
  } catch {
    // Sin almacenamiento, la preferencia dura lo que dure la sesión.
  }
}
