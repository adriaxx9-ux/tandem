/**
 * Prueba de nivel guardada: lo que respondió el usuario y la valoración del motor. Se guardan
 * todas (se repite cada cierto tiempo para medir el avance); la vigente es la última.
 */
import { bd, type BaseTandem } from '../bd';
import { detalleDe, fallo, type Resultado } from '../comun';
import { esquemaPruebaDeNivel, type FilaPruebaDeNivel } from './esquemas';

function ordenar(filas: FilaPruebaDeNivel[]): FilaPruebaDeNivel[] {
  return filas.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id - b.id);
}

export async function guardarPruebaDeNivel(entrada: unknown, base: BaseTandem = bd): Promise<Resultado<FilaPruebaDeNivel>> {
  const validada = esquemaPruebaDeNivel.safeParse(entrada);
  if (!validada.success) return fallo('datos-no-validos', detalleDe(validada.error));
  const id = await base.pruebasDeNivel.add(validada.data);
  return { ok: true, valor: { ...validada.data, id } };
}

/** Todas las pruebas, de la más antigua a la más reciente. */
export async function leerPruebasDeNivel(base: BaseTandem = bd): Promise<FilaPruebaDeNivel[]> {
  return ordenar(await base.pruebasDeNivel.toArray());
}

/** La última prueba hecha (la que vale para el plan), o `null` si no hay ninguna. */
export async function leerUltimaPruebaDeNivel(base: BaseTandem = bd): Promise<FilaPruebaDeNivel | null> {
  return (await leerPruebasDeNivel(base)).at(-1) ?? null;
}

export async function borrarPruebaDeNivel(id: number, base: BaseTandem = bd): Promise<Resultado<FilaPruebaDeNivel>> {
  return base.transaction('rw', base.pruebasDeNivel, async () => {
    const fila = await base.pruebasDeNivel.get(id);
    if (fila === undefined) return fallo('no-existe');
    await base.pruebasDeNivel.delete(id);
    return { ok: true as const, valor: fila };
  });
}
