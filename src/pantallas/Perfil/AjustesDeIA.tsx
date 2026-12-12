import { useCallback, useEffect, useState } from 'react';
import type { AlmacenDeAjustes, EstadoDeGasto, Proveedor } from '../../ia';
import { Aviso } from '../../ui/Aviso';
import { Boton } from '../../ui/Boton';
import { CampoTexto } from '../../ui/CampoTexto';
import { Chip } from '../../ui/Chip';
import { Interruptor } from '../../ui/Interruptor';
import { Tarjeta } from '../../ui/Tarjeta';
import { useFechaDeHoy } from '../../ui/useFechaDeHoy';
import { cargarAjustesDeIA, cargarIA, type ModuloDeIA } from '../Expertos/cargaDeIA';
import { IA, PASOS_DE_CLAVE } from './textosDePerfil';
import './SeccionesDePerfil.css';

const PROVEEDORES: readonly Proveedor[] = ['claude', 'gemini'];

interface Estado {
  ia: ModuloDeIA;
  ajustes: AlmacenDeAjustes;
  proveedor: Proveedor;
  enmascarada: string | undefined;
  gasto: EstadoDeGasto;
  gratuito: boolean;
}

/** Convierte lo escrito («2», «2,5», «2.50») en número. `NaN` si no es una cifra. */
function leerEuros(texto: string): number {
  const limpio = texto.trim().replace(',', '.');
  return /^\d+(\.\d{1,2})?$/.test(limpio) ? Number(limpio) : Number.NaN;
}

/**
 * Perfil > Expertos con IA: proveedor, clave (enmascarada, con borrado), tope mensual obligatorio
 * y gasto del mes, guía corta para conseguir la clave (docs/ia.md, apartado 14) y la
 * recomendación de usar una clave exclusiva con límite en la cuenta del proveedor.
 *
 * La clave se escribe en un campo de contraseña y se olvida en cuanto se guarda: la pantalla
 * solo vuelve a enseñar «••••» y los cuatro últimos caracteres. Toda la capa de IA se carga con `import()`.
 */
export function AjustesDeIA() {
  const hoy = useFechaDeHoy();
  const [estado, setEstado] = useState<Estado | null>(null);
  const [fallo, setFallo] = useState(false);
  const [clave, setClave] = useState('');
  const [errorDeClave, setErrorDeClave] = useState<string | undefined>(undefined);
  const [tope, setTope] = useState('');
  const [errorDeTope, setErrorDeTope] = useState<string | undefined>(undefined);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  const leer = useCallback(async () => {
    const [ia, ajustes] = await Promise.all([cargarIA(), cargarAjustesDeIA()]);
    const proveedor = (await ia.leerProveedor(ajustes)) ?? 'claude';
    const [enmascarada, gasto, gratuito] = await Promise.all([
      ia.leerClaveEnmascarada(ajustes, proveedor),
      ia.estadoDeGasto(ajustes, hoy),
      ajustes.leer(ia.AJUSTE.geminiGratuito),
    ]);
    setEstado({ ia, ajustes, proveedor, enmascarada, gasto, gratuito: gratuito === true });
    return { ia, gasto };
  }, [hoy]);

  useEffect(() => {
    leer().then(
      ({ ia, gasto }) => {
        if (gasto.topeEur !== undefined) setTope(ia.numero(gasto.topeEur, Number.isInteger(gasto.topeEur) ? 0 : 2));
      },
      () => setFallo(true),
    );
  }, [leer]);

  if (fallo) {
    return (
      <Tarjeta titulo={IA.titulo} apoyo={IA.apoyo}>
        <p className="ajustes__problema" role="alert">
          {IA.noSeCargo}
        </p>
      </Tarjeta>
    );
  }
  if (estado === null) return <Tarjeta titulo={IA.titulo} apoyo={IA.apoyo} />;

  const { ia, ajustes, proveedor, enmascarada, gasto, gratuito } = estado;
  const maximo = ia.euros(ia.TOPE_MAXIMO_EUR);

  async function elegirProveedor(nuevo: Proveedor) {
    if (nuevo === proveedor) return;
    setErrorDeClave(undefined);
    await ia.guardarProveedor(ajustes, nuevo);
    await leer();
  }

  async function guardarLaClave() {
    setOcupado(true);
    setErrorDeClave(undefined);
    try {
      const r = await ia.guardarClave(ajustes, proveedor, clave);
      if (!r.ok) {
        setErrorDeClave(ia.textoDeClaveMalEscrita(proveedor));
        return;
      }
      await ia.guardarProveedor(ajustes, proveedor);
      setClave('');
      setAviso(IA.claveGuardada);
      await leer();
    } finally {
      setOcupado(false);
    }
  }

  async function borrarLaClave() {
    setOcupado(true);
    try {
      await ia.borrarClave(ajustes, proveedor);
      setAviso(IA.claveBorrada);
      await leer();
    } finally {
      setOcupado(false);
    }
  }

  async function guardarElTope() {
    setErrorDeTope(undefined);
    const valor = leerEuros(tope);
    const r = Number.isNaN(valor) ? { ok: false } : await ia.guardarTope(ajustes, valor);
    if (!r.ok) {
      setErrorDeTope(IA.topeNoValido(maximo));
      return;
    }
    setAviso(IA.topeGuardado);
    await leer();
  }

  async function cambiarGratuito(activado: boolean) {
    await ajustes.guardar(ia.AJUSTE.geminiGratuito, activado);
    await leer();
  }

  const lineaDeGasto =
    gasto.topeEur !== undefined ? IA.gastoDelMes(ia.euros(gasto.gastadoEur), ia.euros(gasto.topeEur)) : IA.gastoSinTope(ia.euros(gasto.gastadoEur));
  const avisoDeGasto = ia.textoDeGasto(gasto);

  return (
    <div id="ajustes-ia">
      <Tarjeta titulo={IA.titulo} apoyo={IA.apoyo}>
        <div className="ajustes">
          <div className="ajustes__grupo" role="group" aria-label={IA.proveedor}>
            <p className="ajustes__rotulo" aria-hidden="true">
              {IA.proveedor}
            </p>
            <div className="ajustes__opciones">
              {PROVEEDORES.map((p) => (
                <Chip key={p} variante="seleccion" seleccionado={p === proveedor} onClick={() => void elegirProveedor(p)}>
                  {ia.NOMBRE_DE_PROVEEDOR[p]}
                </Chip>
              ))}
            </div>
          </div>

          {enmascarada !== undefined ? (
            <div className="ajustes__fila">
              <div className="ajustes__textos">
                <p className="ajustes__rotulo">{IA.claveGuardadaRotulo}</p>
                <p className="ajustes__valor" data-prueba="clave-enmascarada">
                  {enmascarada}
                </p>
              </div>
              <Boton variante="texto" tamano="compacto" disabled={ocupado} onClick={() => void borrarLaClave()}>
                {IA.borrarClave}
              </Boton>
            </div>
          ) : (
            <form
              className="ajustes__formulario"
              onSubmit={(e) => {
                e.preventDefault();
                void guardarLaClave();
              }}
            >
              <CampoTexto
                rotulo={`${IA.clave} (${ia.NOMBRE_DE_PROVEEDOR[proveedor]})`}
                type="password"
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                valor={clave}
                alCambiar={setClave}
                ayuda={IA.claveAyuda}
                {...(errorDeClave !== undefined ? { error: errorDeClave } : {})}
              />
              <Boton type="submit" variante="secundario" anchoCompleto cargando={ocupado} disabled={ocupado || clave.trim() === ''}>
                {IA.guardarClave}
              </Boton>
            </form>
          )}

          <form
            className="ajustes__formulario"
            onSubmit={(e) => {
              e.preventDefault();
              void guardarElTope();
            }}
          >
            <CampoTexto
              rotulo={IA.tope}
              inputMode="decimal"
              autoComplete="off"
              valor={tope}
              alCambiar={setTope}
              ayuda={IA.topeAyuda(maximo)}
              {...(errorDeTope !== undefined ? { error: errorDeTope } : {})}
            />
            <Boton type="submit" variante="secundario" anchoCompleto disabled={tope.trim() === ''}>
              {IA.guardarTope}
            </Boton>
          </form>

          <div className="ajustes__textos" role="status">
            <p className="ajustes__valor">{lineaDeGasto}</p>
            <p className="ajustes__nota">{IA.reinicio(ia.diaYMes(gasto.fechaDeReinicio))}</p>
            {avisoDeGasto !== undefined && <p className="ajustes__nota">{avisoDeGasto.texto}</p>}
          </div>

          {proveedor === 'gemini' && (
            <Interruptor etiqueta={IA.geminiGratuito} descripcion={IA.geminiGratuitoAyuda} activado={gratuito} alCambiar={(v) => void cambiarGratuito(v)} />
          )}

          <p className="ajustes__recomendacion">{IA.recomendacion}</p>

          <details className="ajustes__guia">
            <summary className="ajustes__guia-titulo">{IA.guiaTitulo}</summary>
            <ol className="ajustes__pasos">
              {PASOS_DE_CLAVE[proveedor].map((paso) => (
                <li key={paso}>{paso}</li>
              ))}
            </ol>
          </details>
        </div>
      </Tarjeta>
      <Aviso abierto={aviso !== null} variante="informativo" texto={aviso ?? ''} alCerrar={() => setAviso(null)} />
    </div>
  );
}
