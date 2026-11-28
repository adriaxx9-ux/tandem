# Base de ejercicios incluida en la app

Documento del desarrollador de datos. Explica de dónde sale cada dato de la base de ejercicios, qué es dato copiado y qué es traducción o clasificación nuestra, cómo se regenera y qué límites tiene.

Estado: primera versión, 28 de noviembre de 2026 (preparación de la Fase 3). **Pendiente de revisión científica** (niveles, patrones, instrucciones de riesgo; ver "Casos dudosos") y de anotar la fuente en `docs/licencias.md` (lo hace el director de proyecto; este encargo no toca ese archivo). **Sin imágenes**: su licencia no es clara (ver "Imágenes").

## Resumen

- 198 ejercicios en `src/datos/ejercicios/ejercicios.json` (219 103 bytes; tope fijado: 300 000), elegidos entre los 876 de free-exercise-db.
- Cubren los 17 grupos musculares de la fuente y todo el material habitual: peso corporal (56 ejercicios), mancuernas (33), polea (25), máquina (22), barra (20), bandas elásticas (17), kettlebell (8), además de multipower, barra Z, fitball, rueda abdominal, rodillo de espuma y comba. 41 se pueden hacer sin ningún material.
- 161 de fuerza, 17 estiramientos, 12 de movilidad, 5 de cardio y 3 saltos. 157 de nivel principiante, 38 intermedio, 3 avanzado (nivel de la fuente).
- Fichas: dominio público (Unlicense). **Imágenes: no incluidas**, porque el propio autor original dice que se copiaron de internet y que no tiene sus derechos.
- Las instrucciones son traducción fiel al español de España de las de la fuente, en pasos cortos, sin consejos añadidos.

## Fuente y licencia

### Qué se ha usado

Copia local del repositorio público free-exercise-db (<https://github.com/yuhonas/free-exercise-db>), en `datos-crudos/free-exercise-db/` (fuera del repositorio; descargada con permiso del propietario). Versión: commit `f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5`, del 27 de septiembre de 2026. Se lee `dist/exercises.json` (876 fichas). Las imágenes de `exercises/<id>/` solo se miden; no se copian.

### Licencia de las fichas: Unlicense (dominio público)

`LICENSE.md` de la copia descargada (texto exacto, primeras frases):

> This is free and unencumbered software released into the public domain.
>
> Anyone is free to copy, modify, publish, use, compile, sell, or distribute this software, either in source code form or as a compiled binary, for any purpose, commercial or non-commercial, and by any means.
>
> In jurisdictions that recognize copyright laws, the author or authors of this software dedicate any and all copyright interest in the software to the public domain.

Termina remitiendo a <https://unlicense.org>. El `README.md` lo presenta como "Open Public Domain Exercise Dataset" con la insignia "License: Unlicense". No exige atribución; se propone citarla igualmente en `docs/licencias.md` y en los créditos de la app.

El README también dice de dónde vienen los datos: agradece a Ollie Jennings "for the original dataset at exercises.json" (<https://github.com/wrkout/exercises.json>), del que free-exercise-db es una reestructuración. Ese repositorio también declara Unlicense en su `LICENSE.md`.

### Licencia de las imágenes: no es clara, no se incluyen

El `LICENSE.md` no distingue entre fichas e imágenes, pero una dedicación al dominio público solo vale para lo que su autor tiene derecho a liberar. Lo que dicen las propias fuentes (consultado el 28 de noviembre de 2026 con una herramienta automática de lectura de páginas):

- `CONTRIBUTING.md` del repositorio original wrkout/exercises.json, apartado "Exercise Images" (texto exacto, con sus erratas): "Currently all exercises have two images, these have been scrapped off the internet, therefore l do not own the copy right for these images and would advise against using them in comercial projects."
- En la incidencia 305 de ese repositorio, el mismo autor dijo en noviembre de 2025 que las imágenes las había creado él con programas 3D. Contradice lo anterior y nada en las páginas lo aclara.
- En la incidencia 13 de free-exercise-db ("images has copyright?"), varios usuarios sospechan que proceden de otras webs de ejercicios; el responsable (agosto de 2026) habla de cambiarlas por imágenes provisionales "si se retiran", sin decidir nada.
- La propia copia descargada lo confirma de forma indirecta: el README dice que hay imágenes duplicadas y no indica autor ni licencia de ninguna.

**Conclusión:** las imágenes no tienen una licencia claramente libre. Por la regla 4 de `CLAUDE.md`, **no se incluyen**, ni ahora ni en la propuesta de abajo. La base sale sin imágenes y guarda solo la ruta de origen de cada una (`origen.imagenes`) para poder localizarlas si algún día se aclara su licencia.

### Duda sobre los textos (para el director de proyecto)

Ninguna página consultada dice de dónde salen los textos de las instrucciones. Un usuario de la incidencia 13 comparó "a few random exercises" con otra web conocida y no encontró copia, pero fue una comprobación informal. El estilo (frases como "This will be your starting position") es el de las grandes webs de culturismo, de donde se sospecha que salieron las imágenes. **No hay prueba de que los textos estén copiados, pero tampoco de que sean originales.** Se han incluido porque la licencia declarada los cubre y el encargo los pide, y la traducción es una reescritura condensada en pasos cortos. Si el director de proyecto prefiere más prudencia, la alternativa es redactar instrucciones propias revisadas por el revisor científico; la estructura de `herramientas/ejercicios/instrucciones/` lo permite sin tocar nada más.

Lo que **no** se ha comprobado:

- No se ha abierto ninguna página con un navegador; las citas de páginas web salen de una herramienta automática. Las del `LICENSE.md` y el `README.md` son de la copia local y son literales.
- No se ha leído el texto legal completo de la Unlicense en unlicense.org.
- No se ha hecho ninguna comparación sistemática de los textos con otras webs.

## Qué es dato de la fuente y qué es nuestro

| Campo | De dónde |
|---|---|
| `musculosPrincipales`, `musculosSecundarios` | **Fuente**, traducidos con una tabla fija 1 a 1 (ver abajo). Solo se quita de los secundarios un músculo que la fuente repite como principal |
| `nivel` | **Fuente**: beginner → principiante, intermediate → intermedio, expert → avanzado |
| `instrucciones` | **Traducción nuestra** de las de la fuente (criterios abajo) |
| `origen.id`, `origen.nombre`, `origen.material`, `origen.categoria`, `origen.imagenes` | **Fuente**, sin cambios: identificador, nombre en inglés, material y categoría tal cual, y rutas de las imágenes (no incluidas) |
| `id`, `nombre` | Nuestros: identificador estable y nombre de gimnasio español |
| `material` | **Clasificación nuestra**, leyendo el material de la fuente y lo que piden sus instrucciones. La fuente da un solo material, a veces "other" o ninguno; nosotros damos la lista completa (por ejemplo, `barra, banco, rack` para el press de banca). El primero es el principal |
| `tipo` | De la categoría de la fuente (strength, powerlifting, strongman y olympic weightlifting → fuerza; plyometrics → pliometria; cardio → cardio; stretching → estiramiento), salvo 14 excepciones nuestras anotadas en `seleccion.txt` (ejercicios dinámicos que pasan a `movilidad`, el superman a `fuerza`, la sentadilla con salto a `pliometria`) |
| `patron` | **Clasificación nuestra** (la fuente no la tiene) |
| `familia`, `alternativas` | **Clasificación nuestra** (ver abajo) |

### Tabla de músculos

abdominals → abdominales; abductors → abductores; adductors → aductores; biceps → bíceps; calves → gemelos; chest → pectoral; forearms → antebrazos; glutes → glúteos; hamstrings → isquiotibiales; lats → dorsales; lower back → zona lumbar; middle back → espalda media; neck → cuello; quadriceps → cuádriceps; shoulders → hombros; traps → trapecios; triceps → tríceps. Es la lista cerrada `MUSCULOS` de `src/datos/ejercicios/tipos.ts`. "Gemelos" engloba lo que la fuente llama "calves" (gemelos y sóleo).

### Materiales

Lista cerrada `MATERIALES` en `tipos.ts`: peso corporal, mancuernas, barra, barra Z, discos, kettlebell, máquina, multipower, polea, bandas elásticas, fitball, rodillo de espuma, rueda abdominal, comba, banco, banco inclinable, banco Scott, banco de lumbares, soporte o jaula, barra de dominadas, paralelas o silla romana, cajón o escalón, palo y correa (cinturón o cuerda). "Peso corporal" no exige nada y, si aparece, va el primero. La función `sePuedeHacerCon(ejercicio, materialDisponible)` responde si un ejercicio se puede hacer con el material que tiene el usuario; servirá para la prueba de nivel y el modo "sin material".

### Patrones

Clasificación nuestra, para que el motor pueda equilibrar un plan: empuje horizontal (14), empuje vertical (11), tracción horizontal (11), tracción vertical (10), dominante de rodilla (19), dominante de cadera (14), núcleo (18), acarreo (1), aislamiento (66), cardio (5) y movilidad (29, todos los estiramientos y ejercicios de movilidad). Los fondos se han puesto como empuje vertical y las aperturas como aislamiento; ver "Casos dudosos".

### Familias y alternativas

Cada ejercicio pertenece a una familia de ejercicios equivalentes (press de pecho, remo, sentadilla, bisagra de cadera, curl de bíceps…). Las alternativas se calculan en el guion, no a mano: son otros ejercicios de la misma familia que **usan otro material principal o son de menor nivel**. Se eligen hasta 5, primero uno por cada material distinto empezando por el peso corporal, y de menor a mayor nivel. Así, el press de banca con barra lleva a las flexiones, el jalón a las dominadas y la sentadilla con barra a la sentadilla sin peso.

17 ejercicios no tienen alternativa: 11 estiramientos o ejercicios de movilidad y 6 de fuerza sin equivalente en la base (dominada escapular, paseo del granjero, extensión de cuádriceps, flexión lateral con mancuerna y los dos isométricos de cuello). La prueba lo comprueba con esa lista exacta.

## Criterios de selección

1. Útiles para una persona que entrena fuerza en un gimnasio normal o en casa: los ejercicios básicos de cada grupo muscular con cada material habitual.
2. Fuera lo exótico y lo que exige material raro: halterofilia (cargadas, arrancadas, envión), strongman (piedras, trineo, neumático, yugo), cadenas, bandas de powerlifting, balón medicinal, máquinas poco comunes y ejercicios de cuello con disco o arnés.
3. Fuera lo redundante: de cada variante casi idéntica (agarres, ángulos, versiones a una mano) se queda la más habitual.
4. Fuera los ejercicios cuya ficha **no trae instrucciones** en la fuente: el swing a una mano con kettlebell y la plancha lateral (las dos fichas están vacías).
5. Movilidad y estiramientos: los básicos de cada zona, incluidos cuatro de rodillo de espuma.
6. Un ejercicio de la fuente no se usa dos veces.

## Criterios de traducción

- **Fiel**: se traduce lo que dice la fuente, también los "Tip" (Consejo), "Note" (Nota) y "Caution" (Precaución). No se añade ningún consejo de técnica ni de seguridad. Si algo parece incorrecto o arriesgado, se traduce igual y se apunta en "Casos dudosos".
- **Pasos cortos**: los párrafos largos de la fuente se parten en varios pasos y se condensa la redacción, sin cambiar el sentido. Tope de 320 caracteres por paso.
- **Sistema métrico**: las medidas se pasan a centímetros o metros redondeando a una cifra cómoda y con "unos" cuando la fuente es aproximada (36 pulgadas → unos 90 cm; 2 pies → unos 60 cm; 41 pulgadas → 104 cm; 50-100 pies → 15 a 30 m).
- **Se omite**, porque no son instrucciones o remiten a algo que no existe: las referencias a apartados de un libro que no están en la fuente ("the foot positioning section", "the beginning of the chapter"); las estimaciones de calorías quemadas de la cinta y la comba (no las puede dar la IA ni un texto fijo: las cifras las calcula el motor); el texto publicitario de la cinta ("offer convenience, cardiovascular benefits"); y la mención de poder introducir edad y peso en las máquinas de cardio.
- **Una corrección evidente**: en la rotación externa en polea la fuente dice "band" en un paso copiado de la versión con banda; se ha traducido "polea". Anotado en `seleccion.txt`.
- La traducción completa, junto al texto original, está en `herramientas/ejercicios/revision.tsv` para que el revisor la compare.

## Cobertura

Por grupo muscular principal (un ejercicio con dos músculos principales cuenta en los dos) y material principal:

| Grupo | Ejercicios | De fuerza | Material principal |
|---|---|---|---|
| Pectoral | 20 | 19 | barra 2, mancuernas 5, multipower 1, máquina 2, polea 2, bandas 2, kettlebell 1, peso corporal 4, palo 1 |
| Hombros | 22 | 20 | barra 2, mancuernas 6, máquina 2, bandas 4, kettlebell 1, peso corporal 3, polea 4 |
| Tríceps | 15 | 14 | barra 1, barra Z 1, peso corporal 4, mancuernas 3, bandas 1, kettlebell 1, polea 3, máquina 1 |
| Bíceps | 12 | 11 | barra 1, barra Z 2, mancuernas 4, polea 2, máquina 1, bandas 1, peso corporal 1 (estiramiento) |
| Antebrazos | 8 | 6 | barra 2, mancuernas 3, polea 1, peso corporal 2 |
| Dorsales | 7 | 7 | peso corporal 2, bandas 1, polea 4 |
| Espalda media | 11 | 10 | barra 2, mancuernas 3, polea 2, máquina 1, peso corporal 2, kettlebell 1 |
| Trapecios | 6 | 6 | barra 1, mancuernas 1, polea 1, peso corporal 1, bandas 1, kettlebell 1 |
| Zona lumbar | 5 | 3 | barra 1, banco de lumbares 1, peso corporal 3 |
| Abdominales | 16 | 16 | peso corporal 8, rueda abdominal 1, fitball 1, polea 3, máquina 1, paralelas 1, mancuernas 1 |
| Glúteos | 10 | 8 | barra 1, peso corporal 6, bandas 1, polea 2 |
| Cuádriceps (incluye cardio) | 28 | 18 | barra 3, multipower 1, mancuernas 5, kettlebell 2, bandas 1, peso corporal 6, máquina 7, rodillo 1, comba 1, polea 1 |
| Isquiotibiales | 17 | 11 | barra 3, mancuernas 1, kettlebell 1, bandas 2, máquina 2, fitball 1, peso corporal 5, cajón 1, rodillo 1 |
| Aductores | 4 | 2 | máquina 1, bandas 1, peso corporal 2 |
| Abductores | 4 | 2 | máquina 1, bandas 1, peso corporal 1, rodillo 1 |
| Gemelos | 9 | 6 | máquina 3, barra 1, mancuernas 1, bandas 1, peso corporal 2, rodillo 1 |
| Cuello | 4 | 2 | peso corporal 4 |

Todos los grupos tienen al menos tres materiales principales distintos y algún ejercicio con el peso corporal, **salvo el cuello**, que solo tiene ejercicios sin material (los de la fuente con disco o arnés se dejaron fuera por prudencia). En bíceps, antebrazos, gemelos, aductores y abductores el ejercicio con peso corporal es un estiramiento o de movilidad: la fuente no tiene curl, elevación de talones ni trabajo de aductores sin material.

## Casos dudosos para el revisor científico

Hay 45 ejercicios marcados con "DUDOSO" en la columna `nota` de `herramientas/ejercicios/seleccion.txt` (y en `revision.tsv`), cada uno con su motivo. Agrupados:

| Grupo | Ejercicios | Duda |
|---|---|---|
| Rodillas y puntas de los pies | Sentadilla con barra, multipower, mancuernas, hack; zancadas con barra, con mancuernas y hacia atrás; extensión de cuádriceps | La fuente insiste en que la rodilla no pase de la punta del pie y limita la extensión de cuádriceps a 90 grados. Es una indicación hoy discutida; se ha traducido tal cual |
| Arquear la zona lumbar | Dominadas, dominadas supinas, jalones; buenos días ("keep your back arched") | Se pide arquear la zona lumbar o la espalda; conviene matizar |
| Riesgo de lesión | Flexiones en pino (caída, golpe en la cabeza), remo al mentón con barra y con banda (hombro), fondos en banco (hombro), peso muerto y buenos días (zona lumbar con carga), rueda abdominal (zona lumbar), pullover (mancuerna con discos sueltos), curl nórdico (isquiotibiales), sentadilla con salto (impacto), estiramiento de cuello tirando con las manos | Proponer si se marcan como "de más riesgo" en la app o se reservan para niveles altos |
| Niveles de la fuente | Dominadas y dominadas supinas como principiante; press de hombro con mancuernas intermedio frente al militar con barra principiante; fondos para tríceps principiante frente a los de pecho intermedio; sentadilla frontal avanzado; elevación de piernas colgado avanzado; face pull, elíptica, elevación de talones con mancuernas como intermedio | Los niveles se han copiado sin cambiar; varios parecen incoherentes entre sí |
| Respiración contradictoria | Hiperextensiones (inspirar al bajar y al subir), sentadilla con banda (espirar al bajar y al subir), giro ruso (espirar dos veces), peso muerto con piernas rígidas con mancuernas (al revés que con barra) | Erratas probables de la fuente, traducidas tal cual |
| Músculos de la fuente | Aducción con banda (el texto describe una abducción); aducción en polea (la fuente le pone cuádriceps como principal y dice "abducir") | Se han copiado los músculos de la fuente; habría que corregirlos o quitar los ejercicios |
| Otras indicaciones | Elevaciones laterales "como si vertieras agua" (rotación interna, discutida); press militar con kettlebells que acaba con las pesas detrás de la cabeza; paseo del granjero "lo más rápido posible"; leñador "hasta el fallo"; flexiones con las manos a unos 90 cm | Indicaciones poco habituales o discutibles |
| Clasificación nuestra | Patrón de los fondos (empuje vertical), del remo alto en máquina (tracción horizontal) y de los escaladores (núcleo); aperturas inclinadas como aislamiento (la fuente dice compuesto) | Clasificación nuestra, sin fuente |

## Huecos de la fuente

Ejercicios habituales que la fuente no tiene o cuya ficha está vacía:

- **Fichas vacías**: swing con kettlebell (solo existe a una mano y sin instrucciones) y plancha lateral.
- **No existen**: burpees, saltos de tijera (jumping jacks), sentadilla búlgara con barra, hip thrust a una pierna, elevación de talones sin material, curl de bíceps con banda sola, remo con banda, jalón con banda, flexiones pica (para hombro sin material), bird dog (cuadrupedia con brazo y pierna contrarios), puente lateral de Copenhague, peso muerto con barra hexagonal (existe "Trap Bar Deadlift" con material "other"; no se ha incluido), y apenas hay trabajo de cuello o de aductores con material.
- **Cardio**: no hay andar al aire libre, nadar ni bicicleta de exterior; "Trail Running/Walking" existe pero se ha dejado fuera.

Si la Fase 3 los necesita, habrá que redactarlos nosotros (con revisión científica) y marcarlos con origen propio.

## Imágenes: medición y propuesta

**Recordatorio: las imágenes de free-exercise-db no se pueden usar** (licencia no clara, ver arriba). Lo que sigue mide su peso para dimensionar la solución y propone cómo incluir imágenes **de otra procedencia** sin engordar la app.

### Medición (imágenes de la selección, tal cual están en la fuente)

- 394 archivos JPEG (dos por ejercicio, posición inicial y final; uno de los ejercicios no tiene ninguna).
- **24 149 213 bytes en total (unos 24 MB)**. Mediana de 62 KB por imagen; mínimo 21 KB, máximo 228 KB.
- Tamaño en píxeles: casi todas de 850 × 567; unas pocas más grandes (hasta 2000 × 1333).

Meter esos 24 MB en la app (precarga del service worker) haría la instalación lenta y ocuparía mucho en el iPhone sin necesidad.

### Propuesta (para decidir el director de proyecto)

1. **Procedencia**: dibujos propios (siluetas sencillas en SVG, coherentes con el sistema de diseño, dibujadas por el equipo creativo) o un banco de imágenes con licencia claramente libre (CC0 o CC BY) que se verifique antes. Las siluetas SVG pesan de 2 a 6 KB cada una y se ven nítidas a cualquier tamaño; para 198 ejercicios serían menos de 2,5 MB en total, y probablemente bastaría con una imagen por ejercicio en los estiramientos.
2. **Formato y tamaño** si son fotos o ilustraciones de mapa de bits: WebP a 480 px de ancho (el doble de lo que ocupa en pantalla de un iPhone a media anchura), calidad 70-75. Una imagen así suele quedar entre 12 y 25 KB; las 394 rondarían 5-10 MB. Esta cifra es una **estimación**: no se ha podido convertir ninguna imagen (no se instalan herramientas en este encargo).
3. **Fuera del paquete inicial**: las imágenes no se precargan al instalar. Se sirven desde el propio GitHub Pages (`public/ejercicios/<id>-0.webp`) y se piden solo al abrir la ficha de un ejercicio.
4. **Guardado para uso sin conexión**: regla de Workbox con estrategia "primero caché" (CacheFirst) para esa carpeta, caché propia con tope de entradas, y, al generar el plan semanal, descarga en segundo plano de las imágenes de los ejercicios del plan, para que el modo sesión funcione sin red. Opcional en Perfil: "Descargar todas las demostraciones" (unos MB, con aviso del tamaño).
5. **Sin imagen**: la ficha siempre funciona sin ella (texto y músculos), y muestra un marcador neutro si la imagen no está.

## Cómo regenerar la base

Hace falta Node.js (sin instalar nada más) y la copia de free-exercise-db en `datos-crudos/free-exercise-db/`.

```
node herramientas/ejercicios/generar.mjs
```

Escribe `src/datos/ejercicios/ejercicios.json` y `herramientas/ejercicios/revision.tsv`. Con los mismos datos de partida el resultado es idéntico byte a byte (no incluye fechas). `node herramientas/ejercicios/generar.mjs --comprobar` no escribe nada y falla si lo que hay en disco no coincide. El guion también imprime los recuentos por músculo, material, nivel y tipo, y el peso de las imágenes de la selección.

Archivos de trabajo, todos de texto y legibles:

- `herramientas/ejercicios/seleccion.txt`: qué ejercicios entran, con su nombre, patrón, familia, material, tipo y notas. El formato se explica al principio del archivo.
- `herramientas/ejercicios/instrucciones/*.txt`: las traducciones, una línea por paso, bajo `@ <id de la fuente>`.
- `herramientas/ejercicios/revision.tsv`: tabla de revisión generada (texto original y traducción lado a lado). Se abre con una hoja de cálculo.

El guion se detiene y explica el problema si falta una traducción, sobra una, un ejercicio no está en la fuente o no trae instrucciones, hay un valor fuera de las listas, un identificador repetido o el archivo supera los 300 KB.

Los identificadores (`id`) no se cambian una vez publicados: los planes y registros guardados los usarán.

## Pruebas

En `src/datos/ejercicios/`, con Vitest (`npx vitest run src/datos/ejercicios`):

- `ejercicios.test.ts` (29 pruebas): el archivo entero cumple el esquema; el esquema rechaza campos desconocidos y valores fuera de lista; entre 150 y 250 ejercicios; menos de 300 KB; cita fuente y licencia; sin identificadores, ejercicios de la fuente ni nombres repetidos; ningún ejercicio sin instrucciones; pasos completos y cortos; sin restos en inglés ni unidades imperiales; músculos y nivel comparados a mano con la fuente en seis ejercicios; ningún principal repetido como secundario; rutas de imagen coherentes; alternativas que existen, no apuntan a sí mismas, son de la misma familia y tienen otro material o menor nivel; lista exacta de ejercicios de fuerza sin alternativa; cada grupo muscular con al menos tres materiales (excepción justificada: cuello) y con peso corporal; grandes grupos con fuerza sin material; todos los grupos con ejercicios de principiante; material habitual con al menos 8 ejercicios cada uno; todos los materiales de la lista usados; mínimos de movilidad, estiramientos y cardio; todos los patrones principales; coherencia entre tipo y patrón; y una red por nombre (si se llama "con mancuernas", lleva mancuernas).
- `base.test.ts` (22 pruebas): carga y reutilización del catálogo; rechazo de datos inválidos, repetidos, alternativas inexistentes o a sí mismo; consulta por identificador y alternativas resueltas; búsqueda sin mayúsculas, tildes ni ñ, por el nombre inglés entre paréntesis, varias palabras, comienzo de palabra, singular y plural, orden de resultados, sin coincidencias en mitad de palabra, límite; filtros por músculo (con o sin secundarios), material, material disponible, nivel exacto y máximo, patrón, tipo y combinados.
