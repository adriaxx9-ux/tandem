import { lazy, Suspense, useState } from 'react';
import type { Perfil } from '../../datos/perfil';
import { Aviso } from '../../ui/Aviso';
import { Boton } from '../../ui/Boton';
import { HojaInferior } from '../../ui/HojaInferior';
import { IndicadorGiratorio } from '../../ui/IndicadorGiratorio';
import { Tarjeta } from '../../ui/Tarjeta';
import { useFechaDeHoy } from '../../ui/useFechaDeHoy';
import { formatearCifra } from '../../ui/formato';
import { SALUD } from './textosDePerfil';
import './SeccionesDePerfil.css';

/** La guía (unas 300 líneas) solo se descarga al abrirla. */
const GuiaDeAtajos = lazy(() => import('./GuiaDeAtajos'));

type Tarea = 'ninguna' | 'pegando' | 'importando' | 'enviando';

interface SaludYAtajosProps {
  perfil: Perfil;
}

/**
 * Perfil > Apple Health (docs/guia-atajos-salud.md): leer lo que deja el atajo «Tandem leer Salud»
 * (portapapeles o archivo), enviar el peso al atajo «Tandem guardar en Salud» y leer dentro de la
 * app la guía para montar los dos atajos. La lectura la hace src/salud y lo guarda src/datos/salud,
 * los dos cargados con `import()`.
 */
export function SaludYAtajos({ perfil }: SaludYAtajosProps) {
  const hoy = useFechaDeHoy();
  const [tarea, setTarea] = useState<Tarea>('ninguna');
  const [resultado, setResultado] = useState<{ ok: boolean; texto: string } | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [guia, setGuia] = useState(false);

  async function leer(origen: 'pegar' | 'importar') {
    setResultado(null);
    setTarea(origen === 'pegar' ? 'pegando' : 'importando');
    try {
      const salud = await import('../../salud');
      const r = origen === 'pegar' ? await salud.pegarDesdeSalud(hoy) : await salud.importarArchivoDeSalud(hoy);
      if (r.origen === 'lectura') {
        const motivo = r.lectura.motivo;
        if (motivo === 'cancelado') return;
        const texto =
          motivo === 'denegado'
            ? SALUD.denegado
            : motivo === 'no-disponible'
              ? SALUD.noDisponible
              : motivo === 'demasiado-grande'
                ? SALUD.demasiadoLargo
                : SALUD.sinNada;
        setResultado({ ok: false, texto });
        return;
      }
      if (!r.salud.ok) {
        const m = r.salud.motivo;
        const texto = m === 'no-reconocido' ? SALUD.noReconocido : m === 'version-no-compatible' ? SALUD.versionNueva : m === 'demasiado-largo' ? SALUD.demasiadoLargo : SALUD.sinNada;
        setResultado({ ok: false, texto });
        return;
      }
      const dias = salud.agruparPorDia(r.salud.datos);
      const { importarSalud } = await import('../../datos/salud/salud');
      const guardado = await importarSalud(dias, new Date());
      if (!guardado.ok) {
        setResultado({ ok: false, texto: SALUD.noSeGuardo });
        return;
      }
      const partes = [SALUD.resumen(dias.length, guardado.valor.nuevos)];
      if (r.salud.descartadas.length > 0) partes.push(SALUD.descartadas(r.salud.descartadas.length));
      setResultado({ ok: true, texto: partes.join(' ') });
      setAviso(SALUD.actualizados);
    } catch {
      setResultado({ ok: false, texto: SALUD.noSeGuardo });
    } finally {
      setTarea('ninguna');
    }
  }

  async function enviar() {
    setResultado(null);
    setTarea('enviando');
    try {
      const salud = await import('../../salud');
      const envio = salud.prepararEnvioASalud({ pesoKg: perfil.pesoKg });
      if (!envio.ok) {
        setResultado({ ok: false, texto: SALUD.noEnviado });
        return;
      }
      const compartido = await salud.enviarASaludCompartiendo(envio.texto);
      if (compartido === 'compartido') setAviso(SALUD.enviado);
      else if (compartido === 'no-disponible') {
        const copiado = await salud.enviarASaludPorPortapapeles(envio.texto);
        if (copiado) setAviso(SALUD.copiadoParaSalud);
        else setResultado({ ok: false, texto: SALUD.noEnviado });
      }
    } catch {
      setResultado({ ok: false, texto: SALUD.noEnviado });
    } finally {
      setTarea('ninguna');
    }
  }

  const ocupado = tarea !== 'ninguna';
  const peso = `${formatearCifra(perfil.pesoKg, Number.isInteger(perfil.pesoKg) ? 0 : 1)} kg`;

  return (
    <>
      <Tarjeta titulo={SALUD.titulo} apoyo={SALUD.apoyo}>
        <div className="ajustes">
          <div className="ajustes__acciones">
            <Boton variante="secundario" anchoCompleto cargando={tarea === 'pegando'} disabled={ocupado} onClick={() => void leer('pegar')}>
              {SALUD.pegar}
            </Boton>
            <Boton variante="secundario" anchoCompleto cargando={tarea === 'importando'} disabled={ocupado} onClick={() => void leer('importar')}>
              {SALUD.importar}
            </Boton>
          </div>

          {resultado !== null && (
            <p className={resultado.ok ? 'ajustes__correcto' : 'ajustes__problema'} role={resultado.ok ? 'status' : 'alert'}>
              {resultado.texto}
            </p>
          )}

          <div className="ajustes__acciones">
            <p className="ajustes__nota">{SALUD.enviarApoyo(peso)}</p>
            <Boton variante="secundario" anchoCompleto cargando={tarea === 'enviando'} disabled={ocupado} onClick={() => void enviar()}>
              {SALUD.enviar}
            </Boton>
          </div>

          <Boton variante="texto" anchoCompleto onClick={() => setGuia(true)}>
            {SALUD.verGuia}
          </Boton>
        </div>
      </Tarjeta>

      <HojaInferior abierta={guia} alCerrar={() => setGuia(false)} titulo={SALUD.verGuia}>
        {guia && (
          <Suspense fallback={<IndicadorGiratorio etiqueta={SALUD.verGuia} />}>
            <GuiaDeAtajos />
          </Suspense>
        )}
      </HojaInferior>

      <Aviso abierto={aviso !== null} variante="informativo" texto={aviso ?? ''} alCerrar={() => setAviso(null)} />
    </>
  );
}
