# Registro diario: base de datos versión 2

Documento del desarrollador de datos. Explica cómo se guarda lo que el usuario come, el agua y los cambios del menú, cómo se pasa de la versión 1 de la base a la 2 y qué hace la copia de seguridad. Código en `src/datos/bd.ts`, `src/datos/copia.ts` y `src/datos/registro/`.

Estado: 28 de noviembre de 2026. **Nada de esto está conectado a las pantallas todavía.** Pero la versión 2 del esquema sí está en `bd.ts`: en cuanto se publique, la app del iPhone migrará su base al abrirse (ver «Antes de publicar»).

## En pocas palabras

1. Tres tablas nuevas: comidas registradas, agua y cambios del menú. Las tres de la versión 1 (perfil, ajustes, borradores) no cambian.
2. La migración solo añade tablas: no lee, no valida ni reescribe nada de lo que ya hay.
3. Todo lo que entra en las tablas nuevas se valida con Zod (`registro/esquemas.ts`). Ninguna función lee el reloj: la fecha (AAAA-MM-DD) y la hora (HH:MM) llegan siempre como dato.
4. La copia de seguridad pasa a la versión 2 y sigue restaurando las de la versión 1.
5. Los totales del día (consumido y lo que queda) los calcula una función pura con el campo `kcal` de cada alimento, nunca con 4-4-9.

No se incluye ningún dato externo nuevo: las cifras de los alimentos siguen saliendo de la base de USDA ya incluida (licencia en `docs/licencias.md`).

## Tablas de la versión 2

| Tabla | Clave | Índices | Para qué consulta |
|---|---|---|---|
| `perfil` | `id` | — | Sin cambios |
| `ajustes` | `clave` | — | Sin cambios |
| `borradores` | `id` | — | Sin cambios |
| `comidasRegistradas` | `++id` | `fecha`, `[fecha+comida]` | Un día (`fecha` igual), una semana o un mes (`fecha` entre dos días), y si una comida concreta del plan ya tiene registro ese día |
| `agua` | `++id` | `fecha` | Un día, una semana, un mes |
| `cambiosDeDieta` | `++id` | `fecha`, `planInicio` | Los cambios de un día y los de un bloque de cuatro semanas |

Las fechas AAAA-MM-DD se ordenan igual como texto que como fecha, así que «entre dos días» es una consulta de rango sobre el índice. `registro/fechas.ts` da la semana de lunes a domingo (`semanaDe`) y los últimos N días (`ultimosDias`; «el último mes» son 30 días con hoy incluido).

### Comidas registradas

Una fila por comida del plan y día, más las que hagan falta para los extras.

| Campo | Qué es |
|---|---|
| `fecha` | Día de la comida |
| `comida`, `momento` | Posición de la comida en el plan del día (0 = la primera) y su momento (desayuno, comida…). `null` los dos en un extra |
| `estado` | `segun-plan`, `con-cambios`, `fuera` (fuera de casa u otra cosa), `saltada` o `extra` (picoteo fuera de las comidas del plan) |
| `alimentos` | Lo comido: alimento de la base, nombre, gramos y **cifras por 100 g copiadas de la base al registrar**, con su origen (`base`) |
| `estimacion` | Estimación a ojo: calorías obligatorias; cada macro puede faltar si no se sabe |
| `aproximada` | Las cantidades no se han pesado. Obligatorio si hay estimación o si sale de la foto del plato |
| `fuente` | `plan`, `usuario` o `foto-ia` |
| `nota` | Texto libre corto, opcional |

Reglas que comprueba el esquema: un extra no lleva comida del plan y lo demás sí; una saltada no lleva nada; una «según el plan» guarda los alimentos del plan y tiene como fuente el plan; las demás llevan alimentos, estimación o las dos cosas. Gramos de más de 0 a 3000 por alimento (el mismo tope que usa el motor al reajustar); cifras por 100 g de 0 a 900 kcal y macros que no suman más de 100 g.

Una comida del plan solo tiene un registro por día: registrar otro devuelve `ya-registrada` y hay que corregir el que hay (`corregirComida`).

### Agua

Cada vaso o botella: `fecha`, `hora` (HH:MM) y `ml` (entero, de 1 a 3000). `totalDeAgua` suma una lista y `aguaPorDia` da los mililitros de cada día de una semana o un mes.

### Cambios del menú

Cada cambio guarda: día, plan al que pertenece (`planInicio`, primer día del bloque de cuatro semanas, y `planSemilla`), comida y momento cambiados, qué se pidió (alimento anterior y nuevo, o la semilla con que el motor compuso la comida nueva) y **el día entero tal como quedó** (`resultado`: alimentos, papel, contexto y gramos de cada comida; las cifras no, porque salen de la base).

Se guarda el día entero y no solo la comida porque `sustituirAlimento` del motor puede reajustar también los gramos de otras comidas del día.

`reconstruirDia` (en `registro/menu.ts`) devuelve el menú del día con el último cambio de ese día y de ese plan, sin volver a ejecutar el motor: sale igual aunque el motor cambie en una versión futura. Si hay cambios de otro plan (se regeneró el plan), o el cambio no encaja con el día (otro número de comidas, otro momento, un alimento que ya no está en la base), enseña el menú del plan tal cual y **no borra el cambio**.

Los cambios no se «corrigen»: se deshace el último (`deshacerUltimoCambio`) y se hace otro. Borrar uno de en medio no se permite (`no-es-el-ultimo`), porque los siguientes parten de él. `borrarCambiosDelDia` vuelve al menú del plan.

## Funciones

Todas reciben la base como último parámetro (por defecto la de la app) y devuelven `{ ok: true, valor }` o `{ ok: false, motivo }`, con `motivo` entre `datos-no-validos`, `no-existe`, `ya-registrada` y `no-es-el-ultimo`. Las consultas con una fecha mal escrita lanzan un error en vez de devolver una lista vacía.

| Archivo | Funciones |
|---|---|
| `registro/comidas.ts` | `registrarComida`, `corregirComida`, `borrarComida`, `leerComidasDelDia`, `leerComidasEntre`; ayudas `alimentoComido` (copia las cifras de la base) y `comidaSegunPlan` (lo que se guarda al marcar una comida del plan como hecha) |
| `registro/agua.ts` | `registrarAgua`, `corregirAgua`, `borrarAgua`, `leerAguaDelDia`, `leerAguaEntre`, `totalDeAgua`, `aguaPorDia` |
| `registro/cambios.ts` | `registrarCambio`, `leerCambiosDelDia`, `leerCambiosEntre`, `deshacerUltimoCambio`, `borrarCambio`, `borrarCambiosDelDia` |
| `registro/menu.ts` | `diaGuardadoDe` (lo que se guarda de un día del motor; `null` si el día lleva algo registrado como comido), `reconstruirDia` |
| `registro/totalesDelDia.ts` | `totalesDelDia`, `consumidoEn`, `aporteDe` |
| `registro/fechas.ts` | `semanaDe`, `ultimosDias`, `sumarDias` |

Zod no entra en el arranque de la app: `bd.ts` solo importa los tipos de los esquemas (`import type`).

## Totales del día

`totalesDelDia(fecha, diaDelPlan, registros)` devuelve:

- `objetivo`: el del día del plan.
- `consumido`: suma de lo registrado (gramos × cifras por 100 g guardadas en el registro, más las estimaciones).
- `queda`: objetivo menos consumido. Negativo si ya se ha pasado.
- `pendienteDelPlan` y `comidasPendientes`: lo que suman las comidas del plan aún sin registro.
- `aproximado`: algo de lo consumido no se ha pesado.
- `macrosIncompletos`: macros que faltan en alguna estimación (lo consumido en ese macro se queda corto).
- `sinCorrespondencia`: registros de una comida que el plan del día ya no tiene, o con otro momento. Cuentan como comidos pero no tachan ninguna comida.

Usa las mismas funciones de suma del motor (`sumar`, `restar` de `src/motor/dieta/totales.ts`), así que una comida hecha según el plan suma exactamente lo mismo que dice el motor. No redondea: eso es cosa de la pantalla.

## Migración de la versión 1 a la 2

`bd.ts` declara la versión 1 tal cual se publicó y la versión 2 con las mismas tres tablas y las tres nuevas. No hay función de migración: Dexie crea las tablas nuevas vacías. En IndexedDB la base pasa de la versión 10 a la 20 (Dexie multiplica por 10).

Comprobado con pruebas (`src/datos/migracion.test.ts`), creando la base con una copia literal del esquema de la versión 1:

- perfil, ajustes y borradores quedan idénticos y las tablas nuevas existen vacías, con las claves e índices previstos;
- un perfil con una forma que la app no entiende migra sin tocarse;
- una base vacía (app instalada sin cuestionario) migra;
- si la versión antigua sigue abierta en otra pestaña, cede y la migración no se bloquea;
- abrirla otra vez no repite nada;
- **vuelta atrás**: si se volviera a publicar la versión 1, Dexie 4 abre la base migrada, lee lo suyo y no borra las tablas nuevas.

Todo esto es con `fake-indexeddb` en el PC. **No se ha probado en el Safari de un iPhone.**

## Copia de seguridad versión 2

- Se escribe siempre la versión 2: lo de la versión 1 más `comidasRegistradas`, `agua` y `cambiosDeDieta`, con sus identificadores (el orden de los cambios del menú depende de ellos). Se lee en una sola transacción para que todo sea del mismo instante.
- Una copia de la versión 1 se valida con su esquema de siempre y se convierte a la forma actual con las tablas nuevas vacías. `leerCopia` dice en `versionDelArchivo` qué versión traía el archivo.
- Restaurar sustituye **todo**, también el registro: restaurar una copia de la versión 1 deja vacías las tablas nuevas. La pantalla debería avisar de ello antes de confirmar (pendiente de las pantallas).
- Una versión mayor que 2 se rechaza como «más nueva»; una versión 0, en texto o ilegible, como «no es una copia».
- Además del esquema de cada fila, se rechaza una copia con identificadores repetidos en una tabla (al restaurar se pisarían y se perdería una fila sin avisar) o con dos registros de la misma comida del plan el mismo día.
- La restauración sigue siendo una sola transacción sobre las seis tablas: si algo falla, no cambia ninguna.

## Pruebas

Con Vitest (`npm test`):

- `src/datos/migracion.test.ts` (9): lo descrito en «Migración».
- `src/datos/registro/registro.test.ts` (18): registrar, leer, corregir y borrar comidas, agua y cambios; un registro por comida del plan; extras; consultas de un día, una semana y el último mes; 19 entradas de comida, 7 de agua y 8 de cambios imposibles que se rechazan sin guardar nada; las listas de momentos, papeles y contextos completas frente a los tipos del motor; el mismo tope de gramos que el motor.
- `src/datos/registro/menuYTotales.test.ts` (15): con el motor de verdad, cambiar un alimento y después una comida, guardar los dos cambios en la base y reconstruir: el menú sale idéntico al del motor hasta el último decimal; deshacer; cambios de otro plan, de otro día o que no encajan. Totales: sin registros, según el plan (igual al motor), cifras calculadas a mano que demuestran que no se usa 4-4-9, cifras guardadas que no cambian si la base cambia, saltadas, extras, estimaciones incompletas, pasarse del objetivo, registros sin correspondencia y otros días.
- `src/datos/copia.test.ts` (9 nuevas): ida y vuelta con datos en todas las tablas, restaurar una copia de la versión 1 sobre una base con registro, importar una de la versión 1, rechazos (versión 3, dato imposible en una de la versión 1, versión 2 sin las tablas nuevas, identificadores repetidos, comida repetida, registro imposible) y restauración fallida que no cambia ninguna tabla.

La prueba de extremo a extremo que restaura una copia desde la bienvenida usa un archivo de la versión 1 y pasa con la base en la versión 2.

## Antes de publicar

- La migración ocurre en el iPhone del propietario la primera vez que abra la versión publicada. Es la parte de más riesgo de este trabajo: conviene que el propietario **exporte una copia de seguridad antes** de abrir esa versión.
- Comprobar en el iPhone, después de publicar: que entra con su perfil, que Perfil sigue mostrando sus datos y que puede exportar una copia (debe salir con `"version": 2`).
- Si hubiera que volver a publicar la versión anterior, la prueba de vuelta atrás indica que abriría la base; en iOS no está comprobado.

## Decisiones tomadas sin consultar

- Cada alimento registrado guarda una copia de sus cifras por 100 g: lo comido no cambia si una versión futura de la base corrige un alimento.
- Una comida «según el plan» guarda los alimentos y gramos del plan en ese momento, no una referencia al plan, por si después cambia.
- Una estimación puede ir sin algún macro: se avisa en vez de contarlo como cero en silencio.
- Una comida del plan, un registro por día; si ya lo tiene, se rechaza el segundo en vez de sustituir el primero.
- Los cambios del menú se deshacen, no se corrigen ni se borran de en medio.
- Un cambio que no encaja con el plan no se aplica y tampoco se borra.
- `queda` puede salir negativo: la pantalla decide cómo decirlo.
- La copia rechaza identificadores repetidos.

## Lo que falta en el motor

- El punto de entrada (`src/motor/dieta/index.ts`) no exporta `aporte`, `sumar`, `restar` ni `totalesDe`. Este código los importa directamente de `src/motor/dieta/totales.ts`, donde sí se exportan, para que las cuentas sean idénticas a las del motor.
- El motor no exporta las listas de momentos, papeles y contextos, solo sus tipos. `registro/esquemas.ts` las copia y comprueba al compilar que siguen completas.
- `GRAMOS_MAXIMOS_REGISTRO` tampoco está en el punto de entrada; hay una prueba que comprueba que el tope de esta capa sigue igual.
- `reajustarDia` recibe lo comido como alimentos de la base y gramos; no admite estimaciones a ojo. Para reajustar el resto del día tras una comida fuera con estimación hará falta algo en el motor.
