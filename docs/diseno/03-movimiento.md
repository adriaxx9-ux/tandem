# 03 · Movimiento y sonido

Sistema de movimiento de la app: principios, tokens, catálogo de animaciones, sonidos generados por código, reglas de rendimiento y movimiento reducido. Forma parte del sistema de diseño y debe estar aplicado en `src/styles/tokens.css` antes de construir pantallas.

- Dispositivo de referencia: iPhone 17 Pro Max, iOS 26, PWA a pantalla completa (WebKit), pantalla de 120 Hz.
- Librería de animación: Motion (paquete `motion`, importación `motion/react`, licencia MIT; anotarla en `docs/licencias.md` al instalarla).
- Los colores citados ("acento lima", "acento naranja") son los que fije `01-identidad-y-flujos.md`; aquí no se define ningún color.
- Lo marcado como **[Por comprobar en el iPhone]** no se da por bueno hasta verlo en el dispositivo real; está reunido en la sección 8.

---

## 1. Principios

1. **El movimiento explica.** Cada animación responde a una de tres preguntas: de dónde viene esto, qué ha cambiado, ha funcionado lo que acabo de tocar. Porqué: lo que solo adorna cansa a la tercera vez y esta app se abre varias veces al día.
2. **Primero responde, luego anima.** Todo toque produce un cambio visible en menos de 100 ms (en `pointerdown`, no en `click`), y la acción nunca espera a que termine su animación: el dato se guarda al instante y la animación lo acompaña. Porqué: en mitad de una serie, con las manos cansadas, la sensación de "ha entrado" vale más que cualquier transición.
3. **Cada dirección significa una cosa.** Pestañas: mismo plano, fundido. Detalle: entra por la derecha. Hojas: suben desde abajo. Avisos y errores: bajan desde arriba. Celebraciones: nacen del centro. Porqué: un mapa espacial constante hace que la app parezca nativa y que volver atrás sea predecible.
4. **Muelles para lo que toca el dedo, curvas para los datos.** Lo que se arrastra o se pulsa usa muelles (heredan la velocidad del dedo y se pueden interrumpir a mitad). Anillos, barras, cifras y gráficos usan duración fija y curva. Porqué: el gesto necesita física; el dato necesita terminar a la vez que su cifra.
5. **Tres niveles de energía.** Silencioso (navegar, cargar), confirmación (marcar, sumar, completar) y celebración (entrenamiento completado, récord, hito). El nivel más alto se reserva para logros reales calculados por el motor. Porqué: si todo celebra, nada celebra.
6. **Nada depende del movimiento ni del sonido.** Toda animación tiene versión reducida y todo sonido tiene un cambio visual que dice lo mismo. Porqué: accesibilidad, modo silencio y modo de bajo consumo.

---

## 2. Tokens de movimiento

Fuente única: `src/styles/tokens.css`. CSS los usa directamente; para Motion se leen una vez al arrancar (`getComputedStyle`) y se convierten a segundos y a objetos de transición, de modo que no haya una segunda copia de los valores.

### 2.1 Duraciones

| Variable | Valor | Uso |
|---|---|---|
| `--mov-dur-toque` | `80ms` | Respuesta a la pulsación; salida de lo que se sustituye |
| `--mov-dur-rapida` | `160ms` | Fundidos, cambios de estado, salidas, toda la versión reducida |
| `--mov-dur-media` | `280ms` | Entradas de bloques, transiciones con curva |
| `--mov-dur-lenta` | `480ms` | Énfasis, cambios de valor en anillos y barras |
| `--mov-dur-datos` | `900ms` | Primer llenado de anillos y barras, cifras que cuentan, gráficos |
| `--mov-dur-ciclo` | `1200ms` | Bucles: esqueleto, puntos de "escribiendo" |
| `--mov-escalon` | `40ms` | Retardo entre elementos consecutivos (máximo 6 escalones) |

### 2.2 Curvas

| Variable | Valor | Uso |
|---|---|---|
| `--mov-curva-entrar` | `cubic-bezier(0.22, 1, 0.36, 1)` | Lo que llega: desacelera |
| `--mov-curva-salir` | `cubic-bezier(0.4, 0, 1, 1)` | Lo que se va: acelera |
| `--mov-curva-mover` | `cubic-bezier(0.65, 0, 0.35, 1)` | Lo que cambia de sitio dentro de la pantalla |
| `--mov-curva-datos` | `cubic-bezier(0.33, 1, 0.68, 1)` | Anillos, barras, cifras |

`linear` solo para la cuenta atrás del descanso y para el giro del indicador de carga.

### 2.3 Muelles (Motion: `type: "spring"`, `stiffness`, `damping`, `mass`)

| Nombre | Rigidez | Amortiguación | Masa | Rebote | Se asienta en | Uso |
|---|---|---|---|---|---|---|
| `toque` | 600 | 35 | 1 | 4 % | ≈ 260 ms | Soltar botón o tarjeta, marcas de verificación, interruptores |
| `interfaz` | 380 | 36 | 1 | inapreciable | ≈ 300 ms | Navegación, hojas, indicador de pestaña, recolocación |
| `vivo` | 260 | 18 | 1 | 12 % | ≈ 500 ms | Vaso de agua, pulsos de logro pequeño, punto final del gráfico |
| `celebracion` | 180 | 12 | 1 | 21 % | ≈ 750 ms | Título de entrenamiento completado, insignia de récord, medalla |

Variables: `--mov-muelle-<nombre>-rigidez`, `--mov-muelle-<nombre>-amortiguacion`, `--mov-muelle-<nombre>-masa` (números sin unidad). Ejemplo: `--mov-muelle-toque-rigidez: 600`.

### 2.4 Escalas, distancias y gestos

| Variable | Valor | Uso |
|---|---|---|
| `--mov-escala-boton` | `0.96` | Botón pulsado |
| `--mov-escala-tarjeta` | `0.98` | Tarjeta o fila pulsada |
| `--mov-dist-corta` | `8px` | Desplazamiento de entrada de elementos pequeños |
| `--mov-dist-media` | `24px` | Desplazamiento de entrada de bloques y paneles |
| `--mov-gesto-umbral` | `0.35` | Fracción del recorrido a partir de la cual el gesto se completa al soltar |
| `--mov-gesto-velocidad` | `500` | px/s a partir de los cuales el gesto se completa aunque no llegue al umbral |
| `--mov-gesto-resistencia` | `0.15` | Elasticidad al arrastrar más allá del límite (`dragElastic`) |

No se añaden valores nuevos sin pasar por este documento. Si una animación parece necesitar otro número, casi siempre es que está usando el token equivocado.

---

## 3. Catálogo de animaciones

Formato de cada ficha: qué la dispara, qué se mueve, tiempo y curva o muelle, versión reducida y sonido. "Reducida" se aplica con `prefers-reduced-motion` o con el ajuste de la app (sección 7). Si no se indica sonido, no lo tiene.

### 3.1 Arranque de la app
- **Dispara:** abrir la app desde el icono (arranque en frío). Al volver desde segundo plano no hay animación.
- **Se mueve:** el primer fotograma es fondo negro con el símbolo centrado, idéntico a la imagen de arranque de iOS para que no haya salto. Cuando los datos están listos, el símbolo se va (escala `1 → 0.92`, opacidad `1 → 0`) y entran los bloques de Hoy (opacidad `0 → 1`, `translateY` `--mov-dist-media → 0`) y la barra inferior (solo opacidad).
- **Tiempo:** símbolo `--mov-dur-rapida` con `--mov-curva-salir`; bloques `--mov-dur-media` con `--mov-curva-entrar`, escalonados `--mov-escalon` (máximo 6). Los anillos empiezan a llenarse 120 ms después de aparecer su bloque (3.6). Sin tiempo mínimo artificial: si todo está listo en menos de 100 ms, el símbolo no se anima, solo fundido.
- **Reducida:** fundido de `--mov-dur-rapida`, todo a la vez, anillos ya llenos.
- **Sonido:** ninguno (iOS no lo permite antes del primer toque).

### 3.2 Cambio de pestaña
- **Dispara:** toque en un icono de la barra inferior.
- **Se mueve:** icono pulsado a escala `0.90` en `pointerdown`; el indicador de pestaña activa se desliza de un icono a otro (elemento compartido con `layoutId`); el color del icono cambia. El contenido saliente se funde a 0 y el entrante aparece con opacidad `0 → 1` y `translateY` `--mov-dist-corta → 0`. Sin deslizamiento lateral: lo lateral se reserva para la jerarquía.
- **Tiempo:** icono `--mov-dur-toque` y vuelta con muelle `toque`; indicador con muelle `interfaz`; contenido saliente `--mov-dur-toque`, entrante `--mov-dur-rapida` con `--mov-curva-entrar` (total 240 ms). Cada pestaña conserva su posición de scroll. Tocar la pestaña activa sube al principio.
- **Reducida:** fundido cruzado de `--mov-dur-rapida`; el indicador cambia de sitio sin deslizarse.

### 3.3 Entrar y salir de un detalle
- **Dispara:** toque en una tarjeta o fila que abre un nivel más profundo; botón atrás o gesto desde el borde izquierdo para volver.
- **Se mueve:** el detalle entra con `translateX` `100 % → 0`; la pantalla anterior se desplaza `0 → -25 %` y baja a opacidad `0.6`. Al salir, lo inverso. La barra inferior no se mueve.
- **Tiempo:** muelle `interfaz`. Con gesto: la pantalla sigue al dedo 1:1; al soltar se completa si supera `--mov-gesto-umbral` del ancho o `--mov-gesto-velocidad`, y el muelle arranca con la velocidad del dedo. Se puede interrumpir agarrándola a mitad.
- **Reducida:** fundido cruzado de `--mov-dur-rapida`, sin desplazamiento ni paralaje.
- **Nota:** **[Por comprobar en el iPhone]** si iOS aplica su propio gesto de volver en la PWA instalada. Si lo aplica, no se construye gesto propio y la animación de salida se omite cuando la vuelta la inicia el sistema.

### 3.4 Hoja inferior con arrastre
- **Dispara:** acciones que piden una decisión corta (cambiar una comida, registrar peso, ajustar una carga).
- **Se mueve:** la hoja sube con `translateY` `100 % → 0`; el velo de fondo pasa de opacidad `0 → 1`; la pantalla de detrás se encoge a escala `0.96`. Velo y escala van ligados al progreso del arrastre, no a un temporizador.
- **Tiempo:** muelle `interfaz` para abrir, cerrar y volver. Arrastre 1:1 desde el asa y la cabecera, y desde el contenido cuando su scroll está arriba del todo. Hacia arriba, resistencia `--mov-gesto-resistencia`. Al soltar se cierra si baja más de `--mov-gesto-umbral` de su altura o supera `--mov-gesto-velocidad` hacia abajo. Tocar el velo cierra. Altura máxima `90dvh`.
- **Reducida:** aparece y desaparece con fundido de `--mov-dur-rapida`; el arrastre sigue funcionando (es manipulación directa) y al soltar se resuelve con fundido.

### 3.5 Pulsación de botón y de tarjeta
- **Dispara:** `pointerdown` sobre un elemento pulsable.
- **Se mueve:** botón a `--mov-escala-boton`; tarjeta o fila a `--mov-escala-tarjeta` más una capa clara superpuesta a opacidad `0.06`. Al soltar vuelve a `1`.
- **Tiempo:** bajada `--mov-dur-toque` con `--mov-curva-entrar`; vuelta con muelle `toque`. La acción se ejecuta al soltar, sin esperar. Si el dedo se desplaza más de 10 px (era un scroll), la pulsación se cancela en `--mov-dur-rapida`. Un botón desactivado no se anima.
- **Reducida:** sin escala; solo la capa superpuesta, `--mov-dur-toque`.
- **Sonido:** ninguno propio; el sonido pertenece a la acción (3.10 a 3.12), no al botón.

### 3.6 Anillo de progreso que se llena
- **Dispara:** primera vez que el anillo es visible en la pantalla, y cada cambio de su valor.
- **Se mueve:** el trazo del arco (`pathLength` de Motion, es decir `stroke-dashoffset`) desde el valor anterior hasta el nuevo; la primera vez, desde 0. Al llegar al 100 %: un pulso (escala `1 → 1.06 → 1`) y una capa de brillo con opacidad `0 → 0.6 → 0`.
- **Tiempo:** primer llenado `--mov-dur-datos` con `--mov-curva-datos`, 120 ms después de aparecer su contenedor; cambio de valor `--mov-dur-lenta`; pulso con muelle `vivo`; brillo `--mov-dur-lenta`. La cifra central cuenta con la misma duración y curva (3.8).
- **Reducida:** el anillo aparece en su valor final con fundido de `--mov-dur-rapida`; sin pulso.

### 3.7 Barra de macros que se llena
- **Dispara:** igual que el anillo.
- **Se mueve:** el relleno, de ancho completo, se desplaza con `translateX` dentro de un contenedor redondeado con recorte (`-100 % → -(100 - valor) %`). Nunca se anima `width`.
- **Tiempo:** primer llenado `--mov-dur-datos` con `--mov-curva-datos`, las tres barras escalonadas 80 ms; cambio de valor `--mov-dur-lenta`. Si se pasa del objetivo, el cambio de color es un fundido de `--mov-dur-rapida`, sin sacudida ni aviso: pasarse no es un error.
- **Reducida:** valor final con fundido de `--mov-dur-rapida`.

### 3.8 Cifra que cuenta hasta su valor
- **Dispara:** aparición o cambio de una cifra protagonista (calorías, proteína, peso, volumen de la sesión). No se usa en listas ni tablas.
- **Se mueve:** el texto de la cifra, del valor anterior al nuevo (la primera vez, desde 0), con cifras tabulares (`font-variant-numeric: tabular-nums`) para que no baile el ancho.
- **Tiempo:** `--mov-dur-datos` la primera vez, `--mov-dur-lenta` en cambios, `--mov-curva-datos`. Respeta los decimales del formato y el último fotograma es exactamente el valor del motor, sin redondeos propios. Cambios de menos de 3 unidades: fundido de `--mov-dur-rapida`, sin conteo. Máximo 4 cifras contando a la vez. Para lectores de pantalla, el valor final está en la etiqueta desde el principio.
- **Reducida:** valor final directo con fundido de `--mov-dur-rapida`.

### 3.9 Gráfico de línea que se dibuja
- **Dispara:** primera vez que es visible; cambio de periodo (semana, mes, año).
- **Se mueve:** la línea se dibuja de izquierda a derecha (`pathLength` `0 → 1`); el área bajo la línea aparece con opacidad; el último punto crece de escala `0 → 1` y su etiqueta se funde. Ejes y rejilla están desde el principio, sin animar.
- **Tiempo:** línea `--mov-dur-datos` con `--mov-curva-mover`; área `--mov-dur-lenta` con 400 ms de retardo; punto final con muelle `vivo` al acabar la línea. Cambio de periodo: la línea vieja se funde en `--mov-dur-rapida` y la nueva se dibuja en `--mov-dur-lenta`. Al explorar con el dedo, el cursor lo sigue 1:1 sin suavizado y el valor cambia sin animación.
- **Reducida:** gráfico completo con fundido de `--mov-dur-rapida`.

### 3.10 Marcar una comida como hecha
- **Dispara:** toque en la marca de la tarjeta de comida.
- **Se mueve:** la casilla baja a escala `0.90` al pulsar; al soltar, su relleno en acento naranja crece de escala `0 → 1` y el trazo de la marca se dibuja (`pathLength` `0 → 1`); el contenido de la tarjeta baja a opacidad `0.6`; el anillo de calorías y las barras de macros avanzan (3.6, 3.7).
- **Tiempo:** relleno con muelle `toque`; trazo `--mov-dur-rapida` con 80 ms de retardo; tarjeta `--mov-dur-media`; anillo y barras `--mov-dur-lenta`. Desmarcar: lo inverso en `--mov-dur-rapida`, sin sonido. Si el guardado falla, se revierte y se muestra error (3.20).
- **Reducida:** cambio de estado con fundido de `--mov-dur-rapida`; anillo y barras saltan al valor.
- **Sonido:** `confirmacion`, al soltar.

### 3.11 Sumar un vaso de agua
- **Dispara:** toque en el botón de sumar vaso.
- **Se mueve:** el relleno del vaso sube con `translateY` `100 % → 0` dentro de su recorte; el contador cambia con relevo vertical (el número viejo sube `--mov-dist-corta` y se funde, el nuevo entra desde abajo). Al alcanzar el objetivo del día, los vasos hacen una ola (escala `1 → 1.08 → 1`, escalonados `--mov-escalon`).
- **Tiempo:** relleno con muelle `vivo` (su rebote hace de chapoteo); número saliente `--mov-dur-toque`, entrante `--mov-dur-rapida`; ola con muelle `vivo`. Toques seguidos: cada toque cuenta al instante y las animaciones no hacen cola; la anterior salta a su estado final.
- **Reducida:** el vaso cambia de estado con fundido de `--mov-dur-rapida`; el número cambia sin relevo; sin ola.
- **Sonido:** `agua` en cada vaso (mínimo 80 ms entre dos); al alcanzar el objetivo, además `confirmacion` 120 ms después.

### 3.12 Completar una serie
- **Dispara:** toque en el botón "Hecha" de la serie, en modo sesión.
- **Se mueve:** el botón responde como en 3.5; la marca de la serie se dibuja como en 3.10 pero en acento lima; la fila recibe un destello (capa lima superpuesta, opacidad `0 → 0.25 → 0`); el punto de la serie siguiente se activa (escala `1 → 1.3 → 1`); 160 ms después aparece el temporizador de descanso (3.13).
- **Tiempo:** marca con muelle `toque` y trazo de `--mov-dur-rapida`; destello `--mov-dur-media`; punto con muelle `vivo`.
- **Reducida:** cambio de estado con fundido de `--mov-dur-rapida`; sin destello ni pulso.
- **Sonido:** `serie`. Si la serie es récord personal, suena `record` en su lugar (3.16), nunca los dos.

### 3.13 Temporizador de descanso
- **Dispara:** completar una serie que no sea la última del entrenamiento.
- **Aparición:** el panel entra con opacidad `0 → 1` y `translateY` `--mov-dist-media → 0`, muelle `interfaz`.
- **Cuenta atrás:** el anillo se vacía de forma continua con una sola transición `linear` cuya duración es el tiempo restante; los segundos cambian sin animación, con cifras tabulares. El tiempo se calcula siempre contra la hora de fin, no contando ticks; al volver de segundo plano se recalcula y se resincroniza el anillo. Los botones de sumar o restar 15 s llevan el anillo a su nueva proporción en `--mov-dur-media` con `--mov-curva-mover` y la cuenta sigue.
- **Últimos 3 segundos:** en cada segundo (3, 2, 1) la cifra da un pulso: escala `1 → 1.12` en `--mov-dur-toque` y vuelta con muelle `toque`. **Sonido:** `cuenta` en cada uno.
- **Final:** la cifra se sustituye por la llamada a la acción (escala `0.8 → 1`, muelle `vivo`) y el anillo da un pulso (escala `1 → 1.08 → 1`, muelle `vivo`). A los 800 ms el panel se retira (opacidad a 0 y `translateY` `0 → --mov-dist-media`, `--mov-dur-rapida`, `--mov-curva-salir`) y queda la serie siguiente. **Sonido:** `fin-descanso`.
- **Saltar el descanso:** el panel se retira en `--mov-dur-rapida`, sin sonido, y se cancelan los sonidos programados.
- **Reducida:** el anillo sigue vaciándose (es información, lenta y lineal); sin pulsos; aparición, final y retirada con fundido de `--mov-dur-rapida`. Los sonidos se mantienen.

### 3.14 Cambio de ejercicio en modo sesión
- **Dispara:** terminar el descanso de la última serie de un ejercicio, botón "Siguiente" o deslizamiento lateral sobre la tarjeta del ejercicio.
- **Se mueve:** la tarjeta actual sale con `translateX` `0 → -100 %` y la siguiente entra `100 % → 0` (al retroceder, al revés); la barra de progreso de la sesión avanza (3.7); el contador "3 de 7" cambia con relevo vertical (como en 3.11).
- **Tiempo:** muelle `interfaz`; con el dedo, la tarjeta lo sigue 1:1 y se resuelve con los umbrales de gesto. La demostración del ejercicio nuevo entra con fundido de `--mov-dur-rapida` cuando la transición ha terminado, no durante.
- **Reducida:** fundido cruzado de `--mov-dur-rapida`.

### 3.15 Entrenamiento completado
- **Dispara:** toque en "Terminar entrenamiento". Es una celebración: solo aquí, nunca al terminar un ejercicio suelto.
- **Secuencia (1600 ms; un toque en cualquier momento salta al estado final):**
  - 0 ms: el contenido de la sesión se funde a 0 en `--mov-dur-rapida`.
  - 120 ms: un anillo lima grande se dibuja entero (`pathLength` `0 → 1`, `--mov-dur-lenta`, `--mov-curva-entrar`) y dentro se dibuja la marca (`--mov-dur-rapida`, a los 400 ms).
  - 400 ms: 24 partículas salen del centro del anillo en ángulos repartidos, hasta 120 a 220 px, con escala `1 → 0` y opacidad `1 → 0`, `--mov-dur-datos`, `--mov-curva-entrar`.
  - 520 ms: el título entra con escala `0.9 → 1` y opacidad, muelle `celebracion`.
  - 700 ms: las cifras del resumen (duración, volumen, series) entran escalonadas 80 ms (`translateY` `--mov-dist-media → 0`, `--mov-dur-media`) y cuentan (3.8).
  - 1600 ms: aparece el botón para continuar, con fundido de `--mov-dur-rapida`.
- **Reducida:** pantalla de resumen con fundido de `--mov-dur-media`, anillo ya completo, sin partículas, cifras en su valor final.
- **Sonido:** `entreno-completado`, a los 120 ms.

### 3.16 Récord personal
- **Dispara:** completar una serie que supera la mejor marca registrada de ese ejercicio, según el motor.
- **Se mueve:** en la sesión, sin interrumpir el descanso: una insignia junto a la serie crece de escala `0 → 1`, la cruza un brillo diagonal (`translateX` `-100 % → 100 %`) y salen 12 partículas pequeñas. En el resumen final, cada fila de récord repite solo el brillo.
- **Tiempo:** insignia con muelle `celebracion`; brillo `--mov-dur-lenta` con `--mov-curva-mover`; partículas `--mov-dur-datos`. Una sola celebración por ejercicio y sesión: si se vuelve a batir, la insignia se actualiza sin partículas.
- **Reducida:** la insignia aparece con fundido de `--mov-dur-rapida`; sin brillo ni partículas.
- **Sonido:** `record` (sustituye a `serie`).

### 3.17 Racha e hito
- **Racha, dispara:** la primera acción del día que la hace avanzar. **Se mueve:** el número cambia con relevo vertical en `--mov-dur-media` y el icono da un pulso (escala `1 → 1.2 → 1`, muelle `vivo`). Sin sonido propio: ya suena el de la acción. Si la racha se pierde, el número cambia con un fundido de `--mov-dur-rapida` y nada más: sin reproches.
- **Hito, dispara:** el motor detecta un hito (7, 30 o 100 días de racha, primeros 10 entrenamientos, objetivo de peso alcanzado u otros que se definan). **Se mueve:** una tarjeta centrada con velo; la medalla entra con escala `0.6 → 1` y giro `-8° → 0`, muelle `celebracion`; 18 partículas; el texto se funde en `--mov-dur-media` con 200 ms de retardo. Se cierra con un toque. **Sonido:** `record`.
- **Límite:** como máximo una celebración a pantalla completa por apertura de la app; las demás quedan como tarjetas en Progreso.
- **Reducida:** tarjeta y medalla con fundido de `--mov-dur-rapida`; sin giro ni partículas.

### 3.18 Mensaje de un experto y "escribiendo"
- **Mensaje propio, dispara:** enviar. **Se mueve:** la burbuja entra desde el campo de texto con `translateY` `--mov-dist-media → 0`, escala `0.96 → 1` y opacidad, con origen abajo a la derecha, muelle `toque`.
- **"Escribiendo", dispara:** 300 ms después de enviar, si aún no hay respuesta. **Se mueve:** avatar del experto y burbuja con tres puntos entran con opacidad y `translateY` `--mov-dist-corta → 0` en `--mov-dur-rapida`. Cada punto oscila en opacidad `0.3 → 1 → 0.3` y `translateY` `0 → -3px → 0`, en bucle de `--mov-dur-ciclo`, con 160 ms de desfase entre puntos (animación CSS).
- **Respuesta, dispara:** llega el primer fragmento de texto. **Se mueve:** el indicador se funde en `--mov-dur-toque` y la burbuja del experto entra con opacidad y `translateY` `--mov-dist-corta → 0`, origen abajo a la izquierda, muelle `interfaz`. El texto que va llegando se añade sin animar letra a letra. Si la respuesta trae una tarjeta de propuesta, entra 120 ms después (`translateY` `--mov-dist-media → 0`, `--mov-dur-media`, `--mov-curva-entrar`). La lista baja sola solo si el usuario ya estaba al final.
- **Respuestas preparadas (sin conexión):** mismo tratamiento, con el indicador visible 400 ms fijos para que no aparezcan de golpe.
- **Reducida:** los puntos solo cambian de opacidad; las burbujas entran con fundido de `--mov-dur-rapida`.

### 3.19 Estado de carga y esqueletos
- **Dispara:** una espera real. Los datos son locales, así que casi nunca hará falta: por debajo de 200 ms no se muestra nada; a partir de 200 ms aparece el esqueleto, y una vez mostrado dura al menos 300 ms para que no parpadee.
- **Se mueve:** bloques con la forma y el tamaño exactos del contenido final, que laten en opacidad `0.5 → 1 → 0.5`. El contenido los sustituye con fundido cruzado, sin salto de maquetación.
- **Tiempo:** latido de `--mov-dur-ciclo`, `ease-in-out`, en bucle (animación CSS); sustitución `--mov-dur-rapida`.
- **Indicador giratorio:** solo para esperas de red (IA, escáner). Anillo de 20 px, una vuelta cada 800 ms, `linear`. Dentro de un botón, el texto se funde al indicador en `--mov-dur-toque` y el botón conserva su ancho.
- **Reducida:** esqueleto fijo a opacidad `0.7`; el indicador giratorio se mantiene.

### 3.20 Error
- **Campo no válido, dispara:** intentar continuar con un dato fuera de rango. **Se mueve:** el campo se sacude en horizontal (`translateX` `0 → -6 → 5 → -3 → 2 → 0` px) en `--mov-dur-media`; su borde cambia de color en `--mov-dur-rapida`; el mensaje aparece debajo con opacidad y `translateY` `-4px → 0` en `--mov-dur-rapida`.
- **Acción fallida, dispara:** no se pudo guardar, la IA no responde, falló el escáner. **Se mueve:** un aviso baja desde arriba (`translateY` `-100 % → 0`, muelle `interfaz`), permanece 4 s y se va en `--mov-dur-rapida` con `--mov-curva-salir`; se puede retirar deslizándolo hacia arriba. Lo que se había animado de forma optimista vuelve a su estado anterior en `--mov-dur-rapida`.
- **Reducida:** sin sacudida; cambio de color y mensaje con fundido; el aviso aparece con fundido.
- **Sonido:** `error`, como mucho una vez cada 2 s.

### 3.21 Cambio de la pantalla Hoy según la hora
- **Dispara:** abrir la app, volver a ella desde segundo plano o entrar en la pestaña Hoy cuando ha cambiado la franja del día, el día o el progreso. Nunca mientras el usuario está mirando o tocando la pantalla.
- **Se mueve:** el saludo y la tarjeta de "lo siguiente": la saliente sube `--mov-dist-corta` y se funde; la entrante llega con opacidad y `translateY` `--mov-dist-media → 0`. Los bloques que cambian de orden se recolocan con animación de maquetación de Motion (`layout`), máximo 4 a la vez. El tinte de ambiente de la cabecera cambia por fundido cruzado entre dos capas (no se anima el degradado).
- **Tiempo:** saliente `--mov-dur-rapida`; entrante `--mov-dur-media` con `--mov-curva-entrar`; recolocación con muelle `interfaz`; tinte `--mov-dur-lenta`. Día nuevo: los anillos se llenan desde 0 como en el arranque.
- **Reducida:** fundido cruzado de `--mov-dur-rapida`; los bloques cambian de sitio sin animación.

### 3.22 Patrones menores

| Patrón | Movimiento | Tiempo | Reducida |
|---|---|---|---|
| Interruptor | El mando se desplaza con `translateX`; el fondo cambia de color | Muelle `toque`; color `--mov-dur-rapida` | Solo color |
| Control segmentado | El fondo de la opción activa se desliza (`layoutId`) | Muelle `interfaz` | Sin deslizamiento |
| Lista que aparece | Filas con opacidad y `translateY` `--mov-dist-corta → 0`, escalonadas `--mov-escalon`, solo las 6 primeras | `--mov-dur-media`, `--mov-curva-entrar` | Fundido, todas a la vez |
| Aviso de confirmación | Baja desde arriba como el de error; dura 2,5 s | Muelle `interfaz`; salida `--mov-dur-rapida` | Fundido |
| Sumar o restar peso o repeticiones | La cifra cambia con relevo vertical en el sentido del cambio | Sale `--mov-dur-toque`, entra `--mov-dur-rapida` | Cambio directo |
| Desplegar un bloque | El contenido se funde; el resto se recoloca con `layout` | Muelle `interfaz` | Sin animación |

---

## 4. Sonidos con Web Audio

### 4.1 Carácter y montaje
- Una familia: tonos puros y cortos, todos sobre la misma escala pentatónica de do mayor (do, re, mi, sol, la), para que suenen emparentados y no desentonen si se solapan o si hay música de fondo. Lo que confirma sube; el error baja.
- Un único `AudioContext` para toda la app (`latencyHint: "interactive"`), creado en el primer toque. Cadena: cada nota es un `OscillatorNode` con su `GainNode`, hacia una ganancia maestra de `0.8`, hacia `destination`.
- Envolvente de cada nota, sobre su `GainNode`: empieza en `0.0001`; `linearRampToValueAtTime(pico, inicio + ataque)`; se mantiene el tiempo indicado; `exponentialRampToValueAtTime(0.0001, fin)`; el oscilador se detiene 20 ms después. Ningún ataque por debajo de 5 ms (produce chasquidos).
- Sin archivos de audio: nada que descargar ni licenciar.

### 4.2 Recetas

Envolvente en milisegundos: ataque / mantenimiento / caída. "Pico" es la ganancia máxima de la nota (antes de la maestra).

| Sonido | Cuándo suena | Osciladores y frecuencias | Envolvente | Pico | Total |
|---|---|---|---|---|---|
| `confirmacion` | Marcar comida, guardar un registro, aceptar una propuesta, objetivo de agua | Seno 783,99 Hz (sol5) + seno 1567,98 Hz (sol6) | 5 / 0 / 120 (la octava: 5 / 0 / 60) | 0,10 (la octava 0,03) | 125 ms |
| `agua` | Cada vaso | Seno con barrido exponencial de 440 a 880 Hz en 90 ms | 5 / 0 / 140 | 0,12 | 145 ms |
| `serie` | Serie completada | Triangular, dos notas: 659,25 Hz (mi5) a los 0 ms y 880,00 Hz (la5) a los 70 ms | Cada una 5 / 0 / 110 | 0,14 | 185 ms |
| `cuenta` | Segundos 3, 2 y 1 del descanso | Seno 880,00 Hz (la5), la misma nota las tres veces | 5 / 40 / 45 | 0,16 | 90 ms cada una |
| `fin-descanso` | Descanso terminado | Triangular 1318,51 Hz (mi6) + seno 659,25 Hz (mi5) | 5 / 180 / 215 | 0,20 (el seno 0,08) | 400 ms |
| `entreno-completado` | Entrenamiento completado | Triangular, arpegio 523,25 (do5), 659,25 (mi5), 783,99 (sol5) y 1046,50 Hz (do6), una nota cada 90 ms | Las tres primeras 8 / 0 / 260; la última 8 / 0 / 600 | 0,16 | 880 ms |
| `record` | Récord personal, hito | Seno 783,99 (sol5), 1046,50 (do6) y 1318,51 Hz (mi6), una cada 60 ms; a los 180 ms, dos senos a 1567,98 y 1573,98 Hz (batido de 6 Hz que da brillo) | Notas 5 / 0 / 120; pareja final 8 / 0 / 500 | 0,12 (cada seno final 0,07) | 690 ms |
| `error` | Error de campo al enviar, acción fallida | Triangular 392,00 Hz (sol4) a los 0 ms y 329,63 Hz (mi4) a los 90 ms, por un filtro paso bajo (`BiquadFilterNode`, 1200 Hz, Q 0,7) | Cada una 8 / 0 / 110 | 0,12 | 210 ms |

`cuenta` y `fin-descanso` forman una frase: tres notas iguales y una quinta más aguda y larga. `serie` es una cuarta ascendente; `error`, una tercera menor descendente y grave. Los picos son el punto de partida y se ajustan una sola vez en el dispositivo (sección 8).

### 4.3 Reglas de reproducción
- El sonido arranca en el mismo instante que su animación, dentro del propio manejador del toque.
- Un sonido a la vez por acción. Si coinciden, gana el de más rango y el otro no suena: `record` > `entreno-completado` > `fin-descanso` > `cuenta` > `serie` > `confirmacion` > `agua` > `error`.
- Descanso: al empezar (dentro del toque de "Hecha") se programan `cuenta` y `fin-descanso` sobre el reloj del audio (`currentTime` más el tiempo que falte), no con temporizadores de JavaScript, y se guardan las referencias para cancelarlos o reprogramarlos si se salta el descanso o se cambian los segundos.
- Un interruptor "Sonidos" en Perfil > Ajustes, activado por defecto (propuesta; decide el propietario). Al activarlo suena `confirmacion` como muestra. Sin control de volumen propio: manda el del iPhone.
- Ningún sonido en navegación, pulsaciones sueltas, carga ni llegada de mensajes.

### 4.4 Normas de iOS que afectan
- **El audio solo arranca tras un toque.** El `AudioContext` nace suspendido y solo se activa con `resume()` dentro de un gesto del usuario. Se desbloquea en el primer `touchend` o `click` de cada apertura con un escuchador global, que se mantiene vivo. En WebKit, `touchstart` y `pointerdown` no cuentan como gesto válido para esto. **[Por comprobar en el iPhone]**
- **Sonidos sin toque directo** (3-2-1 y fin del descanso): están permitidos porque el contexto ya está activo desde el toque anterior.
- **Interrupciones.** Al pasar a segundo plano, bloquear la pantalla, recibir una llamada o usar Siri, iOS suspende el contexto (estado `interrupted`, propio de WebKit) y su reloj se para. Al volver (`visibilitychange` y `statechange`) se llama a `resume()`; si iOS lo rechaza, se reanuda en el siguiente toque. Los sonidos programados se cancelan y se recalculan con la hora real. **[Por comprobar en el iPhone]**
- **Con la app en segundo plano o la pantalla bloqueada no suena nada.** Una PWA no puede avisar del fin del descanso si no está en pantalla. Lo mitiga la pantalla siempre encendida del modo sesión (tarea de `pwa-ios`). Si al volver el descanso ya terminó, se muestra terminado, sin sonido.
- **Modo silencio.** Web Audio se trata en iOS como sonido de ambiente: con el iPhone en silencio no se oye. Es el comportamiento deseado para una app discreta y se explica junto al interruptor: "Con el iPhone en silencio, la app no suena". **[Por comprobar en el iPhone]**
- **Música de fondo.** Se fija `navigator.audioSession.type = "ambient"` cuando exista, para que los sonidos se mezclen con la música del usuario sin pausarla ni atenuarla y sigan respetando el modo silencio. **[Por comprobar en el iPhone]** que la API existe en la PWA instalada y que la música no se corta. Si el propietario quisiera que el descanso sonase también en silencio, el tipo `"playback"` lo consigue pero interrumpe la música: no se recomienda.
- **Auriculares Bluetooth.** Añaden de 150 a 250 ms de retraso y pueden recortar el primer sonido tras un rato de silencio. No se compensa. **[Por comprobar en el iPhone]**
- No se mantiene un sonido mudo en bucle para "tener despierto" el audio: gasta batería y puede interferir con la música.

---

## 5. Rendimiento en Safari de iOS

### 5.1 Reglas
1. **Solo `transform` y `opacity`.** Excepciones admitidas, todas de repintado pequeño y acotado: trazo de SVG (`stroke-dashoffset`) en anillos, marcas y línea del gráfico; texto de las cifras que cuentan; fundidos de color. Máximo 3 trazos animándose a la vez.
2. **Los bucles y lo continuo van en CSS** (esqueleto, puntos de "escribiendo", indicador giratorio, cuenta atrás del anillo): los resuelve el compositor aunque el hilo principal esté ocupado. Con Motion, preferir animar la propiedad `transform` completa o `opacity`, que puede acelerar por hardware.
3. **Nada depende de la frecuencia de fotogramas.** Todo se calcula por tiempo. Safari puede limitar `requestAnimationFrame` a 60 Hz aunque la pantalla sea de 120, y a 30 en modo de bajo consumo. **[Por comprobar en el iPhone]**
4. **Las cifras que cuentan escriben en el DOM directamente** (valor de movimiento de Motion sobre `textContent`), sin renderizar React en cada fotograma.
5. **Presupuesto por pantalla:** como máximo 12 elementos animándose a la vez; partículas, 36 como tope, en nodos con solo `transform` y `opacity`, eliminados al terminar.
6. **`will-change` solo mientras dura la animación** y nunca en más de 6 elementos; cada capa cuesta memoria y Safari recarga la página si se queda sin ella.
7. **Lo pesado, después de la transición:** imágenes, demostraciones de ejercicios y gráficos se montan cuando la transición de entrada ha terminado.
8. **Pulsación sin retardo:** `touch-action: manipulation`, `-webkit-tap-highlight-color: transparent`, respuesta en `pointerdown`.
9. **Alturas con `dvh` y zonas seguras con `env(safe-area-inset-*)`**; nunca `100vh`. Las hojas usan `overscroll-behavior: contain`.
10. **Motion ligero:** `LazyMotion` con el paquete de funciones `domMax` (arrastre y maquetación) y componentes `m`.
11. **Animaciones de maquetación (`layout`, `layoutId`) con cuentagotas:** indicador de pestaña, control segmentado, recolocación en Hoy. Nunca en listas largas.
12. **Medir en el iPhone.** No hay Mac para el inspector de Safari, así que la página de muestra lleva un contador de fotogramas por segundo que se puede mostrar u ocultar.

### 5.2 Qué evitar
- Animar `width`, `height`, `top`, `left`, `margin`, `padding`, `border-radius`, `box-shadow`, `filter` o `backdrop-filter`. Para una sombra o un brillo que cambia: una capa aparte que solo varía de opacidad.
- `backdrop-filter` en capas que se mueven o sobre contenido que se anima; si la barra inferior lo usa, es estático.
- Degradados animados; se sustituyen por dos capas con fundido cruzado.
- Animaciones ligadas al scroll con escuchadores de JavaScript; cabeceras que se encogen fotograma a fotograma.
- Temporizadores (`setInterval`) para dibujar; solo para la lógica del segundo, y siempre contra la hora real.
- Mezclar dos motores sobre el mismo elemento (transición CSS y Motion a la vez sobre `transform`).
- Animaciones en bucle fuera de pantalla: todo bucle se detiene cuando su elemento no es visible o la app pasa a segundo plano.
- Retardos de adorno antes de responder a un toque, y secuencias que bloqueen la interacción (toda celebración se salta con un toque).

---

## 6. Movimiento reducido

### 6.1 Cuándo se aplica
Si el iPhone tiene activado Reducir movimiento (`prefers-reduced-motion: reduce`) o si el ajuste propio de la app lo fuerza.

### 6.2 Ajuste propio
En Perfil > Ajustes > "Movimiento", con tres opciones:

| Opción | Efecto |
|---|---|
| Automático (por defecto) | Sigue al ajuste del iPhone |
| Reducido | Fuerza la versión reducida aunque el iPhone no la pida |
| Completo | Fuerza el movimiento completo aunque el iPhone pida reducirlo |

Se guarda con el resto de ajustes, en el dispositivo. Se aplica con un atributo en la raíz (`data-movimiento="auto | reducido | completo"`) que redefine los tokens en CSS, y con `MotionConfig` (`reducedMotion`: `"user"`, `"always"` o `"never"`) para Motion. "Sonidos" es un interruptor aparte: reducir el movimiento no quita el sonido.

### 6.3 Reglas de la versión reducida

| Se quita | Se mantiene |
|---|---|
| Desplazamientos, escalas, giros y paralaje | Fundidos de opacidad de `--mov-dur-rapida` como máximo |
| Rebotes: todo muelle pasa a fundido | Cambios de color |
| Partículas, brillos, destellos, pulsos, ola, sacudida | Arrastre que sigue al dedo 1:1 (lo mueve el usuario) |
| Cifras que cuentan, llenados progresivos, línea que se dibuja | Vaciado lineal del anillo del descanso |
| Escalonados (todo aparece a la vez) | Indicador giratorio de 20 px |
| Bucles: latido del esqueleto, salto de los puntos | Sonidos, si están activados |

En CSS, con movimiento reducido: `--mov-dur-media`, `--mov-dur-lenta` y `--mov-dur-datos` pasan a valer `160ms` (`--mov-dur-toque` se queda en `80ms`), `--mov-escalon` pasa a `0ms`, y las distancias y escalas de la sección 2.4 pasan a `0px` y `1`. Así, un componente que use solo tokens queda reducido sin código propio. Ninguna información se pierde: cada estado final es idéntico al de la versión completa.

---

## 7. Las 8 animaciones de la página de muestra

Lo primero que verá el propietario en su iPhone. Cada una con un botón para repetirla. Arriba, tres controles: "Activar sonido" (que además sirve de primer toque), "Movimiento reducido" y el contador de fotogramas.

1. **Pulsación de botón y de tarjeta** (3.5): un botón principal lima, uno naranja y una tarjeta. Enseña la respuesta al toque y el muelle `toque`.
2. **Cambio de pestaña y entrada a un detalle** (3.2, 3.3): barra inferior de muestra con el indicador deslizante y una tarjeta que abre un detalle con vuelta por gesto. Enseña el mapa espacial y el muelle `interfaz`.
3. **Hoja inferior con arrastre** (3.4): se abre, se arrastra, se suelta a medias y se cierra. Enseña que los gestos siguen al dedo y se interrumpen.
4. **Anillo que se llena con cifra que cuenta, y barras de macros** (3.6, 3.7, 3.8): un anillo lima, uno naranja y tres barras. Enseña el ritmo de los datos.
5. **Marcar una comida y sumar un vaso de agua** (3.10, 3.11): con `confirmacion` y `agua`. Enseña el nivel "confirmación" y el muelle `vivo`.
6. **Completar una serie y descanso de 8 segundos** (3.12, 3.13): con `serie`, `cuenta` y `fin-descanso`. Enseña la frase sonora completa del descanso.
7. **Entrenamiento completado, con variante de récord personal** (3.15, 3.16): con `entreno-completado` y `record`. Enseña el techo de energía de la app.
8. **Mensaje de un experto con "escribiendo"** (3.18): enviar una pregunta de ejemplo y recibir respuesta simulada. Enseña el tono del chat.

Debajo, una fila con los ocho sonidos para oírlos sueltos.

---

## 8. Por comprobar en el iPhone

1. **Modo silencio:** que con el iPhone en silencio los sonidos no se oigan, y con sonido activado sí, a volumen medio.
2. **Música de fondo:** que `navigator.audioSession` exista en la PWA instalada y que con `"ambient"` la música del usuario siga sonando sin cortes ni bajadas.
3. **Desbloqueo del audio:** que el primer `touchend` o `click` active el contexto, y qué ocurre tras volver de segundo plano, de una llamada o de un bloqueo (¿se reanuda solo o pide otro toque?).
4. **Descanso largo:** que `cuenta` y `fin-descanso`, programados sobre el reloj del audio, suenen puntuales en descansos de 3 minutos con la pantalla encendida.
5. **Niveles:** que los picos de la tabla se oigan en un gimnasio a volumen medio y no molesten en casa en silencio; que `error` (330 a 392 Hz) se oiga por el altavoz del iPhone.
6. **Auriculares Bluetooth:** retraso y posible recorte del primer sonido.
7. **Frecuencia de fotogramas:** si la PWA anima a 120 Hz o a 60, tanto en animaciones CSS como en las de Motion, y cómo queda todo en modo de bajo consumo.
8. **Gesto de volver del sistema:** si existe en la PWA instalada y si choca con la transición de detalle (3.3).
9. **Trazos de SVG:** fluidez con tres anillos llenándose a la vez en la pantalla Hoy.
10. **Hoja inferior:** convivencia del arrastre con el scroll interno, con el rebote elástico de iOS y con el teclado abierto.
11. **Arranque:** que no haya salto entre la imagen de arranque de iOS y el primer fotograma de la app.
