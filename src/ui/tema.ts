/**
 * Tema de la app: oscuro (por defecto), claro o automático.
 * Se aplica con el atributo data-tema en <html> (02-interfaz.md, 1.1).
 */
import { useSyncExternalStore } from 'react';
import { guardarPreferencia, leerPreferencia } from './preferencias';

export type Tema = 'oscuro' | 'claro' | 'auto';

const CLAVE = 'tandem.tema';
const TEMAS = ['oscuro', 'claro', 'auto'] as const;

let tema: Tema = 'oscuro';
let iniciado = false;
const oyentes = new Set<() => void>();

/** El color de la barra del navegador sigue al fondo del tema (02-interfaz.md, apartado 7). */
function sincronizarColorDelNavegador(): void {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta) return;
  const fondo = getComputedStyle(document.documentElement).getPropertyValue('--color-fondo').trim();
  if (fondo !== '') meta.content = fondo;
}

function aplicar(): void {
  document.documentElement.setAttribute('data-tema', tema);
  sincronizarColorDelNavegador();
}

/** Lee el tema guardado y lo aplica. Se llama una vez, antes de pintar la app. */
export function iniciarTema(): void {
  if (iniciado) return;
  iniciado = true;
  tema = leerPreferencia(CLAVE, TEMAS, 'oscuro');
  aplicar();
  window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', sincronizarColorDelNavegador);
}

export function fijarTema(nuevo: Tema): void {
  if (nuevo === tema) return;
  tema = nuevo;
  guardarPreferencia(CLAVE, nuevo);
  aplicar();
  oyentes.forEach((avisar) => avisar());
}

function suscribir(avisar: () => void): () => void {
  oyentes.add(avisar);
  return () => {
    oyentes.delete(avisar);
  };
}

export function useTema(): Tema {
  return useSyncExternalStore(suscribir, () => tema);
}
