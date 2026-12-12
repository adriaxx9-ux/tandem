# Estado del proyecto

Documento vivo. Lo actualiza el director de proyecto al final de cada tramo de trabajo, sobre todo cuando trabaja sin el propietario delante. Lo que aquí figure como hecho debe haberse comprobado; lo no comprobado va en su apartado.

Última actualización: 12 de diciembre de 2026, 14:40 (hora leída del reloj del PC).

**Resumen al día (12 de diciembre):** publicadas las cinco pestañas con guardado en el dispositivo (Hoy, Dieta, Entreno, Progreso y Expertos), la foto del plato y los ajustes de IA, Apple Health, copia con fotos y borrado en Perfil. Motores y textos de salud con el visto bueno del revisor científico (apartados 20 a 24 de `docs/referencias.md`). QA: apta con reservas tras arreglar su bloqueante. Falta: la prueba del propietario en el iPhone (incluidas las 9 de `docs/ios.md`), una clave de IA para usar los expertos y la foto, el redactor para los textos marcados `NUEVO`,. Las reservas menores de QA están arregladas.

## Sesión del 11 de diciembre (retomada a las 20:10, hora leída)

El propietario pide seguir con todo lo que queda y terminar la app. Confirma dos cosas: **ha guardado una copia de seguridad** desde Perfil y **ha hecho el cuestionario con sus datos y las cifras le cuadran**. Con eso queda levantada la condición para fusionar `registro-v2`.

Cupo al empezar: 25 % de la ventana de 5 horas, 40 % semanal general y 30 % semanal de Fable (se renueva el 12 a las 18:00). Todo con Fable.

Lanzados hacia las 20:15, cada uno en sus carpetas:
- `arquitecto`: condición del huevo, D10, R8 y S4 en el motor y las pantallas de Dieta.
- `revisor-cientifico`: segunda pasada del entrenamiento (apartado 21).
- `arquitecto`: motor de progreso de la Fase 4 (`src/motor/progreso/`).
- `ingeniero-ia`: capa de IA completa sin pantallas (`src/ia/`): conectores, clave, gasto, foto del plato, validación y expertos.
- `pwa-ios`: calendario `.ics`, Apple Health con Atajos y escáner de códigos (`src/calendario/`, `src/salud/`, `src/escaner/`). Único autorizado a instalar una librería (la del escáner).
- `datos` (hacia las 20:30): versión 3 de la base con todo lo que falta por guardar y formato 3 de la copia.

**Fusionada `registro-v2` en `main`** (commit `9c46dac`, sin subir todavía): tipos sin errores y 188 pruebas de `src/datos`. No se publica hasta tener la versión 3 y pasar todas las comprobaciones, para que el iPhone migre una sola vez.

- 20:25 (hora leída). **Segunda pasada del revisor sobre el entrenamiento (apartado 21): visto bueno con una condición, E14** (más frases que deben dar sin plan: operaciones recientes o previstas, parto reciente, presión en el pecho, ACV, TVP, anticoagulantes de marca, pérdida de conocimiento). No necesita otra pasada si E14 pasa como pruebas. Comprobó ejecutando el motor: 0 ejercicios prohibidos en modo prudente en 299 880 semanas, un solo margen por serie, nunca menos de 2 en reserva en compuestos, bloque en semana 0 sin registros. Antes de cerrar la Fase 3 exige E15 (aviso «Plan incompleto» en sesiones de 2 ejercicios), E16 (aducción en polea a aductores) y TE5 («Cuándo parar» también en cardio y en la prueba de nivel). Lanzado el `arquitecto` para E14 a E16, TE5, un posible defecto de reparto y los recomendados.

- 20:40 (hora leída). El propietario pidió parar un momento y después seguir hasta el 12 de diciembre a las 18:00, con reactivación periódica porque el cupo de 5 horas estaba casi agotado. Pasó la sesión principal a Opus 5.5; los seis agentes se reanudaron con su modelo (Fable). Reactivación cada media hora (minutos 13 y 43) que se cancela sola pasadas las 18:15 del 12.
- Hacia las 20:50 los seis agentes se pararon por el límite de 5 horas (renovación a las 00:50). Nada se rompió: el trabajo a medias queda en el disco.
- 00:53 (hora leída, 12 de diciembre). Cupo renovado (5 horas al 0 %, semanal al 51 %). Reanudados los seis agentes.

- 20:40 (hora leída). El propietario pidió parar un momento y después seguir hasta el 12 de diciembre a las 18:00, con reactivación periódica porque el cupo de 5 horas estaba casi agotado. Pasó la sesión principal a Opus 5.5; los seis agentes se reanudaron con su modelo (Fable). Reactivación cada media hora (minutos 13 y 43) que se cancela sola pasadas las 18:15 del 12.
- Hacia las 20:50 los seis agentes se pararon por el límite de 5 horas (renovación a las 00:50). Nada se rompió: el trabajo a medias queda en el disco.
- 00:53 (hora leída, 12 de diciembre). Cupo renovado (5 horas al 0 %, semanal al 51 %). Reanudados los seis agentes.

- 01:12 (hora leída). **Motor de progreso escrito** (agente `arquitecto`, sin commit): tendencia de peso robusta, ritmo real, revisión semanal siempre por `calcularPlanBase` (nunca baja calorías por su cuenta; afloja si va demasiado rápido), cumplimiento sin saldo entre días, rachas que perdonan un día aislado, medidas, vida real y lo que enseña Hoy. Tipos limpios y 186 pruebas. 22 puntos para el revisor en `docs/motor-progreso.md`. Lanzado el `revisor-cientifico` (apartado 22).

- Hacia las 03:00 los agentes se pararon otra vez por el límite de 5 horas (renovación a las 05:50). La sesión principal se interrumpió y no reanudó a las 05:50: se perdieron unas dos horas.
- 08:01 (hora leída). Reanudados los cinco agentes pendientes (entrenamiento E14-E16, IA, iOS, base v3 y revisor del progreso). Cupo: 5 horas al 0 %, semanal general al 64 %, semanal de Fable al 78 % (se renueva hoy a las 18:00). Si Fable se agota, lo que quede se termina con Opus.

- 08:03 (hora leída). **Calendario, Salud con Atajos y escáner escritos** (agente `pwa-ios`, sin commit, sin pantallas): 158 pruebas y tipos limpios. Escáner con `zxing-wasm` 3.1.9 (MIT) solo si Safari no trae `BarcodeDetector`, y Open Food Facts en línea (licencias anotadas en `docs/licencias.md`). Guía de atajos en `docs/guia-atajos-salud.md` y nueve pruebas para el iPhone en `docs/ios.md`. Ninguna vía de Salud está comprobada en el iPhone.
  - Decidido sin el propietario: la consulta a Open Food Facts se identifica como «Tandem/1.0 (app personal sin servidor)» sin correo de contacto (piden uno; ponerlo expondría su correo en el código público).

- 08:04 (hora leída). **Entrenamiento: condición del visto bueno cumplida** (agente `arquitecto`, sin commit). Las 19 frases de E14 dan sin plan, cada una con su prueba, y las 54 anteriores no cambian. También E15 (aviso «Plan incompleto»), E16 (aducción en polea a aductores), TE5 («Cuándo parar» en cardio y en la prueba de nivel), el defecto de reparto (de 589 a 571 perfiles con sesiones de 2 ejercicios; los que quedan son sin material y llevan el aviso) y los recomendados RE11 a RE16. Según el agente: tipos limpios, 296 pruebas, compilación sin avisos. El revisor dijo que con E14 en pruebas no hacía falta otra pasada: **el plan de entrenamiento puede enseñarse.** Para el revisor, sin bloquear: con 15 o 20 minutos por sesión salen sesiones de 1 o 2 ejercicios y el aviso usa una frase del agente; palabras añadidas por prudencia («AVC», «AIT», «isquemia»).

- 08:07 (hora leída). **Revisión científica del progreso (apartado 22): visto bueno con condiciones.** Progreso y Hoy pueden enseñarse ya, con rachas ocultables y sin culpa (P8) y los textos de seguridad del apartado. La revisión semanal solo cambiará el plan cuando estén P1 (parada de IMC con el peso más bajo entre tendencia y mediana de 7 días: la tendencia iba con retraso), P2 (21 días y 5 pesajes antes de cambiar el plan), P3 (corte propio para el ritmo prudente: daba falsos avisos en la mitad de los casos) y P5. Antes de cerrar la Fase 4: P4, P6, P7, P9 y que el revisor lea los textos en pantalla. Cupo semanal de Fable al 87 %: lanzado un `arquitecto` **con Opus** para P1 a P9; Fable queda para el revisor y el agente de IA, que sigue en marcha.

- 08:15 (hora leída). **Base de datos versión 3 y copia de formato 3 hechas** (agente `datos`, sin commit): 17 tablas nuevas para dieta, entrenamiento, sesión en curso, progreso, fotos, vida real, Salud e IA; migración de 1 y 2 a 3 probada con datos sembrados (no en el iPhone). La copia no exporta las claves (`secreto.*`) y las fotos solo van si se pide. 298 pruebas de datos y 1415 en total, compilación sin avisos. Decisiones suyas aceptadas: tabla `vidaReal`, restaurar no baja el gasto de IA, y no se exporta una copia que no se podría restaurar. Hallazgo: la sesión de entrenamiento en curso no se guardaba en ningún sitio; ya tiene tabla.
- Lanzados con Opus dos agentes `frontend`: pantallas de Dieta con guardado y escáner, y pantallas de Entreno con prueba de nivel, sesión en curso guardada, chequeo y calendario (este también evita la recarga automática durante una sesión). Dieta y Entreno siguen ocultos en producción hasta la integración final.

- 08:25 (hora leída). **Capa de IA construida** (agente `ingeniero-ia`, sin commit, sin pantallas): conectores de Claude y Gemini, clave solo en el dispositivo, tope mensual obligatorio con aviso al 80 % y corte al 100 %, foto del plato con cifras del catálogo, acciones validadas por los motores y expertos con derivación (112, 024, profesional). 342 pruebas con respuestas simuladas; nada comprobado con una clave real. Coste estimado con Claude Haiku 5.5: medio céntimo por conversación de diez mensajes y menos de una décima de céntimo por foto.
- Lanzados: `revisor-cientifico` (Fable) para la IA, apartado 23; `datos` (Opus) para el almacén de conversaciones; `frontend` (Opus) para Expertos, Perfil (ajustes de IA, copia con fotos, borrado, Salud, aviso de salud) y la foto del plato.

- 08:28 (hora leída). **Revisión de la IA (apartado 23): visto bueno con condiciones.** Las acciones están bien cerradas (ninguna cifra sale de la IA). Antes de enseñar los expertos: IA1 (ideas de hacerse daño con 024 y 112 en las instrucciones y más palabras de crisis), IA2 (la derivación mira los 12 últimos mensajes), IA3, IA4 (con TCA, crisis o urgencia ninguna propuesta ni cifra), IA5 (más medicamentos: semaglutida, anabolizantes, diuréticos) e IA6. La foto, cuando su pantalla cumpla IA7. Licencia de Open Food Facts confirmada. Lanzado un `ingeniero-ia` con Opus para IA1 a IA6; las condiciones de pantalla pasadas al agente de Expertos.

- 08:36 (hora leída). **Progreso: condiciones del revisor cumplidas** (P1, P2, P3 y P5 para la revisión semanal; también P4, P6, P7, P8 y P9; RP1 y RP5). Reproducidos sus tres casos: la parada usa 50 kg y no 52; el falso aviso con ritmo prudente baja del 51 % a entre el 0,1 % y el 8 %; al mantener ya no se bajan calorías. 743 pruebas del motor. **La revisión semanal puede enseñarse.** Lanzado el `frontend` (Opus) para Hoy y Progreso, que monta sus pestañas en `Armazon.tsx`.

- Hacia las 09:00 los cuatro agentes de pantallas se pararon por el límite de 5 horas (renovación a las 13:00). Antes terminó el `ingeniero-ia`: **IA1 a IA6 aplicados** (y R1, R2, R4, R5), 437 pruebas de IA. Señaló tres arreglos en la pantalla de Expertos (plan pegado sin protección, embarazo al revalidar, mantenimiento con TCA o crisis), pasados a su agente. También terminó el `datos`: almacén de conversaciones (`crearAlmacenDeIA`), avisos guardados en cada revisión; 342 pruebas de datos.
- 13:02 (hora leída). Cupo renovado (semanal general al 78 %, Fable al 93 %). Reanudados los cuatro agentes de pantallas (Dieta, Entreno, Expertos con Perfil y foto, Hoy con Progreso). Al terminar: montar Expertos, hacer visibles Dieta y Entreno, verificar todo y publicar.

- 13:56 (hora leída). El propietario dice «sigue con el plan». No se relanza al `redactor-ux`: lo rechazó una vez y no lo ha vuelto a pedir. Los textos marcados NUEVO quedan **pendientes del redactor** (anotado en «Pendiente del propietario»). Lanzado el `revisor-cientifico` (Fable) para los textos de salud nuevos de las pantallas (apartado 24).
- 13:59 (hora leída). **Integración:** `Armazon.tsx` monta las cinco pestañas. Dieta y Entreno dejan de estar ocultas: sus motores tienen el visto bueno (apartados 20 y 21) y la condición del huevo y la E14 están cumplidas. Se montan Expertos (con «Añadir clave», que lleva a los ajustes de IA de Perfil) y la foto del plato en Dieta. En Hoy se destapan «Tu día» y «He comido fuera», y en Expertos `PLANES_POR_DEFECTO` pasa a ser los dos planes. Comprobado por mí: tipos sin errores; **1891 pruebas unitarias** (94 archivos), todas pasan; compilación sin avisos; en `dist/` no queda la página de prueba de Expertos. Lanzadas las pruebas de extremo a extremo completas y un `qa` (Opus) que solo informa. **No se publica hasta tener el veredicto del revisor sobre los textos nuevos.**

- 14:01 (hora leída). **Revisor: visto bueno con cambios** a los textos de salud nuevos (apartado 24). Aplicados por mí, literales: C1 (franja del 024, ahora dice para qué es), C2 y C2 bis (alergias en el escáner: con alergias en el perfil, ningún producto escaneado queda sin aviso), C3 (agujetas), C4 (ajuste «reducir» del chequeo), C5 (aviso nuevo en la foto del plato: la foto no ve los ingredientes), C6 (sin plan tras una parada), C7 (días bajo el mínimo) y el recomendado de «bebe agua a menudo». Decisiones sin él (sueño ≤5 h, margen 0/1/3, ejercicio saltado, plan de mantener en Hoy, IA 13–20): aprobadas. Tipos sin errores y 1891 pruebas unitarias, todas pasan.

- 14:28 (hora leída). **QA: «no apta» por un bloqueante**, «apta con reservas» sin él. Arreglado por mí: (1) **bloqueante**, el recuadro rojo «Pendiente de revisión científica… vista de desarrollo» seguía en Dieta y Entreno y llegaba a `dist/`: quitado; (2) Hoy el primer día enseñaba «Tu día, aquí» sin forma de seguir: ahora lleva «Ver mi dieta» y «Ver mi entreno», que preparan los planes; (3) perfil antiguo sin fecha de inicio y sin pesajes (como el del propietario): el revisor aprueba mantener la regla P7 y un **texto nuevo literal** para quien nunca se ha pesado (en `src/motor/progreso/textos.ts`, origen revisor); «Aún no hay pesajes.» no se repite debajo; (4) en el modo sesión a 375×812 «Serie hecha» quedaba cortado: los controles quedan fijos abajo y hay prueba que lo comprueba; (5) «unas 1 en reserva» en la prueba de nivel; (8) agua con dos decimales («0,25 L»); (9) iconos del escáner ocultos al lector; (6) la foto sin IA ya no habla de peticiones rápidas. Quedan sin arreglar dos menores: los avisos breves tapan unos segundos la hoja abierta, y Expertos sin clave dice «Pregúntame lo que quieras» sin caja de texto.
- 14:32 (hora leída). Tras los arreglos: tipos sin errores, 1891 pruebas unitarias, compilación sin avisos y ningún texto de desarrollo en `dist/`. Pruebas de extremo a extremo completas en marcha.

- 14:39 (hora leída). **PUBLICADO** (commits `85948fd` y `9e6663d`, GitHub Actions en verde: construir 1 min, publicar 10 s). Comprobado en https://adriaxx9-ux.github.io/tandem/: el service worker precarga Hoy, Dieta, Entreno, Progreso, Expertos y la foto del plato, y en Dieta no queda el texto de desarrollo. Antes de publicar: 41 de 41 pruebas de extremo a extremo, 1891 unitarias, tipos y compilación limpios.
  - **Para el propietario al abrir la versión nueva:** la base pasa de la versión 1 o 2 a la 3 sin perder el perfil (probado por QA con una base versión 1). Como tu perfil no tiene fecha de inicio ni pesajes, Hoy te enseñará el plan de mantener y te pedirá un primer pesaje: al apuntar tu peso (o repetir el cuestionario) vuelve el plan para perder grasa. Dieta y Entreno preparan sus planes la primera vez que los abres.

- 15:00 (hora leída). Arregladas las dos reservas menores de QA: con una hoja inferior abierta, los avisos breves salen arriba y no tapan sus controles (`src/ui/Aviso.css`); sin chat libre, la bienvenida de Nuria y Tomás ya no invita a «preguntar lo que quieras» (texto nuevo `VACIO_SIN_IA`, pendiente del redactor). Tipos, 1891 unitarias, compilación y 41 de 41 de extremo a extremo: todo pasa. Publicado.

- 15:02 (hora leída). **Fin del trabajo autónomo.** Borrada la reactivación periódica y parada la espera que mantenía la sesión activa. Todo lo hecho está probado y publicado; no queda ningún agente en marcha ni nada a medias.

Decisión de diseño: las claves de IA se guardan en la tabla `ajustes` con el prefijo `secreto.` y la copia de seguridad no las exporta.

## PAUSA (28 de noviembre, 19:07) — retomar el viernes en una sesión larga

Pausa pedida por el propietario. Agentes parados, sin reanudaciones programadas, sin trabajo a medias en el código: `main` está publicado (`58a511c`) y la rama `registro-v2` guarda el registro diario.

**Para retomar, en este orden:**
1. Preguntar al propietario si ha exportado la copia de seguridad y si ha hecho el cuestionario con sus datos (y si las cifras le cuadran).
2. Motor de dietas: aplicar la condición del visto bueno (que `dietaDePerfil` dé `plan-no-valido` con cualquier problema de frecuencia, también los blandos), D10 (techo de 7 platos de huevo en 7 días) y R8 (palabra entera al reconocer alergias; «polen» como «LTP»). Apartado 20 de `docs/referencias.md`. El encargo se paró sin cambiar nada.
3. Segunda pasada del revisor científico sobre el motor de entrenamiento corregido (E1 a E13, TE1 a TE4). Se paró antes de escribir; habrá que lanzarla de nuevo (sería el apartado 21).
4. Con la copia hecha: fusionar `registro-v2` en `main`, comprobar la migración y conectar el registro a las pantallas de Dieta (guardar cambios del menú, marcar comidas, agua).
5. Con los vistos buenos: hacer visibles Dieta y Entreno (quitar `import.meta.env.DEV` en `Armazon.tsx`) e impedir antes que la recarga automática de `src/main.tsx` corte una sesión de entrenamiento.
6. Pendientes menores: unificar S4 en `Dieta/textosDeDieta.ts`, entrada «Aviso de salud» en Perfil, textos nuevos para el redactor (F2 sin fecha, F4, Dieta, Entreno), revisión del redactor de las 26 fichas reescritas.
7. Después, Fase 4 (prueba de nivel en pantalla, Hoy completa, progreso y gráficos, revisión semanal, recálculo con el peso registrado: N2 y F3 del revisor).

Cupo al pausar: la semana se renovó el 28 a las 18:00; al pausar se habían gastado unas pocas horas de Fable en revisiones.

## Tanda del 28 de noviembre a mediodía (anotado tras leer el reloj a las 12:38)

El propietario volvió a las 12:38: dice que la página principal funciona en su iPhone y pide seguir. No ha dicho si ha hecho el cuestionario, si ha mirado sus cifras ni si ha probado la copia de seguridad: eso sigue sin confirmar.

Decisión del propietario: con el cupo semanal de Fable al 92 % hasta las 18:00, los subagentes trabajan con Opus 5.5 (cupo general, al 47 %) y el director de proyecto solo coordina. La revisión científica se reserva para Fable.

Tres agentes lanzados hacia las 12:40, los tres con Opus. **Nada de lo que produzcan está verificado ni tiene commit hasta que el director de proyecto lo compruebe:**

| Agente | Encargo | Carpetas que toca |
|---|---|---|
| `arquitecto` | Motor de dietas (Fase 2): plantillas de comida, generador de día, semana y mes, restricciones de alergias y dieta, cambios de alimento y de comida, lista de la compra | `src/motor/dieta/`, `docs/motor-dieta.md` |
| `frontend` | Cierre de la Fase 1: resto de la revisión de textos (sin los de salud), seis fallos menores de QA y pruebas de lo que estaba escrito sin probar | `src/pantallas/`, `src/ui/`, `src/App.tsx`, `src/main.tsx`, `e2e/` |
| `datos` | Base de ejercicios (preparación de la Fase 3) a partir de `datos-crudos/free-exercise-db/`, empezando por comprobar la licencia de fichas e imágenes | `herramientas/ejercicios/`, `src/datos/ejercicios/`, `docs/datos-ejercicios.md` |

El propietario se fue después, pidiendo no parar de trabajar hasta la renovación del cupo, y pasó la sesión principal a Opus 5.5 (ya no gasta cupo de Fable). Reanudación periódica a los minutos 17, 37 y 57 de cada hora, que se cancela sola a partir de las 18:30; la de las 18:07 sigue programada.

**13:06 (hora leída). Publicado el commit `20940b0`** con el cierre de la Fase 1 y la base de ejercicios. Comprobado antes de subir: tipos sin errores, 223 pruebas unitarias más 51 de ejercicios, compilación sin avisos y 18 de 18 de extremo a extremo; GitHub publicó y sirve el mismo script que la compilación local.
- Frontend: 23 cambios de texto más (sin tocar los de salud; el 10 choca con el revisor y el 28 es del director de arte), los seis fallos menores de QA y 8 pruebas de extremo a extremo nuevas, que confirman que «Reintentar», la espera de 10 s y la barrera de errores funcionan. Desviación: no guarda el borrador al ocultarse la página porque en WebKit esa escritura no termina; queda una carrera de milisegundos que solo cerraría `localStorage`, contra la regla de datos en IndexedDB (decisión pendiente). Textos nuevos suyos sin validar: aviso de fecha lejana y botón de Hoy sin plan. No visto en tema claro.
- Ejercicios: 198, sin imágenes (licencia no clara; ver `docs/licencias.md`). 45 casos dudosos para el revisor científico en `herramientas/ejercicios/seleccion.txt`. La app todavía no la usa.
- Sin subir: `src/motor/dieta/`, el agente sigue trabajando y tiene pruebas fallando.
- 13:07 (hora leída). El agente del motor de dietas sigue activo; nada que integrar.
- 13:26 (hora leída). **Motor de dietas entregado y comprobado**: tipos sin errores, 351 pruebas en 23 archivos (77 del motor), compilación sin avisos. La app no lo importa: el archivo compilado es idéntico al que pasó las 18 pruebas de extremo a extremo, así que no se repitieron. Se sube al repositorio pero el usuario no ve nada nuevo.
  - Qué hace: plantillas de 2 a 6 comidas, generador de día, semana y mes con 126 alimentos de la base, restricciones duras (alérgenos, dieta, «no me gusta»), variedad, sustituir alimento o comida, reajustar el día y lista de la compra. Un mes tarda unos 50 ms en el PC.
  - Cobertura: los 65 perfiles habituales probados tienen plan; de 80 combinaciones al azar, incluidas muy restrictivas, 59 (74 %). Los veganos y vegetarianos estrictos con mucha proteína suelen quedarse sin plan porque la base no tiene seitán, soja texturizada, yogur de soja ni proteína en polvo.
  - Todo es criterio propio sin revisar: márgenes del día y de la comida, reparto de calorías entre comidas, tamaños de ración, clasificación de coste y tiempo de cocina. Lista de 13 puntos para el revisor científico en `docs/motor-dieta.md`, apartado 14. **No se enseña al usuario hasta que la apruebe.**
  - Sin verificar: que los menús parezcan aceptables a una persona (pueden salir combinaciones raras, como mejillones con edamame), el rendimiento en un iPhone.

- 13:28 (hora leída). Publicado el commit `566420d` con el motor de dietas (GitHub sin errores). Lanzado el agente `frontend` con Opus para las pantallas de Dieta, **ocultas**: solo se montan en el servidor de desarrollo (`import.meta.env.DEV`), así que la versión publicada no las incluye hasta que el revisor científico apruebe el motor. Debe comprobar que su código no llega a `dist/`.

- 13:30 (hora leída). El agente de las pantallas de Dieta lleva dos minutos y aún no ha creado archivos. Nada que integrar.
- 13:47 (hora leída). El agente de Dieta sigue activo (3 archivos, el último escrito a las 13:46). Nada que integrar.
- 14:07 (hora leída). El agente de Dieta sigue activo (11 archivos, el último a las 14:03). Nada que integrar.
- 14:15 aprox. **Pantallas de Dieta entregadas y comprobadas**, ocultas en producción. Tipos sin errores, 366 pruebas (15 nuevas del puente con el motor), compilación sin avisos y 18 de 18 de extremo a extremo. Comprobado por el director de proyecto que no llegan a `dist/`: el archivo principal es idéntico al publicado (`index-7QnWUXtI.js`) y ningún texto exclusivo de Dieta aparece en la compilación (los dos aciertos de «lista de la compra» son del estado vacío actual y de la página de muestra).
  - Qué hay (solo en el servidor de desarrollo): menú del día con totales frente al objetivo, navegación por días y semanas, sustituir alimento y comida, lista de la compra, estado sin plan con su motivo, aviso de alergias escritas a mano que no se reconocen, cita de USDA y aviso de revisión pendiente.
  - Sin hacer: registrar lo comido, marcar comidas, agua, guardar los cambios (viven en memoria).
  - Decisiones del agente: el mes se cuenta en bloques de 28 días desde el lunes de la semana en que se fijó el objetivo, y la semilla sale de ese día, para que el menú no cambie al abrir la pantalla.
  - Lo que echa en falta en el motor: un motivo estructurado cuando faltan alimentos (hoy lee un texto libre), qué alergia o gusto deja una comida sin alimentos, y que `equivalentes` devuelva los gramos. Se resuelve cuando el revisor diga qué cambia del motor.
  - Textos nuevos para el redactor en `src/pantallas/Dieta/textosDeDieta.ts`. Capturas en la carpeta auxiliar `scratchpad\dieta`.
- 14:19 (hora leída). Publicado el commit `c01ba29` con las pantallas de Dieta ocultas; GitHub sin errores y la página pública sirve el mismo script de siempre. Lanzado el agente `datos` con Opus para el registro diario: versión 2 de la base (comidas registradas, agua, cambios del plan), migración desde la versión 1 sin perder datos, copia de seguridad versión 2 que sigue restaurando las de la versión 1, y totales del día. Sin conectar a pantallas. **La migración afecta a los datos reales del propietario: no se publica sin verificarla a fondo.**
- 14:27 (hora leída). El agente de registro lleva ocho minutos y todavía no ha escrito en `src/datos/`. Nada que integrar.
- 14:47 (hora leída). El agente de registro sigue activo (última escritura a las 14:44). Ya ha añadido la versión 2 a `bd.ts` sin tocar la definición de la versión 1. Nada que integrar.
- 14:55 (hora leída). El agente de registro se paró por un corte de red justo antes de escribir la prueba de migración. Reanudado con SendMessage.

- 14:19 (hora leída). Publicado el commit `c01ba29` con las pantallas de Dieta ocultas. Lanzado el agente `datos` con Opus para el registro diario.
- 15:05 aprox. **Registro diario terminado y comprobado, guardado en la rama `registro-v2` (commit `8578242`), SIN PUBLICAR.** Versión 2 de la base (tablas `comidasRegistradas`, `agua` y `cambiosDeDieta`; la versión 1 queda idéntica), funciones validadas, totales del día y copia de seguridad v2 que sigue restaurando las v1. Comprobado: tipos sin errores, 417 pruebas (9 de migración), compilación sin avisos, 18 de 18 de extremo a extremo y una migración real en WebKit hecha por el director de proyecto (base v1 con perfil y un ajuste → la app abre con el perfil, todo intacto, tres tablas nuevas, sin errores de consola). Diseño en `docs/datos-registro.md` de esa rama.
  - **Decisión tomada sin el propietario:** no se publica todavía. Publicarlo migra la base de su iPhone en la siguiente apertura y hoy no aporta nada visible. Se publica (fusionando `registro-v2` en `main`) cuando el propietario haya exportado una copia de seguridad desde Perfil.
  - Lo que el agente echa en falta en el motor: que `index.ts` exporte `aporte`, `sumar`, `restar` y las listas de momentos y papeles (hoy se copian, vigiladas por una prueba), y que `reajustarDia` admita comidas fuera estimadas a ojo.
  - Sin verificar: la migración en Safari de un iPhone y la vuelta atrás. La pantalla de restaurar debería avisar de que una copia v1 vacía el registro.
- 15:05 (hora leída). Lanzado el agente `arquitecto` con Opus para el motor de entrenamiento (Fase 3): prueba de nivel, plan semanal, progresión y descargas, ajuste por recuperación, vida real y seguridad. Solo `src/motor/entreno/` y `docs/motor-entreno.md`; trabaja sobre `main`. No se enseña al usuario sin el revisor científico.
- 15:07 (hora leída). El agente de entrenamiento lleva dos minutos y aún no ha creado su carpeta. Nada que integrar.
- 15:27 (hora leída). El agente de entrenamiento sigue activo (10 archivos, el último a las 15:20). Nada que integrar.
- 15:47 (hora leída). El agente de entrenamiento sigue activo (24 archivos, el último a las 15:46). Nada que integrar.
- 16:00 (hora leída). **Motor de entrenamiento entregado y comprobado**: tipos sin errores, 473 pruebas (107 nuevas, con garantías sobre 150 perfiles al azar), compilación sin avisos con el archivo principal idéntico al publicado (la app no lo importa). Subido a `main` sin cambios visibles.
  - Qué hace: prueba de nivel con 1RM de Brzycki, plan semanal por días disponibles y material, volumen por grupo muscular según nivel, progresión con tope de subida, bloques de 3 semanas más 1 de descarga, ajuste a la baja por sueño y energía, plan reducido, sustituir ejercicios, mover días, y sin plan con `requiereProfesional`.
  - **Todas las fuentes están citadas de memoria y sin comprobar** (una, Pelland 2024, quizá no exista). 25 puntos para el revisor en `docs/motor-entreno.md`, apartado 17.
  - Decisiones prudentes del agente: una limitación con «dolor», «lesión» u «operado» activa el modo prudente; exclusiones por zona muy amplias (con rodilla casi no queda pierna); sin prueba no hay pesos, la carga queda «a elegir»; 12 ejercicios excluidos siempre por riesgo.
  - Huecos de la base de ejercicios que limitan el plan: sin remo con banda (en casa sin barra no hay espalda), sin bisagra sin material, y faltan ejercicios básicos sin material de brazos, gemelos y núcleo.
- 16:03 (hora leída). Publicado el commit `d982562` con el motor de entrenamiento; GitHub sin errores (la primera consulta falló por un corte de red y se repitió). Lanzado el agente `frontend` con Opus para las pantallas de Entreno, ocultas como las de Dieta: plan semanal, ficha de ejercicio, cambios, modo sesión con temporizador y pantalla encendida.
- 16:07 (hora leída). El agente de pantallas de Entreno lleva cuatro minutos y aún no ha creado su carpeta. Nada que integrar.
- 16:27 (hora leída). El agente de pantallas de Entreno sigue activo (8 archivos, el último a las 16:25). Nada que integrar.
- 16:50 aprox. **Pantallas de Entreno entregadas y comprobadas**, ocultas en producción. Tipos sin errores, 488 pruebas, compilación sin avisos con el archivo principal idéntico al publicado y 18 de 18 de extremo a extremo. Ningún texto exclusivo de Entreno aparece en `dist/` (el único acierto, «Empezar sesión», es de la página de muestra ya publicada).
  - Qué hay (solo en desarrollo): plan semanal, ficha de ejercicio sin imágenes, cambiar ejercicio, mover día, modo sesión siempre en oscuro con series, temporizador de descanso y pantalla encendida (Wake Lock), avisos de volumen y de seguridad.
  - Lo que el agente echa en falta en el motor, para la revisión: con carga provisional da dos márgenes distintos para la misma serie; sin registros el calendario puede empezar en la semana 3 del bloque (quizá lo prudente sea la 1); no hay función que rehaga los avisos tras cambiar un ejercicio; `index.ts` no exporta fechas, `SEMANAS_POR_BLOQUE` ni `volumenDe`.
  - **Riesgo a resolver antes de publicar el modo sesión:** la recarga automática al actualizarse la app (`src/main.tsx`) puede cortar una sesión a medias.
  - Sin verificar en iPhone: Wake Lock en la app instalada, sonido con la pantalla bloqueada (iOS no lo permite; el descanso se recalcula al volver).
- 16:49 (hora leída). Publicado el commit `00eb781` con las pantallas de Entreno ocultas; GitHub sin errores. No se lanza nada más hasta las 18:00 para no tener agentes a medias cuando empiece la revisión científica. La reanudación de las 18:07 se ha reprogramado con instrucciones actualizadas: revisión científica con Fable en tres encargos seguidos (motor de dietas y base de alimentos; motor de entrenamiento y base de ejercicios; textos de salud y decisiones pendientes).
- 16:50 (hora leída). Sin agentes en marcha y nada que integrar; se espera a las 18:00 a propósito.
- 17:07 (hora leída). Igual: nada que integrar.
- 17:27 (hora leída). Igual: nada que integrar.
- 17:47 (hora leída). Igual: nada que integrar.
- 18:07 (hora leída). **Cupo renovado** (Fable y general al 0 %, siguiente renovación el 5 de diciembre a las 18:00). Canceladas la reanudación periódica y la de las 18:07, porque su trabajo se ha empezado ya. Lanzado el agente `revisor-cientifico` con Fable para el primer encargo: motor de dietas (apartado 14 de `docs/motor-dieta.md`) y los 72 casos dudosos de la base de alimentos. Después irán, de uno en uno, el motor de entrenamiento con la base de ejercicios y los textos de salud. Ya no hay reanudación programada: cada entrega del revisor despierta la sesión.
- Hacia las 18:35. **Veredicto del revisor sobre el motor de dietas: visto bueno todavía NO** (apartado 17 de `docs/referencias.md`). Ejecutó el motor y encontró fugas reales de alergias («nuez» no quitaba las nueces, «melocotón» no quitaba la nectarina, muchos textos habituales no quitaban nada) y que el pez espada salía en los menús, además de demasiada carne roja y fiambre por semana. Exige D1 a D6 antes de enseñar menús, y D7, D8, D9 y los textos T1 a T5 antes de cerrar la fase. Los alérgenos elegidos de la lista funcionan bien y los mínimos aprobados (calorías e hidratos) se cumplen en todos los días medidos.
- Lanzados en paralelo: el agente `arquitecto` con Opus para aplicar D1 a D9 y T1 a T5, y el `revisor-cientifico` con Fable para el motor de entrenamiento y la base de ejercicios (apartado 18). No se pisan: el primero no toca `docs/referencias.md` ni el entrenamiento.
- Hacia las 18:50. **Veredicto del revisor sobre el motor de entrenamiento: visto bueno todavía NO** (apartado 18 de `docs/referencias.md`). De 23 fuentes citadas de memoria existen 20 (Pelland es de 2026, no de 2024); varias no dicen lo que se afirmaba. Lo más grave: «embarazo», «infarto» o «insuficiencia cardiaca» escritos como limitación daban plan. Exige E1 a E6 y E8 a E10 antes de enseñar el plan, E7 antes de la prueba de nivel, y E11 a E13 y TE1 a TE4 para cerrar la fase.
- Lanzados: el agente `arquitecto` con Opus para aplicar E1 a E13 (no toca `src/motor/dieta/` ni `docs/referencias.md`), y el `revisor-cientifico` con Fable para los textos de salud S1 a S13, «Plazo saludable», la decisión de fijar el ritmo y la redacción de los plazos (apartado 19). Siguen trabajando a la vez los tres: corrección de dietas, corrección de entrenamiento y revisión de textos.
- Hacia las 19:00. **Veredicto del revisor sobre los textos de salud** (apartado 19 de `docs/referencias.md`): S1 a S13 aprobados (cinco con su texto); «Plazo saludable» debe dejar de ser un veredicto de salud; fijar el ritmo en `fechaInicio` es aceptable con condiciones, y exige (F2, antes de cerrar la Fase 2) avisar cuando el plazo ya ha pasado. Sus notas sobre los textos de Entreno se han pasado al agente que corrige el entrenamiento. Lanzado el agente `frontend` con Opus para aplicar S1 a S13, el plazo, F2 y F4 en el cuestionario, el plan y Hoy. Trabajan tres agentes a la vez en carpetas distintas.
- Hacia las 19:30. **Textos de salud aplicados** por el agente `frontend` (sin commit): S1 a S13, el plazo con recuadro «bien» o «nota» según el ritmo, F2 (aviso de plazo terminado en Hoy y en el resultado) y F4 (invitación a repetir el cuestionario a perfiles sin `fechaInicio`). En el motor, `saludable` pasa a `admitido` y se añaden `masRapidoQueElRecomendado`, `vigenciaDelObjetivo` y `motivoDelRitmoPrudente`. El agente comparó unos 44.000 casos con la versión anterior: ninguna cifra cambia. Tipos y compilación limpios, 21 de 21 de extremo a extremo (en el puerto 4177 con una copia de la configuración). En las pruebas unitarias fallaban 4, todas del motor de entrenamiento en curso.
  - **No se publica todavía:** los otros dos agentes siguen a medias y no se puede verificar por separado lo que llegaría a GitHub. Se verifica y publica todo junto cuando terminen.
  - Pendiente: unificar S4 en `Dieta/textosDeDieta.ts`; una entrada «Aviso de salud» en Perfil (S11); que el redactor revise los textos nuevos de F2 sin fecha y de F4.
- Hacia las 19:45. **Motor de dietas corregido** por el agente `arquitecto` (sin commit): D1 a D9, T1 a T5 y R1 a R5. Medido sobre 275 planes: carne roja como mucho 3 platos y 700 g en 7 días (antes 6 y 1460 g), fiambre 1 (antes 12), pez espada nunca, ningún día con menos de 400 g de fruta y verdura (antes 191). Las fugas de alergias del revisor ya no se producen y «LTP», «látex» y «anisakis» bloquean el plan. Cobertura: 65 de 65 perfiles habituales; al azar, de 62 a 59 de 80 (pierde tres vegetarianos muy restrictivos). Según el agente: 629 pruebas, compilación sin avisos y 21 de 21 de extremo a extremo en su última pasada. Huecos que reconoce: los límites de 7 días no cruzan de un bloque al siguiente, al sustituir una comida no se exigen legumbre y pescado, y el huevo puede llegar a 14 platos semanales en vegetarianos muy restrictivos.
  - El archivo principal compilado ha cambiado de nombre (`index-BHgfQQH-.js`) por los textos de salud, que sí van a la versión publicada. Hay que comprobar que Dieta y Entreno siguen fuera de `dist/` antes de publicar.
  - Lanzado el `revisor-cientifico` con Fable para la segunda pasada del motor de dietas (apartado 20).
- Hacia las 18:55 (hora leída a las 18:58; las horas «hacia las 19:00», «19:30» y «19:45» anotadas antes en esta tanda estaban adelantadas a ojo y no son fiables). **Motor de entrenamiento corregido** por el agente `arquitecto`: E1 a E13, TE1 a TE4 y RE1 a RE10 salvo RE6. Los 54 textos de limitación del revisor dan lo pedido (22 sin plan, 29 prudentes, 3 normales). Ninguno de 2646 perfiles habituales se queda sin plan, pero 646 tienen alguna sesión de 2 ejercicios o menos (casi todos sin material y con limitación de pierna). 26 fichas de ejercicios reescritas.
- 19:05 aprox. **Verificado todo junto por el director de proyecto** (textos de salud, motor de dietas corregido y motor de entrenamiento corregido): tipos sin errores, 629 pruebas, compilación sin avisos (archivo principal `index-BHgfQQH-.js`, cambia por los textos de salud) y 21 de 21 de extremo a extremo. Ningún texto exclusivo de Dieta o Entreno en `dist/` (el único acierto, «insuficiencia», es de la pregunta de salud del cuestionario, ya publicada). Se publica sin `docs/referencias.md`, que el revisor está escribiendo.
- 19:03 (hora leída). **Publicado el commit `58a511c`**; GitHub sin errores y la página pública sirve `index-BHgfQQH-.js`. Lo visible para el propietario: textos de salud revisados, plazo sin «saludable», aviso de plazo terminado y de perfil sin fecha de inicio.
- **Segunda pasada del revisor sobre el motor de dietas (apartado 20): visto bueno con una condición**: ningún plan con más de 2 platos de huevo en 7 días (hoy un vegetariano sin legumbres ni soja recibe 14). D1 a D9 y T1 a T5 aprobados, la mayoría comprobados ejecutando el motor. Exige D10 (techo duro de 7 platos de huevo) antes de cerrar la Fase 2 y D11 (los límites de 7 días cruzan de un bloque al siguiente) cuando el plan se guarde; recomienda R8 (palabra entera al reconocer alergias; «polen» como «LTP»).
- Lanzados en paralelo: el agente `arquitecto` con Opus para la condición, D10 y R8; y el `revisor-cientifico` con Fable para la segunda pasada del entrenamiento (apartado 21).

### Siguiente (actualizado a las 13:26)
1. A partir de las 18:00, con Fable: revisión científica del motor de dietas (`docs/motor-dieta.md`, apartado 14), de los 45 casos dudosos de la base de ejercicios y de los textos de salud pendientes del redactor (S1 a S13).
2. Con el visto bueno: pantallas de la Fase 2 (Dieta).
3. Decidir con el propietario si se añaden alimentos que faltan (merluza, jamón serrano, queso de Burgos, seitán, soja texturizada…) desde BEDCA u Open Food Facts.

Al recibir cada informe: ejecutar tipos, pruebas unitarias, compilación y pruebas de extremo a extremo antes de dar nada por bueno; el motor de dietas y la base de ejercicios no se enseñan al usuario hasta que los vea el revisor científico (con Fable, a partir de las 18:00). La reanudación de las 18:07 sigue programada.

## Resumen para el propietario

La Fase 1 está publicada en https://adriaxx9-ux.github.io/tandem/, con las correcciones de QA y del revisor científico y los primeros cambios del redactor (commit `08d08bd`, publicado a las 03:31 del 28 de noviembre).

**Lo primero al abrir la app en el iPhone:** es probable que la primera vez sigas viendo la versión antigua (la pantalla «Sistema de diseño»). Si pasa, cierra la app del todo y vuelve a abrirla: a la segunda debería arrancar por la bienvenida de Tándem, con los botones «Empezar» y «Tengo una copia de seguridad». Lo he medido en el navegador de este PC, que tenía guardada la versión de la Fase 0: la versión nueva se descargó en segundo plano, la página abierta no se recargó sola y la siguiente apertura ya mostró la nueva. No lo he podido comprobar en un iPhone, donde puede tardar más o pedir cerrar la app desde el selector de apps.

Esto debería pasar solo esta vez. La versión publicada a las 03:31 ya lleva una recarga explícita al actualizarse, y en una prueba local (de una compilación a otra, en el navegador de este PC) bastó una sola apertura: la página abrió con la versión anterior y unos segundos después se recargó sola en la nueva. Tu iPhone tiene todavía la versión de la Fase 0, que no lleva ese código; por eso esta actualización concreta sigue necesitando la segunda apertura. Efecto que notarás en las siguientes: al abrir tras una publicación, la app puede recargarse sola a los pocos segundos.

La fase aún no está cerrada: falta tu prueba en el iPhone y aplicar el resto de la revisión de textos del redactor.

## Fase en curso: 1 (Motor y perfil)

### Hecho y comprobado
- Motor (`src/motor/`): gasto, objetivo calórico, macros, agua, plazos, plan base, umbrales de peso bajo. Aprobado por el revisor científico en dos pasadas (`docs/referencias.md`).
- Datos (`src/datos/`): perfil validado, base de datos local, copia de seguridad.
- Pantallas: primer arranque, cuestionario de 25 preguntas en cuatro tramos, resumen, resultado, armazón de cinco pestañas con el plan en Hoy, Perfil con copia de seguridad y repetir el cuestionario.
- Restaurar una copia desde la bienvenida (hecho por el director de proyecto el 28 de noviembre).
- Comprobaciones ejecutadas tras el último cambio: tipos sin errores, 210 pruebas unitarias en verde, compilación sin errores, 5 de 5 pruebas de extremo a extremo en WebKit a 440 × 956. GitHub compiló y publicó sin errores, y la página pública sirve el mismo script que la compilación local.
- Revisión visual: hojas de contacto del frontend a 375 de ancho (todo el flujo) y la bienvenida a 440 en la vista previa.

### Sin verificar
- Una prueba de extremo a extremo falló una vez (tiempo agotado al recargar; la barra de navegación sí estaba en la captura). QA la repitió 19 veces sin reproducirlo y no pudo determinar la causa; desde entonces ha pasado en todas las pasadas.
- No vistos en pantalla por nadie: avisos por edad (65 años o más, más de 78), `deficit-no-viable`, `minimo-aplicado`, objetivo de ganar músculo, movimiento reducido, error de lectura de la base de datos.
- Solo comprobable en el iPhone: zonas seguras, teclado numérico y si tapa el botón inferior, selector de fecha, arrastre de la regla con el dedo, detección de app instalada, hoja de compartir al exportar la copia y selector de archivos al restaurarla.
- Textos nuevos escritos por el frontend y por el director de proyecto, sin validar por el redactor (lista en el informe del frontend; los del director están en `src/pantallas/Perfil/textosDeCopia.ts`).

### En curso
Nada. No hay agentes trabajando.

### Revisión de textos del redactor (entregada antes de las 03:25)
Documento: `docs/diseno/05-revision-de-textos.md`. Veredicto: los textos suenan a una sola app; el problema es de coherencia, el mismo concepto con dos o tres nombres. Propone 42 cambios: 29 de textos normales (5 de prioridad alta, 17 media, 7 baja) y 13 que tocan textos de salud.
- Aplicados y publicados a las 03:31: los cambios 1, 2, 4 y 5 de prioridad alta (fallo al restaurar una copia, aviso de fallo de lectura, frase con que la nutricionista abre su tramo, aviso de datos ilegibles) y la gramática de los plazos (S2: singular, «menos de 1 semana» y no repetir la cifra cuando el plazo recomendado y el más corto coinciden).
- SIN APLICAR: el cambio 3 de prioridad alta (estados vacíos de las pestañas: «Todavía no disponible»), los 24 de prioridad media y baja, y 12 de los 13 de salud, que necesitan el visto bueno del revisor científico. La reformulación de los plazos (S2) se aplicó sin ese visto bueno porque no cambia lo que se afirma; el revisor debe confirmarlo.
- Observaciones suyas sin resolver: «Plazo saludable» es un veredicto de salud y el motor solo comprueba que no se supera su máximo; la pantalla sin plan dice «puedes revisar tus respuestas» sin decir dónde; cifras escritas a mano en textos (el 10 % de error, el rango 10-35 %, «dos semanas seguidas», los tramos de actividad y experiencia, que además se solapan); y cinco erratas en su propia guía `04`.

### Terminado
- Agente `redactor-ux`: entregado.
- Agente `revisor-cientifico`, tercera pasada: entregada antes de las 02:39. Licencia de USDA confirmada y anotada en `docs/licencias.md`. Sus ocho cambios están aplicados y publicados.
- Agente `qa`: revisión de la Fase 1, entregada hacia las 02:50. Veredicto «apta con reservas». Sus seis fallos importantes están arreglados y publicados (detalle más abajo).

### Cambios pedidos por el revisor científico en su tercera pasada (entregada antes de las 02:39): APLICADOS y publicados a las 03:17
Veredicto general: nada de lo publicado es incorrecto ni peligroso; N1 y N4 aprobados; C7 y N3 cumplidos. Detalle en el apartado 16 de `docs/referencias.md`.
1. **Comportamiento** (`preguntas.ts` / pantalla del plazo): el botón «Usar el plazo seguro» debe llamarse «Usar el plazo recomendado» y aplicar `semanasRecomendadas`, no `semanasMinimas`. Texto: «Al ritmo recomendado serían unas N semanas: hasta el F. El plazo más corto que la app permite son M semanas.» Hay que actualizar la prueba de extremo a extremo.
2. `AvisoDeSalud.tsx`: «salen de fórmulas contrastadas y de tus propios registros» → «salen de fórmulas publicadas y de uso habitual».
3. `AvisoDeSalud.tsx`: añadir «estás embarazada o dando el pecho» a la lista de «Habla antes con un profesional si».
4. `ResumenDePlan.tsx`: «Se ha ajustado al máximo seguro.» → «Se ha ajustado al ritmo máximo que la app permite.»
5. `ResumenDePlan.tsx`: «…aunque los gramos sean los normales para tu peso.» → «…aunque los gramos sean los habituales para quien entrena fuerza. Es más que el rango general (10-35 %).»
6. `ResumenDePlan.tsx` (y donde se repita): «el error individual ronda el ±10 %, y se irá corrigiendo con tus registros» → «el error individual puede ser del 10 % o más; conviene corregirlo con la evolución real de tu peso».
7. `preguntas.ts`: «Ejercicio de 3 a 5 días por semana» → «Ejercicio moderado de 3 a 5 días por semana».
8. Recomendación menor: el aviso del 1 % semanal puede decir «más del 1 % de tu peso (o más de 1 kg) por semana».

Para la Fase 3: quien responde sí a `requiereProfesional` no debe recibir tampoco un plan de entrenamiento sin criterio profesional (embarazo, insuficiencia cardiaca). Los niveles de experiencia (6 meses, 2 años) están sin verificar y hay que revisarlos entonces.

### Siguiente
1. Aplicar el resto de la revisión del redactor: primero el cambio 3 y los de prioridad media; los de salud, tras pasarlos por el revisor científico. Actualizar las pruebas de extremo a extremo que busquen esos textos.
2. Los siete fallos menores de QA sin arreglar y lo que está escrito pero sin probar (reintentar, espera de 10 s, barrera de errores).
3. Pedir al revisor científico que vea la decisión de fijar el ritmo del plan el día del cuestionario y la reformulación de los plazos.
3. Fase 2: revisión científica de raciones, dietas y alérgenos de la base de alimentos (72 casos dudosos); generador de menús en el motor.
4. Agente de ejercicios (Fase 3) sobre `datos-crudos/free-exercise-db/`, cuando haya cupo.

## Adelanto de la Fase 2

- Base de alimentos: 491 alimentos de USDA FoodData Central en `src/datos/alimentos/`, con guion reproducible en `herramientas/alimentos/` y documento en `docs/datos-alimentos.md`. La app todavía no la usa y no está en la compilación.
- Pendiente antes de usarla: confirmar la licencia (encargado al revisor), revisar raciones, dietas y alérgenos, y decidir qué hacer con los alimentos habituales en España que USDA no tiene (merluza, jamón serrano, queso manchego, tomate frito, entre otros: lista en el documento).

## Pendiente del propietario

- **Probar la versión publicada el 12 de diciembre en el iPhone.** Al abrirla, la base de datos se actualiza sola (tu perfil se conserva; ya tienes copia de seguridad). Como tu perfil viene de una versión anterior y no tiene pesajes, Hoy te enseñará el plan de mantener y te pedirá un primer pesaje (regla del revisor): apunta tu peso o repite el cuestionario y vuelve el plan para perder grasa. Dieta y Entreno preparan sus planes la primera vez que las abres.
- **Las 9 pruebas de `docs/ios.md`** (cámara del escáner, atajos de Salud, calendario, pantalla encendida en la sesión, etc.): solo se pueden comprobar en el iPhone.
- **Clave de IA y tope de gasto** (Perfil → Expertos con IA) si quieres usar el chat libre con Nuria y Tomás y la foto del plato. Sin clave funcionan las respuestas preparadas. Pasos en `docs/ia.md`, apartado 14.
- **Proveedor de IA por defecto.** El agente de IA no da por bueno el nivel gratuito de Gemini: sus condiciones limitan el uso gratuito en el Espacio Económico Europeo y permiten usar el contenido para mejorar sus productos. Mientras no decidas, la app propone Claude Haiku 5.5 (de pago, con tope mensual).
- **Textos nuevos sin pulir por el redactor** (12 de diciembre): rechazaste lanzar al redactor. Se publican con los textos marcados `NUEVO` tal como los dejaron los agentes (los de salud, revisados por el revisor científico). Cuando quieras, se le pasa.
- Decidir si los alimentos españoles que faltan se añaden desde BEDCA u Open Food Facts (hay que descargar y revisar licencias) o se dejan fuera de la primera versión. También faltan las demostraciones de los ejercicios.
- Sin respuesta todavía: azul hielo para el agua y modo sesión siempre en oscuro (se mantienen).

## Decisiones tomadas sin el propietario
- 12 de diciembre, 15:02. Terminar el trabajo autónomo a esta hora y no a las 18:00, como pediste. Motivo: está publicado todo lo que se puede hacer sin ti, y lo que falta depende de ti (probar en el iPhone, la clave de IA, el redactor, los alimentos) o del revisor científico, cuyo cupo de Fable va por el 94 % (suplementos). Cada reactivación sin trabajo también gasta cupo, y así queda margen para lo que salga de tu prueba. Se deshace pidiéndolo en la sesión.
- 28 de noviembre, 03:32. Parar el trabajo de esta noche y dejar una sola reanudación para las 18:07. El propietario pidió trabajar toda la noche y sin hora de fin; esto se aparta de lo que pidió. Motivo: quedan 11 puntos del cupo semanal de Fable hasta las 18:00, el último ciclo completo (revisión, arreglos, pruebas y publicación) gastó 4, y un ciclo interrumpido por falta de cupo dejaría cambios sin probar ni subir. Las reanudaciones sin tarea también gastan. Así quedan unos 11 puntos para lo que salga de la prueba en el iPhone. Se deshace pidiéndolo en la sesión: basta volver a programar la reanudación periódica.
- 28 de noviembre, hacia las 03:19. Espaciar la reanudación automática de 20 minutos a una hora. El propietario eligió que no tuviera hora de fin y eso se mantiene; solo cambia la frecuencia. Motivo: queda un 15 % del cupo semanal de Fable hasta las 18:00, no cabe otra tanda grande de trabajo y las reanudaciones sin tarea también gastan. Se deshace creando otra vez la de cada 20 minutos.
- 28 de noviembre, hacia las 03:19. No lanzar esta noche el agente de ejercicios (Fase 3) ni empezar el generador de menús (Fase 2): se deja para cuando se renueve el cupo, y así queda margen para lo que salga de la prueba en el iPhone.
- 28 de noviembre, hacia las 03:00. Para arreglar el fallo de las calorías que cambiaban cada día, el ritmo del plan se fija el día en que se calcula y no se mueve hasta que se repita el cuestionario. QA pidió que lo decidieran el director de proyecto y el revisor científico; el revisor no lo ha visto todavía. Es la opción más prudente (nunca aumenta el déficit sola), pero el plan tampoco se adapta al progreso hasta que exista el recálculo semanal de la Fase 4.
- 28 de noviembre, hacia las 03:00. En altura, peso y peso deseado hay que mover la regla o escribir la cifra antes de continuar.
- 28 de noviembre, de madrugada. Publicar la Fase 1 antes de QA y de la revisión de textos, para que puedas probarla por la mañana. Motivo: pasan todas las comprobaciones automáticas y el motor ya estaba aprobado. Riesgo asumido: textos de salud sin revisar a la vista durante unas horas, en una app que solo usas tú.
- 28 de noviembre. En la bienvenida, una copia de seguridad sin perfil no se restaura: se avisa y se sigue con el cuestionario.
- 27 de noviembre. No lanzar el agente de ejercicios hasta tener cupo, para priorizar la Fase 1.
- 27 de noviembre. Reanudación automática cada 20 minutos en vez de los 45 aprobados, porque el PC se suspende a los 45 minutos de inactividad.

## Cupo (leído a las 14:40 del 12 de diciembre)
- Ventana de 5 horas: 40 %, se renueva a las 18:00. Semanal general: 83 %. Semanal de Fable: 94 %. Los dos semanales se renuevan a las 18:00 del 12 de diciembre.

## Reanudación automática vigente
- Ninguna. La de cada 30 minutos se borró a las 15:02 del 12 de diciembre.

## Datos descargados (fuera del repositorio, en `datos-crudos/`)
- `usda-sr-legacy/`: FoodData Central SR Legacy, JSON de 210,8 MB.
- `usda-foundation/`: FoodData Central Foundation Foods, JSON de 6,6 MB.
- `free-exercise-db/`: 2668 archivos, 97 MB, 873 carpetas de ejercicios. Sin procesar.

## Correcciones tras QA y la tercera pasada del revisor (28 de noviembre, de 02:50 a 03:25 aproximadamente)

QA dio la Fase 1 por «apta con reservas»: ninguna vía de pérdida de datos en uso normal y cifras de pantalla iguales a las del motor en 17 perfiles, con seis fallos importantes. Estado de cada uno:

| Fallo | Arreglo | Cómo está comprobado |
|---|---|---|
| I1. «Salir sin cambiar nada» seguía visible tras guardar el perfil nuevo | La X desaparece en cuanto se calcula el plan; al salir antes, se borra el borrador de la repetición | Prueba de extremo a extremo nueva |
| I2. Una cifra tecleada fuera de rango se ignoraba y se guardaba otra | El control avisa, mantiene lo escrito a la vista y bloquea «Continuar». Altura, peso y peso deseado ya no aceptan la posición de partida sin tocarla. La grasa corporal sin tocar queda sin responder en vez de guardarse un 20 % | Dos pruebas de extremo a extremo nuevas |
| I3. Lo escrito en «Otro» se perdía sin pulsar «Añadir» | Se añade también al salir del campo | Prueba de extremo a extremo nueva |
| I4. Las calorías de Hoy cambiaban solas cada día | El perfil guarda el día en que se fijó el objetivo (`objetivo.fechaInicio`) y el ritmo se calcula desde ese día | Pruebas unitarias con valores calculados a mano (días +1, +30, +60, +90 y pasada la fecha). No visto en pantalla con el reloj adelantado |
| I5. Con «requiere profesional» se validaba una pérdida de peso como saludable | En ese caso no se pregunta peso deseado ni plazo, y el perfil se guarda sin ellos | Pruebas unitarias y una de extremo a extremo |
| I6. Pantalla en blanco con datos o base en mal estado | Perfil guardado con otra forma: pantalla con explicación y salida, sin borrar nada. Copia con fecha ilegible: se rechaza al validarla. «Reintentar» recarga la app. Si la base no contesta en 10 s, se explica. Barrera de errores general | Lo primero, visto en la vista previa con un perfil dañado a propósito, y prueba unitaria. La copia, prueba unitaria. El resto (reintentar, espera de 10 s, barrera) SIN PROBAR: solo escrito |

Menores arreglados: desde Perfil ya no se restaura una copia sin perfil (sin prueba propia); una copia de versión anterior ya no se presenta como «más nueva» (prueba unitaria); «unas 1 semanas» (sin prueba propia).

Menores de QA SIN ARREGLAR: redondeos que no cuadran por 1 kcal entre gasto, ajuste y calorías; sin tope máximo en la fecha límite; inicial rota si el nombre empieza por un emoji; recargar en menos de 250 ms tras teclear pierde lo último; mensaje equivocado si la base falla al restaurar; «Copia guardada» sin certeza de que se guardó; al repetir, recargar a mitad devuelve a la app y hay que empezar de nuevo.

Los ocho cambios del revisor científico están aplicados. El de comportamiento (botón «Usar el plazo recomendado», que aplica el ritmo recomendado) está cubierto por la prueba de extremo a extremo principal; los siete de redacción no se han visto en pantalla.

Decisión de diseño tomada al arreglar I2: para altura, peso y peso deseado hay que mover la regla o escribir la cifra antes de continuar. Añade un toque, a cambio de que ningún cálculo parta de una cifra que el usuario no ha puesto.

### Publicación de las correcciones (03:17, hora leída)
- Antes de subir: tipos sin errores, 223 pruebas unitarias, compilación sin avisos (archivo principal de 396 kB) y 10 de 10 pruebas de extremo a extremo con el código definitivo.
- Un primer intento de commit falló por unas comillas en el mensaje y no guardó ni subió nada; el segundo, con el mensaje desde un archivo, sí (`e234211`, 23 archivos).
- GitHub compiló y publicó sin errores. La página pública sirve el mismo script que la compilación local, y abierta en el navegador de este PC muestra la bienvenida nueva sin errores de consola.

### Actualización automática: funciona a la segunda apertura, no a la primera (medido a las 03:19)
- Qué se midió: el navegador de este PC tenía instalada la versión de la Fase 0. Al abrir la dirección pública, el service worker nuevo se instaló y activó en segundo plano y su caché quedó solo con la versión nueva, pero la página abierta siguió siendo la antigua y no se recargó sola. En la apertura siguiente cargó la nueva.
- Qué no se sabe: por qué la página antigua no se recargó (la configuración pide recarga automática); si pasa igual entre versiones a partir de esta; y cómo se comporta la app instalada en iOS.
- Arreglo aplicado y publicado a las 03:31 (`src/main.tsx`): recarga explícita cuando cambia el service worker que controla la página, solo si ya había uno y una sola vez.
- Cómo se probó: en la vista previa local, con la compilación A cargada y controlada por su service worker, se generó una compilación B con un cambio temporal. Con una sola apertura, la página cargó A y, ocho segundos después y sin navegar, estaba en B; una marca dejada en la página había desaparecido, señal de que se recargó sola. El cambio temporal se deshizo y la compilación publicada es la misma que pasó las pruebas.
- Límites de esa prueba: navegador de escritorio, no un iPhone; sin control inverso (no se aisló que la recarga la provoque este código y no la propia librería); y las pruebas de extremo a extremo no lo cubren, porque corren sin service worker.
- Riesgo a vigilar: la recarga puede llegar unos segundos después de abrir, mientras se escribe. El borrador del cuestionario se guarda cada 250 ms, pero en el modo sesión de la Fase 3 no debe recargarse nunca a mitad de un entrenamiento.

## Registro de reanudaciones automáticas
- 28 de noviembre, 03:15 (hora leída). La pasada de extremo a extremo seguía en marcha (había arrancado a las 03:14); se esperó a su resultado, 10 de 10, y se publicaron las correcciones.
- 27 de noviembre, 22:28. Los dos agentes seguían trabajando; nada que integrar.
- 27 de noviembre, hacia las 22:40. Cupo de 5 horas agotado. El frontend entregó antes del corte; el agente de alimentos se paró a medias. Las reanudaciones hasta las 02:20 no pudieron ejecutarse.
- 28 de noviembre, 02:48 (hora leída). QA sigue trabajando: 40 archivos escritos en su carpeta auxiliar en los últimos cinco minutos, sin informe todavía. No se ha tocado código para no invalidar sus pruebas. Sin commit: solo documentación (`estado.md`, `licencias.md` y el apartado 16 de `referencias.md`, escrito por el revisor).
- 28 de noviembre, 02:28. Cupo restablecido. Reanudado y terminado el agente de alimentos; verificado e integrado el trabajo del frontend; conectada la restauración desde la bienvenida; publicada la Fase 1; lanzados el revisor científico y QA.
