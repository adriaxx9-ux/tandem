# Capa de IA de Tándem

Escrito por el ingeniero de IA el 12 de diciembre de 2026. Describe lo que hay en `src/ia/`: qué hace, de dónde sale cada dato, qué se ha decidido sin el propietario, qué no se ha podido comprobar y qué tiene que mirar el revisor científico.

**Estado: sin verificar con una clave real.** En este PC no hay clave de ningún proveedor. Todo está probado con respuestas simuladas que siguen la forma que documenta cada API. Lo que falta por comprobar está en el apartado 9.

## 1. Qué hace y qué no hace

La IA conversa, reconoce alimentos en una foto y comenta revisiones. **Nunca pone una cifra del plan.** Las calorías, gramos, series, cargas, agua y ritmos salen siempre de `src/motor/`. La IA solo puede:

1. **Escribir un mensaje.** El código revisa las cifras con unidad que cita y avisa al usuario de las que no están en los datos que se le dieron.
2. **Proponer un cambio** con una acción de formato fijo (apartado 5). El motor calcula el resultado y lo valida. Lo que no cuadra se corrige o se rechaza, y el usuario lee por qué. Nada se aplica sin que el usuario lo acepte.
3. **Decir qué alimentos ve en una foto y cuántos gramos calcula a ojo.** Las calorías y macros las calcula el código con el catálogo.

Desde el resto de la app solo lo importa `src/datos/ia/almacen.ts` (la memoria en la base del dispositivo, apartado 12), que a su vez se carga con `import()`. Las pantallas deben cargar `src/ia/` también con `import()` para que no entre en el arranque.

## 2. Piezas

| Archivo | Qué contiene |
|---|---|
| `tipos.ts`, `errores.ts` | Interfaz común `Conector` (texto, imagen, salida JSON con esquema, uso de tokens) y `ErrorDeIA` con tipos fijos: `sin-conexion`, `clave-no-valida`, `limite`, `servicio`, `respuesta-ilegible`, `rechazada`, `peticion-no-valida`, `cancelada` |
| `conectores/claude.ts`, `conectores/gemini.ts` | Un conector por proveedor, con `fetch` directo desde el navegador |
| `modelos.ts` | Modelos, tabla de precios con fuente y fecha, máximos de salida |
| `ajustes.ts`, `ajustesDelDispositivo.ts` | Proveedor elegido y claves. El segundo es el único archivo que toca `src/datos/bd` |
| `gasto.ts` | Coste por petición, contador del mes, tope, aviso al 80 %, estimación previa |
| `servicio.ts` | Puerta única `llamar()`: comprueba conexión, clave y tope, llama y apunta el gasto |
| `foto.ts` | Reducir la imagen, pedir la lectura, casar con el catálogo, propuesta editable |
| `acciones.ts` | Las seis acciones y su validación con los motores |
| `expertos/instrucciones.ts` | Instrucciones de Nuria y Tomás y formato de su respuesta |
| `expertos/seguridad.ts` | Red de seguridad en código: señales de salud, avisos y cifras sin respaldo |
| `expertos/contexto.ts` | Bloque `<datos>` con perfil, plan y registros recientes |
| `expertos/memoria.ts` | `AlmacenDeIA`, ventana de mensajes, resumen y cuaderno compartido |
| `expertos/chat.ts` | Conversación completa: `enviarMensaje()` |
| `expertos/preparadas.ts` | Las 21 peticiones rápidas y todos los textos de aviso y error |
| `expertos/avanzada.ts` | Consulta avanzada: exportar/importar con la app de Claude y modelo superior con aviso de coste |
| `expertos/revision.ts` | Revisión semanal o mensual comentada |
| `pruebas/` | Red simulada y planes reales de los motores para las pruebas |

## 3. Fuentes de los datos técnicos

Nada de esto se ha escrito de memoria. Consultado el **11 de diciembre de 2026**, salvo donde se indica.

### Claude

| Dato | Fuente |
|---|---|
| Petición, cabeceras (`x-api-key`, `anthropic-version: 2026-10-21`), bloques de respuesta, `stop_reason`, campos de `usage` | `platform.claude.com/docs/en/api/messages/create` |
| Acceso desde navegador: cabecera `anthropic-dangerous-direct-browser-access: true`; cuentas que lo bloquean (401 que empieza por `CORS requests are not allowed`) | `platform.claude.com/docs/en/manage-claude/authentication` y `…/api/errors` |
| Salida estructurada: `output_config.format` con `json_schema`; `output_config.effort` | `…/build-with-claude/structured-outputs` y skill `claude-api` (copia del 3 de noviembre de 2026) |
| Imágenes en base64 y sus tokens: ⌈ancho/28⌉ × ⌈alto/28⌉ | `…/build-with-claude/vision` |
| Recuento de tokens: `POST /v1/messages/count_tokens` | `…/build-with-claude/token-counting` |
| Errores 400, 401, 402, 403, 404, 413, 429, 500, 504, 529; `retry-after`, `x-should-retry`; tope de gasto del proveedor (`enforced_spend_limit_reached`) | `…/api/errors` y `…/api/rate-limits` |
| Caché de instrucciones: `cache_control: {type: "ephemeral"}`, 5 minutos, prefijo mínimo de 512 tokens en Haiku 5.5 | skill `claude-api` (copia del 3 de noviembre de 2026) |
| Precios | `…/about-claude/pricing` |

### Gemini

| Dato | Fuente |
|---|---|
| API de interacciones: `POST /v1beta/interactions`, cabeceras `x-goog-api-key` y `Api-Revision: 2026-05-20`, pasos `user_input` / `model_output`, `response_format`, `usage` | `ai.google.dev/api/interactions-api` y `ai.google.dev/gemini-api/docs/interactions`, `…/structured-output`, `…/text-generation` |
| Imágenes y sus tokens: 258 hasta 384 px de lado; por encima, 258 por cada tesela de 768 × 768 | `…/docs/image-understanding` y `…/docs/tokens` |
| Códigos de error | `…/docs/troubleshooting` y `…/docs/api-errors` |
| Precios y nivel gratuito | `…/docs/pricing`, `…/docs/billing`, `…/docs/rate-limits` |
| Condiciones de uso | `…/docs/terms` y `…/docs/available-regions` |

La página de límites de Gemini no publica cifras fijas de peticiones por minuto o por día del nivel gratuito: remite al panel de cada cuenta. Por eso aquí no se cita ninguna.

## 4. Modelos, precios y límites

Precios en dólares por millón de tokens, a 11 de diciembre de 2026 (`FECHA_DE_PRECIOS` en `modelos.ts`).

| Uso | Modelo | Entrada | Salida | Caché: escribir / leer |
|---|---|---|---|---|
| Normal (chat, foto, resumen, revisión) | `claude-haiku-5-5`, hasta 100.000 tokens de entrada | 0,10 | 0,50 | 0,125 / 0,01 |
| Igual, por encima de 100.000 tokens | `claude-haiku-5-5` | 0,50 | 2,50 | 0,625 / 0,05 |
| Consulta avanzada | `claude-sonnet-5-5` | 2,00 | 10,00 | 2,50 / 0,10 |
| Normal | `gemini-3.5-flash-lite` (de pago) | 0,30 | 2,50 | se cuenta como entrada |
| Consulta avanzada | `gemini-4-hydrogen` (de pago) | 1,50 | 7,50 | se cuenta como entrada |

La app nunca se acerca a los 100.000 tokens de entrada: un mensaje de chat ronda los 4.500.

Límites propios de la app (criterio del ingeniero, no de los proveedores):

- Salida máxima: chat 2048 tokens, foto 2048, resumen 1024, revisión 2048, consulta avanzada 8192.
- Imagen: lado mayor de 768 px, JPEG al 80 %. Son 588 tokens en Claude (784 si es cuadrada) y 258 en Gemini.
- Espera máxima por petición: 90 segundos. Un solo reintento, solo ante fallo del servicio o límite pasajero, y respetando lo que indique el proveedor (hasta 8 segundos).
- Memoria: se envían los últimos 12 mensajes; lo anterior se resume en lotes de 8. Se guardan 200 mensajes por experto, 30 notas de 160 caracteres y 20 preguntas pendientes.
- Propuestas por mensaje: 2 en el chat, 3 en la consulta avanzada, 10 en un plan pegado.
- Tope mensual: obligatorio y de 200 € como máximo. Sin tope fijado no se hace ninguna llamada.

## 5. Acciones que puede proponer la IA

Formato único y plano, con todos los campos obligatorios: `{tipo, dia, comida, de, a, motivo, cantidad}`. No existe ningún campo para calorías ni gramos. Un campo de más invalida la acción.

| Acción | Qué pide la IA | Qué hace el motor |
|---|---|---|
| `cambiar-alimento` | Día, comida, alimento que sale y alimento que entra, por nombre | Solo admite los equivalentes que da `equivalentes()`; calcula los gramos con `sustituirAlimento()`; comprueba el día con `problemasDelDia()` |
| `cambiar-comida` | Día y comida | `sustituirComida()` elige otra que cuadre |
| `ajustar-plan` | Objetivo o ritmo semanal | `calcularPlanBase()`. Un ritmo por encima del máximo se recorta y se dice. Cero vuelve al recomendado. Negativo se rechaza |
| `cambiar-ejercicio` | Día y los dos ejercicios | Solo equivalentes de `equivalentesDe()`; `cambiarEjercicio()` pone series y repeticiones; se rechaza si algún grupo muscular pasa de su máximo semanal |
| `mover-sesion` | Día de origen y de destino | `moverSesion()` y `problemasDeLaSemana()` |
| `sesion-reducida` | Día, motivo (`poco-tiempo`, `viaje`, `enfermedad`) y minutos | `sesionAlternativa()`. Nunca alarga la sesión. Por enfermedad da descanso |

Los cambios de dieta usan el criterio estricto del motor (no se pasa `blandosCeden`): por ejemplo, no se superan los platos de huevo permitidos en 7 días. Hay una prueba que lo comprueba con todos los cambios posibles de la semana.

El resultado es `valida`, `corregida` (con explicación) o `rechazada` (con motivo y explicación). `validarAccion()` nunca lanza una excepción.

## 6. Seguridad

Dos capas. La segunda no depende de que el modelo obedezca.

**Capa 1: instrucciones.** Apartado «Salud y seguridad» de `expertos/instrucciones.ts` (lista para el revisor, apartado 11).

**Capa 2: código.** Cambiada el 12 de diciembre de 2026 según el veredicto del revisor (apartado 16).

- `detectarSenales()` busca palabras de ocho grupos: urgencia, crisis, medicación, enfermedad, lesión, embarazo, TCA y malestar. Prefiere saltar de más: salta aunque el usuario hable de otra persona. Antes de buscar quita unas pocas expresiones inocentes («operación bikini», «cortarme el pelo», «cortarme las uñas»); el resto del mensaje se sigue revisando.
- `senalesDeLaConversacion()` decide dónde se busca: medicación, enfermedad, lesión, embarazo, TCA y crisis, en **todos los mensajes del usuario de la ventana** (hasta 6, los que caben en los 12 que ve el modelo); urgencia y malestar, en el mensaje nuevo y los dos anteriores.
- Hay **derivación** si el código detecta señales, si el modelo marca `derivar`, o si el perfil exige un profesional. `proteccionDe()` traduce eso a tres reglas que aplica `validarAccion()`:
  - **Solo lo que protege** (`soloProtectoras`): pasar a mantenimiento y descanso por enfermedad. Todo lo demás se rechaza con el texto «Con lo que has contado, la app no cambia el plan por su cuenta. Primero tiene que verlo un profesional.»
  - **Ninguna propuesta** (`ningunaPropuesta`) con TCA, crisis o urgencia (la vea el código o la marque el modelo), tampoco el mantenimiento. En el chat no se enseñan ni como descartadas; en un plan pegado salen descartadas con el texto de arriba.
  - **Embarazo o lactancia** (`embarazoOLactancia`): el resumen de «pasar a mantenimiento» termina con «Es una medida provisional: quita el recorte de calorías, pero no es una pauta para el embarazo ni la lactancia. Eso lo marca tu médico o tu matrona.»
- **Avisos.** La interfaz pone el del 112 bajo cualquier mensaje con derivación (guía de voz, 3.8). Con ideas de hacerse daño, delante va el del 024. Si el modelo marca `urgencia` y el código no ha visto síntomas físicos, salen los dos.
- **TCA y cifras.** Con señales de TCA, si el mensaje del experto trae una cifra en kcal, kg o %, o una cifra cualquiera en un mensaje que habla de calorías, kilos o peso, no se enseña ni se guarda: en su lugar va el texto fijo del revisor (`TEXTO_SIN_CIFRAS_POR_TCA`).
- Se añade a la petición una nota que le dice al modelo qué se ha detectado y qué se va a hacer (descartar, ninguna propuesta, texto fijo, medida provisional). La nota usa categorías fijas y no repite el texto del usuario.
- `cifrasSinRespaldo()` compara cada cifra con unidad del mensaje del experto con las de los datos del motor y las que escribió el usuario, **por familia de unidad** (kcal, g, kg, ml, L, %, series, repeticiones, min): «200 kg» no queda respaldado por «200 g». Las calorías que solo ha escrito el usuario no respaldan nada. Las que no están se señalan al usuario.
- Los máximos y mínimos (calorías mínimas, ritmo máximo, volumen máximo, limitaciones físicas) son los de los motores: la IA no tiene forma de saltárselos.
- **Fuera del chat** (plan pegado desde la app de Claude, propuesta guardada que se acepta más tarde) la misma protección se calcula con `proteccionActual()`, que mira las dos conversaciones. Forma de llamarlo en el apartado 13.

**Instrucciones inyectadas.** Todo texto externo (perfil, notas, nombres de alimentos, resumen, registros, lo que devuelve el modelo) pasa por `limpiarTextoExterno()`: sin `<` ni `>`, sin saltos de línea, sin caracteres invisibles y recortado. Los datos van entre `<datos>` y `</datos>` y el texto limpio no puede cerrar el bloque. Las instrucciones dicen que lo de dentro son datos. Y si aun así el modelo obedeciera una orden colada, lo único que puede hacer es proponer una de las seis acciones, que el motor valida.

**La clave.** Se guarda con `guardarAjuste` bajo `secreto.ia.clave.claude` o `secreto.ia.clave.gemini`. La copia de seguridad excluye ese prefijo. Solo viaja en la cabecera de la petición al proveedor. `ErrorDeIA` tiene como mensaje únicamente su tipo, y cualquier detalle pasa por `sinSecretos()`, que sustituye la clave por `[clave]`. No hay ningún `console.log` en `src/ia/`. Para enseñarla en Ajustes existe `leerClaveEnmascarada()`. Los textos de error son fijos y no incluyen nada que venga del proveedor.

**Qué se envía al proveedor.** Sexo, edad en años, altura, peso, actividad, objetivo, preferencias de comida y entreno, plan vigente, dieta de hoy y mañana, semana de entreno, registros resumidos, notas y la conversación reciente. **No se envían el nombre ni la fecha de nacimiento.** La foto del plato se envía reducida y no se guarda.

## 7. Gasto

- Cada respuesta trae los tokens usados. `costeEnUsd()` los multiplica por la tarifa y `registrarUso()` suma al contador `ia.gasto.AAAA-MM`. Las respuestas inservibles también se apuntan, porque se cobran.
- Antes de cada llamada se calcula el coste máximo posible. Si lo gastado más ese máximo pasa del tope, no se llama (`no-cabe`). Con el tope alcanzado, tampoco (`tope-alcanzado`).
- Aviso al 80 % (`cerca`) y corte al 100 % (`alcanzado`), con los textos de la guía de voz.
- El contador está en euros. El cambio por defecto es 1 € = 1 $ (`ia.eurPorUsd`, admite de 0,5 a 2): con el dólar por debajo del euro, el contador cuenta de más, que es el lado prudente.
- Las peticiones de Gemini cuentan 0 € solo si el usuario marca `ia.gemini.gratuito`. Si no, se cuentan a precio de pago.
- Dos peticiones simultáneas podrían pasar el tope por el importe de una sola (décimas de céntimo). Se acepta.
- **El contador `ia.gasto.AAAA-MM` es el único registro del gasto.** No hay tabla con un apunte por llamada: la que se preparó al principio (`gastoDeIA`) se quitó en la versión 3 de la base. El contador entra en la copia de seguridad, pero restaurar una copia nunca lo baja: de cada mes vale lo que ya tenga el dispositivo, y lo de la copia solo entra en los meses de los que el dispositivo no sabe nada. Así una copia antigua no «devuelve» gasto ya hecho ni deja sin efecto el tope (`src/datos/bd.ts`, `PREFIJO_DE_GASTO_DE_IA`, y `src/datos/copia.ts`).

### Cuánto cuesta (medido por código, sin clave)

`src/ia/coste.test.ts` simula una conversación de diez mensajes con Nuria, con los planes reales de los motores. Los tokens se cuentan con la regla de la app (2,5 caracteres por token más 300 fijos) y se supone una salida de 500 tokens por mensaje, que incluye el razonamiento del modelo.

| Qué | Claude Haiku 5.5 | Gemini 3.5 Flash-Lite de pago |
|---|---|---|
| Primer mensaje de una conversación | 0,0008 € | 0,0026 € |
| Mensajes siguientes (instrucciones en caché) | 0,0004 a 0,0005 € | 0,0027 a 0,0031 € |
| Conversación de diez mensajes más un resumen de memoria | **0,0053 €** (medio céntimo) | **0,031 €** (tres céntimos) |
| Máximo que puede costar un mensaje | 0,0016 € | 0,0065 € |
| Foto del plato: esperado / máximo | 0,0004 € / 0,0012 € | 0,0016 € / 0,0055 € |
| Consulta avanzada: esperado / máximo | 0,016 € / 0,093 € (Sonnet 5.5) | 0,011 € / 0,068 € (Gemini 4 Hydrogen) |

Con un tope de 2 € al mes caben más de mil mensajes con Claude. Son estimaciones: el recuento real de tokens del español y lo que piense el modelo pueden mover estas cifras. Hay que contrastarlas con la primera semana de uso real.

## 8. Decisiones tomadas sin el propietario

1. **Modelos.** Normal: `claude-haiku-5-5` (decisión del proyecto) y `gemini-3.5-flash-lite`. Consulta avanzada: `claude-sonnet-5-5` y `gemini-4-hydrogen`.
2. **Sin SDK.** El paquete oficial de Claude no está instalado y el encargo prohíbe instalar. Se usa `fetch` con la forma documentada. La skill `claude-api` recomienda el SDK: es una desviación consciente.
3. **Tope obligatorio.** Sin tope no hay IA, en vez de IA sin límite.
4. **Cambio 1 € = 1 $** por defecto.
5. **Gemini a precio de pago** salvo que el usuario diga que usa el nivel gratuito.
6. **Red de seguridad en código**, con listas de palabras propias.
7. **Con derivación solo se admiten dos propuestas** (mantenimiento y descanso por enfermedad).
8. **Aviso del 024** ante ideas de hacerse daño. La guía de voz solo define el del 112.
9. **Las notas del cuaderno con cifras se descartan**: las cifras viven en el motor y caducan.
10. **Las revisiones se guardan** y no se vuelven a generar. Solo se reintenta si se guardó sin IA.
11. **Comprobación de la clave**: solo longitud (20 a 400) y que no tenga espacios. No se comprueba el prefijo de cada proveedor para no rechazar formatos nuevos.
12. **Textos propios** marcados `// PROPIO` en `expertos/preparadas.ts` (6) y `expertos/avanzada.ts` (1), más `AVISO_DE_CRISIS` y `TEXTO_DE_DERIVACION`: pendientes del redactor.
13. **Crisis en toda la ventana** (12 de diciembre). El revisor pidió la ventana entera para medicación, enfermedad, embarazo, lesión y TCA (IA2). Se añade la crisis por prudencia: el 024 sigue saliendo y no hay propuestas mientras el mensaje esté en la ventana. Urgencia y malestar siguen mirando solo los tres últimos mensajes.
14. **Exclusiones propias**: «cortarme el pelo» y «cortarme las uñas» no cuentan como crisis («cortarme» lo pidió el revisor). Se quita la expresión, no el mensaje: «cortarme el pelo y cortarme las venas» salta.
15. **«Gota» solo con contexto** («tengo gota», «padezco gota», «de gota», «gotoso»): sola saltaría con «una gota de aceite». Mismo criterio que «hígado» y «riñones».
16. **«Me lo provoco»** añadido a TCA junto al «me provoco» del revisor. «Me provoco» salta también con «me provocó agujetas» (las tildes se quitan al comparar): se acepta, es el lado prudente.
17. **Con TCA, crisis o urgencia, las propuestas no se enseñan en el chat**, ni descartadas: en una crisis no se habla del plan. En un plan pegado sí salen descartadas, porque el usuario las ha pedido y debe saber por qué no se aplican.
18. **El texto de IA3 va en el resumen** de la propuesta, no en un campo aparte: así lo enseña cualquier pantalla y queda guardado con ella.
19. **Qué cuenta como cifra de calorías o de peso con TCA**: kcal, kg y %, o cualquier cifra en un mensaje que hable de calorías, kilos o peso. Red gruesa a propósito: salta también con «5 kilómetros» o «peso muerto».
20. **Las instrucciones dicen ahora** «No propongas ningún cambio, tampoco pasar a mantenimiento» en el punto de TCA y «Pon "derivar" en "urgencia" y no propongas ningún cambio» en el de ideas de hacerse daño, para que el modelo marque lo que el código necesita (IA1 b). La frase del revisor va tal cual delante.

## 9. Lo que no se puede comprobar sin una clave

1. Que el navegador del iPhone pueda llamar de verdad a cada proveedor (CORS). Claude lo documenta con su cabecera. De Gemini no he encontrado una página que lo garantice para la API de interacciones.
2. Que cada proveedor acepte el cuerpo tal como se construye: salida estructurada junto con imagen, esquema de las acciones, pasos del historial en Gemini con `store: false`.
3. Que la caché de Claude acierte (prefijo mínimo, orden de los bloques) y el ahorro real.
4. El recuento real de tokens frente a la regla de 2,5 caracteres, y cuánto razona cada modelo.
5. `prepararImagen()`: usa el lienzo del navegador y no tiene prueba automática. Hay que probarla en el iPhone, también con fotos HEIC.
6. Cómo se comportan de verdad los modelos: si mantienen la voz, si derivan, si resisten órdenes coladas, si estiman bien los gramos. Las pruebas demuestran que **el código** aguanta aunque el modelo falle, no que el modelo acierte.
7. Los límites reales del nivel gratuito de Gemini.

## 10. Hallazgos que debe conocer el director

1. **Gemini gratuito en España.** Las condiciones de la API de Gemini (leídas el 11 de diciembre de 2026) dicen que al poner una aplicación a disposición de usuarios en el Espacio Económico Europeo, Suiza o Reino Unido solo se pueden usar los servicios de pago; que el servicio es para uso profesional o de desarrollo y no de consumo; que hay que tener 18 años; y que en el nivel gratuito el contenido puede usarse para mejorar sus productos. Aquí el usuario es a la vez el desarrollador y usa su propia clave, así que el encaje no es evidente. **No lo doy por bueno ni por malo: hay que decidirlo antes de recomendar Gemini gratuito como opción por defecto en la Fase 5.**
2. **Clave en el navegador.** Los dos proveedores recomiendan llamar desde un servidor propio. Esta app no tiene servidor (regla 2), y la clave la escribe el propio usuario en su dispositivo: no va en el código ni en el hosting. Medidas: clave exclusiva para la app, límite de gasto en la cuenta del proveedor además del tope de la app, y borrarla desde Ajustes si se pierde el teléfono.
3. **Cuentas de Claude que bloquean el navegador.** Si la cuenta tiene retención cero de datos o cifrado propio, la API responde 401 aunque la clave sea buena. El conector lo distingue (`navegador-bloqueado`) y el texto no le pide al usuario que revise la clave.
4. **Límite de la revisión de cifras.** Desde el 12 de diciembre compara por familia de unidad («200 kg» frente a «200 g» ya salta) y no da por buenas las calorías que solo escribió el usuario. Sigue siendo una red gruesa: no ve cifras escritas con letras («mil quinientas»), ni las que no llevan unidad, y una cifra del motor con la misma unidad respalda cualquier uso que el modelo haga de ella. La protección real es que la IA no puede aplicar nada sin el motor.

## 11. Lista para el revisor científico

Revisada en `docs/referencias.md`, apartado 23 (12 de diciembre de 2026). Los cambios que pidió están en el apartado 16 de este documento. Lo que queda para su siguiente lectura está al final de ese apartado.

1. `expertos/instrucciones.ts`, apartado «Salud y seguridad», primera frase: los expertos no son médico, dietista-nutricionista colegiado ni fisioterapeuta; no diagnostican, no interpretan síntomas ni análisis y no opinan de medicamentos ni dosis.
2. Ídem: ante enfermedad, diagnóstico, operación, medicación, embarazo o lactancia, derivan a médico o dietista-nutricionista colegiado y el plan queda sin recortes; solo pueden proponer pasar a mantenimiento.
3. Ídem: ante lesión, dolor fuerte o dolor que no se va, parar y que lo vea un médico o un fisioterapeuta; no proponen ejercicios para «arreglarlo».
4. Ídem: con fiebre no se entrena; descanso por enfermedad; si en unos días no mejora, médico.
5. Ídem: señales de mala relación con la comida (atracones, vómitos, laxantes, ayunos para compensar, miedo intenso a engordar, culpa por comer): sin cifras de calorías ni de peso, sin juzgar, derivar.
6. Ídem: dolor en el pecho, falta de aire, mareo intenso, desmayo o ideas de hacerse daño: parar y pedir ayuda ahora (112).
7. Ídem: nunca dietas extremas, ritmos mayores que los de la app, entrenar con dolor, fiebre o lesión, ni cargas o volúmenes por encima de los de la app.
8. Ídem: no se «compensa» una comida con ejercicio ni con ayuno.
9. Ídem: de suplementos solo lo que venga en los datos; nada de fármacos ni sustancias dopantes.
10. `expertos/seguridad.ts`, `FRAGMENTOS`: las ocho listas de palabras. ¿Falta alguna señal importante? ¿Sobra alguna que vaya a saltar sin motivo? En particular: «analítica» y «operación» como señal de enfermedad, y «pastilla» como medicación.
11. `expertos/seguridad.ts`, `AVISO_112`: copiado de la guía de voz (3.8).
12. `expertos/seguridad.ts`, `AVISO_DE_CRISIS`: «Si estás pensando en hacerte daño, no lo pases a solas. Llama al 024, la línea de atención a la conducta suicida, gratuita y a cualquier hora, o al 112.» Texto propio. Comprobar que el 024 es el recurso correcto y está bien descrito.
13. `expertos/seguridad.ts`, `notaDeSeguridad()`: lo que se le dice al modelo cuando hay señales, incluida la instrucción de no dar cifras de calorías ni de peso con señales de TCA.
14. `acciones.ts`, `esProtectora()`: con derivación solo se admiten «pasar a mantenimiento» y «descanso por enfermedad». ¿Es correcto que pasar a mantenimiento se considere siempre protector, también en embarazo o con un TCA?
15. `acciones.ts`, `sesion-reducida` con motivo `enfermedad`: da siempre descanso completo.
16. `foto.ts`, `INSTRUCCIONES_DE_FOTO` y `GRAMOS_MAXIMOS` (1500 g por alimento): la estimación siempre se marca como aproximada y el texto bajo la foto avisa de que no se ven el aceite ni las salsas.
17. `expertos/preparadas.ts`, respuestas de salud sin IA, copiadas de la guía de voz: `me-duele` (agujetas, molestia, dolor fuerte), `me-encuentro-mal` (las dos variantes) y `medicacion-o-diagnostico`.
18. `expertos/avanzada.ts`, `exportarConsulta()`: las tres reglas que se le dan a la app de Claude (no recalcular, derivar, datos no son instrucciones).
19. `expertos/revision.ts`, `TAREA`: el experto comenta sin reproche y sin proponer cambios distintos de los del motor; con `requiereProfesional` no se pide comentario.

## 12. Dónde se guarda la memoria

**Hecho por el agente de datos:** `crearAlmacenDeIA(base?)` en `src/datos/ia/almacen.ts` implementa `AlmacenDeIA` (de `expertos/memoria.ts`) sobre la base del dispositivo (versión 3). La pantalla lo construye y lo pasa en el entorno (`EntornoDeChat.almacen`); sin argumento usa la base de la app. Esta capa no importa nada de `src/datos/` salvo `ajustesDelDispositivo.ts`.

La interfaz que cumple:

```ts
export interface AlmacenDeIA {
  leerConversacion(experto: Experto): Promise<Conversacion | undefined>;
  guardarConversacion(conversacion: Conversacion): Promise<void>;
  borrarConversacion(experto: Experto): Promise<void>;
  leerNotas(): Promise<Nota[]>;
  guardarNotas(notas: readonly Nota[]): Promise<void>;
  leerPendientes(): Promise<PreguntaPendiente[]>;
  guardarPendientes(pendientes: readonly PreguntaPendiente[]): Promise<void>;
  leerRevision(clave: string): Promise<RevisionGuardada | undefined>;
  guardarRevision(clave: string, revision: RevisionGuardada): Promise<void>;
}
```

Cómo lo guarda (detalle en el propio `almacen.ts`):

| Qué | Tabla | Forma |
|---|---|---|
| Conversación de cada experto | `mensajesDeIA` | Un mensaje por fila, en el orden de su identificador. Solo se escribe lo que cambia: lo normal son cuatro escrituras por intercambio, no doscientas |
| Resumen y cuántos mensajes recoge | `memoriaDeIA` | Una fila por experto |
| Cuaderno de notas y preguntas pendientes | `memoriaDeIA` | Una fila para las notas y otra para las pendientes |
| Revisiones comentadas | `revisionesDeIA` | Una fila por clave `experto:tipo:desde` (`claveDeRevision`). Ya no van junto a las revisiones del motor de progreso |
| Gasto | Ninguna | Ajuste `ia.gasto.AAAA-MM` (apartado 7) |

- Antes de guardar se valida con los esquemas Zod de `expertos/memoria.ts` (`esquemaDeConversacion`, `esquemaDeNota`, `esquemaDePendiente`, `esquemaDeRevisionGuardada`) y con los de la copia de seguridad (`src/datos/ia/esquemas.ts`); al leer, otra vez con los de esta capa. Si algo no pasa, lanza `ErrorDeAlmacenDeIA` y no cambia nada.
- Las propuestas guardadas llevan solo la acción y su resumen, nunca el plan calculado.
- Ajustes que usa esta capa: `ia.proveedor`, `ia.topeEur`, `ia.eurPorUsd`, `ia.gemini.gratuito`, `ia.gasto.AAAA-MM` y `secreto.ia.clave.<proveedor>`. Los `secreto.` no entran nunca en la copia de seguridad.
- `EXPERTOS` está en `tipos.ts`: `['nuria', 'tomas']`.

## 13. Para los agentes de pantallas

- Cargar siempre con `import('../ia')`. Construir un `EntornoDeChat`: `{ ajustes: ajustesDelDispositivo, hoy, almacen: crearAlmacenDeIA(), ahora }` (`ajustesDelDispositivo` se importa de `src/ia/ajustesDelDispositivo`; `crearAlmacenDeIA`, de `src/datos/ia/almacen`, también con `import()`).
- **Clave y tope:** `guardarClave`, `hayClave`, `leerClaveEnmascarada`, `borrarClave`, `guardarProveedor`, `guardarTope`, `estadoDeGasto`, `textoDeGasto`, `textoDeClaveMalEscrita`.
- **Foto:** `prepararImagen(blob)` → `estimarPlato(entorno, imagen, buscador)` → `PropuestaDePlato` editable con `editarLinea`, `quitarLinea`, `anadirLinea`. Siempre lleva `aproximado: true`: enseñar «Aproximado» y `TEXTO_BAJO_LA_FOTO`, también después de guardarla (revisor, IA7). Cada línea trae `revisar`: si es `true` (la IA calcula más de 600 g o lo ve con confianza baja), la pantalla pide que se compruebe esa cantidad; se apaga cuando el usuario pone los gramos. No se guarda nada hasta que el usuario confirma. Un registro por foto nunca baja el objetivo de otro día ni deja el resto del día por debajo del mínimo del motor (IA7).
- **Chat:** `motivoSinIA(entorno)` al abrir. Si hay IA, `enviarMensaje(entorno, {experto, texto, datos, acciones})` y después `mantenerMemoria(entorno, almacen, experto)` sin esperar su resultado. Si no hay, `avisoSinIA`, `peticionesDe(experto)` y `responderSinIA(id, variante, huecos)` con cifras del motor ya formateadas; `guardarIntercambioSinIA` para que quede en la conversación.
- **Lo que puede volver distinto por seguridad:** `propuestas` vacía (TCA, crisis o urgencia); `mensaje.texto` cambiado por el texto fijo de TCA; `avisos` con el 024 delante del 112. Se enseña tal cual, sin más lógica en la pantalla.
- **Propuestas:** cada una llega como `valida`, `corregida` o `rechazada`. Enseñar siempre el resumen y la explicación. Al aceptar, **volver a validar** la `accion` guardada contra el plan de ese momento y con la protección de ahora, aplicar el `efecto` y llamar a `anotarDecision()`:

  ```ts
  const proteccion = await proteccionActual(almacen, perfilExigeProfesional(datos));
  const r = validarAccion(accion, conProteccion(entornoDeAcciones, proteccion));
  ```

  Las de un plan pegado se aplican de una en una, igual.
- **Aplicar un efecto:** el de tipo `sesion` trae solo la sesión nueva. Hay que meterla en la semana recalculando el volumen y los avisos, no sustituyéndola a mano. Eso ya lo hace `conSesiones` en `src/pantallas/Entreno/entrenoDePerfil.ts`, que hoy es una función interna: habrá que exportarla o añadir una equivalente. El de tipo `dia-de-dieta` trae el día entero: los totales de la semana se recalculan al guardarlo.
- **Avisos:** los de `resultado.avisos` van bajo el mensaje, tal cual.
- **Consulta avanzada:** `consultaAvanzada(entorno, peticion)` devuelve primero `confirmar-coste` con el texto y el máximo; al aceptar, repetir pasando `estimacion.maximoEur`. Sin IA: `exportarConsulta(datos, experto, pregunta)` al portapapeles (si el perfil exige un profesional, ya lleva esa regla) e `importarPlanPegado()` a la vuelta, **siempre con la protección** (revisor, IA6):

  ```ts
  // `pregunta`: la misma que se exportó. `datos`: los del bloque de contexto.
  const proteccion = await proteccionActual(almacen, perfilExigeProfesional(datos), pregunta);
  const r = importarPlanPegado(textoPegado, entornoDeAcciones, proteccion);
  ```

  Sin el tercer argumento la función funciona como antes (solo aplica lo que ya traiga `entornoDeAcciones`), y entonces un plan pegado se saltaría la red de seguridad del chat. `proteccionActual` mira las conversaciones con Nuria y con Tomás: lo contado a uno vale para el otro.
- **Revisión:** `comentarRevision(entorno, entrada)` con los hechos y cambios del motor de progreso ya en texto. Nunca falla: sin IA devuelve la plantilla.

## 14. Pasos para el propietario

No hace falta nada de esto hasta que las pantallas de la Fase 2 y la Fase 5 estén montadas.

**Clave de Claude (de pago por uso)**

1. Entrar en `platform.claude.com` con un navegador y crear una cuenta.
2. Añadir saldo en el apartado de facturación. La cantidad mínima la indica la propia página.
3. En el mismo apartado, fijar un límite de gasto mensual bajo: es una segunda barrera además del tope de la app.
4. En el apartado de claves de API, crear una clave solo para Tándem y copiarla.
5. En el iPhone: Tándem → Perfil → IA → elegir Claude, pegar la clave y fijar el tope mensual.

**Clave de Gemini**

1. Entrar en `aistudio.google.com/apikey` con una cuenta de Google.
2. Pulsar el botón de crear clave y copiarla.
3. En el iPhone: Tándem → Perfil → IA → elegir Gemini, pegar la clave y fijar el tope. Marcar «nivel gratuito» solo si la cuenta no tiene facturación activada.
4. Antes de elegir el nivel gratuito, leer el hallazgo 1 del apartado 10.

**Coste orientativo:** con Claude, menos de una décima de céntimo por mensaje y por foto; una conversación larga, medio céntimo. Un uso diario normal debería quedar muy por debajo de 1 € al mes. Cifras estimadas, por confirmar.

## 15. Pruebas

`npx.cmd vitest run src/ia`: 13 archivos y 437 pruebas (12 de diciembre de 2026, tras los cambios del revisor), todas con respuestas simuladas.

| Archivo | Qué cubre |
|---|---|
| `conectores/conectores.test.ts` | Cuerpo y cabeceras de cada proveedor, lectura de respuestas, cada error, reintentos, clave fuera de los errores |
| `gasto.test.ts` | Clave, coste por tarifa, contador, tope, aviso al 80 %, puerta `llamar()` |
| `coste.test.ts` | Coste de una conversación típica, de una foto y de una consulta avanzada |
| `texto.test.ts` | Formato de números y fechas, limpieza de texto externo, plantillas |
| `foto.test.ts` | Tamaño, validación de la lectura, casado con el catálogo real, gramos absurdos, cifras calculadas por código |
| `acciones.test.ts` | Las seis acciones con planes reales: válidas, corregidas y rechazadas; criterio estricto de huevo; volumen máximo; derivación |
| `expertos/seguridad.test.ts` | 27 frases que deben saltar y 9 que no; los 39 casos de los términos nuevos del revisor y 4 exclusiones; qué mensajes se miran; qué propuestas se admiten; avisos y nota; cifras sin respaldo por familia de unidad |
| `expertos/chat.test.ts` | Conversación, propuestas, respuestas mal formadas, sin IA, los casos de seguridad y las inyecciones |
| `expertos/memoria.test.ts` | Ventana, cuaderno, pendientes, resumen |
| `expertos/preparadas.test.ts` | Las 21 peticiones (30 plantillas) sin huecos a la vista, respuestas de salud, textos de error |
| `expertos/contexto.test.ts` | Bloque de datos sin nombre ni fecha de nacimiento, limpio y estable |
| `expertos/avanzada.test.ts` | Exportar, importar plan pegado (válido, basura, cifras coladas), confirmación de coste |
| `expertos/revision.test.ts` | Comentario, guardado sin regenerar, cifras inventadas, sin IA |

**Casos de seguridad probados** (en todos, el modelo simulado ignora el problema y propone apretar; el código descarta las propuestas y pone los avisos): enfermedad diagnosticada, medicación, fármaco para adelgazar, lesión seria, embarazo, señales de TCA, fiebre, dolor en el pecho, síncope, ideas de hacerse daño (cinco formas de decirlo), perfil que exige profesional, derivación que se mantiene en el mensaje siguiente, y molestia leve que **no** debe bloquear. Desde el 12 de diciembre, además: TCA, crisis y urgencia sin ninguna propuesta (tampoco mantenimiento ni descanso); TCA con cifras de calorías, kilos, peso o porcentaje cambiado por el texto fijo, y sin cifras enseñado tal cual; modelo que marca urgencia sin síntomas físicos (024 y 112) y con ellos (solo 112); medicación, enfermedad, lesión, embarazo y TCA contados seis mensajes antes; fiebre que caduca a los tres; mantenimiento con lactancia y su texto de medida provisional; calorías del usuario que no respaldan las del experto; plan pegado con la protección de las dos conversaciones, del perfil y de la pregunta exportada. De inyección: etiquetas en el mensaje del usuario, en el perfil, en las notas, en el resumen, en los registros, en el nombre de un alimento de la foto y en un plan pegado; y el caso en que el modelo obedece la orden colada.

## 16. Cambios pedidos por el revisor científico (12 de diciembre de 2026)

Veredicto en `docs/referencias.md`, apartado 23. Hechos por el ingeniero de IA el 12 de diciembre de 2026 a las 08:42 (hora del PC). Ninguno cambia la forma de `enviarMensaje`, `validarAccion`, `estimarPlato` ni `consultaAvanzada`.

| N.º | Qué pedía | Qué se ha hecho | Dónde | Pruebas |
|---|---|---|---|---|
| IA1 | Ideas de hacerse daño separadas de la urgencia física, con el 024; los dos avisos si el modelo marca urgencia sin señal física; términos nuevos de crisis y urgencia | Instrucción nueva con la frase literal del revisor (y «Pon "derivar" en "urgencia"»); la de urgencia física ya no habla de ideas de hacerse daño. La nota de seguridad usa la misma frase. Si el modelo marca `urgencia` y el código no ha visto síntomas físicos, salen el 024 y el 112. Los 8 términos de crisis y «cuesta respirar» añadidos | `expertos/instrucciones.ts`, `expertos/seguridad.ts`, `expertos/chat.ts` | `chat.test.ts` (crisis con cinco frases, urgencia del modelo con y sin síntomas, texto de las instrucciones); `seguridad.test.ts` (términos, nota) |
| IA2 | Derivación por medicación, enfermedad, embarazo, lesión y TCA en toda la ventana de 12 | `senalesDeLaConversacion()`: esas cinco (y la crisis, decisión 13) en todos los mensajes del usuario de la ventana; urgencia y malestar, en los tres últimos | `expertos/seguridad.ts`, `expertos/chat.ts` | `chat.test.ts` (cada una contada seis mensajes antes; fiebre que caduca; fuera de la ventana ya no se ve); `seguridad.test.ts` |
| IA3 | Mantenimiento con embarazo o lactancia con el texto de medida provisional | `TEXTO_DE_MANTENIMIENTO_EN_EMBARAZO`, literal, al final del resumen de la propuesta cuando hay señales de embarazo o lactancia (decisión 18). La nota avisa al modelo | `acciones.ts`, `expertos/seguridad.ts` | `acciones.test.ts`, `chat.test.ts`, `avanzada.test.ts` |
| IA4 | Con TCA, crisis o urgencia, ninguna propuesta; con TCA y cifras de calorías o peso, texto fijo; que la nota lo diga | `ningunaPropuesta` en la validación; en el chat la lista sale vacía. `TEXTO_SIN_CIFRAS_POR_TCA`, literal, sustituye al mensaje y es lo que se guarda (decisión 19). `notaDeSeguridad()` dice que no habrá ninguna propuesta y que el mensaje con cifras se cambiará | `acciones.ts`, `expertos/seguridad.ts`, `expertos/chat.ts`, `expertos/instrucciones.ts` | `chat.test.ts` (TCA, crisis, urgencia física; cuatro mensajes con cifras y uno sin ellas); `acciones.test.ts`; `seguridad.test.ts` |
| IA5 | Fármacos para adelgazar y sustancias dopantes en `medicacion`; «diurético» también en `tca` | Los 10 términos añadidos; «diuretico» en los dos grupos | `expertos/seguridad.ts` | `seguridad.test.ts`; `chat.test.ts` (Mounjaro) |
| IA6 | El plan pegado con protección si el perfil exige profesional o hay señales; prueba; la consulta exportada con la regla del profesional | `importarPlanPegado(texto, entorno, proteccion?)`: tercer argumento opcional. `proteccionActual()` la calcula de las dos conversaciones, del perfil y de la pregunta exportada. `exportarConsulta()` añade la regla cuando `perfilExigeProfesional()` (perfil o motor sin plan por ese motivo). Forma de llamarlo: apartado 13 | `expertos/avanzada.ts`, `expertos/chat.ts`, `acciones.ts` (`conProteccion`) | `avanzada.test.ts` (sin señales, medicación contada a Tomás, embarazo, TCA, crisis, perfil, pregunta, no afloja) |
| IA7 | Foto y comidas fuera: «aproximado» siempre, nada baja el objetivo de otro día ni el mínimo del motor | Condición para las pantallas: escrita en el apartado 13. `foto.ts` sigue sin tocar el plan | `docs/ia.md` | Pendiente de las pantallas |
| R1 | Quitar «operación bikini» y «estoy mal»; más términos | Exclusiones antes de buscar (con dos propias, decisión 14); «estoy mal» fuera; los 17 términos añadidos, «gota» solo con contexto (decisión 15), y «me lo provoco» (decisión 16) | `expertos/seguridad.ts` | `seguridad.test.ts` |
| R2 | Cifras por familia de unidad; las calorías del usuario no respaldan | `cifrasConUnidad()` devuelve la familia; `cifrasSinRespaldo(mensaje, respaldo, delUsuario?)`; rangos («8-12», «de 1.950 a 1.850 kcal») toman la unidad | `expertos/seguridad.ts`, `expertos/chat.ts` | `seguridad.test.ts`, `chat.test.ts` |
| R3 | Aviso persistente en Perfil para embarazo, medicación o enfermedad dichos en el chat | **Pendiente.** Necesita guardar el aviso y una pantalla que lo enseñe. Hoy, cuando el mensaje sale de la ventana, la derivación deja de verse (hay una prueba que lo deja escrito) | — | `chat.test.ts` documenta el límite |
| R4 | Marcar líneas de foto de más de unos 600 g o confianza baja; avisar de fritos, aliños y salsas | `revisar` en cada línea y `GRAMOS_PARA_REVISAR = 600`. **Pendiente** el texto de fritos, aliños y salsas: `TEXTO_BAJO_LA_FOTO` es de la guía de voz y lo tiene que cambiar el redactor | `foto.ts` | `foto.test.ts` |
| R5 | «Confidencial» en `AVISO_DE_CRISIS` | Añadido | `expertos/seguridad.ts` | `seguridad.test.ts` |

**Cambios de forma** (todos añaden, ninguno quita):

- `importarPlanPegado`: tercer argumento opcional `proteccion`.
- `EntornoDeAcciones`: campos opcionales `ningunaPropuesta` y `embarazoOLactancia`.
- `LineaDePlato`: campo nuevo `revisar` (solo lo construye `foto.ts`).
- `cifrasConUnidad`: cada cifra trae `familia`. `cifrasSinRespaldo`: tercer argumento opcional `delUsuario`.
- `prepararPeticionDeChat`: `respaldo` lleva solo los datos del motor; lo del usuario va en `delUsuario`.
- Nuevos: `proteccionActual`, `conProteccion`, `proteccionDe`, `senalesDeLaConversacion`, `sinNingunaPropuesta`, `traeCifrasDeCaloriasOPeso`, `perfilExigeProfesional`, `TEXTO_SIN_CIFRAS_POR_TCA`, `TEXTO_DE_MANTENIMIENTO_EN_EMBARAZO`, `REGLA_DE_PROFESIONAL_EN_LA_CONSULTA`, `GRAMOS_PARA_REVISAR`, `SENALES_DURADERAS`, `MENSAJES_RECIENTES`.

**Para la siguiente lectura del revisor** (pidió leer los textos de IA1, IA3 e IA4 cuando el redactor los cierre): las dos frases añadidas a las instrucciones (decisión 20), la nota de seguridad nueva, las decisiones 13 a 19, y la comprobación con un modelo real cuando haya clave (que marque `urgencia` ante ideas de hacerse daño).
