/**
 * Sonidos generados por código con Web Audio (docs/diseno/03-movimiento.md, apartado 4).
 * Sin archivos de audio. Un único AudioContext para toda la app, que nace en el
 * primer toque del usuario (norma de iOS). El sonido es opcional y nunca es la
 * única señal: siempre hay un cambio visual que dice lo mismo.
 */
import { useSyncExternalStore } from 'react';
import { guardarPreferencia, leerPreferencia } from './preferencias';

export type NombreSonido =
  | 'confirmacion'
  | 'agua'
  | 'serie'
  | 'cuenta'
  | 'fin-descanso'
  | 'entreno-completado'
  | 'record'
  | 'error';

type Onda = 'sine' | 'triangle';

interface Nota {
  onda: Onda;
  /** Frecuencia en Hz. */
  hz: number;
  /** Barrido exponencial hasta esta frecuencia… */
  barridoHz?: number;
  /** …en estos milisegundos. */
  barridoMs?: number;
  /** Instante de inicio dentro del sonido, en ms. */
  inicioMs: number;
  /** Envolvente en ms: ataque / mantenimiento / caída. */
  ataqueMs: number;
  mantenimientoMs: number;
  caidaMs: number;
  /** Ganancia máxima de la nota, antes de la maestra. */
  pico: number;
}

interface Receta {
  notas: readonly Nota[];
  /** Filtro paso bajo opcional (solo `error`). */
  filtro?: { hz: number; q: number };
}

const nota = (
  onda: Onda,
  hz: number,
  inicioMs: number,
  ataqueMs: number,
  mantenimientoMs: number,
  caidaMs: number,
  pico: number,
): Nota => ({ onda, hz, inicioMs, ataqueMs, mantenimientoMs, caidaMs, pico });

/* Notas de la escala pentatónica de do mayor que usa la familia (4.1). */
const MI4 = 329.63;
const SOL4 = 392.0;
const DO5 = 523.25;
const MI5 = 659.25;
const SOL5 = 783.99;
const LA5 = 880.0;
const DO6 = 1046.5;
const MI6 = 1318.51;
const SOL6 = 1567.98;

/** Recetas exactas del apartado 4.2. */
const RECETAS: Record<NombreSonido, Receta> = {
  confirmacion: {
    notas: [nota('sine', SOL5, 0, 5, 0, 120, 0.1), nota('sine', SOL6, 0, 5, 0, 60, 0.03)],
  },
  agua: {
    notas: [{ ...nota('sine', 440, 0, 5, 0, 140, 0.12), barridoHz: 880, barridoMs: 90 }],
  },
  serie: {
    notas: [nota('triangle', MI5, 0, 5, 0, 110, 0.14), nota('triangle', LA5, 70, 5, 0, 110, 0.14)],
  },
  cuenta: {
    notas: [nota('sine', LA5, 0, 5, 40, 45, 0.16)],
  },
  'fin-descanso': {
    notas: [nota('triangle', MI6, 0, 5, 180, 215, 0.2), nota('sine', MI5, 0, 5, 180, 215, 0.08)],
  },
  'entreno-completado': {
    notas: [
      nota('triangle', DO5, 0, 8, 0, 260, 0.16),
      nota('triangle', MI5, 90, 8, 0, 260, 0.16),
      nota('triangle', SOL5, 180, 8, 0, 260, 0.16),
      nota('triangle', DO6, 270, 8, 0, 600, 0.16),
    ],
  },
  record: {
    notas: [
      nota('sine', SOL5, 0, 5, 0, 120, 0.12),
      nota('sine', DO6, 60, 5, 0, 120, 0.12),
      nota('sine', MI6, 120, 5, 0, 120, 0.12),
      // Pareja final: batido de 6 Hz que da brillo.
      nota('sine', SOL6, 180, 8, 0, 500, 0.07),
      nota('sine', SOL6 + 6, 180, 8, 0, 500, 0.07),
    ],
  },
  error: {
    notas: [nota('triangle', SOL4, 0, 8, 0, 110, 0.12), nota('triangle', MI4, 90, 8, 0, 110, 0.12)],
    filtro: { hz: 1200, q: 0.7 },
  },
};

/** De más a menos rango (4.3): si dos coinciden, gana el primero de la lista. */
const RANGO: readonly NombreSonido[] = [
  'record',
  'entreno-completado',
  'fin-descanso',
  'cuenta',
  'serie',
  'confirmacion',
  'agua',
  'error',
];

const GANANCIA_MAESTRA = 0.8;
const SILENCIO = 0.0001;
/** El oscilador se detiene 20 ms después de acabar la envolvente (4.1). */
const COLA_S = 0.02;
/** Dos sonidos pedidos dentro de este margen se consideran de la misma acción. */
const MARGEN_MISMA_ACCION_S = 0.05;
/** Separación mínima entre dos `agua` (3.11) y entre dos `error` (3.20). */
const SEPARACION_MINIMA_S: Partial<Record<NombreSonido, number>> = { agua: 0.08, error: 2 };

const CLAVE = 'tandem.sonido';
const ESTADOS = ['si', 'no'] as const;

interface NavegadorConSesionDeAudio extends Navigator {
  audioSession?: { type: string };
}

let activado = true;
let iniciado = false;
let contexto: AudioContext | null = null;
let maestra: GainNode | null = null;
let ultimo: { nombre: NombreSonido; cuando: number; detener: () => void } | null = null;
const ultimaVez = new Map<NombreSonido, number>();
const oyentes = new Set<() => void>();

function obtenerContexto(): AudioContext | null {
  if (contexto) return contexto;
  if (typeof AudioContext === 'undefined') return null;
  try {
    contexto = new AudioContext({ latencyHint: 'interactive' });
  } catch {
    return null;
  }
  maestra = contexto.createGain();
  maestra.gain.value = GANANCIA_MAESTRA;
  maestra.connect(contexto.destination);
  // iOS suspende el contexto al pasar a segundo plano, con una llamada o con Siri (4.4).
  contexto.addEventListener('statechange', reanudar);
  return contexto;
}

function reanudar(): void {
  if (!contexto || !activado || document.visibilityState !== 'visible') return;
  if (contexto.state !== 'running') {
    // Si iOS lo rechaza fuera de un toque, se reanuda en el siguiente toque.
    void contexto.resume().catch(() => undefined);
  }
}

/** Escuchador global: el audio solo puede arrancar dentro de un toque del usuario. */
function desbloquear(): void {
  if (!activado) return;
  if (obtenerContexto()) reanudar();
}

/** Programa una receta en el reloj del audio. Devuelve la función que la cancela. */
function tocar(ctx: AudioContext, salida: AudioNode, receta: Receta, cuando: number): () => void {
  const nodos: { oscilador: OscillatorNode; ganancia: GainNode }[] = [];
  let destino: AudioNode = salida;
  let filtro: BiquadFilterNode | null = null;

  if (receta.filtro) {
    filtro = ctx.createBiquadFilter();
    filtro.type = 'lowpass';
    filtro.frequency.value = receta.filtro.hz;
    filtro.Q.value = receta.filtro.q;
    filtro.connect(salida);
    destino = filtro;
  }

  let pendientes = receta.notas.length;
  for (const n of receta.notas) {
    const inicio = cuando + n.inicioMs / 1000;
    const finAtaque = inicio + n.ataqueMs / 1000;
    const finMantenimiento = finAtaque + n.mantenimientoMs / 1000;
    const fin = finMantenimiento + n.caidaMs / 1000;

    const oscilador = ctx.createOscillator();
    oscilador.type = n.onda;
    oscilador.frequency.setValueAtTime(n.hz, inicio);
    if (n.barridoHz !== undefined && n.barridoMs !== undefined) {
      oscilador.frequency.exponentialRampToValueAtTime(n.barridoHz, inicio + n.barridoMs / 1000);
    }

    const ganancia = ctx.createGain();
    ganancia.gain.value = SILENCIO;
    ganancia.gain.setValueAtTime(SILENCIO, inicio);
    ganancia.gain.linearRampToValueAtTime(n.pico, finAtaque);
    if (n.mantenimientoMs > 0) ganancia.gain.setValueAtTime(n.pico, finMantenimiento);
    ganancia.gain.exponentialRampToValueAtTime(SILENCIO, fin);

    oscilador.connect(ganancia);
    ganancia.connect(destino);
    oscilador.start(inicio);
    oscilador.stop(fin + COLA_S);
    oscilador.onended = () => {
      oscilador.disconnect();
      ganancia.disconnect();
      pendientes -= 1;
      if (pendientes === 0) filtro?.disconnect();
    };
    nodos.push({ oscilador, ganancia });
  }

  return () => {
    const ahora = ctx.currentTime;
    for (const { oscilador, ganancia } of nodos) {
      try {
        // Bajada corta para que cortar una nota a medias no produzca un chasquido.
        ganancia.gain.cancelScheduledValues(ahora);
        ganancia.gain.setTargetAtTime(SILENCIO, ahora, 0.01);
        oscilador.stop(ahora + 0.05);
      } catch {
        // La nota ya había terminado.
      }
    }
  };
}

/** Prepara el audio: escuchador de primer toque y vuelta de segundo plano. Se llama una vez al arrancar. */
export function iniciarSonido(): void {
  if (iniciado) return;
  iniciado = true;
  activado = leerPreferencia(CLAVE, ESTADOS, 'si') === 'si';

  // Sonido de ambiente: se mezcla con la música del usuario y respeta el modo silencio (4.4).
  const navegador: NavegadorConSesionDeAudio = navigator;
  if (navegador.audioSession) {
    try {
      navegador.audioSession.type = 'ambient';
    } catch {
      // No disponible en este navegador.
    }
  }

  // En WebKit solo cuentan como gesto válido `touchend` y `click`; el escuchador se mantiene vivo.
  window.addEventListener('touchend', desbloquear, { capture: true, passive: true });
  window.addEventListener('click', desbloquear, { capture: true });
  document.addEventListener('visibilitychange', reanudar);
}

/**
 * Reproduce un sonido ahora, dentro del manejador del toque que lo provoca.
 * Un sonido a la vez por acción: si coinciden dos, suena el de más rango.
 */
export function reproducir(nombre: NombreSonido): void {
  if (!activado) return;
  const ctx = obtenerContexto();
  if (!ctx || !maestra) return;
  reanudar();

  const ahora = ctx.currentTime;
  const separacion = SEPARACION_MINIMA_S[nombre];
  const anterior = ultimaVez.get(nombre);
  if (separacion !== undefined && anterior !== undefined && ahora - anterior < separacion) return;

  if (ultimo && ahora - ultimo.cuando < MARGEN_MISMA_ACCION_S) {
    if (RANGO.indexOf(nombre) >= RANGO.indexOf(ultimo.nombre)) return;
    ultimo.detener();
  }

  const detener = tocar(ctx, maestra, RECETAS[nombre], ahora);
  ultimo = { nombre, cuando: ahora, detener };
  ultimaVez.set(nombre, ahora);
}

/**
 * Programa un sonido sobre el reloj del audio, no con temporizadores de JavaScript.
 * Devuelve la función que lo cancela.
 */
export function programar(nombre: NombreSonido, dentroDeSegundos: number): () => void {
  if (!activado) return () => undefined;
  const ctx = obtenerContexto();
  if (!ctx || !maestra) return () => undefined;
  reanudar();
  return tocar(ctx, maestra, RECETAS[nombre], ctx.currentTime + Math.max(0, dentroDeSegundos));
}

/**
 * Programa la frase del descanso: `cuenta` en los segundos 3, 2 y 1 y
 * `fin-descanso` al terminar. Devuelve la función que cancela lo pendiente
 * (al saltar el descanso, cambiar los segundos o volver de segundo plano).
 */
export function programarDescanso(segundosRestantes: number): () => void {
  const cancelaciones: (() => void)[] = [];
  for (const antes of [3, 2, 1]) {
    const dentroDe = segundosRestantes - antes;
    if (dentroDe >= 0) cancelaciones.push(programar('cuenta', dentroDe));
  }
  cancelaciones.push(programar('fin-descanso', segundosRestantes));
  return () => cancelaciones.forEach((cancelar) => cancelar());
}

export function sonidoActivado(): boolean {
  return activado;
}

/** Activa o desactiva los sonidos. Al activarlos suena `confirmacion` como muestra (4.3). */
export function fijarSonidoActivado(nuevo: boolean): void {
  if (nuevo === activado) return;
  activado = nuevo;
  guardarPreferencia(CLAVE, nuevo ? 'si' : 'no');
  if (nuevo) reproducir('confirmacion');
  oyentes.forEach((avisar) => avisar());
}

function suscribir(avisar: () => void): () => void {
  oyentes.add(avisar);
  return () => {
    oyentes.delete(avisar);
  };
}

export function useSonidoActivado(): boolean {
  return useSyncExternalStore(suscribir, sonidoActivado);
}
