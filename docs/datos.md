# Datos guardados en el dispositivo: base versión 3 y copia formato 3

Documento del desarrollador de datos. Explica qué se guarda, dónde, con qué funciones lo usarán las pantallas, cómo se pasa de las versiones 1 y 2 de la base a la 3 y qué hace la copia de seguridad. Sustituye a `docs/datos-registro.md` (su contenido está aquí, en «Dieta: registro diario»).

Código en `src/datos/` (sin contar `alimentos/` ni `ejercicios/`, que tienen su propio documento).

Estado: 12 de diciembre de 2026. **Casi nada de esto está conectado a las pantallas todavía.** Pero la versión 3 del esquema sí está en `bd.ts`: en cuanto se publique, la app del iPhone migrará su base al abrirse (ver «Antes de publicar»).

Segunda tanda del mismo día, aún sin publicar (y por eso dentro de la versión 3, sin crear la 4): el almacén de la memoria de los expertos (`ia/almacen.ts`), que cambia la forma de las tablas de IA, quita `gastoDeIA` y añade `revisionesDeIA`; y los avisos de cada revisión en `revisiones`, que pide el motor de progreso. Ver «IA: la memoria de los expertos» y «Progreso».

## En pocas palabras

1. Una sola versión nueva de la base, la 3, con todo lo que queda por construir: 17 tablas nuevas. Las 3 de la versión 1 (perfil, ajustes, borradores) y las 3 de la 2 (comidas, agua, cambios del menú) no cambian.
2. La migración solo añade tablas: no lee, no valida ni reescribe nada de lo que ya hay. Vale igual desde la versión 1 (el iPhone del propietario) que desde la 2.
3. Todo lo que entra se valida con Zod antes de guardarse. Ninguna función lee el reloj: la fecha (AAAA-MM-DD), la hora (HH:MM) y el instante (`Date`) llegan siempre como dato.
4. La copia de seguridad pasa al formato 3 y sigue leyendo los formatos 1 y 2. Restaurar sigue siendo todo o nada.
5. Tres cosas tienen trato aparte en la copia: las **claves secretas** nunca salen del dispositivo; las **fotos** solo van si se pide; el **gasto de la IA** nunca baja al restaurar.
6. Las cifras las calcula el código: los planes guardan alimentos y gramos, no calorías; las calorías salen siempre de la base de alimentos o de las cifras copiadas de su fuente.

No se incluye ningún dato externo nuevo. Los alimentos propios que guarde el usuario llevan cada uno su origen (ver «Avisos para otras capas» sobre la licencia de Open Food Facts).

## Tablas de la versión 3

| Tabla | Clave | Índices | Qué guarda |
|---|---|---|---|
| `perfil` | `id` | — | Versión 1, sin cambios |
| `ajustes` | `clave` | — | Versión 1, sin cambios. Valores sueltos (texto, número o sí/no) |
| `borradores` | `id` | — | Versión 1, sin cambios |
| `comidasRegistradas` | `++id` | `fecha`, `[fecha+comida]` | Versión 2, sin cambios. Lo comido |
| `agua` | `++id` | `fecha` | Versión 2, sin cambios |
| `cambiosDeDieta` | `++id` | `fecha`, `planInicio` | Versión 2, sin cambios. Cambios hechos al menú |
| `planesDeDieta` | `++id` | `inicio` | Plan mensual tal como se generó (28 días) |
| `alimentosPropios` | `++id` | `&codigoDeBarras` (único), `origen` | Alimentos del escáner, de la foto del plato o escritos a mano |
| `pruebasDeNivel` | `++id` | `fecha` | Prueba de nivel con la valoración del motor |
| `semanasDeEntreno` | `fechaLunes` | — | Plan de entrenamiento, una fila por semana |
| `sesionesHechas` | `++id` | `fecha` | Sesiones terminadas, con sus series |
| `sesionEnCurso` | `id` (siempre `actual`) | — | La sesión a medias, una sola fila |
| `chequeos` | `fecha` | — | Chequeo de recuperación, uno por día |
| `pesajes` | `++id` | `fecha` | Pesajes apuntados a mano |
| `medidas` | `fecha` | — | Contornos en centímetros, un juego por día |
| `fotos` | `++id` | `fecha` | Ficha de cada foto de progreso (sin la imagen) |
| `imagenesDeFoto` | `fotoId` | — | La imagen de cada foto |
| `revisiones` | `++id` | `fecha`, `[experto+desde]` | Revisiones semanales y mensuales, aceptadas o rechazadas, con los avisos que dio el motor |
| `vidaReal` | `++id` | `desde` | Días saltados, viajes y enfermedades |
| `saludDias` | `fecha` | — | Lo importado de Salud, un día por fila |
| `mensajesDeIA` | `++id` | `experto` | Conversaciones con los expertos: un mensaje por fila |
| `memoriaDeIA` | `clave` | — | Una fila por experto (resumen de su conversación), otra con el cuaderno de notas y otra con las preguntas pendientes |
| `revisionesDeIA` | `clave` | — | Revisiones ya comentadas por el experto, una por `experto:tipo:desde` |

Son 23 tablas. `++id` es un número que pone la base y que nunca se repite. Las fechas AAAA-MM-DD se ordenan igual como texto que como fecha, así que «entre dos días» es una consulta de rango.

El gasto de la IA no tiene tabla: es el ajuste `ia.gasto.AAAA-MM` (ver «El gasto de la IA no baja»).

**Una vez publicada, la declaración de la versión 3 ya no se toca.** Cualquier cambio de claves o índices pedirá una versión 4. Hay una prueba que compara lo que hay de verdad en IndexedDB con la lista de arriba. (El 12 de diciembre, antes de publicar, se cambiaron las tablas de IA: ver «IA».)

## Reglas comunes

- Todas las funciones reciben la base como último parámetro (por defecto, la de la app) y las que guardan devuelven `{ ok: true, valor }` o `{ ok: false, motivo, detalle? }`. Motivos: `datos-no-validos`, `no-existe` y `ya-existe` (`comun.ts`). El registro diario conserva los suyos (`ya-registrada`, `no-es-el-ultimo`).
- Las consultas con una fecha mal escrita lanzan un error en vez de devolver una lista vacía.
- Zod no entra en el arranque de la app: `bd.ts` solo importa tipos. Las pantallas deben cargar estos módulos con `import()`, como hace `perfilGuardado.ts`. Excepción útil: `borrado.ts` no usa Zod.
- Los esquemas de lo que produce un motor (plan de entrenamiento, prueba de nivel, ajuste de una revisión) se comparan con los tipos del motor al compilar: si el motor añade o cambia un campo, `tsc` falla aquí hasta que se actualice el esquema. Así nada se guarda «recortado» sin que nadie lo note. Ya ocurrió una vez durante este trabajo (el aviso `plan-incompleto` del motor de entrenamiento) y funcionó.

## Dieta: plan mensual

`dieta/esquemas.ts`, `dieta/planDeDieta.ts`.

Se guarda **el plan generado**, no solo la semilla: los 28 días con sus comidas y, de cada alimento, su identificador, papel, contexto y gramos. Porqué: si una versión nueva de la app cambia el generador o la base de alimentos, la misma semilla daría otro menú, y el usuario vería cambiar un plan que ya había visto y comprado. No se guardan calorías ni macros de los alimentos: se recalculan con la base al leer (`reconstruirPlanDeDieta`), con las mismas funciones del motor. Sí se guardan los objetivos de cada día y de cada comida, que son los del momento de generar.

Además: fecha de inicio, semilla, versión del generador (la da quien llama; ver «Avisos») y las preferencias de comida del perfil en ese momento.

- El plan vigente es el que cubre el día (`leerPlanDeDietaVigente(hoy)`); si hay dos que lo cubren, el guardado más tarde.
- Un plan se identifica por inicio y semilla. Guardar otra vez el mismo devuelve `ya-existe`; regenerar dentro del mismo bloque pide otra semilla, y el anterior no se borra (sus cambios del menú apuntan a él).
- Si al reconstruir falta un alimento en la base, no se inventan cifras: devuelve cuáles faltan.
- Los cambios del menú siguen en `cambiosDeDieta`, enlazados por `planInicio` y `planSemilla`.

## Dieta: alimentos propios

`dieta/alimentosPropios.ts`.

Cada alimento lleva su **origen** (`open-food-facts`, `foto-ia` o `usuario`), sus cifras por 100 g copiadas de la fuente, raciones, alérgenos declarados (si se saben), la marca de **aproximado** y el día en que se obtuvo.

- Uno de Open Food Facts lleva su código de barras, que es único: escanear dos veces el mismo producto actualiza la misma fila (`guardarAlimentoPropio` dice `actualizado: true`).
- Uno de la foto del plato es siempre aproximado y no tiene código.
- Al comerlo, `alimentoPropioComido(fila, gramos)` da lo que se guarda en la comida: sus cifras copiadas, su origen y, si es aproximado, la marca. Una comida con un alimento aproximado tiene que ir marcada como aproximada (el esquema lo exige). Borrar después el alimento propio no cambia lo ya comido.
- En una comida registrada, un alimento propio se identifica como `propio:` y su número; el esquema comprueba que el identificador corresponde al origen.

## Dieta: registro diario (tablas de la versión 2)

`registro/`.

### Comidas registradas

Una fila por comida del plan y día, más las que hagan falta para los extras.

| Campo | Qué es |
|---|---|
| `fecha` | Día de la comida |
| `comida`, `momento` | Posición de la comida en el plan del día (0 = la primera) y su momento. `null` los dos en un extra |
| `estado` | `segun-plan`, `con-cambios`, `fuera`, `saltada` o `extra` |
| `alimentos` | Lo comido: alimento, nombre, gramos y **cifras por 100 g copiadas al registrar**, con su origen |
| `estimacion` | Estimación a ojo: calorías obligatorias; cada macro puede faltar si no se sabe |
| `aproximada` | Las cantidades no se han pesado. Obligatorio si hay estimación, si sale de la foto del plato o si algún alimento es aproximado |
| `fuente` | `plan`, `usuario` o `foto-ia` |
| `nota` | Texto libre corto, opcional |

Reglas del esquema: un extra no lleva comida del plan y lo demás sí; una saltada no lleva nada; una «según el plan» guarda los alimentos del plan; las demás llevan alimentos, estimación o las dos cosas. Gramos de más de 0 a 3000 por alimento. Cifras por 100 g de 0 a **902 kcal** y macros que no suman más de **101 g**.

Una comida del plan solo tiene un registro por día: registrar otro devuelve `ya-registrada` y hay que corregir el que hay.

### Agua

Cada vaso o botella: `fecha`, `hora` y `ml` (entero, de 1 a 3000). `totalDeAgua` suma una lista y `aguaPorDia` da los mililitros de cada día.

### Cambios del menú

Cada cambio guarda: día, plan al que pertenece, comida y momento cambiados, qué se pidió y **el día entero tal como quedó** (porque cambiar un alimento puede reajustar gramos de otras comidas). `reconstruirDia` devuelve el menú con el último cambio de ese día y de ese plan, sin volver a ejecutar el motor. Si el cambio no encaja con el plan, enseña el menú del plan y no borra el cambio. Los cambios se deshacen (`deshacerUltimoCambio`), no se corrigen ni se borran de en medio.

### Totales del día

`totalesDelDia(fecha, diaDelPlan, registros)` devuelve objetivo, consumido, lo que queda (negativo si se ha pasado), lo pendiente del plan, si algo es aproximado, qué macros faltan en alguna estimación y los registros que no corresponden a ninguna comida del plan. Usa las funciones de suma del motor y el campo `kcal` de cada alimento, nunca 4-4-9. No redondea.

## Entrenamiento

`entreno/esquemas.ts` y un archivo por cosa.

### Prueba de nivel (`prueba.ts`)

Se guardan los resultados que apuntó el usuario, lo que se le pasó al motor (nivel declarado, peso, modo prudente) y la valoración que devolvió. Se guardan todas; la vigente es la última (`leerUltimaPruebaDeNivel`). Su `valoracion` es justo lo que pide `prepararEntreno`.

### Plan (`plan.ts`)

Una fila por semana, con clave en su lunes: la `SemanaDeEntreno` completa del motor más lo necesario para generar la siguiente (inicio del plan, semilla, bloques, semana del bloque, versión del generador y prueba de nivel usada). Guardar otra vez la misma semana la sustituye (cambiar un ejercicio, mover una sesión) y conserva cuándo se creó. `leerSemanaAnterior` da la que el motor llama `anterior`.

### Sesiones hechas (`sesiones.ts`)

De cada sesión: día, tipo, si era de descarga, cuándo empezó y terminó, si se completó, valoración de 1 a 5, nota, molestias y, por ejercicio, lo previsto (series, rango, margen, carga sugerida) y lo hecho: cada serie con kilos, repeticiones, margen y nota; si se saltó; su molestia.

- `historialDe(sesiones)` da el `RegistroDeEjercicio[]` que pide el motor para decidir las cargas (sin los ejercicios saltados o sin series).
- `cumplimientoPorSemana(semanas, sesiones)` da lo que pide `semanaDelBloqueSegunLoHecho`.
- Una molestia es `agujetas`, `molestia` o `dolor`, con la zona del cuerpo o el grupo muscular.

### Sesión en curso (`sesionEnCurso.ts`)

**Hallazgo:** hoy el modo sesión no guarda nada. `src/pantallas/Entreno/sesionEnCurso.ts` son funciones puras y el estado vive solo en la memoria de React (`ModoSesion.tsx` lo dice: «En esta versión no se guarda nada al terminar»). Si iOS cierra la app a mitad de sesión, se pierde todo lo apuntado. No he tocado ese archivo, como se pidió.

Sitio propio: tabla `sesionEnCurso`, una sola fila. Guarda la sesión prevista tal como se empezó (ya ajustada por el chequeo), dónde se va (ejercicio y serie), la fase (calentamiento, serie, descanso…), cuándo acaba el descanso y lo hecho hasta ahora.

1. `avanceInicial(sesion, fecha, ahora, semaforo?)` y `empezarSesion(avance)`. Si ya hay una a medias, `ya-existe`.
2. `guardarAvanceDeSesion(avance)` tras cada serie.
3. Al abrir la app, `leerSesionEnCurso()`: `ninguna`, `ok` (se ofrece seguir) o `no-valida` (lo guardado no se entiende; no se borra solo: se ofrece descartarlo).
4. `terminarSesion(cierre)`: en una sola operación añade la sesión a `sesionesHechas` y borra la que estaba en curso. O las dos cosas o ninguna.
5. `descartarSesionEnCurso()` si no se quiere seguir.

Para conectarlo, la pantalla tiene que convertir su estado al `AvanceDeSesion` de aquí después de cada serie. Es trabajo del frontend.

### Chequeo de recuperación (`chequeo.ts`)

Uno por día: horas de sueño, de dónde sale ese dato (a mano o de Salud), energía y sensaciones de 1 a 5 y molestias por zona. «Ahora no» también se recuerda (`apartado`), para no volver a preguntar ese día. `estadoDelDiaDe(chequeo)` da el `EstadoDelDia` que pide el motor (sueño y energía).

## Progreso

`progreso/`.

- **Pesajes** (`pesajes.ts`): día, hora opcional, kilos (mismos límites que el perfil), % de grasa si la báscula lo da (la app no calcula con él) y nota. `pesosParaElMotor(pesajes, salud)` junta los de mano con los de Salud sin contar dos veces: el de Salud solo entra los días sin pesaje a mano.
- **Medidas** (`medidas.ts`): un juego por día, en centímetros: cuello, hombros, pecho, cintura, cadera, brazo, antebrazo, muslo y gemelo. `medidasParaElMotor` las da en la forma del motor de progreso, que usa cinco de ellas y pone sus propios límites por zona (`validarMedidas`): la pantalla debe pasar por él antes de guardar. `serieDeMedida` da la serie de una zona.
- **Fotos** (`fotos.ts`): ver «Las fotos».
- **Revisiones** (`revisiones.ts`): experto, tipo (semanal o mensual), periodo, cuándo se respondió y si se aceptó o se rechazó. Una aceptada que recalcula el plan guarda el `AjusteDeRevision` del motor (peso de tendencia y ritmo). El resto de lo enseñado va en `detalle`, un JSON acotado cuya forma define quien construya la revisión. Una por experto, tipo y periodo. `leerAjusteDePlanVigente` da el ajuste de la última aceptada con el instante en que se aceptó: si el perfil se cambió después, ya no vale (lo decide quien llama).
  - **Avisos** (nuevo, P9 del revisor, `docs/motor-progreso.md` apartado 14): cada revisión guarda `avisos`, los identificadores de los avisos que dio el motor (`resultado.avisos.map((a) => a.id)`), **tanto si se aceptó como si se rechazó**. Es obligatorio: si no hubo ninguno, o la revisión no sale del motor de progreso, se pasa `[]`; así olvidarlo no pasa inadvertido. Solo entran los seis identificadores del motor y sin repetir; al compilar se comprueba que la lista de aquí los tiene todos (`AVISOS_DEL_MOTOR_CUBIERTOS`). Las cifras de cada aviso, si se quieren volver a enseñar, van en `detalle`.
  - `leerAvisosAnteriores(experto, tipo, desde)` da lo que el motor pide como `avisosAnteriores`: los avisos de la revisión de ese experto y tipo con el periodo más reciente que empiece antes de `desde` (el primer día del periodo que se va a revisar), aceptada o rechazada; `[]` si no hay. Si hubo semanas sin revisión en medio, vale la última que haya.

### Las fotos

- Se guardan solo en el dispositivo, en dos tablas: la ficha (día, vista, formato, tamaño, miniatura opcional) y la imagen aparte. Así la galería lista sin cargar las imágenes.
- La imagen es un `ArrayBuffer`. Para enseñarla: `URL.createObjectURL(new Blob([imagen], { type: tipo }))`.
- Solo entran JPEG, PNG o WebP, y se comprueba **mirando el contenido**, no lo que diga quien la entrega. Tope de 2 MB por foto y 100 kB por miniatura.
- **Pendiente de la pantalla:** reducir la foto y volver a codificarla con un lienzo antes de guardarla (lado largo de unos 1600 px). Además de bajar el tamaño, eso quita los metadatos de la cámara, entre ellos la ubicación. Esta capa no puede quitarlos.

## Vida real

`vidaReal/`.

Lo que el usuario dice que pasa y de cuándo a cuándo: `dia-saltado` (un día suelto; es el `saltado` del motor de progreso), `viaje` (con fecha de vuelta) y `enfermedad` (puede quedar abierta). Lo demás que elija (material del viaje, cómo de serio es, las respuestas a «¿Cómo sigues?») va en `detalle`, un JSON acotado que define la pantalla. Qué se hace con ello lo deciden los motores.

Dos del mismo tipo no se pueden pisar; de tipos distintos sí. `terminarVidaReal(id, hasta)` cierra uno abierto. `hayVidaReal(filas, tipo, fecha)` responde si algo está en marcha un día.

«Tengo poco tiempo» y «No tengo material» no necesitan tabla: dan una sesión distinta, que se guarda con `guardarSemanaDeEntreno`.

## Salud

`salud/`.

Un día por fila: sueño, si esa cifra es solo tiempo en la cama (lo normal sin reloj), pulso en reposo, calorías activas, pasos, peso y entrenamientos. Entra lo que `src/salud/` ya ha leído y agrupado por día (`agruparPorDia`); aquí se valida otra vez con rangos.

- **Importar dos veces no duplica**: la clave es el día, y los entrenamientos se reconocen por su hora y su tipo. Si no cambia nada, la fila ni se toca.
- **Importar nunca borra**: un dato que ya estaba y no viene esta vez se conserva; el que viene sustituye al anterior.
- Toda la importación entra o no entra: un solo día imposible la rechaza entera.
- El peso de Salud se queda en esta tabla; no se copia a `pesajes`.

## IA: la memoria de los expertos

`ia/esquemas.ts` (forma de las filas) y `ia/almacen.ts` (el almacén).

La capa de IA define en `src/ia/expertos/memoria.ts` la interfaz `AlmacenDeIA` (leer, guardar y borrar documentos enteros: la conversación de cada experto, el cuaderno de notas, las preguntas pendientes y las revisiones comentadas) y un almacén en memoria para sus pruebas. El de verdad está aquí:

```ts
crearAlmacenDeIA(base?: BaseTandem): AlmacenDeIA   // por defecto, la base de la app
```

La pantalla lo construye una vez y lo pasa en el entorno de la IA (`EntornoDeChat.almacen`). Como importa Zod y `src/ia/expertos/memoria.ts`, se carga con `import('../datos/ia/almacen')`, igual que la capa de IA.

### Dónde va cada cosa

| Lo que guarda la IA | Dónde |
|---|---|
| Mensajes de una conversación | `mensajesDeIA`, uno por fila con su experto; el orden es el del identificador |
| Resumen de la conversación y cuántos mensajes recoge (`resumen`, `resumidos`) | `memoriaDeIA`, fila con la clave del experto (`nuria`, `tomas`) |
| Cuaderno de notas común | `memoriaDeIA`, fila `notas` |
| Preguntas escritas sin IA, pendientes | `memoriaDeIA`, fila `pendientes` |
| Revisión semanal o mensual ya comentada | `revisionesDeIA`, clave `experto:tipo:desde` (la de `claveDeRevision`) |

Cada fila tiene exactamente los campos de los tipos de `memoria.ts` (`MensajeGuardado`, `Nota`, `PreguntaPendiente`, `RevisionGuardada`), más el experto en los mensajes y la clave en las revisiones. Al compilar se comprueba que casan campo a campo (`IA_COMO_EN_SRC_IA`): si la capa de IA añade o cambia un campo, `tsc` falla aquí hasta que se actualice el esquema.

### Cómo se comporta

- **Guardar una conversación solo escribe lo que cambia.** La capa de IA entrega siempre la conversación entera (hasta 200 mensajes), pero el almacén compara con lo guardado y escribe lo mínimo: dos mensajes nuevos son dos filas nuevas; si se pasa del máximo, además se borran las dos más antiguas; apuntar la decisión sobre una propuesta reescribe solo ese mensaje. Lo que queda guardado es siempre exactamente lo entregado, sea cual sea el cambio (hay una prueba con 300 cambios al azar comparada con el almacén de referencia).
- **Todo se valida dos veces antes de guardar**: con los esquemas de `memoria.ts` (lo que significa) y con los de `ia/esquemas.ts`, que son los que usa la copia de seguridad. Así nada que el almacén acepte puede dejar luego sin copia (`copia-no-valida`). Los de aquí son algo más estrictos: las fechas tienen que ser fechas (ISO 8601 con hora; `desde` y `hasta` de una revisión, AAAA-MM-DD) y hay topes de tamaño muy holgados (un mensaje, 100 000 caracteres, porque la consulta avanzada puede contestar con varias páginas).
- **Si algo no es válido, se lanza `ErrorDeAlmacenDeIA`** (`motivo: 'datos-no-validos'`, `parte`: `conversacion`, `notas`, `pendientes` o `revision`, y `al`: `guardar` o `leer`) y no cambia nada. El mensaje del error dice dónde falló, nunca el texto de la conversación.
- **Al leer se valida otra vez.** Si lo guardado no se entiende (no debería pasar: solo entra lo validado), se lanza el mismo error y **no se borra nada**: la pantalla puede ofrecer borrar esa conversación (`borrarConversacion`) o vaciar las notas. Se prefirió a descartar en silencio, que perdería lo guardado en el siguiente guardado.
- Una conversación guardada vacía existe (no es lo mismo que no tenerla). Borrarla quita sus mensajes y su resumen en una sola operación y no toca la del otro experto.
- Cada operación es una transacción; las lecturas devuelven objetos nuevos. Ninguna función lee el reloj.

### El gasto de la IA: sin tabla

La tabla `gastoDeIA` (un apunte por llamada) **se ha quitado**. Nadie la escribía: el tope mensual se rige por el contador `ia.gasto.AAAA-MM`, que la capa de IA guarda como un ajuste más, y tener dos registros del gasto que podían no cuadrar era peor que uno. Si algún día se quiere el desglose por llamada, se añade una tabla en una versión 4 (solo añadir, sin migrar nada). La protección de la copia sigue igual: el contador del mes que ya tiene el dispositivo no baja al restaurar.

### Lo que comparten `src/datos/` y `src/ia/`

Los dos expertos (`EXPERTOS_GUARDADOS` aquí, `EXPERTOS` allí) y los prefijos `secreto.` y `ia.gasto.` están escritos en los dos sitios, porque `bd.ts` no puede cargar la capa de IA al arrancar. `ia/encajeConIA.test.ts` los compara con los valores de verdad de `src/ia/tipos.ts` y `src/ia/ajustes.ts` (que la clave de cada proveedor es secreta, que el contador de cada mes empieza por `ia.gasto.`, que el resto de ajustes de la IA, tope incluido, son corrientes) y hace una copia y una restauración con esas mismas claves. Además, el compilador comprueba que los expertos de aquí son el tipo `Experto` de la IA.

## Funciones

| Archivo | Funciones |
|---|---|
| `bd.ts` | `leerPerfil`, `guardarPerfil`, `leerAjuste`, `guardarAjuste`, `esAjusteSecreto`, `esContadorDeGastoDeIA`, `pedirAlmacenamientoPersistente` |
| `dieta/planDeDieta.ts` | `planDeDietaGuardadoDe`, `guardarPlanDeDieta`, `leerPlanDeDietaVigente`, `leerPlanesDeDieta`, `borrarPlanDeDieta`, `reconstruirPlanDeDieta`, `finDelPlanDeDieta` |
| `dieta/alimentosPropios.ts` | `guardarAlimentoPropio`, `corregirAlimentoPropio`, `borrarAlimentoPropio`, `leerAlimentosPropios`, `leerAlimentoPropio`, `buscarPorCodigoDeBarras`, `alimentoPropioComido`, `idDeAlimentoPropio` |
| `registro/comidas.ts` | `registrarComida`, `corregirComida`, `borrarComida`, `leerComidasDelDia`, `leerComidasEntre`, `alimentoComido`, `comidaSegunPlan` |
| `registro/agua.ts` | `registrarAgua`, `corregirAgua`, `borrarAgua`, `leerAguaDelDia`, `leerAguaEntre`, `totalDeAgua`, `aguaPorDia` |
| `registro/cambios.ts` | `registrarCambio`, `leerCambiosDelDia`, `leerCambiosEntre`, `deshacerUltimoCambio`, `borrarCambio`, `borrarCambiosDelDia` |
| `registro/menu.ts` | `diaGuardadoDe`, `reconstruirDia` |
| `registro/totalesDelDia.ts` | `totalesDelDia`, `consumidoEn`, `aporteDe` |
| `registro/fechas.ts` | `semanaDe`, `ultimosDias`, `sumarDias` |
| `entreno/prueba.ts` | `guardarPruebaDeNivel`, `leerPruebasDeNivel`, `leerUltimaPruebaDeNivel`, `borrarPruebaDeNivel` |
| `entreno/plan.ts` | `guardarSemanaDeEntreno`, `leerSemanaDeEntreno`, `leerSemanaAnterior`, `leerSemanasDeEntrenoEntre`, `borrarSemanaDeEntreno` |
| `entreno/sesiones.ts` | `registrarSesion`, `corregirSesion`, `borrarSesion`, `leerSesionesDelDia`, `leerSesionesEntre`, `leerSesiones`, `historialDe`, `cumplimientoPorSemana` |
| `entreno/sesionEnCurso.ts` | `avanceInicial`, `empezarSesion`, `guardarAvanceDeSesion`, `leerSesionEnCurso`, `descartarSesionEnCurso`, `terminarSesion`, `sesionHechaDe` |
| `entreno/chequeo.ts` | `guardarChequeo`, `leerChequeo`, `leerChequeosEntre`, `borrarChequeo`, `estadoDelDiaDe` |
| `progreso/pesajes.ts` | `registrarPesaje`, `corregirPesaje`, `borrarPesaje`, `leerPesajes`, `leerPesajesEntre`, `leerUltimoPesaje`, `pesosParaElMotor` |
| `progreso/medidas.ts` | `guardarMedidas`, `leerMedidasDelDia`, `leerMedidasEntre`, `leerMedidas`, `borrarMedidas`, `serieDeMedida`, `medidasParaElMotor` |
| `progreso/fotos.ts` | `guardarFoto`, `corregirFoto`, `borrarFoto`, `leerFotos`, `leerFotosEntre`, `leerImagenDeFoto`, `resumenDeFotos` |
| `progreso/revisiones.ts` | `registrarRevision`, `borrarRevision`, `leerRevisiones`, `leerRevisionesEntre`, `leerRevisionDelPeriodo`, `leerAjusteDePlanVigente`, `leerAvisosAnteriores` |
| `ia/almacen.ts` | `crearAlmacenDeIA` (sus funciones son las de `AlmacenDeIA`), `ErrorDeAlmacenDeIA` |
| `vidaReal/vidaReal.ts` | `registrarVidaReal`, `corregirVidaReal`, `terminarVidaReal`, `borrarVidaReal`, `leerVidaRealEntre`, `leerVidaRealDelDia`, `hayVidaReal`, `cubre` |
| `salud/salud.ts` | `importarSalud`, `leerSaludDelDia`, `leerSaludEntre`, `leerUltimoDiaDeSalud`, `borrarSalud`, `fusionarDiaDeSalud` |
| `copia.ts` | `exportarCopia`, `importarCopia`, `crearCopia`, `serializarCopia`, `leerCopia`, `restaurarCopia`, `seSabriaRestaurar`, `nombreDeArchivo`, `diasDesdeUltimaCopia`, `tocaHacerCopia` |
| `borrado.ts` | `borrarTodo`, `borrarFotos` |

Lo que no tiene tabla porque no la necesita (valores sueltos que caben en `ajustes`): marcas de la lista de la compra, favoritos, suplementos elegidos. Si alguno creciera, pediría una versión 4, que volvería a ser solo añadir una tabla.

## Migración a la versión 3

`bd.ts` declara la versión 1 tal cual se publicó, la 2 tal cual quedó y la 3 con las mismas seis tablas y las diecisiete nuevas. **No hay función de migración**: Dexie crea las tablas nuevas vacías y no abre las antiguas. En IndexedDB la base pasa a la versión 30 (Dexie multiplica por 10).

Comprobado con pruebas (`src/datos/migracion.test.ts`), creando la base con copias literales de los esquemas de las versiones 1 y 2 y datos sembrados:

- **De la 1 a la 3:** perfil, ajustes y borradores quedan idénticos; las veinte tablas nuevas existen vacías con las claves e índices previstos; tras migrar se escribe en todas sin tocar lo antiguo; la copia de la base recién migrada lleva todo y se restaura.
- **De la 2 a la 3:** las seis tablas quedan idénticas fila a fila; lo registrado con la versión 2 se lee con las funciones de ahora y cumple los esquemas de ahora; los identificadores siguen donde iban.
- **Memoria de los expertos en una base migrada**, desde la 1 y desde la 2: el almacén de la IA guarda y lee, sigue ahí al volver a abrir la base y lo antiguo no cambia.
- Un perfil con una forma que la app no entiende migra sin tocarse. Una base vacía migra. Si la versión antigua sigue abierta en otra pestaña, cede. Abrirla otra vez no repite nada.
- **Vuelta atrás:** si se volviera a publicar una versión anterior, Dexie 4 abre la base migrada, lee lo suyo y no borra las tablas nuevas.

Todo esto es con `fake-indexeddb` en el PC. **No se ha probado en el Safari de un iPhone.**

## Copia de seguridad, formato 3

`copia.ts`, `archivoCopia.ts`, `base64.ts`.

- Se escribe siempre el formato 3, con todas las tablas y sus identificadores. Se lee en una sola transacción, para que todo sea del mismo instante.
- Se leen los formatos 1, 2 y 3. Una copia antigua se valida con su esquema de siempre y se convierte, con las tablas que no traía vacías. Una versión mayor que 3 se rechaza como «más nueva».
- Restaurar sustituye **todo** lo que la copia trae: restaurar una copia antigua deja vacías las tablas que esa copia no tenía. La pantalla debe avisarlo antes de confirmar.
- La memoria de los expertos va entera: conversaciones (con su orden), resúmenes, notas, preguntas pendientes y revisiones comentadas. Al restaurar se sustituye como lo demás; las revisiones comentadas que vuelven evitan pagar otra vez por comentarlas.
- Se rechaza una copia con identificadores repetidos o con dos filas que ocuparían el mismo sitio (el mismo día de Salud, la misma semana, el mismo código de barras, la misma revisión…): al restaurar se pisarían y se perdería una sin avisar.
- La restauración es una sola transacción sobre todas las tablas: si algo falla, no cambia ninguna.
- `exportarCopia(base, ahora, hoy, guardar, opciones)` devuelve `guardada`, `cancelada`, `demasiado-grande` o `copia-no-valida`. Solo con `guardada` se anota la fecha.

### Las claves secretas

Los ajustes cuya clave empieza por `secreto.` (ahí van las claves de la IA) **nunca se exportan**: no están en la copia en memoria ni en el texto del archivo. Si alguien edita un archivo a mano y mete uno, se ignora al leerlo. Al restaurar, los del dispositivo **no se borran ni se cambian**. En un dispositivo nuevo hay que volver a escribir la clave: es lo esperado.

### Las fotos en la copia

Por defecto **no van**: una copia con fotos puede ocupar cientos de megas. Se piden con `{ fotos: true }`.

| Copia | Lleva | Al restaurarla |
|---|---|---|
| Sin fotos (por defecto) | `fotos: null` | Las fotos del dispositivo se quedan como están |
| Con fotos | La lista de fotos, con cada imagen en base64 | Las fotos del dispositivo se sustituyen por las de la copia |
| Antigua (formato 1 o 2) | Nada de fotos | Igual que sin fotos |

Ojo: una copia **con** fotos hecha cuando no había ninguna lleva una lista vacía, que no es lo mismo que `null`: restaurarla borra las fotos del dispositivo. Es coherente (la copia dice «no había fotos»), pero la pantalla debe avisar.

- El archivo se llama `tandem-AAAA-MM-DD.copia.json` o `tandem-AAAA-MM-DD-con-fotos.copia.json`.
- Se anota aparte la fecha de la última copia con fotos (`copia.ultimaConFotos`), para poder recordar: «tus fotos no están en ninguna copia desde…».
- Tope del archivo: 200 MB, al escribir y al leer (unas 500 fotos de 300 kB; en el archivo cada una pesa un tercio más). Si no cabe, `demasiado-grande`: no se entrega un archivo que luego no se podría restaurar.
- Al leer una copia con fotos se comprueba cada imagen: que es base64, que es una imagen de verdad y que su formato y su tamaño son los que dice su ficha.
- Una ficha sin su imagen se deja fuera de la copia en vez de impedirla.

**Sin comprobar:** cuánta memoria aguanta Safari en el iPhone al escribir o leer un archivo de cientos de megas. Conviene probarlo con fotos de verdad antes de ofrecer la opción; si no aguanta, la salida es partir las fotos en varios archivos.

### El gasto de la IA no baja

La capa de IA lleva el gasto de cada mes en un ajuste (`ia.gasto.AAAA-MM`). Va en la copia como cualquier otro, pero si al restaurar se pusiera el valor de la copia, una copia de primeros de mes «devolvería» lo ya gastado y el tope mensual dejaría de proteger. Por eso, al restaurar:

- De cada mes vale lo que ya tenga el dispositivo. De la copia solo entran los meses que el dispositivo no tiene.
- En un dispositivo nuevo entra todo lo de la copia.
- Ese contador es el único registro del gasto (ya no hay tabla `gastoDeIA`).

Límite conocido: si el dispositivo tiene un contador del mes **menor** que el de la copia (por ejemplo, tras `borrarTodo` y volver a usar la IA ese mismo mes), se queda el del dispositivo. Tomar el mayor de los dos exigiría que esta capa interpretara el formato del contador, que es de la capa de IA; no se ha hecho.

El tope (`ia.topeEur`) sí se restaura como cualquier ajuste: es una elección del usuario.

### Comprobación antes de entregar

Antes de dar el archivo, `exportarCopia` comprueba que esta misma app sabría leerlo (todo menos las imágenes, que ya se comprobaron al guardarlas). Si no, devuelve `copia-no-valida` y no entrega nada. No debería ocurrir, porque todo se valida al guardarlo; si ocurre es un fallo de la app. Es mejor enterarse ese día, con los datos aún en el teléfono, que al intentar restaurar meses después. **La pantalla debe decir claramente que ese día no hay copia nueva.**

La sesión a medias es la excepción: si lo guardado no se entiende, se deja fuera y la copia sigue.

## Borrado

`borrado.ts`. Las dos funciones son para Perfil, siempre tras una confirmación clara. No se pueden deshacer.

- `borrarTodo()`: vacía **todas** las tablas en una sola operación, también las claves de la IA, las fotos y el gasto. No toca las preferencias de aspecto (`src/ui/preferencias.ts`, que no son datos personales) ni los archivos de la app guardados para funcionar sin conexión. Después hay que recargar la app.
- `borrarFotos()`: borra solo las fotos (fichas e imágenes) y dice cuántas había.

Ojo: tras `borrarTodo` el contador de gasto del mes vuelve a cero. Es lo que se pide («todos los datos»), pero conviene que el texto de confirmación lo diga.

## Pruebas

Con Vitest y `fake-indexeddb`. `npx vitest run src/datos`: **17 archivos, 342 pruebas** (antes de la segunda tanda, 15 y 298; antes de la versión 3, 9 y 188).

| Archivo | Pruebas | Qué cubre |
|---|---|---|
| `migracion.test.ts` | 19 | Lo descrito en «Migración», desde la 1 y desde la 2; el esquema real de IndexedDB tabla a tabla; el código de barras único; el almacén de la IA en una base migrada |
| `copia.test.ts` | 37 | Formato, ida y vuelta, rechazos, exportar e importar, copias del formato 1 y 2, recordatorio |
| `copiaV3.test.ts` | 25 | Ida y vuelta con datos en **todas** las tablas y con fotos; secretos; fotos incluidas o no; gasto que no baja; 18 casos de filas repetidas y 24 de datos imposibles (8 de la memoria de la IA y 2 de los avisos de una revisión); restauración fallida que no cambia nada; tamaño; comprobación antes de entregar |
| `ia/almacen.test.ts` | 33 | El almacén de la IA: conversaciones, notas, pendientes y revisiones comentadas; que solo escribe lo que cambia (contando escrituras); 300 cambios al azar comparados con el almacén de referencia de `src/ia/`; las funciones de cuaderno y preguntas de `src/ia/` dan lo mismo que con la referencia; 14 casos no válidos que no cambian nada; lo guardado que no se entiende se avisa y no se borra; ida y vuelta por la copia; lo más grande que acepta cabe en una copia |
| `ia/encajeConIA.test.ts` | 7 | Expertos y prefijos `secreto.` e `ia.gasto.` iguales que en `src/ia/`, y una copia y restauración con las claves que escribe la IA |
| `dieta/dieta.test.ts` | 17 | El plan del motor de verdad, guardado y reconstruido, sale idéntico; vigencia; alimentos propios; **todos los alimentos de la base se pueden registrar** |
| `entreno/entreno.test.ts` | 28 | Siete planes del motor de verdad se validan sin perder un campo; prueba de nivel; sesión en curso de principio a fin; el historial guardado hace que el motor sugiera kilos; chequeo y semáforo |
| `progreso/progreso.test.ts` | 18 | Pesajes, medidas (con el motor de progreso), fotos, base64, revisiones; avisos de cada revisión (los mismos que `ORDEN_DE_AVISOS_DE_REVISION` del motor) y `leerAvisosAnteriores` |
| `salud/salud.test.ts` | 11 | Importar dos veces, fusionar, rechazar; vida real; borrar todo |
| `encaje.test.ts` | 5 | Lo que entregan `src/salud/` y `src/escaner/` se guarda sin perder ningún campo |
| `registro/*.test.ts` | 33 | Registro diario, menú y totales (sin cambios) |
| `perfil`, `alimentos`, `ejercicios` | 109 | No son de este trabajo |

Además, una comprobación hecha a mano y no guardada como prueba: romper a propósito diez protecciones de `copia.ts` (exportar secretos, borrar secretos al restaurar, pisar el gasto, borrar fotos, no comprobar la copia, olvidar una tabla…) y ver que las pruebas lo notan. Las diez se detectaron. En la segunda tanda, lo mismo con tres del almacén y la copia (reescribir siempre la conversación entera, no validar con los esquemas de la copia, olvidar restaurar las revisiones comentadas): las tres se detectaron.

## Antes de publicar

- La migración ocurre en el iPhone del propietario la primera vez que abra la versión publicada. Conviene que **exporte una copia de seguridad antes**. Su copia actual es de formato 1 y esta versión la sigue leyendo (hay prueba).
- Comprobar en el iPhone después de publicar: que entra con su perfil, que Perfil muestra sus datos y que puede exportar una copia (debe salir con `"version": 3`).
- La pantalla de Perfil aún llama a `exportarCopia` sin opciones y solo distingue `guardada`. Hay que añadir: la opción de incluir fotos, los textos de `demasiado-grande` y `copia-no-valida`, el aviso de lo que se sustituye al restaurar, y los botones de borrar todo y borrar fotos. Textos del redactor.
- `MotivoDeRechazo` de la copia sigue con sus cuatro motivos: los textos actuales valen.

## Decisiones tomadas sin consultar

Todas eligiendo lo más seguro para los datos.

1. Se guarda el plan de dieta generado, no solo la semilla.
2. El plan de entrenamiento se guarda semana a semana, con la semana completa del motor.
3. La sesión en curso tiene tabla propia de una sola fila y terminarla es una operación atómica.
4. Las fotos van en dos tablas, como `ArrayBuffer`, con tope de 2 MB, y quedan fuera de la copia salvo que se pidan.
5. Restaurar una copia sin fotos no toca las fotos del dispositivo.
6. El gasto de la IA no baja al restaurar. No estaba en el encargo; sin ello, restaurar una copia antigua dejaba sin efecto el tope mensual.
7. `exportarCopia` no entrega una copia que no sabría restaurar. Tampoco estaba en el encargo.
8. Tabla `vidaReal`, que tampoco estaba en la lista: el motor de progreso pide saber qué días se saltó el plan, y el diseño tiene viaje y enfermedad con fechas. Meterla ahora evita una versión 4.
9. Un alimento de la foto del plato es siempre aproximado, y una comida con un alimento aproximado también.
10. Importar de Salud fusiona y nunca borra. El peso de Salud no se copia a los pesajes.
11. `borrarTodo` borra también las claves de la IA.
12. Las revisiones y la vida real llevan un núcleo con forma fija y un `detalle` en JSON acotado, porque sus pantallas aún no están diseñadas.
13. Se quita la tabla `gastoDeIA`: nadie la escribía y el gasto ya va en el contador mensual. Dos registros del gasto que podían no cuadrar eran peor que uno.
14. Las revisiones comentadas tienen tabla propia (`revisionesDeIA`) en vez de ir en `revisiones` (que guarda las respondidas, y una comentada existe antes de responderse) o en `memoriaDeIA` (que mezclaría cosas distintas en una tabla de cuatro filas).
15. La conversación va un mensaje por fila y el almacén solo escribe lo que cambia. `memoriaDeIA` cambia de forma: fuera `hastaMensaje`, `datos` y `actualizada`; dentro `resumidos`, `notas` y `pendientes`, que es lo que la capa de IA guarda de verdad. Los mensajes llevan los campos de `MensajeGuardado` tal cual (fuera `autor`, `momento`, `origen` y `adjunto`), y se quita su índice por `fecha`, que no usaba nadie.
16. Lo que no es válido, al guardar o al leer, lanza `ErrorDeAlmacenDeIA` y no cambia nada; nada se descarta en silencio.
17. Las fechas de la memoria de la IA tienen que ser fechas ISO con hora (la capa de IA solo pide texto).
18. Cada revisión guarda sus avisos como lista obligatoria (vacía si no hubo), para que olvidarla no pase inadvertido.

## Fallos encontrados y corregidos

- **Tope de cifras por 100 g** (era de la versión 2, mío): admitía hasta 900 kcal y 100 g de macros, pero la base incluida tiene la manteca de cerdo (902 kcal) y el aceite de lino (100,11 g de macros, por redondeo de la fuente). No se podían registrar como comidos. Ahora 902 y 101, los mismos que usa el escáner, y una prueba recorre los 491 alimentos.
- **Nombre demasiado largo**: un alimento propio con nombre y marca largos no se podía registrar como comido. Ahora, si juntos no caben, va solo el nombre.
- **Sueño «solo en la cama»**: el lector de Salud marca cuándo la cifra de sueño es tiempo en la cama y no tiempo dormido; el almacén lo descartaba en silencio. Ahora se guarda.

## AlmacenDeIA: hecho

Lo que quedaba pendiente de la primera tanda, resuelto (detalle en «IA: la memoria de los expertos»):

1. Implementación en `src/datos/ia/almacen.ts`, probada contra el almacén en memoria de `src/ia/` como referencia.
2. Forma de las filas ajustada a la interfaz definitiva, dentro de la versión 3 y del formato 3 de la copia, porque aún no se ha publicado nada que escriba en esas tablas.
3. Un mensaje por fila, con escritura mínima: la capa de IA sigue entregando documentos enteros, como pide su interfaz.
4. Expertos y prefijos comprobados contra `src/ia/` (compilador y `ia/encajeConIA.test.ts`).
5. `gastoDeIA` quitada.

De `src/ia/` el almacén solo importa `src/ia/expertos/memoria.ts` (tipos y esquemas). Las pruebas importan también, de ese archivo, el almacén de referencia y las funciones de cuaderno y conversación (`conMensajes`, `anadirNotas`…), y `ia/encajeConIA.test.ts` importa `src/ia/tipos.ts` y `src/ia/ajustes.ts`, sin lo que no podría comparar.

## Avisos para otras capas

- **Licencia de Open Food Facts:** en `docs/licencias.md` sigue «Por revisar». El escáner ya existe y esta capa ya sabe guardar sus productos, pero no debe publicarse nada que los use hasta que la licencia esté confirmada. Yo no he leído su licencia en este trabajo, así que no afirmo cuál es: el revisor debe leerla en la fuente y confirmar, además, si guardar productos en el dispositivo y meterlos en la copia de seguridad tiene alguna condición (citar la fuente, por ejemplo).
- **Cifras de la foto del plato:** un alimento de origen `foto-ia` lleva cifras por 100 g que no salen de una fuente. La regla del proyecto es que la IA reconoce y estima gramos y las cifras las pone el motor desde la base. Lo normal será registrar alimentos de la base con gramos estimados, y este origen debería quedar para casos contados. Pendiente de que lo fijen el ingeniero de IA y el revisor.
- **Versión del generador:** ni el motor de dietas ni el de entrenamiento exportan un número de versión. El campo `generador` existe y lo da quien llama. Convendría una constante en cada motor que suba cuando cambie lo que generan.
- **Motor de dietas:** su punto de entrada no exporta `aporte`, `sumar`, `restar`, `totalesDe` ni las listas de momentos, papeles y contextos. Aquí se importan de sus archivos o se copian con comprobación al compilar.
- **Carbohidratos de etiqueta:** en la Unión Europea la etiqueta no incluye la fibra en los carbohidratos y la base de USDA sí. Las calorías no cambian (se copian), pero los gramos de carbohidratos de un producto escaneado y de un alimento de la base no significan exactamente lo mismo. Lo anota el escáner; queda para el revisor.
- **Capa de IA (`docs/ia.md`):** el apartado 7 dice que la tabla de gasto por llamada existe pero no la escribe; ya no existe. El apartado 12 dice que las revisiones comentadas «pueden ir junto a la revisión del motor de progreso»: van en `revisionesDeIA`. El `ahora()` que se pase al entorno tiene que dar una fecha ISO con hora (`new Date().toISOString()`): con otro texto, guardar lanza `ErrorDeAlmacenDeIA`. Yo no toco ese documento.
- **Pantallas de Expertos:** construir el almacén con `crearAlmacenDeIA()` cargado con `import()`; si leer lanza `ErrorDeAlmacenDeIA`, ofrecer borrar esa conversación (o vaciar las notas) en vez de dejar el chat roto.
- **Pantallas de Progreso y revisión semanal:** al responder una revisión, pasar `avisos: resultado.avisos.map((a) => a.id)`, también si se rechaza; al preparar la siguiente, `avisosAnteriores: await leerAvisosAnteriores(experto, tipo, desde)`. Del apartado 14 de `docs/motor-progreso.md`, dos cosas que no son de esta capa pero tocan datos: al aceptar `objetivo-alcanzado` hay que guardar el perfil con `objetivo.fechaInicio` de hoy y el peso de la revisión (con `guardarPerfil`); y `DiaRegistrado.sesion.descansoPor` (enfermedad, dolor, viaje) no tiene campo propio: enfermedad y viaje salen de `vidaReal`; un descanso por dolor, de las molestias del chequeo o de un `dia-saltado` con el motivo en su `detalle`. Si se quiere guardar el motivo de cada descanso de forma explícita, decírmelo antes de publicar la versión 3.
