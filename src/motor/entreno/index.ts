/**
 * Motor de entrenamiento: punto de entrada. Diseño en docs/motor-entreno.md.
 *
 * Uso típico:
 *   const persona = { edad: datosFisicosDe(perfil, hoy).edad, pesoKg: perfil.pesoKg, saludDelicada: perfil.saludDelicada, requiereProfesional: perfil.requiereProfesional };
 *   const p = protocoloDePrueba({ catalogo, preferencias: perfil.entreno, persona });          // prueba de nivel
 *   const v = valorarPrueba({ catalogo, resultados, nivelDeclarado: perfil.entreno.experiencia, pesoKg, prudente: p.contexto.prudente });
 *   const c = prepararEntreno({ catalogo, preferencias: perfil.entreno, persona, valoracion });
 *   if (c.ok) generarSemana(c.contexto, { semilla, semanaDelBloque, fechaLunes, historial, anterior });
 */
export * from './tipos';
export { prepararEntreno, type ContextoDeEntreno, type ResultadoDeContexto } from './contexto';
export {
  protocoloDePrueba,
  valorarPrueba,
  CANDIDATOS_DE_PRUEBA,
  CUANDO_PARAR_EN_LA_PRUEBA,
  MOVILIDAD,
  PRUEBAS_DE_MOVILIDAD,
  type ProtocoloDePrueba,
  type PruebaDeFuerza,
  type PruebaDeResistencia,
  type ResultadosDePrueba,
  type ResultadoDeFuerza,
  type ResultadoDeMovilidad,
  type ValoracionDePrueba,
  type ReferenciaDePrueba,
  type IdDeMovilidad,
  type PatronDePrueba,
} from './prueba';
export { generarSemana, elegirDiasDeFuerza, type OpcionesDeSemana, type ResultadoDeSemana } from './generador';
export {
  sugerirCarga,
  evaluarRegistro,
  siguienteSemanaDelBloque,
  semanaDelBloqueSegunLoHecho,
  type CargaSugerida,
  type SiguienteSemana,
} from './progresion';
export { ajustarPorRecuperacion, semaforoDe, ESCALA_DE_ENERGIA, type EstadoDelDia, type Semaforo } from './recuperacion';
export {
  equivalentesDe,
  cambiarEjercicio,
  sesionAlternativa,
  moverSesion,
  type MotivoDeSesionReducida,
  type OpcionesDeSesionReducida,
} from './vidaReal';
export { problemasDeLaSemana } from './garantias';
export { estimar1RM, cargaPara, porcentajeDe1RM } from './rm';
export { interpretarMaterial, sePuedeHacer } from './material';
export { interpretarLimitaciones, ZONAS, type Zona, type LimitacionesInterpretadas } from './limitaciones';
export { minutosDeSesion } from './tiempos';
