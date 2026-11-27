import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { animate, useInView, useMotionValue, useMotionValueEvent } from 'motion/react';
import { CheckIcon } from '@phosphor-icons/react';
import type { Dominio } from './dominio';
import { pulso, useMovimiento } from './movimiento';
import './AnilloDia.css';

/* Geometría del anillo partido (02-interfaz.md, 6.6): lienzo de 232, centro (116, 116), radio 106. */
const LIENZO = 232;
const CENTRO = 116;
const RADIO = 106;
/** La pista ocupa de 0,075 a 0,925 de cada mitad: deja dos huecos en diagonal, como en el icono. */
const INICIO = 0.075;
const TRAMO = 0.85;
const MITAD_ENTRENO = 'M41.05 41.05 A106 106 0 0 1 190.95 190.95';
const MITAD_NUTRICION = 'M190.95 190.95 A106 106 0 0 1 41.05 41.05';
/** Ángulo de pantalla (horario, desde las tres) en el que empieza cada mitad. */
const ANGULO_ENTRENO = 225;
const ANGULO_NUTRICION = 45;

/** Posición, en porcentaje del lienzo, del extremo final de una mitad llena. */
function extremoFinal(anguloInicial: number): CSSProperties {
  const angulo = ((anguloInicial + 180 * (INICIO + TRAMO)) * Math.PI) / 180;
  return {
    insetInlineStart: `${((CENTRO + RADIO * Math.cos(angulo)) / LIENZO) * 100}%`,
    insetBlockStart: `${((CENTRO + RADIO * Math.sin(angulo)) / LIENZO) * 100}%`,
  };
}

const FIN_ENTRENO = extremoFinal(ANGULO_ENTRENO);
const FIN_NUTRICION = extremoFinal(ANGULO_NUTRICION);

interface AnilloDiaProps {
  /** Progreso de la sesión del día (0 a 1): mitad lima, arriba a la derecha. */
  sesion: number;
  /** Calorías registradas frente al objetivo (0 a 1, o más si se pasa): mitad naranja, abajo a la izquierda. */
  calorias: number;
  /** Día de descanso: la mitad lima no pide nada y queda atenuada. El día se completa solo con la nutrición. */
  descanso?: boolean;
  /** Lectura para VoiceOver: «Calorías: 1060 de 2300. Sesión: 3 de 6 ejercicios». */
  lectura: string;
  /** Dominio del halo: el de la acción principal de la pantalla. Sin él, no hay halo. */
  halo?: Dominio;
  /** Centro: la cifra héroe y su etiqueta. */
  children?: ReactNode;
  /** Tocar la mitad superior derecha lleva a Entrenamiento. */
  alTocarEntreno?: () => void;
  /** Tocar la mitad inferior izquierda lleva a Dieta. */
  alTocarDieta?: () => void;
}

/**
 * Anillo partido de la pantalla Hoy: la misma forma del icono. Es una de las
 * tres excepciones a «un componente, un acento». Cuando el día está completo,
 * los huecos se cierran y queda un anillo entero (una sola celebración).
 */
export function AnilloDia({
  sesion,
  calorias,
  descanso = false,
  lectura,
  halo,
  children,
  alTocarEntreno,
  alTocarDieta,
}: AnilloDiaProps) {
  const mov = useMovimiento();
  const raiz = useRef<HTMLDivElement>(null);
  const dibujo = useRef<HTMLDivElement>(null);
  const pistaEntreno = useRef<SVGPathElement>(null);
  const rellenoEntreno = useRef<SVGPathElement>(null);
  const pistaNutricion = useRef<SVGPathElement>(null);
  const rellenoNutricion = useRef<SVGPathElement>(null);
  const brillo = useRef<SVGCircleElement>(null);
  const enVista = useInView(raiz, { once: true, amount: 0.5 });

  const progresoEntreno = useMotionValue(0);
  const progresoNutricion = useMotionValue(0);
  /** 0: mitades separadas por los huecos. 1: anillo cerrado. */
  const cierre = useMotionValue(0);
  const yaLleno = useRef(false);
  const [asentado, setAsentado] = useState(false);

  const objetivoEntreno = descanso ? 0 : Math.max(0, Math.min(sesion, 1));
  const objetivoNutricion = Math.max(0, Math.min(calorias, 1));
  const diaCompleto = (descanso || sesion >= 1) && calorias >= 1;

  const pintar = (): void => {
    const c = cierre.get();
    const inicio = INICIO * (1 - c);
    const tramo = TRAMO + (1 - TRAMO) * c;
    const mitades = [
      { pista: pistaEntreno.current, relleno: rellenoEntreno.current, p: progresoEntreno.get() },
      { pista: pistaNutricion.current, relleno: rellenoNutricion.current, p: progresoNutricion.get() },
    ];
    for (const { pista, relleno, p } of mitades) {
      if (!pista || !relleno) continue;
      pista.style.strokeDasharray = `${tramo} 2`;
      pista.style.strokeDashoffset = `${-inicio}`;
      relleno.style.strokeDasharray = `${tramo * Math.max(0, Math.min(p, 1))} 2`;
      relleno.style.strokeDashoffset = `${-inicio}`;
      relleno.style.opacity = p > 0.001 ? '1' : '0';
    }
  };

  useMotionValueEvent(progresoEntreno, 'change', pintar);
  useMotionValueEvent(progresoNutricion, 'change', pintar);
  useMotionValueEvent(cierre, 'change', pintar);
  useLayoutEffect(pintar);

  const { reducido } = mov;
  const { datos, lenta, rapida, retardoCorto } = mov.t.dur;
  const curvaDatos = mov.t.curva.datos;
  const { pulsoAnillo } = mov.t.escala;
  const opacidadBrillo = mov.t.opacidad.brillo;

  useEffect(() => {
    if (!enVista) return;
    setAsentado(false);

    if (reducido) {
      progresoEntreno.set(objetivoEntreno);
      progresoNutricion.set(objetivoNutricion);
      cierre.set(diaCompleto ? 1 : 0);
      yaLleno.current = true;
      setAsentado(true);
      const fundido = dibujo.current
        ? animate(dibujo.current, { opacity: [0, 1] }, { duration: rapida, ease: 'linear' })
        : null;
      return () => fundido?.complete();
    }

    const primera = !yaLleno.current;
    const transicion = { duration: primera ? datos : lenta, ease: curvaDatos, delay: primera ? retardoCorto : 0 };
    let cierreEnCurso: { stop: () => void } | null = null;

    const alLlenar = (): void => {
      yaLleno.current = true;
      setAsentado(true);
      // Día completo: los dos huecos se cierran y el anillo entero da un pulso con brillo.
      cierreEnCurso = animate(cierre, diaCompleto ? 1 : 0, {
        duration: lenta,
        ease: curvaDatos,
        onComplete: () => {
          if (!diaCompleto) return;
          pulso(dibujo.current, pulsoAnillo, 'vivo');
          if (brillo.current) {
            animate(brillo.current, { opacity: [0, opacidadBrillo, 0] }, { duration: lenta, ease: 'linear' });
          }
        },
      });
    };

    const entreno = animate(progresoEntreno, objetivoEntreno, transicion);
    const nutricion = animate(progresoNutricion, objetivoNutricion, { ...transicion, onComplete: alLlenar });
    return () => {
      entreno.stop();
      nutricion.stop();
      cierreEnCurso?.stop();
    };
  }, [
    enVista,
    objetivoEntreno,
    objetivoNutricion,
    diaCompleto,
    reducido,
    datos,
    lenta,
    rapida,
    retardoCorto,
    curvaDatos,
    pulsoAnillo,
    opacidadBrillo,
    progresoEntreno,
    progresoNutricion,
    cierre,
  ]);

  const entrenoCumplido = asentado && !descanso && sesion >= 1 && !diaCompleto;
  const nutricionCumplida = asentado && calorias === 1 && !diaCompleto;
  const caloriasDesbordadas = asentado && calorias > 1 && !diaCompleto;

  return (
    <div ref={raiz} className="anillo-dia">
      {halo && <span className="anillo-dia__halo" data-dominio={halo} aria-hidden="true" />}
      <div ref={dibujo} className="anillo-dia__dibujo">
        <svg
          className="anillo-dia__svg"
          viewBox={`0 0 ${LIENZO} ${LIENZO}`}
          role="img"
          aria-label={lectura}
          focusable="false"
        >
          <g className="anillo-dia__mitad" data-dominio="entreno" data-atenuada={descanso || undefined}>
            <path ref={pistaEntreno} className="anillo-dia__pista" d={MITAD_ENTRENO} pathLength={1} />
            <path ref={rellenoEntreno} className="anillo-dia__relleno" d={MITAD_ENTRENO} pathLength={1} />
          </g>
          <g className="anillo-dia__mitad" data-dominio="nutricion">
            <path ref={pistaNutricion} className="anillo-dia__pista" d={MITAD_NUTRICION} pathLength={1} />
            <path ref={rellenoNutricion} className="anillo-dia__relleno" d={MITAD_NUTRICION} pathLength={1} />
          </g>
          <circle ref={brillo} className="anillo-dia__brillo" cx={CENTRO} cy={CENTRO} r={RADIO} />
        </svg>
        {entrenoCumplido && (
          <span className="anillo-dia__fin" data-dominio="entreno" style={FIN_ENTRENO}>
            <CheckIcon className="icono icono--xs" weight="bold" aria-hidden="true" />
          </span>
        )}
        {nutricionCumplida && (
          <span className="anillo-dia__fin" data-dominio="nutricion" style={FIN_NUTRICION}>
            <CheckIcon className="icono icono--xs" weight="bold" aria-hidden="true" />
          </span>
        )}
        {caloriasDesbordadas && <span className="anillo-dia__fin anillo-dia__fin--desborde" style={FIN_NUTRICION} />}
      </div>
      {children && <div className="anillo-dia__centro">{children}</div>}
      {alTocarEntreno && (
        <button
          type="button"
          className="anillo-dia__zona anillo-dia__zona--entreno"
          onClick={alTocarEntreno}
          aria-label="Ir a Entrenamiento"
        />
      )}
      {alTocarDieta && (
        <button
          type="button"
          className="anillo-dia__zona anillo-dia__zona--dieta"
          onClick={alTocarDieta}
          aria-label="Ir a Dieta"
        />
      )}
    </div>
  );
}
