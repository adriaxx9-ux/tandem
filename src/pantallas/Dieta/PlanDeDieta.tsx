import { useMemo, useRef, useState } from 'react';
import { BasketIcon, CaretLeftIcon, CaretRightIcon, InfoIcon } from '@phosphor-icons/react';
import type { CatalogoDeAlimentos } from '../../datos/alimentos/base';
import { listaDeLaCompra, problemasDelCambio, problemasDelDia, type DiaDeDieta } from '../../motor/dieta';
import { Aviso } from '../../ui/Aviso';
import { BarraMacro } from '../../ui/BarraMacro';
import { Boton } from '../../ui/Boton';
import { Cifra } from '../../ui/Cifra';
import { Tarjeta } from '../../ui/Tarjeta';
import { formatearCifra } from '../../ui/formato';
import { useMovimiento } from '../../ui/movimiento';
import { AlergiasDelPlan } from './AlergiasDelPlan';
import { AvisosDeTextos } from './AvisosDeTextos';
import { ComidaDelDia } from './ComidaDelDia';
import { DIAS_POR_SEMANA, SEMANAS_DEL_PLAN, diasDelPlan, otraComida, type DietaDePerfil } from './dietaDePerfil';
import { conMayuscula, diaCorto, diaLargo, diaYMes, mesDe, numeroDelDia } from './fechasDeDieta';
import { HojaCambiarAlimento, type PosicionDeAlimento } from './HojaCambiarAlimento';
import { HojaListaDeLaCompra } from './HojaListaDeLaCompra';
import { TEXTOS, lineaDeApoyo } from './textosDeDieta';

type DietaConPlan = Extract<DietaDePerfil, { ok: true }>;

interface AvisoAbierto {
  texto: string;
  variante: 'deshacer' | 'error';
  clave: number;
  /** Lo que había antes del cambio, para «Deshacer». */
  antes?: { dias: DiaDeDieta[]; cambiadas: ReadonlySet<string> };
}

/** Bebidas vegetales de la base: «bebida-de-soja», «bebida-de-avena»… (T3). */
const PREFIJO_BEBIDA_VEGETAL = 'bebida-de-';

function claveDeComida(dia: number, comida: number): string {
  return `${dia}-${comida}`;
}

interface PlanDeDietaProps {
  dieta: DietaConPlan;
  catalogo: CatalogoDeAlimentos;
}

/**
 * El plan del mes: tira de la semana, resumen del día frente al objetivo, comidas con sus
 * cambios y lista de la compra. Los cambios viven solo en memoria en esta versión.
 */
export function PlanDeDieta({ dieta, catalogo }: PlanDeDietaProps) {
  const mov = useMovimiento();
  const [dias, setDias] = useState<DiaDeDieta[]>(() => diasDelPlan(dieta.plan));
  const [seleccion, setSeleccion] = useState(dieta.indiceDeHoy);
  const [cambiadas, setCambiadas] = useState<ReadonlySet<string>>(() => new Set());
  const [cambio, setCambio] = useState<PosicionDeAlimento | null>(null);
  const [hojaCambio, setHojaCambio] = useState(false);
  const [hojaCompra, setHojaCompra] = useState(false);
  const [comprados, setComprados] = useState<ReadonlySet<string>>(() => new Set());
  const [cambiando, setCambiando] = useState<string | null>(null);
  const [aviso, setAviso] = useState<AvisoAbierto | null>(null);
  const intentos = useRef(new Map<string, number>());
  const contadorDeAvisos = useRef(0);

  const semana = Math.floor(seleccion / DIAS_POR_SEMANA);
  const diasDeLaSemana = dias.slice(semana * DIAS_POR_SEMANA, (semana + 1) * DIAS_POR_SEMANA);
  const dia = dias[seleccion];
  const grupos = useMemo(
    () => listaDeLaCompra(dias.slice(semana * DIAS_POR_SEMANA, (semana + 1) * DIAS_POR_SEMANA), catalogo),
    [dias, semana, catalogo],
  );
  const productos = grupos.reduce((n, g) => n + g.articulos.length, 0);
  const hayBebidaVegetal = diasDeLaSemana.some((d) =>
    d.comidas.some((c) => c.componentes.some((x) => x.alimentoId.startsWith(PREFIJO_BEBIDA_VEGETAL))),
  );

  if (dia === undefined) return null;
  const fecha = dia.fecha ?? dieta.inicio;
  const esHoy = seleccion === dieta.indiceDeHoy;
  const primero = diasDeLaSemana[0]?.fecha ?? fecha;
  const ultimo = diasDeLaSemana[diasDeLaSemana.length - 1]?.fecha ?? fecha;
  const rango = `${diaYMes(primero)} – ${diaYMes(ultimo)}`;
  const etiquetaSemana = `Semana ${semana + 1} de ${SEMANAS_DEL_PLAN}`;

  const abrirAviso = (nuevo: Omit<AvisoAbierto, 'clave'>): void => {
    contadorDeAvisos.current += 1;
    setAviso({ ...nuevo, clave: contadorDeAvisos.current });
  };

  const aplicar = (diaNuevo: DiaDeDieta, comida: number, texto: string): void => {
    // El motor ya lo garantiza; se comprueba otra vez antes de enseñarlo (D3).
    if (problemasDelDia(dieta.contexto, diaNuevo).length > 0 || problemasDelCambio(diaNuevo, dias).length > 0) {
      abrirAviso({ texto: TEXTOS.avisoCambioNoValido, variante: 'error' });
      return;
    }
    const antes = { dias, cambiadas };
    setDias(dias.map((d, i) => (i === seleccion ? diaNuevo : d)));
    setCambiadas(new Set([...cambiadas, claveDeComida(seleccion, comida)]));
    abrirAviso({ texto, variante: 'deshacer', antes });
  };

  const irASemana = (nueva: number): void => {
    setSeleccion(nueva * DIAS_POR_SEMANA + (seleccion % DIAS_POR_SEMANA));
  };

  const cambiarComida = (comida: number): void => {
    const clave = claveDeComida(seleccion, comida);
    const intento = (intentos.current.get(clave) ?? 0) + 1;
    intentos.current.set(clave, intento);
    setCambiando(clave);
    // Se deja pintar el indicador del botón antes de pedir la comida al motor.
    window.setTimeout(() => {
      const r = otraComida(dieta.contexto, dias, { dia: seleccion, comida }, dieta.plan.semilla, intento);
      setCambiando(null);
      if (r.ok) aplicar(r.dia, comida, TEXTOS.avisoComida);
      else abrirAviso({ texto: TEXTOS.avisoSinOtraComida, variante: 'error' });
    }, 0);
  };

  return (
    <>
      <p className="dieta__apoyo">{lineaDeApoyo(mesDe(fecha), semana + 1)}</p>

      <AvisosDeTextos textos={dieta.sinCoincidencia} />
      <AlergiasDelPlan alergias={dieta.alergias} />

      <div className="dieta-semana">
        <Boton
          variante="icono"
          etiqueta={TEXTOS.semanaAnterior}
          icono={<CaretLeftIcon className="icono icono--m" aria-hidden="true" />}
          disabled={semana === 0}
          onClick={() => irASemana(semana - 1)}
        />
        <p className="dieta-semana__texto" aria-live="polite">
          <span className="dieta-semana__titulo">{etiquetaSemana}</span>
          <span className="dieta-semana__rango">{rango}</span>
        </p>
        <Boton
          variante="icono"
          etiqueta={TEXTOS.semanaSiguiente}
          icono={<CaretRightIcon className="icono icono--m" aria-hidden="true" />}
          disabled={semana === SEMANAS_DEL_PLAN - 1}
          onClick={() => irASemana(semana + 1)}
        />
      </div>

      <div className="dieta-tira" role="group" aria-label={TEXTOS.diasDeLaSemana}>
        {diasDeLaSemana.map((d, i) => {
          const indice = semana * DIAS_POR_SEMANA + i;
          const f = d.fecha ?? '';
          const hoy = indice === dieta.indiceDeHoy;
          return (
            <button
              key={indice}
              type="button"
              className="dieta-tira__dia"
              aria-pressed={indice === seleccion}
              aria-label={`${diaLargo(f)}${hoy ? ', hoy' : ''}`}
              data-hoy={hoy || undefined}
              onClick={() => setSeleccion(indice)}
            >
              <span className="dieta-tira__semana" aria-hidden="true">
                {hoy ? 'hoy' : diaCorto(f)}
              </span>
              <span className="dieta-tira__numero" aria-hidden="true">
                {numeroDelDia(f)}
              </span>
            </button>
          );
        })}
      </div>

      <h2 className="dieta__dia">{esHoy ? `Hoy, ${diaLargo(fecha).replace(',', '')}` : conMayuscula(diaLargo(fecha))}</h2>

      <Tarjeta className="dieta-resumen">
        <div className="dieta-resumen__heroe">
          <Cifra
            valor={dia.totales.kcal}
            nivel="heroe"
            unidad="kcal"
            etiqueta={TEXTOS.calorias}
            centrada
            lectura={`${TEXTOS.calorias}: ${formatearCifra(dia.totales.kcal)} kilocalorías, objetivo ${formatearCifra(dia.objetivo.kcal)}`}
          />
          <span className="dieta-resumen__objetivo" aria-hidden="true">
            Objetivo: {formatearCifra(dia.objetivo.kcal)}&nbsp;kcal
          </span>
        </div>
        <div className="dieta-resumen__barras">
          <BarraMacro
            etiqueta="Proteína"
            valor={dia.totales.proteinaG}
            objetivo={dia.objetivo.proteinaG}
            unidad="g"
            dominio="nutricion"
            lectura={`Proteína: ${formatearCifra(dia.totales.proteinaG)} g en el plan, objetivo ${formatearCifra(dia.objetivo.proteinaG)} g`}
          />
          <BarraMacro
            etiqueta="Carbohidratos"
            valor={dia.totales.carbohidratosG}
            objetivo={dia.objetivo.carbohidratosG}
            unidad="g"
            dominio="nutricion"
            retardo={mov.t.dur.escalonLargo}
            lectura={`Carbohidratos: ${formatearCifra(dia.totales.carbohidratosG)} g en el plan, objetivo ${formatearCifra(dia.objetivo.carbohidratosG)} g`}
          />
          <BarraMacro
            etiqueta="Grasa"
            valor={dia.totales.grasaG}
            objetivo={dia.objetivo.grasaG}
            unidad="g"
            dominio="nutricion"
            retardo={mov.t.dur.escalonLargo * 2}
            lectura={`Grasa: ${formatearCifra(dia.totales.grasaG)} g en el plan, objetivo ${formatearCifra(dia.objetivo.grasaG)} g`}
          />
        </div>
      </Tarjeta>

      {dia.comidas.map((comida, m) => (
        <ComidaDelDia
          key={`${seleccion}-${m}`}
          comida={comida}
          catalogo={catalogo}
          cambiada={cambiadas.has(claveDeComida(seleccion, m))}
          cambiando={cambiando === claveDeComida(seleccion, m)}
          alCambiarAlimento={(componente) => {
            setCambio({ comida: m, componente });
            setHojaCambio(true);
          }}
          alCambiarComida={() => cambiarComida(m)}
        />
      ))}

      {[
        TEXTOS.notaGramos,
        ...(dieta.vegana ? [TEXTOS.notaVegana] : []),
        ...(hayBebidaVegetal ? [TEXTOS.notaBebidaVegetal] : []),
        TEXTOS.notaCosteYTiempo,
        TEXTOS.notaEnMemoria,
      ].map((nota) => (
        <p key={nota} className="dieta__nota">
          <InfoIcon className="icono icono--xs" aria-hidden="true" />
          <span>{nota}</span>
        </p>
      ))}

      <Tarjeta
        etiqueta={`${TEXTOS.compraTitulo}, semana ${semana + 1}, ${productos} productos`}
        alPulsar={() => setHojaCompra(true)}
      >
        <span className="dieta-compra">
          <BasketIcon className="icono icono--m dieta-compra__icono" aria-hidden="true" />
          <span className="dieta-compra__textos">
            <span className="tarjeta__titulo">{TEXTOS.compraTitulo}</span>
            <span className="tarjeta__apoyo">
              Semana {semana + 1} · {productos} {productos === 1 ? 'producto' : 'productos'}
            </span>
          </span>
        </span>
      </Tarjeta>

      {cambio && (
        <HojaCambiarAlimento
          key={`${seleccion}-${cambio.comida}-${cambio.componente}`}
          abierta={hojaCambio}
          alCerrar={() => setHojaCambio(false)}
          contexto={dieta.contexto}
          dia={dia}
          entorno={dias}
          posicion={cambio}
          catalogo={catalogo}
          alElegir={(nuevo) => {
            setHojaCambio(false);
            aplicar(nuevo, cambio.comida, TEXTOS.avisoAlimento);
          }}
        />
      )}

      <HojaListaDeLaCompra
        abierta={hojaCompra}
        alCerrar={() => setHojaCompra(false)}
        subtitulo={`${etiquetaSemana} · ${rango}`}
        grupos={grupos}
        catalogo={catalogo}
        comprados={new Set([...comprados].filter((c) => c.startsWith(`${semana}|`)).map((c) => c.slice(c.indexOf('|') + 1)))}
        alMarcar={(id, marcado) => {
          const nuevos = new Set(comprados);
          if (marcado) nuevos.add(`${semana}|${id}`);
          else nuevos.delete(`${semana}|${id}`);
          setComprados(nuevos);
        }}
      />

      <Aviso
        abierto={aviso !== null}
        variante={aviso?.variante ?? 'deshacer'}
        texto={aviso?.texto ?? ''}
        dominio="nutricion"
        clave={aviso?.clave}
        alCerrar={() => setAviso(null)}
        alDeshacer={() => {
          if (!aviso?.antes) return;
          setDias(aviso.antes.dias);
          setCambiadas(aviso.antes.cambiadas);
        }}
      />
    </>
  );
}
