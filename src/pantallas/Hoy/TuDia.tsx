/**
 * Lo que toca hoy según los planes de dieta y de entrenamiento guardados.
 * Se carga con `lazy` (PantallaHoy.tsx). No repite lo que hacen Dieta y Entreno: dice lo siguiente y enlaza a ellas.
 * Las cifras salen de `resumenDeHoy` (motor de progreso).
 */
import { TEXTOS_DE_SEGURIDAD } from '../../motor/progreso';
import type { ResumenDeHoy } from '../../motor/progreso';
import { Boton } from '../../ui/Boton';
import { Tarjeta } from '../../ui/Tarjeta';
import type { DiaDePlanes } from './diaDePlanes';
import { T_DIA, textoDeAgua, textoDeQuedan, textoDeSesion } from './textosDelDia';

interface TuDiaProps {
  planes: DiaDePlanes;
  resumen: ResumenDeHoy;
  alIrA: (destino: 'dieta' | 'entreno') => void;
}

export default function TuDia({ planes, resumen, alIrA }: TuDiaProps) {
  const siguiente = resumen.dieta?.siguienteComida ?? null;
  return (
    <section className="hoy-seccion" aria-labelledby="hoy-dia">
      <h2 id="hoy-dia" className="hoy__titulo">
        {T_DIA.tuDia}
      </h2>
      {resumen.dieta !== null && (
        <Tarjeta>
          {siguiente === null ? (
            <p className="hoy-texto">{T_DIA.comidasHechas}</p>
          ) : (
            <p className="hoy-texto">
              <span className="hoy-texto--apoyo">{T_DIA.siguienteComida}: </span>
              <span className="hoy-texto--fuerte">{planes.nombres[siguiente.posicion]}</span>
            </p>
          )}
          <p className="hoy-texto">
            {resumen.dieta.quedanKcal < 0 ? TEXTOS_DE_SEGURIDAD['hoy-por-encima'].texto : textoDeQuedan(resumen.dieta.quedanKcal, resumen.dieta.aproximado)}
          </p>
          {resumen.agua !== null && <p className="hoy-texto hoy-texto--apoyo">{textoDeAgua(resumen.agua.faltaMl, resumen.agua.objetivoMl)}</p>}
          <Boton variante="texto" dominio="nutricion" tamano="compacto" onClick={() => alIrA('dieta')}>
            {T_DIA.verEnDieta}
          </Boton>
        </Tarjeta>
      )}
      {planes.sesion !== undefined && (
        <Tarjeta>
          <p className="hoy-texto">
            {resumen.sesion.estado === 'descanso'
              ? T_DIA.descanso
              : resumen.sesion.estado === 'hecha'
                ? T_DIA.sesionHecha
                : textoDeSesion(planes.sesion?.nombre ?? '', resumen.sesion.minutos)}
          </p>
          <Boton variante="texto" dominio="entreno" tamano="compacto" onClick={() => alIrA('entreno')}>
            {T_DIA.verEnEntreno}
          </Boton>
        </Tarjeta>
      )}
    </section>
  );
}
