/**
 * «He comido fuera» desde Hoy. Se carga con `lazy` (PantallaHoy.tsx).
 *
 * Se elige la comida y se escribe una estimación de calorías. El motor (`diaTrasImprevisto`) dice
 * cuánto conviene que sume lo que queda de hoy, siempre entre el 60 % y el 140 % de lo previsto;
 * lo que sobre o falte se queda en este día y mañana sigue el plan de siempre (T4). Al apuntar se
 * guarda la comida como «fuera», aproximada.
 */
import { useMemo, useState } from 'react';
import { diaTrasImprevisto, TEXTOS_DE_SEGURIDAD } from '../../motor/progreso';
import type { Cantidades } from '../../motor/progreso';
import { Boton } from '../../ui/Boton';
import { CampoTexto } from '../../ui/CampoTexto';
import { leerCifra } from '../Progreso/cifras';
import { apuntarComidaFuera } from './diaDePlanes';
import type { DiaDePlanes } from './diaDePlanes';
import { T_DIA, textoParaLoPendiente } from './textosDelDia';

const KCAL_MAXIMAS = 5000;
const CERO: Cantidades = { kcal: 0, proteinaG: 0, grasaG: 0, carbohidratosG: 0 };

function sumar(a: Cantidades, b: Cantidades): Cantidades {
  return { kcal: a.kcal + b.kcal, proteinaG: a.proteinaG + b.proteinaG, grasaG: a.grasaG + b.grasaG, carbohidratosG: a.carbohidratosG + b.carbohidratosG };
}

export type FinDeComidaFuera = 'apuntada' | 'cancelada' | 'fallo';

/** La opción «He comido fuera» de la hoja «¿Qué ha cambiado?». */
export function BotonComidaFuera({ alPulsar }: { alPulsar: () => void }) {
  return (
    <Boton variante="secundario" dominio="nutricion" anchoCompleto onClick={alPulsar}>
      {T_DIA.heComidoFuera}
    </Boton>
  );
}

interface ComidaFueraProps {
  hoy: string;
  planes: DiaDePlanes;
  alTerminar: (fin: FinDeComidaFuera) => void;
}

export default function ComidaFuera({ hoy, planes, alTerminar }: ComidaFueraProps) {
  const [posicion, setPosicion] = useState<number | null>(planes.pendientes[0]?.posicion ?? null);
  const [texto, setTexto] = useState('');
  const [error, setError] = useState<string | undefined>(undefined);
  const [kcal, setKcal] = useState<number | null>(null);
  const [guardando, setGuardando] = useState(false);
  const elegida = planes.pendientes.find((p) => p.posicion === posicion) ?? null;

  // Lo que dice el motor del resto del día con esa estimación. Solo se sabe la energía: los macros cuentan como desconocidos.
  const resultado = useMemo(() => {
    if (kcal === null || elegida === null || planes.dieta === null) return null;
    const pendiente = planes.pendientes.filter((p) => p.posicion !== elegida.posicion).reduce((t, p) => sumar(t, p.objetivo), CERO);
    const r = diaTrasImprevisto({
      objetivo: planes.dieta.objetivo,
      consumido: sumar(planes.consumido, { ...CERO, kcal }),
      macrosDesconocidos: ['proteinaG', 'grasaG', 'carbohidratosG'],
      pendiente,
    });
    return r.ok ? { dia: r.dia, quedanComidas: pendiente.kcal > 0 } : null;
  }, [kcal, elegida, planes]);

  function ver(): void {
    if (elegida === null) {
      setError(T_DIA.elegirComida);
      return;
    }
    const leido = leerCifra(texto, 0, KCAL_MAXIMAS);
    if (!leido.ok) {
      setError(T_DIA.kcalError);
      return;
    }
    setKcal(leido.valor);
  }

  async function apuntar(): Promise<void> {
    if (elegida === null || kcal === null) return;
    setGuardando(true);
    try {
      alTerminar((await apuntarComidaFuera(hoy, elegida, kcal)) ? 'apuntada' : 'fallo');
    } catch {
      alTerminar('fallo');
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="hoy-hoja">
      <fieldset className="hoy-opciones">
        <legend className="hoy-texto hoy-texto--fuerte">{T_DIA.queComida}</legend>
        {planes.pendientes.map((p) => (
          <label key={p.posicion} className="hoy-opcion">
            <input
              type="radio"
              name="comida-fuera"
              className="hoy-opcion__marca"
              checked={posicion === p.posicion}
              onChange={() => {
                setPosicion(p.posicion);
                setKcal(null);
                setError(undefined);
              }}
            />
            <span>{p.nombre}</span>
          </label>
        ))}
      </fieldset>
      <CampoTexto
        rotulo={T_DIA.kcalAproximadas}
        valor={texto}
        alCambiar={(valor) => {
          setTexto(valor);
          setKcal(null);
          setError(undefined);
        }}
        inputMode="numeric"
        autoComplete="off"
        dominio="nutricion"
        ayuda={T_DIA.kcalAyuda}
        error={error}
      />
      {resultado === null ? (
        <Boton variante="secundario" dominio="nutricion" anchoCompleto onClick={ver}>
          {T_DIA.verComoQueda}
        </Boton>
      ) : (
        <div className="hoy-resultado" role="status">
          {resultado.quedanComidas && <p className="hoy-texto">{textoParaLoPendiente(resultado.dia.paraLoPendiente.kcal)}</p>}
          {resultado.dia.estado === 'por-encima' ? (
            <p className="hoy-texto">{TEXTOS_DE_SEGURIDAD['hoy-por-encima'].texto}</p>
          ) : (
            <>
              {resultado.dia.estado === 'bajo-el-minimo' && <p className="hoy-texto hoy-texto--fuerte">{T_DIA.bajoElMinimo}</p>}
              <p className="hoy-texto">{T_DIA.mananaIgual}</p>
            </>
          )}
          <div className="hoy-acciones">
            <Boton dominio="nutricion" anchoCompleto cargando={guardando} onClick={() => void apuntar()}>
              {T_DIA.apuntar}
            </Boton>
            <Boton variante="texto" anchoCompleto disabled={guardando} onClick={() => alTerminar('cancelada')}>
              {T_DIA.cancelar}
            </Boton>
          </div>
        </div>
      )}
    </div>
  );
}
