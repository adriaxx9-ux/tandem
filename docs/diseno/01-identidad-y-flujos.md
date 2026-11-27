# 01 · Identidad y flujos

Documento del director de arte y UX. Es el primero del sistema de diseño: de aquí parten el diseñador de interfaz (tokens y componentes), el diseñador de movimiento y el redactor. Fija intención y reglas; no fija valores hexadecimales ni medidas finales de componentes.

Marco de trabajo: iPhone 17 Pro Max, 440 × 956 pt, PWA a pantalla completa en vertical. Zonas seguras siempre con `env(safe-area-inset-*)` (orientativo: unos 62 pt arriba y 34 pt abajo). Margen lateral de contenido: 20 pt.

---

## 1. Concepto e identidad

### 1.1 Idea central

Dos expertos, un solo día. El entrenador y el nutricionista trabajan coordinados y la app convierte su plan en una única respuesta cada vez que se abre: qué toca ahora y cómo va el día. Todo lo demás (planes, gráficos, chat) está un nivel por debajo de esa respuesta.

### 1.2 Nombre de trabajo

| Propuesta | Qué transmite | A favor | En contra |
|---|---|---|---|
| **Tándem** (recomendada) | Dos que empujan en la misma dirección | Nombra lo que hace distinta a la app (dos expertos coordinados) y da el icono hecho: dos mitades que forman un anillo. 6 letras, cabe bajo el icono | Existe una app de idiomas con ese nombre; no es del sector |
| Brío | Energía, empuje | Muy corto, queda bien en grande | No cuenta nada del producto; marca genérica |
| Tesón | Constancia | Encaja con rachas y progreso | Suena a esfuerzo y sufrimiento; choca con "sin reproches" |

Recomendación: **Tándem**. Comprobación hecha solo de memoria contra marcas conocidas de fitness, no contra un registro de marcas; al ser de uso personal no hay riesgo, pero habría que verificarlo si algún día se publicara.

Logotipo: la palabra TÁNDEM en mayúsculas, con tilde, en la tipografía de cifras y títulos (ver 3.2), peso negrita. Siempre en color de texto principal, nunca en lima ni naranja: los acentos pertenecen a los dominios, no a la marca.

### 1.3 Carácter visual

- **Instrumento de rendimiento, no revista.** Negro puro, cifras enormes, poco texto. Se parece más al marcador de una pista que a un blog de recetas.
- **Dos energías.** Lima eléctrico (entrenamiento) y naranja cálido (nutrición) sobre negro. Nunca compiten: cada bloque es de un dominio o es neutro.
- **Geometría redonda y gruesa.** Arcos con extremos redondeados, botones en cápsula, tarjetas con radio grande. Sale del anillo del icono y se repite en todo.
- **Dos familias de glifos.** Entrenamiento se dibuja con ángulos y rectas; nutrición, con curvas. Es la segunda señal además del color.
- **Profundidad sin adornos.** Capas (fondo, tarjeta, hoja), un halo tenue detrás de la cifra principal y datos que se mueven. Nada de sombras decorativas, degradados de relleno ni fotos de archivo.

Qué delata a una web y queda prohibido: enlaces subrayados, barras de desplazamiento visibles, estados "hover", texto de interfaz seleccionable, rebote de toda la página al arrastrar, cabeceras que ocupan un tercio de la pantalla, formularios largos en una sola página, diálogos de confirmación del navegador.

---

## 2. Principios de diseño

Cuando haya duda entre dos soluciones, gana la que cumpla el principio de número más bajo.

| # | Principio | Porqué | Decisión que resuelve |
|---|---|---|---|
| 1 | **Una cifra manda** | Con el móvil a un metro solo se lee una cosa | Si en una pantalla todo parece importante, se elige una cifra héroe y el resto baja dos tamaños. En Dieta manda "kcal que quedan", no los cuatro macros a la vez |
| 2 | **El color dice de quién es** | Reconocer el dominio sin leer ahorra tiempo todos los días | ¿De qué color es este botón? Lima si es de entrenamiento, naranja si es de nutrición, blanco si no es de ninguno. Nunca "el que quede mejor" |
| 3 | **El pulgar decide** | Se usa con una mano y a veces con la otra ocupada | La acción principal va en la mitad inferior; arriba solo se lee. Si un botón importante cae arriba, se rehace la pantalla |
| 4 | **Un toque para lo de cada día** | Lo que se hace a diario y cuesta más de un toque se deja de hacer | Marcar comida, sumar agua y dar una serie por hecha no piden confirmación: se hacen y se ofrece "Deshacer" durante 5 s |
| 5 | **El plan se dobla, no se rompe** | La culpa hace abandonar; el encargo pide adaptarse sin reproches | Pasarse de calorías o saltarse una sesión nunca se pinta en rojo ni rompe nada a la vista: aparece el siguiente paso ("¿reajusto la cena?") |
| 6 | **Vivo con motivo** | El movimiento que no explica algo cansa a la semana | ¿Se anima esto? Solo si muestra un cambio de estado, un origen o un logro real. Las celebraciones se reservan a sesión completada, récord, día completo e hito |
| 7 | **Honesta con las cifras** | La regla central del proyecto es que las cifras las calcula el código | Lo calculado por el motor se muestra tal cual; lo estimado por la IA (foto del plato) lleva siempre la etiqueta "Aproximado" y otro tratamiento visual. Nunca se mezclan sin distinguir |

---

## 3. Dirección de color y tipografía

### 3.1 Papeles del color

| Papel | Intención | Dónde aparece |
|---|---|---|
| Fondo | Negro puro en modo oscuro | Fondo de todas las pantallas raíz y del modo sesión |
| Superficie 1 | Gris casi negro, neutro (sin tinte de color) | Tarjetas |
| Superficie 2 | Un paso más claro | Hojas inferiores, elementos sobre tarjetas, campos |
| Texto principal | Blanco roto, no blanco puro | Cifras, títulos, texto |
| Texto secundario | Gris medio | Etiquetas, unidades, apoyo |
| Texto terciario | Gris oscuro legible | Marcas de eje, texto desactivado |
| Acento entrenamiento | Lima eléctrico | Todo lo del entrenador y del entrenamiento |
| Acento nutrición | Naranja cálido | Todo lo del nutricionista y de la comida |
| Dato de cuerpo | Azul hielo, menos saturado que los acentos | Solo agua y recuperación (sueño, energía, sensaciones). Nunca en botones |
| Peligro | Rojo frío, bien separado del naranja | Solo errores, borrado de datos y avisos de seguridad |

Lo compartido entre dominios (peso, medidas, fotos, constancia global) usa texto principal: es neutro.

### 3.2 Reglas de color que el diseñador de interfaz debe cumplir

- **C1.** Cuatro variantes por acento: *relleno* (botones, arcos), *trazo/texto* (acento usado como texto o línea fina sobre el fondo), *tenue* (fondo teñido del 10-16 % para pistas de progreso y estados seleccionados) y *sobre acento* (texto encima del relleno). En oscuro, relleno y trazo pueden coincidir; en claro no.
- **C2.** El texto sobre lima o naranja es siempre negro. Texto blanco sobre acento, prohibido.
- **C3.** El acento es escaso: como referencia, menos del 10 % de la superficie de una pantalla. Aparece solo en cuatro sitios: la acción principal, el relleno de un dato de progreso, el estado activo o seleccionado y un logro.
- **C4.** Las cifras son de color texto principal. Una cifra solo toma el acento cuando es un logro (récord, objetivo cumplido).
- **C5.** Un componente lleva un solo acento. Excepciones cerradas: el icono, el anillo del día y el sello "Acordado entre los dos".
- **C6.** En pantallas neutras (Progreso, Perfil, cuestionario general) la acción principal es un botón blanco con texto negro.
- **C7.** No existe verde de éxito ni ámbar de aviso: chocarían con lima y naranja. El éxito se expresa con el acento del dominio más un icono de visto; el aviso, con superficie neutra, icono y texto.
- **C8.** El rojo no se usa para "te has pasado" ni para "no has cumplido" (principio 5).
- **C9.** Lima y naranja deben diferenciarse también en luminosidad (lima claramente más claro) para que se distingan con daltonismo rojo-verde. Además nunca son la única señal: van con glifo, etiqueta o posición.
- **C10.** Contraste comprobado con números en los dos modos: texto 4,5:1, texto grande y gráficos 3:1. En modo sesión, texto y cifras a 7:1 como mínimo.
- **C11.** Elevación en oscuro por claridad de superficie y un filete de 1 px de baja opacidad, no por sombras (sobre negro no se ven). En claro se admiten sombras suaves.
- **C12.** Halo: degradado radial muy tenue (opacidad máxima del 10-12 %) detrás de la cifra héroe, del color del dominio de la acción principal. Es el único degradado permitido.
- **C13.** Modo claro equivalente: fondo casi blanco, tarjetas blancas, mismos papeles. Los acentos se usan como relleno con texto negro; como texto o trazo fino exigen la variante oscurecida del mismo tono que cumpla C10. El halo se elimina o baja a la mitad.
- **C14.** Tema por defecto: Oscuro, con opciones Claro y Automático en Perfil. Porqué: la identidad elegida es la oscura; el automático la cambiaría a mediodía sin que nadie lo pida.

### 3.3 Tipografía

Dos familias como máximo:

- **Cifras y títulos:** una grotesca condensada o semicondensada, con carácter deportivo, licencia OFL, incluida en la app, con cifras tabulares. Condensada porque permite cifras más altas en 440 pt de ancho. Candidatas a evaluar: Barlow Condensed, Archivo (eje de anchura), Saira Condensed. La elección es del diseñador de interfaz.
- **Texto:** la del sistema (San Francisco). Porqué: es la que hace que se sienta nativa y no pesa.

Reglas:

- **T1.** Cifras tabulares siempre; 1 y 7, y 6, 8 y 9 deben distinguirse a un metro. Cero sin barra.
- **T2.** Tres niveles de cifra y ninguno más: *héroe* (una por pantalla, 64-96 pt; temporizador de descanso 96-128 pt), *bloque* (34-44 pt), *fila* (20-22 pt).
- **T3.** La unidad acompaña a la cifra a un 40-50 % de su tamaño, en texto secundario, separada por un espacio fino: `82,4 kg`.
- **T4.** La etiqueta que explica una cifra va encima o debajo, en mayúsculas pequeñas con algo de espaciado, máximo dos palabras (`PROTEÍNA`, `QUEDAN HOY`). Las mayúsculas se reservan a etiquetas; ninguna frase va en mayúsculas.
- **T5.** Texto: cuerpo de 17 pt, secundario de 15 pt, mínimo absoluto de 13 pt. Títulos de pantalla en la familia de cifras.
- **T6.** Escritura de cifras (afecta también al redactor): coma decimal (`82,4`), sin separador en cuatro cifras (`2150 kcal`), espacio fino a partir de cinco (`12 400 pasos`), espacio antes de unidad y de `%`.
- **T7.** Una cifra nunca se trunca ni se parte en dos líneas. Si no cabe, se reduce el texto de alrededor, no la cifra.
- **T8.** Lo aproximado (principio 7) se marca con el signo `≈` delante de la cifra y la etiqueta "Aproximado"; no con otro color.

Legibilidad a un metro: en esta pantalla 1 pt mide unos 0,17 mm. Para leer con comodidad a un metro la cifra necesita unos 8 mm de alto, es decir, un cuerpo de 64 pt o más. De ahí sale el mínimo del modo sesión.

---

## 4. Icono de la app

**Concepto:** un anillo partido en dos mitades que no se tocan, lima y naranja, con un punto en el centro. Dos expertos alrededor de ti. Es el mismo anillo que preside la pantalla Hoy.

Especificación para dibujarlo (lienzo de 1024 × 1024, sin transparencia ni esquinas redondeadas: iOS aplica su máscara):

| Elemento | Forma | Color |
|---|---|---|
| Fondo | Cuadrado completo | Negro puro |
| Mitad superior derecha | Arco de circunferencia, centro (512, 512), radio 300, trazo de 112, extremos redondeados. De (380,5, 242,4) a (781,6, 643,5) en sentido horario | Lima (relleno) |
| Mitad inferior izquierda | Mismo arco girado 180°. De (643,5, 781,6) a (242,4, 380,5) en sentido horario | Naranja (relleno) |
| Punto central | Círculo, centro (512, 512), radio 56 | Texto principal (blanco roto) |

Trazados equivalentes: `M 380.5 242.4 A 300 300 0 0 1 781.6 643.5` y `M 643.5 781.6 A 300 300 0 0 1 242.4 380.5`, con `stroke-width="112"`, `stroke-linecap="round"` y `fill="none"`.

Notas:

- Cada arco abarca 142°. Los dos huecos quedan en diagonal (arriba a la izquierda y abajo a la derecha) y miden unos 16° visibles. La diagonal da sensación de giro; huecos en vertical parecerían un símbolo de pausa.
- A 60 px el trazo mide unos 6,5 px y el punto otros 6,5 px: se lee. No se añade texto ni ningún otro elemento.
- Todo el dibujo cabe en el 70 % central del lienzo, así que sirve también como icono "maskable" del manifiesto.
- Versión de un solo color (pantalla de arranque, estados vacíos): los dos arcos y el punto en texto principal.
- Lo que hay que evitar: anillos concéntricos (recuerdan a los de Actividad de Apple) y puntas de flecha (parecería "sincronizar").

---

## 5. Navegación

### 5.1 Decisión

Barra inferior con **cinco** pestañas y Perfil fuera de la barra, como avatar en la cabecera.

| Posición | Pestaña | Etiqueta | Color cuando está activa |
|---|---|---|---|
| 1 | Hoy | Hoy | Texto principal |
| 2 | Dieta | Dieta | Naranja |
| 3 (centro) | Entrenamiento | Entreno | Lima |
| 4 | Progreso | Progreso | Texto principal |
| 5 | Expertos | Expertos | Texto principal |

Perfil: círculo con la inicial o la foto del propietario, arriba a la derecha en la cabecera de las cinco pantallas raíz, siempre en el mismo sitio. Diámetro visible de 36 pt, zona de toque de 44 pt. Lleva un punto cuando hay algo pendiente (copia de seguridad atrasada, gasto de IA cerca del tope).

### 5.2 Porqué

- Con seis pestañas cada una mediría 73 pt y las etiquetas se apretarían; con cinco miden 88 pt y es lo que iOS acostumbra.
- Perfil se consulta poco. La esquina superior derecha es la peor zona para el pulgar, y por eso mismo se destina a lo que menos se usa.
- Entrenamiento va en el centro: es la pestaña que se abre en el gimnasio, con peor pulso, y el centro se alcanza igual con cualquiera de las dos manos.
- Etiqueta "Entreno" en la barra porque "Entrenamiento" no cabe con holgura; el título de la pantalla sí dice "Entrenamiento".

### 5.3 Comportamiento de la barra

- Fija abajo, a todo el ancho, 56 pt de alto más la zona segura inferior. Fondo negro translúcido con desenfoque para que el contenido pase por debajo, y filete superior.
- Pestaña activa: icono relleno y etiqueta en su color; inactivas: icono de contorno en texto secundario. El cambio de relleno a contorno es la señal que no depende del color.
- Tocar la pestaña activa vuelve al inicio de esa sección y sube arriba del todo.
- Punto de aviso en Expertos cuando hay una revisión lista. Sin contadores numéricos.
- **Mini-barra de sesión:** si hay una sesión en curso y se sale del modo sesión, aparece encima de la barra una franja lima con ejercicio, serie y temporizador. Tocarla devuelve a la sesión.
- La barra se oculta en: modo sesión, cuestionario y prueba de nivel, cámara (escáner y foto), revisiones a pantalla completa y chat con el teclado abierto.
- No hay botón "+" global. Porqué: cada pantalla ya tiene su acción principal y un "+" central competiría con ella.

### 5.4 Niveles

- **Raíz** (las cinco pestañas): cabecera compacta con título a la izquierda y avatar de Perfil a la derecha.
- **Detalle** (una comida, un ejercicio, un apartado de Perfil): entra desde la derecha; se vuelve con el botón atrás o deslizando desde el borde izquierdo.
- **Hoja inferior** (registrar, cambiar, plan B, apuntar peso): sube desde abajo, se cierra arrastrando hacia abajo o con el botón Cerrar. Es el formato por defecto para toda acción corta, porque nace donde está el pulgar.
- **Pantalla completa** (modo sesión, cuestionario, revisiones, cámara): sin barra, con salida explícita.

---

## 6. Las seis secciones

### 6.1 Hoy

**Lo primero que se ve:** el anillo del día con la cifra héroe en el centro. **Acción principal:** el botón de la tarjeta "Ahora", que cambia según el estado.

Bloques, de arriba abajo (los cuatro primeros caben sin desplazar):

1. **Cabecera.** Fecha corta (`dom 22 nov`), ficha del tipo de día ("Entreno · Pierna" en lima o "Descanso" en neutro), racha si es de 3 días o más, avatar de Perfil.
2. **Anillo del día.** La misma forma del icono, de unos 232 pt de diámetro. La mitad superior derecha (lima) se llena con la sesión del día; la inferior izquierda (naranja), con las calorías registradas frente al objetivo. Las dos se llenan en sentido horario sobre una pista tenue. En el centro, la cifra héroe: calorías que quedan hoy. Al tocar una mitad se va a su pestaña.
3. **Tres cifras de bloque** en fila bajo el anillo: proteína (naranja), agua (azul hielo) y entreno (lima: hora prevista, "Hecho" o "Descanso").
4. **Tarjeta "Ahora".** Una sola cosa: lo siguiente que toca, con su botón principal del color de su dominio. Debajo, un botón de texto: "Hoy no puedo seguir el plan" (abre el plan B, flujo 7.7).
5. **Tira rápida.** Fichas de un toque: "+1 vaso" de agua siempre; "Chequeo" si está pendiente; "Peso" si hoy toca pesarse.
6. **Nota de experto** (como máximo una; ver 8.3).
7. **Resto del día.** Línea de tiempo con comidas y sesión, cada una con su estado. Sirve para marcar algo fuera de orden.
8. **Mañana.** Aparece desde la tarde: sesión y primera comida de mañana, y qué conviene dejar preparado.
9. **Puesta a punto** (solo las primeras semanas): prueba de nivel, conectar la IA, atajos de Salud, exportar al calendario, primera copia de seguridad. Desaparece al completarse o al descartarla.

**Qué decide la tarjeta "Ahora"** (por orden de prioridad; gana la primera que se cumpla):

1. Hay una sesión a medias → "Seguir con la sesión".
2. Vuelta tras 3 días o más sin registrar → tarjeta "Retomar" (flujo 7.7).
3. Primer arranque del día sin chequeo → chequeo diario (flujo 7.5), con salida "Ahora no".
4. Sesión de hoy pendiente y a menos de 60 min de su hora, o ya pasada → "Empezar sesión".
5. Siguiente comida pendiente → "Marcar como hecha", con acceso a registrar otra cosa.
6. Todo hecho → "Día completo", con el resumen y lo de mañana.

**Cómo cambia según la hora.** La hora decide el saludo, el halo y qué bloques secundarios aparecen; lo que manda en "Ahora" es el estado, no el reloj.

| Franja | Día de entreno | Día de descanso |
|---|---|---|
| Mañana (5:00-11:59) | Chequeo y después desayuno. La sesión se anuncia en la fila de cifras con su hora. Ficha "Peso" si toca | Chequeo y desayuno. Mitad lima del anillo atenuada con la palabra "Descanso" |
| Mediodía (12:00-15:59) | Comida. Si la sesión es por la tarde, la nota del entrenador puede avisar de qué comer antes | Comida. Sin mención al entrenamiento |
| Tarde (16:00-20:59) | La sesión toma "Ahora" con halo lima. Tras completarla, celebración y la comida de después pasa a "Ahora". Aparece el bloque "Mañana" | Merienda o cena. Aparece "Mañana" con la sesión que viene |
| Noche (21:00-4:59) | Cena si falta. Después, cierre del día: lo que quede por marcar en una lista de un toque y lo de mañana. Si la sesión no se hizo: "¿La pasamos a mañana?" | Cena y cierre del día. Halo apagado, sin celebraciones ni sonidos |

**Cómo cambia según el progreso:**

| Estado | Qué se ve |
|---|---|
| Primer día, sin datos | Anillo vacío con las dos pistas tenues; bloque "Puesta a punto" subido justo debajo de "Ahora" |
| En marcha | Las mitades se van llenando; la cifra central baja |
| Una mitad cumplida | Su arco se completa y muestra un visto en su extremo |
| Día completo | Los dos huecos se cierran y el anillo queda entero: una sola celebración. "Ahora" pasa a "Día completo" |
| Calorías por encima del objetivo | La cifra central muestra el exceso con signo (`+120`), en texto principal. La mitad naranja queda llena con una marca de desbordamiento. Sin rojo. La nota del nutricionista ofrece reajustar |
| Día de descanso | La mitad lima no pide nada: atenuada. El día se completa solo con la nutrición |
| Plan B activo | Ficha en la cabecera ("Modo viaje · hasta el jueves") y plan reducido en "Ahora" |
| Revisión lista | La nota de experto es la revisión, con prioridad sobre cualquier otra |
| Sin chequeo hecho | La sesión indica "Carga estándar: sin chequeo"; no se insiste |

### 6.2 Dieta

**Lo primero que se ve:** el menú de hoy, con las calorías que quedan como cifra héroe. **Acción principal:** "Registrar comida", botón naranja en cápsula fijo sobre la barra inferior.

1. **Cabecera.** Título, "Semana 3 · noviembre" y botón de icono para la lista de la compra.
2. **Tira de la semana.** Siete días, hoy marcado, con estado en cada uno (cumplido, parcial, pendiente) dibujado con forma además de color. Deslizar cambia de semana.
3. **Resumen del día.** Cifra héroe (calorías que quedan) y tres barras de macros: registrado frente a objetivo.
4. **Comidas del día.** Una tarjeta por comida: nombre del plato, calorías, estado (Pendiente, Hecha, Cambiada, Fuera del plan, Aproximada). Tocar abre el detalle (ingredientes, preparación, macros). Cada tarjeta lleva dos botones visibles: "Hecha" y "Cambiar". Deslizar a la derecha es un atajo de "Hecha", nunca la única vía.
5. **Agua.** Objetivo, registrado y botón "+1 vaso".
6. **Lista de la compra.** Tarjeta con el número de productos pendientes; dentro, por secciones del supermercado, con casillas.
7. **Plan del mes.** Las cuatro semanas a vista de pájaro.
8. **Suplementos** (opcional; no se muestra si está desactivado).

"Cambiar" abre una hoja con 3 a 5 alternativas equivalentes en macros calculadas por el motor y, al final, "Pedir otra cosa al nutricionista".

### 6.3 Entrenamiento

**Lo primero que se ve:** la sesión de hoy (nombre, duración y número de ejercicios) o, en descanso, la próxima. **Acción principal:** "Empezar sesión", botón lima en cápsula fijo sobre la barra inferior.

1. **Cabecera.** Título y fase del ciclo: "Semana 3 de 4 · Carga" o "Descarga".
2. **Tira de la semana.** Siete días con su estado (hecho, hoy, pendiente, descanso). "Mover días" abre una hoja para reordenar; no depende de arrastrar.
3. **Sesión.** Tarjeta héroe con la duración como cifra, los grupos musculares y, si procede, "Ajustada por el chequeo de hoy" con acceso al motivo y a "Mantener la original".
4. **Ejercicios de la sesión.** Lista con series × repeticiones y carga sugerida. Tocar abre la ficha (demostración, técnica, músculos, alternativas). Botón "Cambiar" en cada uno.
5. **Volumen de la semana.** Barras por grupo muscular: series hechas frente a previstas.
6. **Accesos.** Biblioteca de ejercicios, prueba de nivel (fecha de la próxima) e historial de sesiones.

En día de descanso el botón principal pasa a contorno y dice "Adelantar la sesión de mañana": no se empuja a entrenar cuando toca descansar.

### 6.4 Progreso

**Lo primero que se ve:** el peso de tendencia como cifra héroe, con la variación de la semana y su gráfico. **Acción principal:** "Apuntar peso", botón blanco fijo sobre la barra inferior; abre una hoja con teclado numérico y el último valor ya puesto, y desde ella se pasa a medidas o foto.

1. **Rango.** Control segmentado: 4 semanas, 3 meses, 1 año, todo. Afecta a todos los gráficos.
2. **Peso.** Cifra héroe, gráfico con los puntos de cada pesaje, línea de tendencia y línea del objetivo.
3. **Marcas.** Récords personales y fuerza máxima estimada de los ejercicios principales (lima).
4. **Constancia.** Racha actual, calendario del mes con entrenos y dieta, hitos alcanzados.
5. **Medidas.** Cintura y demás, con minigráfico cada una.
6. **Fotos.** Comparador de dos fechas con cortinilla deslizante. Aviso visible: las fotos no salen del dispositivo.
7. **Nutrición media.** Calorías y proteína medias de la semana frente al objetivo (naranja).
8. **Recuperación.** Sueño, energía y sensaciones (azul hielo).
9. **Gasto real.** La estimación del motor y cuándo se recalculó por última vez.

Todo gráfico se puede recorrer con el dedo para leer el valor exacto y tiene un resumen en texto para VoiceOver.

### 6.5 Expertos

**Lo primero que se ve:** la conversación con el último experto usado, sin pantalla intermedia. **Acción principal:** escribir (campo de texto abajo).

1. **Cabecera.** Conmutador con los dos avatares y sus nombres, contador de gasto ("1,20 € de 5 €", lleva a los ajustes de IA) y menú con: consulta avanzada, lo que recuerda el experto e historial de revisiones.
2. **Revisión pendiente,** fijada arriba, si la hay.
3. **Conversación.** Burbujas del experto con su avatar; las del propietario, en superficie 2. Las propuestas de cambio no son texto: son una **tarjeta de propuesta** con antes y después, el sello "Comprobado" tras pasar por el motor y los botones "Aplicar", "Modificar" y "Ahora no".
4. **Peticiones rápidas.** Fichas sobre el campo: "Cambiar una comida", "Hoy tengo poco tiempo", "Me molesta algo", "Como fuera". Funcionan sin conexión porque las resuelve el motor.
5. **Campo de texto,** botón de cámara (en el nutricionista: foto del plato) y enviar.

Sin conexión o con el tope alcanzado: una franja neutra lo explica, el avatar pasa a su versión de contorno, el campo de texto se sustituye por una rejilla de peticiones rápidas y el botón "Consulta avanzada", y cada respuesta lleva la etiqueta "Respuesta preparada". Porqué: no se promete una conversación que no puede darse.

### 6.6 Perfil

**Lo primero que se ve:** el objetivo en una tarjeta (peso actual → peso objetivo, plazo y ritmo). **Acción principal:** "Guardar copia". Es un botón blanco relleno cuando la copia toca; el resto del tiempo es de contorno y ninguna acción compite, porque Perfil es una lista para consultar y editar.

1. Cabecera con inicial o foto y nombre.
2. Tu objetivo (editable).
3. Copia de seguridad: fecha de la última, guardar, restaurar.
4. Sobre ti: datos físicos.
5. Alimentación: alergias e intolerancias, tipo de dieta, comidas al día, gustos, presupuesto, tiempo de cocina.
6. Entrenamiento: experiencia, días y minutos, material, preferencias, lesiones y limitaciones.
7. Expertos e IA: proveedor, clave, tope mensual, gasto del mes, memoria.
8. Salud y Atajos: guía y sincronización.
9. Calendario y avisos.
10. Apariencia y sonido: tema, tamaño de texto, sonidos, menos movimiento.
11. Aviso de seguridad, licencias y versión.

Todo cambio que afecte al plan muestra antes una hoja "Esto recalcula tu plan" con el antes y el después calculados por el motor, y los botones "Aplicar" y "Cancelar".

---

## 7. Flujos clave

Reglas comunes a todos los flujos: una pregunta o decisión por pantalla; botón principal abajo; se guarda solo en cada paso; siempre se puede volver atrás sin perder nada; si se cierra la app, al volver se retoma donde estaba.

### 7.1 Primer arranque y cuestionario inicial

0. **Abierta en Safari, sin instalar.** Solo se muestra la guía de instalación: icono, nombre y tres pasos ilustrados (Compartir, "Añadir a pantalla de inicio", abrir desde el icono). No se empieza el cuestionario aquí: lo guardado en Safari no pasa a la app instalada.
1. **Bienvenida.** El anillo se dibuja, una frase y el botón "Empezar". Botón secundario: "Tengo una copia de seguridad" (importar y saltar al final).
2. **Aviso de seguridad.** La app no sustituye a un médico ni a un dietista colegiado. Una pregunta: enfermedad, medicación o lesión seria (sí o no). Si es sí, se recomienda consultar con un profesional y el motor queda en modo prudente. Botón "Entendido".
3. **Los dos expertos.** Una pantalla con los dos avatares y una línea de cada uno.
4. **Cuestionario** en cuatro tramos, con barra de progreso de cuatro segmentos:

| Tramo | Color y guía | Preguntas (una por pantalla) |
|---|---|---|
| A. Tú | Neutro | Nombre, sexo, fecha de nacimiento, altura, peso, porcentaje de grasa (opcional), actividad diaria |
| B. Objetivo | Neutro | Objetivo, peso deseado, plazo. El motor responde al momento si el ritmo es saludable; si no lo es, propone el plazo seguro más cercano y no deja continuar con uno temerario |
| C. Comida | Naranja, presenta el nutricionista | Alergias e intolerancias, tipo de dieta, comidas al día, alimentos que gustan, alimentos que no, presupuesto, tiempo de cocina |
| D. Entrenamiento | Lima, presenta el entrenador | Experiencia, qué días, minutos por sesión, dónde y con qué material, deportes y ejercicios preferidos, lesiones y limitaciones |

   Controles: fichas grandes de selección, regla deslizante con botones − y + para peso y altura, teclado numérico cuando haga falta. Teclado de texto solo para el nombre y los campos "Otro". "Saltar por ahora" solo en lo no imprescindible (grasa, gustos, preferencias). Objetivo de duración: menos de 5 minutos.

5. **Resumen.** "Esto es lo que he entendido": una tarjeta por tramo, editable. Botón "Calcular mi plan".
6. **Resultado.** Aparecen las cifras del motor (gasto estimado, calorías, macros) con un enlace "Cómo se calcula". Animación de 2 s como máximo; sin esperas fingidas.
7. **Bifurcación.** La dieta se genera ya. Para el entrenamiento: "Hacer la prueba de nivel ahora" (unos 25 min) o "Más tarde", que crea un plan provisional con cargas prudentes y la etiqueta "Provisional" hasta hacer la prueba.
8. **Hoy,** en su estado de primer día, con el bloque "Puesta a punto". Sin recorrido guiado: la tarjeta "Ahora" ya dice qué hacer.

La clave de la IA no se pide aquí: los expertos funcionan con el motor desde el primer minuto.

### 7.2 Prueba de nivel

Usa los mismos componentes que el modo sesión (cifras, botones, temporizador), en lima y guiada por el entrenador. El contenido exacto de los tests lo define el motor y lo valida el revisor científico; esto es la forma.

1. **Presentación.** Qué se mide, cuánto dura, qué material hace falta. Aviso: parar si hay dolor. Las pruebas que afecten a una lesión declarada se omiten solas. Se puede hacer en dos días: cada parte se guarda aparte.
2. **Calentamiento guiado** con temporizador.
3. **Movilidad.** Cuatro o cinco gestos. Cada uno: demostración y tres opciones con dibujo ("Llego sin esfuerzo", "Llego justo", "No llego").
4. **Fuerza.** Un test por patrón de movimiento, adaptado al material. Cada pantalla: demostración, una instrucción de una línea y una sola entrada (peso y repeticiones, o solo repeticiones), con los botones − y + del modo sesión. Temporizador de descanso entre tests. "No puedo hacer este" ofrece una alternativa o lo salta.
5. **Resistencia.** Un test con cronómetro integrado y cifra héroe.
6. **Resultado.** Nivel en cada una de las tres áreas sobre una escala con nombre, fuerza máxima estimada por patrón y botón "Crear mi plan". Sin juicios: nivel de partida, no nota.
7. **Repetición.** El entrenador la propone en la revisión semanal cuando toca. El resultado se muestra comparado con el anterior.

### 7.3 Registrar una comida

Entradas: botón "Registrar comida" en Dieta, tarjeta "Ahora" en Hoy y cámara del chat del nutricionista. Objetivo: lo del plan en un toque; lo que no es del plan, en cuatro o menos.

1. **Hoja "Registrar"** (sube desde abajo, 90 % de alto). Arriba, a qué comida va, elegida sola por la hora y cambiable.
2. **Primera fila: lo del plan.** "Pollo con arroz · 620 kcal" con el botón "Hecha". Un toque: la hoja se cierra, la mitad naranja del anillo avanza y aparece "Deshacer" durante 5 s.
3. **Tres botones grandes:** Buscar, Escanear, Foto. Debajo, Recientes y Favoritos: tocar uno lo añade con la última cantidad usada.

**Buscar** (funciona sin conexión): se escribe; aparecen resultados con las calorías por ración habitual; al tocar uno se abre la cantidad: cifra héroe en gramos, botones − y +, raciones predefinidas ("1 ración", "1 unidad", "100 g") y macros que se actualizan al momento; "Añadir". Lo añadido se acumula en una bandeja inferior, "Esta comida", con su total; "Guardar comida".

**Escanear** (necesita conexión): antes, una pantalla propia que explica el permiso de cámara. Cámara a pantalla completa con marco, linterna y "Escribir el código". Al leer, tarjeta del producto con la cantidad y "Añadir". Si no está: "No lo encuentro. Búscalo por nombre o créalo" (formulario corto con los datos de la etiqueta). Sin conexión, el botón aparece desactivado con el motivo debajo.

**Foto** (necesita IA, conexión y margen en el tope): el botón avisa de que cuenta para el gasto. Se hace la foto; la IA devuelve una lista de alimentos con gramos estimados; cada fila se puede corregir o quitar; las calorías las suma el motor. Todo queda con `≈` y la etiqueta "Aproximado", también después en el diario. "Guardar comida".

4. **Después de guardar.** Si lo registrado se aparta del plan, nota del nutricionista en Hoy y en Dieta: "¿Reajusto lo que queda del día?" con "Reajustar" y "Dejarlo así". Cualquier comida registrada se edita tocándola.

### 7.4 Modo sesión de entrenamiento

Pantalla completa, negro puro, solo lima y blanco, pantalla siempre encendida, sin barra inferior. El toque en "Empezar sesión" es también el que desbloquea el sonido.

Reparto fijo de la pantalla:

| Zona | Contenido |
|---|---|
| Tercio superior (solo lectura) | "Ejercicio 3 de 6", nombre del ejercicio, miniatura de la demostración (tocar la amplía), puntos de las series (hechas, actual, pendientes). Arriba a la izquierda, "Minimizar"; arriba a la derecha, lista de ejercicios |
| Centro | Cifras héroe: `60 kg × 8`. Debajo, en texto secundario, "Anterior: 57,5 kg × 8" y la marca "Sugerido" con el avatar pequeño del entrenador |
| Tercio inferior (controles) | Dos parejas de botones − y + (peso y repeticiones) de 64 pt como mínimo. Abajo del todo, "Serie hecha": lima, a todo el ancho, 72 pt de alto o más |

Pasos:

1. **Antes de empezar.** Resumen de la sesión. Si falta el chequeo del día, se ofrece aquí en línea (tres toques), porque cambia la carga.
2. **Calentamiento:** series de aproximación sugeridas, que se pueden saltar.
3. **Serie.** La carga y las repeticiones vienen ya puestas con lo sugerido. Si se hizo eso, un toque en "Serie hecha". Si no, se ajusta con − y + (paso de peso configurable; mantener pulsado acelera) y se confirma.
4. **Descanso.** El temporizador ocupa la pantalla: cuenta atrás de 96 pt o más, arco que se vacía, la siguiente serie en pequeño, botones "−15 s", "+15 s" y "Saltar". Opcional, sin obligar: "¿Cuántas más habrías podido hacer?" con tres botones (ninguna, 1 o 2, 3 o más).
5. **Fin del descanso.** Sonido, si está activado, y un único cambio de fondo a lima durante un segundo; vuelve la pantalla de serie. No hay vibración, así que la señal visual tiene que verse de reojo.
6. **Cambio de ejercicio.** Automático tras la última serie; también deslizando en horizontal o desde la lista. En la lista: saltar, reordenar y "Cambiar por otro" (por ejemplo, máquina ocupada), con alternativas equivalentes.
7. **Récord.** Si una serie bate una marca, sello "Récord" en lima en ese momento, discreto. La celebración grande se guarda para el final.
8. **Terminar.** "Terminar sesión" pide mantener pulsado un segundo; es la única acción de la app que lo exige, para evitar toques accidentales. Antes de la última serie, pregunta si se termina antes de tiempo, sin juicio.
9. **Resumen.** Duración, volumen total, récords y comparación con la sesión anterior. Una pregunta: "¿Cómo ha ido?", con cinco niveles. "Guardar sesión". Se vuelve a Hoy con la mitad lima cerrada.

Resistencia a interrupciones: se guarda tras cada serie; el temporizador se calcula por hora real y sigue bien aunque la app pase a segundo plano; al volver tras un cierre, "Tienes una sesión a medias" con "Seguir" y "Terminar aquí". Si la pantalla no puede mantenerse encendida, se avisa al empezar.

### 7.5 Chequeo diario (10 segundos)

Tres toques y ningún botón de guardar.

1. Aparece en la tarjeta "Ahora" la primera vez que se abre la app en el día.
2. Tres filas, cada una con cinco opciones grandes (48 pt o más de alto), en azul hielo:
   - **Sueño:** `≤5 · 6 · 7 · 8 · ≥9` horas. La opción habitual aparece con contorno como referencia, sin estar seleccionada.
   - **Energía:** de 1 a 5, con las palabras "Baja" y "Alta" en los extremos.
   - **Sensaciones:** de 1 a 5, de "Cargado" a "Fresco".
3. Al tocar la tercera se guarda solo y la tarjeta se pliega en una línea ("7 h · Energía 4 · Sensaciones 3") antes de dejar paso a lo siguiente. Tocar esa línea permite corregir.
4. Opcional, sin estorbar: "¿Alguna molestia?" abre un selector de zona del cuerpo.
5. "Ahora no" lo aparta: queda como ficha "Chequeo" en la tira rápida hasta el final del día. No se insiste más.
6. Efecto visible: si el chequeo cambia la sesión, la tarjeta de sesión lo dice ("Ajustada por el chequeo de hoy") y permite mantener la original. Sin efecto visible, el chequeo parecería un trámite y se dejaría de hacer.

Cada escala tiene números y palabras, no solo color ni solo caras.

### 7.6 Revisión semanal del entrenador y mensual del nutricionista

Mismo formato para las dos: una secuencia de tarjetas a pantalla completa que se pasan tocando o deslizando, con indicador de avance arriba y el avatar del experto presente. Funcionan sin conexión con el motor y textos preparados; con IA, el texto se personaliza.

Aviso: no hay notificaciones. El día que toca, al abrir la app, la revisión aparece como nota de experto en Hoy y como punto en la pestaña Expertos. Nunca se abre sola ni bloquea nada. Si no se hace, el plan anterior sigue en vigor.

**Semanal (entrenador, lima):**

1. **La semana en cifras.** Sesiones hechas de las previstas, volumen, constancia.
2. **Lo mejor.** Récords y avances.
3. **Lo que ha costado.** Sin reproche; una pregunta con opciones para encontrar la causa (tiempo, cansancio, molestias, otra cosa).
4. **Ajustes para la semana que viene.** Una fila por ajuste: antes → después, el motivo en una línea y un interruptor para aceptarlo (activado por defecto). "Modificar" abre ese ajuste. Las cifras son del motor.
5. **Confirmar.** "Aplicar plan de la semana" (principal) y "Hablarlo con el entrenador" (abre el chat con el contexto).

**Mensual (nutricionista, naranja),** con la misma estructura y más contenido:

1. El mes en cifras: tendencia de peso frente al objetivo y cumplimiento.
2. Gasto real recalculado: antes → después.
3. Cómo te ha sentado: hambre, energía y platos que sobran, con opciones.
4. Nuevas calorías y macros (antes → después) y por qué.
5. Menú del mes siguiente, por semanas: se mantienen los favoritos y se retiran los que no gustaron; cada plato se puede cambiar.
6. "Aplicar dieta del mes", con acceso a la lista de la compra de la primera semana.

Si un ajuste afecta al otro dominio, lleva el sello "Acordado entre los dos" (ver 8.2). Todas las revisiones quedan guardadas en Expertos, en el historial.

### 7.7 Plan B de la vida real

Entradas: "Hoy no puedo seguir el plan" en Hoy, "Como fuera" en cada comida, "Hoy no puedo" en la sesión y las peticiones rápidas del chat. Todas abren la misma hoja: **"¿Qué ha cambiado?"**, con seis opciones grandes. Cada una se resuelve en dos o tres pasos y termina en una propuesta con "Aplicar".

| Opción | Pasos | Resultado |
|---|---|---|
| Como fuera | Qué comida → antes o después de comer. Antes: tipo de sitio y consejo para elegir. Después: registrar con el buscador, con foto o con una estimación rápida (ligera, normal, abundante) | "Reajustar hoy", "Repartir en la semana" o "Dejarlo así". El motor nunca compensa por debajo de los mínimos |
| Me he saltado el plan | Qué (comida, sesión o el día entero) | La sesión se mueve a otro día; la comida se registra o se deja. Sin marcas de fallo |
| Estoy de viaje | Hasta qué día → material disponible → cuánto control hay sobre la comida | Modo viaje: sesiones reducidas y pautas de comida en lugar de menú exacto. Ficha en la cabecera de Hoy con "Terminar" |
| Estoy enfermo | Leve, con fiebre o malestar general, o lesión o dolor | Entrenamiento reducido o en pausa y dieta sin déficit, según valide el revisor científico. Consejo de acudir a un profesional si es serio o no mejora. Cada día, una pregunta de un toque: "¿Cómo sigues?". La vuelta es gradual |
| Tengo poco tiempo | Minutos disponibles (15, 25 o 40) | Sesión corta con los ejercicios prioritarios |
| No tengo material | — | Sesión alternativa sin material |

**Varios días sin cumplir** (lo detecta la app tras 3 días o más): la tarjeta "Ahora" pasa a "Retomar", con el avatar del experto que corresponda. Una pregunta, "¿Qué lo ha complicado?", con opciones (tiempo, hambre, aburrimiento, cansancio, otra cosa), y una propuesta de plan replanteado con "Ver el plan nuevo". Sin rojo, sin contadores de días perdidos, sin racha rota a la vista.

Rachas: un día en plan B cumplido cuenta como día cumplido; la enfermedad pone la racha en pausa, no a cero.

---

## 8. Los dos expertos

Los nombres propios, el carácter y la voz son del redactor. Condición de diseño: nombres de dos sílabas y seis letras como máximo, para que quepan en el conmutador y en las notas.

### 8.1 Avatares

No son caras: son emblemas. Porqué: una cara dibujada parecería infantil o artificial en una app de rendimiento, y un emblema se lee a 24 pt. Cada avatar es un disco relleno del color de su dominio con un glifo negro. Lienzo de 64 × 64.

| | Entrenador | Nutricionista |
|---|---|---|
| Disco | Círculo, centro (32, 32), radio 32, lima | Círculo, centro (32, 32), radio 32, naranja |
| Glifo | Doble ángulo ascendente: dos polilíneas, (20, 32) (32, 20) (44, 32) y (20, 46) (32, 34) (44, 46). Trazo negro de 7, extremos rectos, unión en pico, sin relleno | Hoja en diagonal: `M 20 44 A 20 20 0 0 1 44 20 A 20 20 0 0 1 20 44 Z`, relleno negro. Nervio: línea de (25, 39) a (37, 27), trazo naranja de 3, extremos redondeados |
| Significado | Progresión, subir un escalón | Alimento |
| Familia de formas | Ángulos y rectas | Curvas |

Tamaños: 24 pt (en línea y en notas), 40 pt (chat y tarjetas) y 96 pt (presentación y revisiones). A 24 pt el nervio de la hoja puede desaparecer; la silueta basta.

Estados:

- **Normal:** disco relleno.
- **Pensando o escribiendo:** un arco fino de su color gira alrededor del disco (con menos movimiento: tres puntos fijos).
- **Sin conexión o con el tope alcanzado:** disco de contorno (trazo de acento, sin relleno) con el glifo en color de acento. Es la señal de que responde el motor.
- **Revisión lista:** punto de aviso arriba a la derecha.

### 8.2 Sello "Acordado entre los dos"

Los dos discos solapados un 25 %, el naranja a la izquierda y el lima a la derecha y por encima, con un filete negro de 2 pt entre ambos. Se usa cuando un cambio afecta a los dos dominios (por ejemplo, más calorías en días de pierna). Es una de las tres excepciones a la regla C5.

### 8.3 Fuera de la pestaña Expertos

- **Nota de experto.** Componente único: avatar de 24 pt, una o dos líneas en primera persona, una acción opcional y un filete izquierdo de su color. Aparece en Hoy, Dieta (solo el nutricionista) y Entrenamiento (solo el entrenador). Tocarla abre el chat con ese contexto.
- **Una nota como máximo por pantalla.** Porqué: dos expertos hablando a la vez es ruido. Prioridad: seguridad, revisión lista, ajuste de hoy, consejo.
- **Cuestionario y prueba de nivel:** cada experto presenta su tramo con el avatar de 40 pt.
- **Modo sesión:** el entrenador solo aparece como avatar pequeño junto a "Sugerido" y en el resumen final. Nunca interrumpe una serie.
- **Autoría de los cambios:** todo cambio de plan muestra el avatar de 24 pt de quien lo propuso.
- **Reparto de voces:** los expertos hablan en primera persona solo en notas, chat y revisiones. Botones, títulos y etiquetas son la voz neutra de la app.

---

## 9. Accesibilidad y uso en el gimnasio con una mano

### 9.1 Mapa del pulgar (440 × 956 pt)

| Zona | Altura aproximada desde arriba | Uso |
|---|---|---|
| Difícil | 0-300 pt | Solo lectura: cabecera, cifra héroe, gráficos. Únicas excepciones: avatar de Perfil y botones de atrás o cerrar, que además tienen gesto equivalente |
| Alcanzable | 300-520 pt | Controles secundarios |
| Cómoda | 520-866 pt | Acción principal, controles frecuentes, hojas inferiores |
| Barra y zona segura | 866-956 pt | Navegación. Nada interactivo en los últimos 34 pt |

Los botones principales van a todo el ancho o centrados y anchos: sirven igual a zurdos y diestros sin necesidad de un ajuste.

### 9.2 Reglas de accesibilidad

- **A1.** Zona de toque mínima de 44 × 44 pt con 8 pt de separación. En modo sesión y prueba de nivel: 64 × 64 pt, separación de 16 pt y botón principal de 72 pt de alto.
- **A2.** Ningún gesto es la única vía: deslizar, arrastrar y mantener pulsado tienen siempre un botón visible que hace lo mismo. Única excepción: terminar la sesión (7.4).
- **A3.** Deshacer en lugar de confirmar. Los diálogos de confirmación se reservan para borrar datos y restaurar una copia.
- **A4.** El color nunca es la única señal: estado con icono o forma, dominio con glifo y etiqueta, gráficos con valores en texto.
- **A5.** Contraste según C10. Tamaño mínimo de texto de 13 pt. La composición aguanta el texto al 130 % sin truncar cifras; ajuste de tamaño de texto en Perfil con tres pasos, y se respeta el del sistema donde la plataforma lo permita.
- **A6.** VoiceOver: cada anillo, barra y gráfico tiene su lectura en texto ("Calorías: 1240 de 2300"); los botones dicen lo que hacen; el orden de foco sigue el orden visual; el fin del descanso y los cambios de estado se anuncian.
- **A7.** Menos movimiento: se respeta la preferencia del sistema y hay un interruptor propio. Anillos y gráficos aparecen ya llenos, las transiciones son fundidos y las celebraciones, un sello fijo.
- **A8.** El sonido es opcional y nunca es la única señal. El aviso de fin de descanso es un solo cambio de fondo, suave, sin parpadeo.
- **A9.** Entrada de datos: teclado numérico para cifras, coma decimal, valores ya puestos con lo último o lo sugerido. En el gimnasio no se escribe texto.
- **A10.** Los avisos de seguridad se leen siempre completos: nunca en texto terciario ni escondidos tras un "ver más".
- **A11.** Cada estado sin conexión dice qué sigue funcionando y qué no, en la propia pantalla.

### 9.3 En el gimnasio

- Móvil apoyado en el suelo o en un banco, a un metro: cifras de serie de 64 pt o más y temporizador de 96 pt o más (ver 3.3).
- Dedos sudados o con magnesio: botones grandes y separados, nada destructivo a un toque, sin objetivos pequeños junto a "Serie hecha".
- Luz dura y reflejos: negro puro, cifras en blanco roto, contraste 7:1, sin texto gris fino en el modo sesión.
- Una mano y prisa: todo lo necesario para completar una serie está en el tercio inferior; lo sugerido viene ya puesto para que el caso normal sea un toque.
- Pantalla encendida durante toda la sesión; solo orientación vertical.
- Interrupciones (una llamada, cambiar de app, bloqueo): nada se pierde y el temporizador sigue en hora (7.4).
- Miradas de dos segundos: en cada momento de la sesión hay una sola cifra héroe (la serie o el temporizador), nunca las dos a la vez.

---

## 10. Encargos para el resto del equipo

**Diseñador de interfaz.** Tokens que cumplan C1-C14 y T1-T8, con los contrastes medidos. Componentes que este documento ya nombra y hay que especificar: anillo del día (dos mitades, pista, visto, desbordamiento, cierre), cifra héroe, cifra de bloque y cifra de fila con su unidad y etiqueta, tarjeta "Ahora", ficha de un toque, tira de la semana, tarjeta de comida con sus cinco estados, tarjeta de sesión, botón principal en cápsula (lima, naranja y blanco), botones − y + del modo sesión, temporizador de descanso, selector de cinco pasos del chequeo, hoja inferior, nota de experto, tarjeta de propuesta con sello "Comprobado", avatares en tres tamaños y cuatro estados, sello "Acordado", barra inferior y mini-barra de sesión, etiqueta "Aproximado". Iconos en dos familias de forma: ángulos para entrenamiento y curvas para nutrición.

**Diseñador de movimiento.** Momentos que necesitan definición: llenado de cada mitad del anillo; cierre del anillo en el día completo; cambio de contenido de la tarjeta "Ahora"; plegado del chequeo; paso de serie a descanso y vuelta, con el cambio de fondo a lima; sello de récord y celebración del resumen; avance de las tarjetas de revisión; aparición de la mini-barra de sesión; halo según el dominio; avatar pensando. Celebraciones solo en cuatro casos: sesión completada, récord, día completo e hito. De noche (21:00-4:59), sin celebraciones ni sonidos automáticos.

**Redactor.** Nombres de los expertos (dos sílabas, seis letras como máximo). Textos de la tarjeta "Ahora" para cada estado y franja de 6.1; preguntas del cuestionario; escalas del chequeo; tarjetas de revisión; hoja "¿Qué ha cambiado?" y tarjeta "Retomar"; etiquetas "Aproximado", "Respuesta preparada", "Provisional", "Comprobado" y "Acordado entre los dos"; aviso de seguridad. Los textos entre comillas de este documento son provisionales y orientan la intención; las cifras de los ejemplos son inventadas. Escritura de cifras según T6.

## 11. Decisiones que quedan para el propietario

1. Nombre: Tándem (recomendado), Brío o Tesón. El icono vale para los tres.
2. Azul hielo para agua y recuperación. Si se prefiere una disciplina estricta de dos colores, se sustituye por texto principal sin tocar nada más.
