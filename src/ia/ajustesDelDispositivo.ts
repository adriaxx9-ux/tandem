/**
 * Único punto de la capa de IA que toca la base de datos del dispositivo. Aparte para que
 * el resto de la carpeta se pueda probar sin IndexedDB.
 */
import { guardarAjuste, leerAjuste } from '../datos/bd';
import type { AlmacenDeAjustes } from './ajustes';

export const ajustesDelDispositivo: AlmacenDeAjustes = {
  leer: (clave) => leerAjuste(clave),
  guardar: (clave, valor) => guardarAjuste(clave, valor),
};
