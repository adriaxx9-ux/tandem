/**
 * Despensa: los alimentos que el generador puede usar con un perfil concreto.
 *
 * Restricciones duras (no se rompen nunca): ningún alimento con un alérgeno indicado o
 * cuyo nombre contenga lo escrito como alergia, ninguno incompatible con la dieta y nada
 * de lo que figura en "no me gusta".
 *
 * Preferencias blandas: lo que gusta pesa más al elegir; el presupuesto y el tiempo de
 * cocina apartan los alimentos caros o lentos mientras quede alguna alternativa.
 */
import { TODAS_LAS_FICHAS, type Coste, type Cocina, type Ficha } from './fichas';
import type { Hueco, PlantillaDeComida } from './plantillas';
import { coincide, coincideTrozo, reconoceTrozo, trozos } from './texto';
import type { AlimentoDelMotor, CatalogoDelMotor, Contexto, Papel, PreferenciasDeComida, SinDieta } from './tipos';

/** Lo que pesa al elegir un alimento que figura en "me gusta", frente a 1 de los demás. */
export const FACTOR_GUSTA = 3;

/**
 * Factor por coste según el presupuesto. 0 significa "apartado mientras haya otra opción".
 * Criterio propio: la base no trae precios, solo una clasificación de coste relativo.
 */
export const FACTOR_COSTE: Record<PreferenciasDeComida['presupuesto'], Record<Coste, number>> = {
  ajustado: { bajo: 1, medio: 0.5, alto: 0 },
  medio: { bajo: 1, medio: 1, alto: 0.3 },
  holgado: { bajo: 1, medio: 1, alto: 1 },
};

/** Con menos de estos minutos de cocina al día se apartan los alimentos de cocina larga. */
export const MINUTOS_PARA_COCINA_LARGA = 45;
/** Con menos de estos minutos se penalizan también los de cocina media. */
export const MINUTOS_PARA_COCINA_MEDIA = 20;
/** Lo que pesa un alimento de cocina media cuando hay menos de `MINUTOS_PARA_COCINA_MEDIA`. */
export const FACTOR_COCINA_MEDIA_CON_POCO_TIEMPO = 0.25;

export function factorDeCocina(cocina: Cocina, minutos: number): number {
  if (cocina === 'larga') return minutos >= MINUTOS_PARA_COCINA_LARGA ? 1 : 0;
  if (cocina === 'media') return minutos >= MINUTOS_PARA_COCINA_MEDIA ? 1 : FACTOR_COCINA_MEDIA_CON_POCO_TIEMPO;
  return 1;
}

export interface Candidato {
  ficha: Ficha;
  alimento: AlimentoDelMotor;
  gusta: boolean;
  /** Peso de partida al elegir: preferencia de la ficha, gustos, coste y tiempo. */
  peso: number;
  /** Gramos de una ración habitual, dentro del rango de la ficha: punto de partida del ajuste. */
  referencia: number;
}

export interface Despensa {
  readonly preferencias: PreferenciasDeComida;
  readonly porId: ReadonlyMap<string, AlimentoDelMotor>;
  /** Indica si el alimento respeta alergias, dieta y "no me gusta". */
  permitido(alimento: AlimentoDelMotor): boolean;
  /** Candidatos para un hueco y un papel concretos. Nunca incluye alimentos no permitidos. */
  candidatos(papel: Papel, hueco: Pick<Hueco, 'contexto' | 'categorias' | 'ids'>): readonly Candidato[];
  /** Ficha con la que se ajustan los gramos de un alimento en un papel y contexto. */
  ficha(alimentoId: string, papel: Papel, contexto: Contexto): Candidato | undefined;
  /**
   * Textos del usuario que no coinciden con ningún alimento de la base. Cada texto se parte
   * antes por comas, «y» y «o» (`trozos` en texto.ts) y se devuelve cada trozo que no se
   * reconoce: en «pescado y anisakis», solo «anisakis». En las alergias esto bloquea el plan
   * hasta que el usuario lo corrija o lo confirme (docs/referencias.md, 17, D1), y para darlas
   * por reconocidas se exige la palabra entera: «polen» no vale por «polenta» (apartado 20, R8).
   */
  readonly sinCoincidencia: { alergias: string[]; noGustan: string[]; gustan: string[] };
  /**
   * Por cada alergia del perfil, en su orden: los alimentos de los menús que quita (sin
   * repetir, por nombre) y cuántos alimentos de la base coinciden con ella en total. Sirve
   * para enseñárselo al usuario y que vea si falta alguno (D3).
   */
  readonly quitadosPorAlergia: readonly AlimentosQuitados[];
}

export interface AlimentosQuitados {
  alergia: string;
  /** Alimentos con los que el generador compone menús y que esta alergia deja fuera. */
  enLosMenus: { id: string; nombre: string }[];
  /** Alimentos de toda la base (menús y registro) que coinciden con esta alergia. */
  enLaBase: number;
}

/** Las alergias se comparan buscando también palabras de grupo dentro de la frase. */
const COMO_ALERGIA = { porPalabras: true } as const;

/**
 * Motivos para dejar fuera un alimento, o `null` si está permitido.
 * Las alergias se comprueban de dos formas a la vez (como alérgeno y como texto), porque
 * no se sabe si el usuario la eligió de la lista o la escribió.
 */
export function motivoDeExclusion(
  alimento: AlimentoDelMotor,
  preferencias: Pick<PreferenciasDeComida, 'alergias' | 'dieta' | 'noGustan'>,
): 'alergia' | 'dieta' | 'no-gusta' | null {
  if (preferencias.alergias.some((alergia) => coincide(alimento, alergia, COMO_ALERGIA))) return 'alergia';
  if (!alimento.dietas.includes(preferencias.dieta)) return 'dieta';
  if (preferencias.noGustan.some((texto) => coincide(alimento, texto))) return 'no-gusta';
  return null;
}

function referenciaDe(ficha: Ficha, alimento: AlimentoDelMotor): number {
  const racion = alimento.raciones?.[0]?.gramos ?? (ficha.min + ficha.max) / 2;
  const dentro = Math.min(Math.max(racion, ficha.min), ficha.max);
  return ficha.min + Math.round((dentro - ficha.min) / ficha.paso) * ficha.paso;
}

function clave(papel: Papel, contexto: Contexto): string {
  return `${papel}|${contexto}`;
}

export function crearDespensa(catalogo: CatalogoDelMotor, preferencias: PreferenciasDeComida): Despensa {
  const porId = new Map(catalogo.alimentos.map((a) => [a.id, a] as const));
  const permitidos = new Set(
    catalogo.alimentos.filter((a) => motivoDeExclusion(a, preferencias) === null).map((a) => a.id),
  );
  const gusta = (alimento: AlimentoDelMotor): boolean => preferencias.gustan.some((t) => coincide(alimento, t));

  const porPapel = new Map<string, Candidato[]>();
  const porFicha = new Map<string, Candidato>();
  for (const ficha of TODAS_LAS_FICHAS) {
    const alimento = porId.get(ficha.id);
    if (alimento === undefined || !permitidos.has(ficha.id)) continue;
    const leGusta = gusta(alimento);
    const candidato: Candidato = {
      ficha,
      alimento,
      gusta: leGusta,
      peso:
        (ficha.peso ?? 1) *
        (leGusta ? FACTOR_GUSTA : 1) *
        FACTOR_COSTE[preferencias.presupuesto][ficha.coste] *
        factorDeCocina(ficha.cocina, preferencias.minutosDeCocina),
      referencia: referenciaDe(ficha, alimento),
    };
    for (const contexto of ficha.contextos) {
      const k = clave(ficha.papel, contexto);
      const lista = porPapel.get(k) ?? [];
      lista.push(candidato);
      porPapel.set(k, lista);
      porFicha.set(`${ficha.id}|${k}`, candidato);
    }
  }

  const sinCoincidencia = (
    textos: readonly string[],
    seReconoce: (alimento: AlimentoDelMotor, trozo: string) => boolean = coincideTrozo,
  ): string[] =>
    // Cada trozo debe reconocerse por sí solo: en «pescado y anisakis», reconocer «pescado»
    // no basta para dar por buena la frase entera.
    textos.flatMap((texto) => trozos(texto).filter((t) => !catalogo.alimentos.some((a) => seReconoce(a, t))));

  const idsDeLosMenus = [...new Set(TODAS_LAS_FICHAS.map((f) => f.id))];
  const quitadosPorAlergia = preferencias.alergias.map((alergia): AlimentosQuitados => ({
    alergia,
    enLosMenus: idsDeLosMenus
      .map((id) => porId.get(id))
      .filter((a): a is AlimentoDelMotor => a !== undefined && coincide(a, alergia, COMO_ALERGIA))
      .map((a) => ({ id: a.id, nombre: a.nombre })),
    enLaBase: catalogo.alimentos.filter((a) => coincide(a, alergia, COMO_ALERGIA)).length,
  }));

  return {
    preferencias,
    porId,
    permitido: (alimento) => motivoDeExclusion(alimento, preferencias) === null,
    candidatos(papel, hueco) {
      const todos = (porPapel.get(clave(papel, hueco.contexto)) ?? []).filter(
        (c) =>
          (hueco.categorias === undefined || hueco.categorias.includes(c.alimento.categoria)) &&
          (hueco.ids === undefined || hueco.ids.includes(c.ficha.id)),
      );
      // Lo apartado por coste o tiempo vuelve si no queda otra cosa, con un peso mínimo.
      const preferidos = todos.filter((c) => c.peso > 0);
      return preferidos.length > 0 ? preferidos : todos.map((c) => ({ ...c, peso: 1 }));
    },
    ficha: (alimentoId, papel, contexto) => porFicha.get(`${alimentoId}|${clave(papel, contexto)}`),
    sinCoincidencia: {
      // R8: una alergia solo se da por reconocida con la palabra entera. Para excluir sigue
      // valiendo el trozo de palabra (`coincide`), que quita de más.
      alergias: sinCoincidencia(preferencias.alergias, (a, t) => reconoceTrozo(a, t, COMO_ALERGIA)),
      noGustan: sinCoincidencia(preferencias.noGustan),
      gustan: sinCoincidencia(preferencias.gustan),
    },
    quitadosPorAlergia,
  };
}

/** Papeles con alimentos para un hueco. */
export function papelesPosibles(despensa: Despensa, hueco: Hueco): Papel[] {
  return hueco.papeles.filter((papel) => despensa.candidatos(papel, hueco).length > 0);
}

/**
 * Comprueba que cada comida del día tiene al menos una variante con todos sus huecos
 * imprescindibles cubiertos. Si no, no hay plan posible con estas exclusiones.
 */
export function comprobarCobertura(despensa: Despensa, plantilla: readonly PlantillaDeComida[]): SinDieta | null {
  for (const comida of plantilla) {
    const huecoQueFalta = (variante: PlantillaDeComida['variantes'][number]): Hueco | undefined =>
      variante.huecos.find((hueco) => !hueco.opcional && papelesPosibles(despensa, hueco).length === 0);
    const faltas = comida.variantes.map(huecoQueFalta);
    if (faltas.every((falta) => falta !== undefined)) {
      const falta = faltas[0]!;
      return {
        ok: false,
        motivo: 'catalogo-insuficiente',
        detalle: `${comida.momento}: sin alimentos permitidos para ${falta.papeles.join(' o ')} (${falta.contexto})`,
      };
    }
  }
  return null;
}
