/**
 * Elige con qué se leen los códigos en este navegador: la API estándar `BarcodeDetector` si
 * existe y lee EAN-13, o zxing-wasm si no (lo normal en el iPhone). Depende del navegador: sin
 * pruebas automáticas.
 */
import urlDelWasm from 'zxing-wasm/reader/zxing_reader.wasm?url';
import { normalizarCodigo } from './ean';
import { leerCodigoConZxing, prepararZxing } from './lectorZxing';

export interface LectorDeCodigos {
  origen: 'nativo' | 'zxing';
  /** Lee el código que se ve en el fotograma actual del vídeo, si hay alguno. */
  leer(video: HTMLVideoElement): Promise<string | null>;
}

interface DetectorNativo {
  detect(fuente: HTMLVideoElement): Promise<{ rawValue: string }[]>;
}

interface ConstructorDeDetector {
  new (opciones?: { formats: string[] }): DetectorNativo;
  getSupportedFormats(): Promise<string[]>;
}

const FORMATOS_NATIVOS = ['ean_13', 'ean_8', 'upc_a'];

/** Parte central del fotograma que se analiza: la guía de la pantalla marca esa zona. */
const ANCHO_ANALIZADO = 0.9;
const ALTO_ANALIZADO = 0.6;

async function crearNativo(): Promise<LectorDeCodigos | null> {
  const Detector = (globalThis as { BarcodeDetector?: ConstructorDeDetector }).BarcodeDetector;
  if (Detector === undefined) return null;
  try {
    const admitidos = await Detector.getSupportedFormats();
    if (!admitidos.includes('ean_13')) return null;
    const detector = new Detector({ formats: FORMATOS_NATIVOS.filter((formato) => admitidos.includes(formato)) });
    return {
      origen: 'nativo',
      async leer(video) {
        for (const hallado of await detector.detect(video)) {
          const codigo = normalizarCodigo(hallado.rawValue);
          if (codigo.ok) return codigo.codigo;
        }
        return null;
      },
    };
  } catch {
    return null;
  }
}

function crearConZxing(): LectorDeCodigos {
  prepararZxing({ url: urlDelWasm });
  const lienzo = document.createElement('canvas');
  const contexto = lienzo.getContext('2d', { willReadFrequently: true });
  return {
    origen: 'zxing',
    async leer(video) {
      const { videoWidth: ancho, videoHeight: alto } = video;
      if (!contexto || ancho === 0 || alto === 0) return null;
      const anchoZona = Math.round(ancho * ANCHO_ANALIZADO);
      const altoZona = Math.round(alto * ALTO_ANALIZADO);
      lienzo.width = anchoZona;
      lienzo.height = altoZona;
      contexto.drawImage(video, Math.round((ancho - anchoZona) / 2), Math.round((alto - altoZona) / 2), anchoZona, altoZona, 0, 0, anchoZona, altoZona);
      return leerCodigoConZxing(contexto.getImageData(0, 0, anchoZona, altoZona));
    },
  };
}

export async function crearLector(): Promise<LectorDeCodigos> {
  return (await crearNativo()) ?? crearConZxing();
}
