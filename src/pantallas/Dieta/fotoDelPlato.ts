/**
 * Hueco para la «foto del plato» (Fase 2, docs/encargo.md). La construirá quien haga la capa
 * de IA; aquí solo está el contrato con la pantalla Dieta.
 *
 * Cómo se engancha: `PantallaDieta` acepta la prop opcional `fotoDelPlato` con un componente
 * que cumpla `PropsDeFotoDelPlato`. Mientras no se pase, el botón «Foto del plato» no aparece.
 * Lo mejor es pasarlo con `lazy(() => import(...))` desde `Armazon.tsx`, para que la IA no se
 * descargue hasta que se abra (HojaRegistrar ya lo envuelve en `Suspense`).
 *
 * Se pinta DENTRO de la hoja «Registrar comida», debajo de los botones Buscar / Escanear /
 * Foto, mientras el usuario está en ese modo: no debe abrir otra hoja inferior (solo puede
 * haber una a la vez). `abierta` llega siempre a `true`; `alCerrar` vuelve al inicio de la hoja.
 *
 * Reglas (CLAUDE.md, «Foto del plato»): la IA reconoce alimentos y estima gramos; las cifras
 * las calcula el código. El componente devuelve alimentos ya convertidos en `AlimentoComido`
 * (de la base con `alimentoComido`, o guardados antes como alimento propio con origen
 * `foto-ia` y `alimentoPropioComido`), con `aproximado: true`, y solo después de que el
 * usuario los confirme. La pantalla los pone en la bandeja de la comida, donde se pueden
 * cambiar los gramos o quitar, y los guarda con fuente `foto-ia` y marcados como aproximados.
 */
import type { ComponentType } from 'react';
import type { CatalogoDeAlimentos } from '../../datos/alimentos/base';
import type { AlimentoComido } from '../../datos/registro/esquemas';
import type { Momento } from '../../motor/dieta';

export interface PropsDeFotoDelPlato {
  abierta: boolean;
  alCerrar: () => void;
  /** Día del registro (AAAA-MM-DD). */
  fecha: string;
  /** Momento de la comida a la que va, o `null` si va fuera de las comidas del plan. */
  momento: Momento | null;
  /** Catálogo de alimentos incluido, ya cargado. */
  catalogo: CatalogoDeAlimentos;
  /** Alergias del perfil, para avisar si la foto parece llevar alguna. */
  alergias: readonly string[];
  /** Lo que el usuario ha confirmado. Se llama una vez y después se cierra. */
  alConfirmar: (alimentos: AlimentoComido[]) => void;
}

export type FotoDelPlato = ComponentType<PropsDeFotoDelPlato>;
