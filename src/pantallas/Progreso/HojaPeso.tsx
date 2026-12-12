import { useState } from 'react';
import { registrarPesaje } from '../../datos/progreso/pesajes';
import { TEXTOS_DE_SEGURIDAD } from '../../motor/progreso';
import { LIMITES } from '../../motor/validacion';
import { Boton } from '../../ui/Boton';
import { CampoTexto } from '../../ui/CampoTexto';
import { HojaInferior } from '../../ui/HojaInferior';
import { horaDe, kg, leerCifra } from './cifras';

/*
 * NUEVO (frontend, pendiente del redactor): consejo de cómo pesarse (RP3 del revisor,
 * docs/referencias.md, apartado 22: «por la mañana, tras ir al baño y antes de desayunar,
 * siempre igual») y mensajes del campo.
 */
export const CONSEJO_DE_PESAJE = 'Pésate por la mañana, después de ir al baño y antes de desayunar, siempre en las mismas condiciones.';
const ERROR_DE_PESO = `Escribe tu peso en kilos, entre ${LIMITES.pesoKg.min} y ${LIMITES.pesoKg.max}. Por ejemplo, 72,5.`;
const NO_SE_PUDO_GUARDAR = 'No se ha podido guardar. Inténtalo de nuevo.';

/**
 * El consejo de pesaje completo: cómo pesarse y los tres textos del revisor, que van siempre
 * juntos (RP3). Nunca pide pesarse a diario.
 */
export function ConsejoDePesaje() {
  return (
    <div className="progreso-consejo">
      <p>{CONSEJO_DE_PESAJE}</p>
      <p>{TEXTOS_DE_SEGURIDAD['pesaje-semanal'].texto}</p>
      <p>{TEXTOS_DE_SEGURIDAD['pesaje-mas-fiable'].texto}</p>
      <p>{TEXTOS_DE_SEGURIDAD['pesaje-suelto'].texto}</p>
    </div>
  );
}

interface HojaPesoProps {
  abierta: boolean;
  alCerrar: () => void;
  hoy: string;
  /** El último peso apuntado, para dejarlo ya escrito (01-identidad-y-flujos.md, 6.4). */
  ultimoKg: number | null;
  /** Tras guardar: la pantalla vuelve a leer y avisa con «Peso registrado». */
  alGuardar: () => void;
}

/** Hoja para registrar el peso de hoy. La comparten Hoy y Progreso. */
export function HojaPeso({ abierta, alCerrar, hoy, ultimoKg, alGuardar }: HojaPesoProps) {
  const [texto, setTexto] = useState('');
  const [error, setError] = useState<string | undefined>(undefined);
  const [guardando, setGuardando] = useState(false);
  // Si el usuario ya ha escrito, el último peso no se vuelve a poner encima de lo escrito.
  const [tocado, setTocado] = useState(false);
  const [previo, setPrevio] = useState<{ abierta: boolean; ultimoKg: number | null }>({ abierta: false, ultimoKg: null });

  // El último peso se deja escrito durante el mismo pintado en que se abre la hoja (no en un efecto
  // posterior): así no hay un instante en que el campo está vacío y lo que se teclea se mezcla con él.
  if (previo.abierta !== abierta || previo.ultimoKg !== ultimoKg) {
    setPrevio({ abierta, ultimoKg });
    if (abierta && (!previo.abierta || !tocado)) {
      setTexto(ultimoKg === null ? '' : kg(ultimoKg));
      setError(undefined);
    }
    if (!abierta) setTocado(false);
  }

  async function guardar(): Promise<void> {
    const leido = leerCifra(texto, LIMITES.pesoKg.min, LIMITES.pesoKg.max);
    if (!leido.ok) {
      setError(ERROR_DE_PESO);
      return;
    }
    setGuardando(true);
    try {
      const r = await registrarPesaje({ fecha: hoy, hora: horaDe(new Date()), pesoKg: leido.valor });
      if (!r.ok) {
        setError(ERROR_DE_PESO);
        return;
      }
      alGuardar();
    } catch {
      setError(NO_SE_PUDO_GUARDAR);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <HojaInferior
      abierta={abierta}
      alCerrar={alCerrar}
      titulo="Registrar peso"
      pie={
        <Boton anchoCompleto cargando={guardando} onClick={() => void guardar()}>
          Guardar
        </Boton>
      }
    >
      <form
        className="progreso-hoja"
        onSubmit={(evento) => {
          evento.preventDefault();
          void guardar();
        }}
      >
        <CampoTexto
          rotulo="Peso en kilos"
          valor={texto}
          alCambiar={(valor) => {
            setTocado(true);
            setTexto(valor);
            setError(undefined);
          }}
          inputMode="decimal"
          autoComplete="off"
          enterKeyHint="done"
          {...(error !== undefined ? { error } : {})}
        />
        <ConsejoDePesaje />
      </form>
    </HojaInferior>
  );
}
