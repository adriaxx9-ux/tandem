import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { BarcodeIcon, CameraSlashIcon } from '@phosphor-icons/react';
import { Boton } from '../ui/Boton';
import { CampoTexto } from '../ui/CampoTexto';
import { EstadoVacio } from '../ui/EstadoVacio';
import { IndicadorGiratorio } from '../ui/IndicadorGiratorio';
import type { Dominio } from '../ui/dominio';
import { normalizarCodigo } from './ean';
import type { LectorDeCodigos } from './lectorDelNavegador';
import { TEXTOS_DE_ESCANER as T } from './textosDeEscaner';
import './EscanerDeCodigos.css';

export type OrigenDeLaLectura = 'camara' | 'manual';

interface EscanerDeCodigosProps {
  /** Se llama una sola vez por lectura, con el código ya comprobado (dígito de control incluido). */
  alLeer: (codigo: string, origen: OrigenDeLaLectura) => void;
  /** Si se indica, aparece el botón «Cerrar». */
  alCerrar?: () => void;
  /** Mientras es `true` (por ejemplo, durante la búsqueda del producto) la cámara se apaga. */
  enPausa?: boolean;
  dominio?: Dominio;
}

type EstadoDeCamara = 'preparando' | 'activa' | 'leido' | 'denegada' | 'sin-camara' | 'error';

/** Milisegundos entre dos intentos de lectura: suficiente para leer al vuelo sin calentar el teléfono. */
const PAUSA_ENTRE_LECTURAS_MS = 150;

function motivoDeFallo(error: unknown): EstadoDeCamara {
  const nombre = error instanceof DOMException ? error.name : '';
  if (nombre === 'NotAllowedError' || nombre === 'SecurityError') return 'denegada';
  if (nombre === 'NotFoundError' || nombre === 'OverconstrainedError') return 'sin-camara';
  return 'error';
}

/**
 * Escáner de códigos de barras con la cámara y, siempre a la vista, la escritura a mano del
 * código. No busca el producto: entrega el código a quien lo use (`buscarProducto`).
 *
 * La cámara se apaga al leer un código, al salir de la pantalla y cuando la app pasa a segundo
 * plano (iOS la corta igualmente y a la vuelta puede quedar en negro: se vuelve a pedir).
 */
export function EscanerDeCodigos({ alLeer, alCerrar, enPausa = false, dominio = 'nutricion' }: EscanerDeCodigosProps) {
  const video = useRef<HTMLVideoElement>(null);
  const [estado, setEstado] = useState<EstadoDeCamara>('preparando');
  const [intento, setIntento] = useState(0);
  const [visible, setVisible] = useState(() => document.visibilityState === 'visible');
  const [escrito, setEscrito] = useState('');
  const [errorDeCodigo, setErrorDeCodigo] = useState<string | undefined>(undefined);

  // `alLeer` suele cambiar en cada render del padre: la cámara no debe reiniciarse por eso.
  const entregar = useRef(alLeer);
  useEffect(() => {
    entregar.current = alLeer;
  });

  useEffect(() => {
    const alCambiar = () => setVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', alCambiar);
    return () => document.removeEventListener('visibilitychange', alCambiar);
  }, []);

  const encendida = visible && !enPausa;

  useEffect(() => {
    if (!encendida) return;
    const elemento = video.current;
    if (!elemento) return;
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      setEstado('sin-camara');
      return;
    }

    let vigente = true;
    let flujo: MediaStream | null = null;
    let espera = 0;
    setEstado('preparando');

    const apagar = () => {
      window.clearTimeout(espera);
      flujo?.getTracks().forEach((pista) => pista.stop());
      flujo = null;
      elemento.srcObject = null;
    };

    const leerSinParar = (lector: LectorDeCodigos) => {
      const paso = async () => {
        if (!vigente) return;
        let codigo: string | null = null;
        try {
          // HAVE_CURRENT_DATA: hay un fotograma que mirar.
          if (elemento.readyState >= 2) codigo = await lector.leer(elemento);
        } catch {
          codigo = null;
        }
        if (!vigente) return;
        if (codigo !== null) {
          vigente = false;
          apagar();
          setEstado('leido');
          entregar.current(codigo, 'camara');
          return;
        }
        espera = window.setTimeout(paso, PAUSA_ENTRE_LECTURAS_MS);
      };
      void paso();
    };

    const encender = async () => {
      try {
        // La librería del lector solo se descarga aquí, al abrir el escáner.
        const [nuevoFlujo, { crearLector }] = await Promise.all([
          navigator.mediaDevices.getUserMedia({
            audio: false,
            video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
          }),
          import('./lectorDelNavegador'),
        ]);
        if (!vigente) {
          nuevoFlujo.getTracks().forEach((pista) => pista.stop());
          return;
        }
        flujo = nuevoFlujo;
        elemento.srcObject = nuevoFlujo;
        await elemento.play();
        const lector = await crearLector();
        if (!vigente) return;
        setEstado('activa');
        leerSinParar(lector);
      } catch (error) {
        if (!vigente) return;
        apagar();
        setEstado(motivoDeFallo(error));
      }
    };
    void encender();

    return () => {
      vigente = false;
      apagar();
    };
  }, [encendida, intento]);

  const reintentar = useCallback(() => setIntento((numero) => numero + 1), []);

  const enviarEscrito = (evento: FormEvent) => {
    evento.preventDefault();
    const codigo = normalizarCodigo(escrito);
    if (!codigo.ok) {
      setErrorDeCodigo(T.errorDeCodigo[codigo.motivo]);
      return;
    }
    setErrorDeCodigo(undefined);
    alLeer(codigo.codigo, 'manual');
  };

  // Con la cámara apagada (en pausa o en segundo plano) no se enseña ni el vídeo ni el marco.
  const activa = encendida && estado === 'activa';
  const fallo = estado === 'denegada' ? T.denegada : estado === 'sin-camara' ? T.sinCamara : estado === 'error' ? T.errorDeCamara : null;

  return (
    <div className="escaner" data-dominio={dominio}>
      <div className="escaner__visor" data-activa={activa || undefined}>
        {/* `playsInline` y `muted`: sin ellos, iOS abre el vídeo a pantalla completa o no lo arranca. */}
        <video ref={video} className="escaner__video" playsInline muted autoPlay aria-hidden="true" />
        {activa && <span className="escaner__marco" aria-hidden="true" />}
        {estado === 'preparando' && encendida && (
          <span className="escaner__espera">
            <IndicadorGiratorio etiqueta={T.preparando} />
          </span>
        )}
        {estado === 'leido' && encendida && (
          <Boton variante="secundario" tamano="compacto" dominio={dominio} onClick={reintentar}>
            {T.leerOtro}
          </Boton>
        )}
        {fallo && (
          <div className="escaner__fallo">
            <EstadoVacio
              compacto
              icono={<CameraSlashIcon className="icono icono--m" aria-hidden="true" />}
              titulo={fallo.titulo}
              texto={fallo.texto}
              accion={
                estado === 'error' ? (
                  <Boton variante="secundario" tamano="compacto" dominio={dominio} onClick={reintentar}>
                    {T.reintentar}
                  </Boton>
                ) : undefined
              }
            />
          </div>
        )}
      </div>

      <p className="escaner__guia" role="status">
        {activa ? T.guia : ''}
      </p>

      <form className="escaner__manual" onSubmit={enviarEscrito} noValidate>
        <CampoTexto
          rotulo={T.manual.rotulo}
          valor={escrito}
          alCambiar={(valor) => {
            setEscrito(valor);
            setErrorDeCodigo(undefined);
          }}
          ayuda={T.manual.ayuda}
          error={errorDeCodigo}
          dominio={dominio}
          inputMode="numeric"
          autoComplete="off"
          enterKeyHint="search"
          maxLength={20}
        />
        <Boton type="submit" variante="secundario" dominio={dominio} icono={<BarcodeIcon className="icono icono--s" aria-hidden="true" />} anchoCompleto>
          {T.manual.boton}
        </Boton>
      </form>

      {alCerrar && (
        <Boton variante="texto" onClick={alCerrar} anchoCompleto>
          {T.cerrar}
        </Boton>
      )}
    </div>
  );
}
