# iOS: calendario, Salud con Atajos y escáner

Estado de las tres piezas que dependen del iPhone (carpetas `src/calendario/`, `src/salud/` y `src/escaner/`). Escrito el 11 y 12 de diciembre de 2026 para un iPhone 17 Pro Max con iOS 26.6 y la app instalada en la pantalla de inicio.

**Regla de este documento:** «comprobado» significa que se ha ejecutado aquí o que lo dice la documentación oficial que se cita. Nada de esto se ha probado en un iPhone: lo que solo se puede saber con el teléfono está en el apartado 3, y las pruebas que debe hacer el propietario, en el 5.

Ninguna de las tres carpetas está conectada todavía a las pantallas, y ninguna se carga al arrancar la app: se importan con `import()` cuando hagan falta.

---

## 1. Qué hay

| Pieza | Qué hace | Archivos principales |
|---|---|---|
| Calendario | Genera un archivo `.ics` con los entrenamientos de la semana y, si se quiere, las comidas y los pesajes, cada uno con su aviso previo. Lo entrega por la hoja de compartir del iPhone | `ics.ts`, `semana.ts`, `entregar.ts` |
| Salud, lectura | Interpreta el texto que deja en el portapapeles (o en un archivo) el atajo «Tandem leer Salud»: peso, pulso en reposo, calorías activas, pasos, sueño y entrenamientos. `agruparPorDia` lo deja con la forma del almacén (`src/datos/salud/`) | `formato.ts`, `lectura.ts`, `porDias.ts`, `fechas.ts`, `numeros.ts` |
| Salud, escritura | Compone el texto que recibe el atajo «Tandem guardar en Salud» (peso, agua, entrenamiento) y lo entrega por tres vías | `escritura.ts`, `entrega.ts` |
| Escáner | Lee un código de barras con la cámara o escrito a mano, busca el producto en Open Food Facts y lo convierte a alimento de la app con cifras por 100 g y alérgenos | `EscanerDeCodigos.tsx`, `lectorDelNavegador.ts`, `lectorZxing.ts`, `openFoodFacts.ts`, `conversion.ts`, `ean.ts` |

La guía para montar los dos atajos está en `docs/guia-atajos-salud.md`.

---

## 2. Comprobado

### 2.1. Ejecutado en este ordenador

- **Tipos y pruebas:** `tsc --noEmit` sin errores y 158 pruebas en 11 archivos (`vitest run src/calendario src/salud src/escaner`).
- **Calendario:** el archivo cumple lo que las pruebas comprueban de la norma RFC 5545: líneas terminadas en CRLF, líneas de 75 octetos como mucho sin partir letras con tilde ni emojis, texto escapado, identificador estable por evento, alarma `VALARM` y horas «flotantes» (sin huso horario). No se ha pasado por un validador externo ni se ha abierto en Calendario.
- **Lector de códigos:** la librería lee de verdad un EAN-13 dibujado en píxeles, derecho y girado, y devuelve un UPC-A como EAN-13. Comprobado en Node (pruebas) y en el motor WebKit sin ventana (Playwright, WebKit 27.2 para Windows): primera lectura en 37 ms incluida la carga, las siguientes en 2 ms. **No es el Safari del iPhone**: es el mismo motor compilado para Windows, sin cámara.
- **El lector no llama a servidores ajenos:** por defecto la librería descarga su archivo `.wasm` de jsDelivr; aquí se le obliga a usar el que va con la app. En la prueba con WebKit, todas las peticiones fueron a la propia página.
- **Empaquetado:** en una compilación de prueba con Vite, el lector queda en un trozo aparte de 44 kB (14 kB comprimido) más el `.wasm` de 959 kB (419 kB comprimido). Solo se descargan al abrir la cámara, no al arrancar la app ni al abrir la pantalla.
- **Open Food Facts:** las respuestas de ejemplo de las pruebas son reales (servidor de pruebas `world.openfoodfacts.net`, 11 de diciembre de 2026). Un producto que no existe contesta con HTTP 404 y `"status":0`. El servidor de producción admite peticiones desde un navegador con la cabecera `User-Agent` propia (comprobada la respuesta CORS: `Access-Control-Allow-Origin: *` y `User-Agent` entre las cabeceras admitidas).

### 2.2. Documentación oficial consultada

| Qué | Dónde lo dice |
|---|---|
| `BarcodeDetector` existe en Safari desde la versión 17, pero **apagado** detrás del ajuste experimental «Shape Detection API». Una app no puede contar con él | Datos de compatibilidad de MDN (`mdn/browser-compat-data`, `api/BarcodeDetector.json`) |
| Un atajo se ejecuta desde una dirección `shortcuts://run-shortcut?name=…&input=text&text=…`; `input` puede ser `text` o `clipboard` | Apple, Manual de uso de Atajos, «Ejecutar un atajo desde una URL» |
| Con `shortcuts://x-callback-url/run-shortcut` se puede indicar una dirección de vuelta (`x-success`), a la que se añade el resultado | Apple, Manual de uso de Atajos, «Usar x-callback-url con Atajos» |
| Leer y escribir el portapapeles exige un toque del usuario y HTTPS. Al leer algo copiado por otra app, iOS enseña un globo «Pegar» que el usuario debe tocar | Blog de WebKit, «Async Clipboard API» |
| Open Food Facts: leer un producto no exige cuenta; 15 consultas de producto por minuto (por usuario si salen de su aparato); piden un `User-Agent` «Nombre/Versión (correo)»; base de datos bajo ODbL, contenidos bajo DbCL, fotos bajo CC BY-SA | Documentación de su API (`openfoodfacts.github.io/openfoodfacts-server/api/`) |
| Las catorce etiquetas de alérgenos de Open Food Facts (`en:gluten`, `en:milk`…) | Su taxonomía `allergens.txt` |

Apple **no publica** una ficha de cada acción de Atajos. Los nombres de acciones, tipos y botones de la guía salen de fuentes no oficiales y de memoria: están sin verificar (apartado 3.2).

---

## 3. Sin verificar: solo se sabe con el iPhone

### 3.1. Calendario

- **Qué ofrece la hoja de compartir con un `.ics`.** Lo seguro es «Guardar en Archivos»; después, al tocar el archivo en la app Archivos, iOS enseña los eventos con «Añadir todos». No se ha podido confirmar si la hoja ofrece Calendario directamente.
- **La descarga directa** (plan B si no hay hoja de compartir) puede no abrir nada en una app instalada: hay un caso descrito en los foros de desarrolladores de Apple (hilo 744029) de un enlace «añadir a Calendario» que no hacía nada en una PWA.
- Que Calendario respete la **hora flotante** (el evento a las 18:00 del reloj del iPhone) y la **alarma**.
- Qué pasa al **importar dos veces** la misma semana: los eventos llevan identificador estable para que se actualicen en vez de duplicarse, pero depende de Calendario.

### 3.2. Atajos y Salud

- **Nombres exactos en español** de acciones y opciones: «Buscar muestras de salud», «Registrar muestra de salud», «Registrar entreno», «Repetir con cada», «Añadir a variable», «Obtener diccionario de la entrada», «Obtener valor del diccionario», «Incluir hora ISO 8601», «Agrupar por», «Mostrar en la hoja de compartir», «Si no hay ninguna entrada». La guía dice qué buscar si no coinciden.
- **Si «Entrenos» aparece como tipo** en «Buscar muestras de salud»: hay fuentes que dicen que sí y otras que no. La guía manda saltarse ese bloque si no está.
- **Qué devuelve «Valor» en una muestra de sueño** (se espera la fase: «En la cama», «Esencial», «REM»…). Si viniera vacío, la app contaría todo como dormido.
- **Que «Agrupar por: Día» sume** calorías y pasos sin duplicar lo de dos aparatos.
- **La duración en «Registrar entreno»**: hay quejas en los foros de Apple de entrenamientos guardados con 0 segundos. La guía incluye la comprobación.
- **Abrir `shortcuts://` desde la app instalada.** El formato es oficial, pero Apple no dice si una app web instalada puede abrirlo. Si funciona, el usuario sale a la app Atajos y vuelve a mano.
- **Compartir un texto con un atajo** desde la app instalada (`navigator.share`) y que el atajo se ejecute sin salir de Tándem.
- **El globo «Pegar»** en la app instalada (se espera el mismo comportamiento que en Safari).
- **Leer Salud con el iPhone bloqueado** (automatización diaria): es probable que falle, porque iOS cifra los datos de Salud con el teléfono bloqueado.

### 3.3. Escáner

- **La cámara dentro de la app instalada**: que pida permiso, que se vea la imagen y que no se quede en negro al volver de otra app. Hay fallos históricos de WebKit con la cámara en apps instaladas (185448, 215884, 273938); puede que pida permiso cada vez que se abre la app.
- **Que lea códigos reales** con la cámara: enfoque de cerca, poca luz, envases curvos o brillantes. La lectura de píxeles está comprobada; el camino cámara → fotograma no.
- **Que Safari deje enviar la cabecera `User-Agent` propia.** Si no la deja, la ignora y la consulta sale igual; si fallara, el código repite la consulta sin ella.
- Que GitHub Pages sirva el `.wasm` comprimido (419 kB en vez de 959 kB).

---

## 4. Limitaciones y su alternativa

| Limitación | Por qué | Alternativa |
|---|---|---|
| Tándem no lee ni escribe en Salud por sí sola | Apple solo da acceso a Salud a apps de la App Store | Dos atajos montados a mano; la entrada manual queda siempre |
| No hay sincronización en segundo plano | Una app web cerrada no puede recibir datos, y no hay servidor | Un toque en «Pegar desde Salud» al abrir la app; opcionalmente, automatización diaria que deja un archivo preparado |
| El atajo no puede devolver al usuario a Tándem | Una app web instalada no tiene dirección propia que otra app pueda abrir, y una dirección `https` abriría Safari, que **no comparte datos** con la app instalada | Vía de compartir (el atajo se ejecuta sin salir de Tándem) o volver a mano |
| Salud no sabe si un dato ya se envió | «Registrar muestra de salud» siempre añade | La app debe recordar lo enviado y mandar solo lo nuevo (sobre todo el agua, que se suma) |
| Los datos se guardan en Salud con la hora de ejecución del atajo | La guía deja «Fecha actual» para no complicar el montaje | Enviar el mismo día. Pasar la fecha queda como mejora |
| Sin reloj no hay pulso en reposo ni entrenamientos, y el sueño es «tiempo en la cama» | Es lo que registra el iPhone solo | La app marca el sueño como aproximado (`precision: 'en-cama'`) y funciona con el chequeo manual |
| El escáner no funciona sin conexión | Open Food Facts está en internet y el lector se descarga al abrir la cámara | Escribir el producto a mano; los productos ya escaneados se pueden guardar como alimentos propios |
| Máximo 15 productos por minuto en Open Food Facts | Condición de su servicio | El código se frena a 12 y no repite una consulta ya hecha |
| El lector pesa unos 420 kB comprimido | Safari no trae lector de códigos activado | Solo se descarga al abrir la cámara. Si Apple activa `BarcodeDetector`, el código lo usa y no descarga nada |
| Open Food Facts lo rellenan voluntarios: hay fichas incompletas o erróneas | Es una base colaborativa | Si falta algo, el producto queda «incompleto» y se completa a mano; los alérgenos se enseñan siempre con el aviso de mirar el envase |
| Exportar al calendario no es automático | Sin servidor no hay calendario suscrito | Un toque por semana; cada evento lleva su aviso |

---

## 5. Pruebas que debe hacer el propietario en su iPhone

Cuando las pantallas tengan los botones. Para cada una, basta decir «sí» o qué ha pasado.

1. **Calendario.** Exporta la semana. ¿Qué opciones salen en la hoja de compartir? Elige «Guardar en Archivos», abre el archivo en Archivos y toca «Añadir todos». ¿Aparecen los entrenamientos en Calendario a su hora y con el aviso?
2. **Calendario, segunda vez.** Exporta la misma semana otra vez y añádela. ¿Se duplican los eventos?
3. **Atajo de lectura.** Monta «Tandem leer Salud» con la guía (solo el bloque del peso). ¿Coinciden los nombres de la guía con los de tu iPhone? Apunta los que no.
4. **Pegar desde Salud.** Ejecuta el atajo, abre Tándem y toca «Pegar desde Salud». ¿Sale el globo «Pegar»? ¿Lee tu peso?
5. **Sueño.** Añade el bloque del sueño, ejecuta el atajo y pega el resultado en Notas. ¿Qué pone al final de las líneas que empiezan por `sueno`?
6. **Atajo de escritura.** Monta «Tandem guardar en Salud» y haz la prueba del punto 2.8 de la guía. ¿Aparecen en Salud el agua, el peso y el entrenamiento de 30 minutos (¿con qué duración?)
7. **Enviar a Salud.** Desde Tándem, prueba las tres vías: compartir, enlace directo y portapapeles. ¿Cuáles funcionan? En la de compartir, ¿sigues en Tándem al terminar?
8. **Escáner.** Abre el escáner. ¿Pide permiso de cámara? ¿Se ve la imagen? Escanea tres productos de casa: ¿cuánto tarda cada uno? Sal de la app, vuelve y escanea otro: ¿la cámara sigue funcionando? ¿Vuelve a pedir permiso al cerrar y abrir la app?
9. **Escáner sin conexión.** Pon el modo avión y abre el escáner. ¿Avisa de que necesita internet y deja escribir el código?

---

## 6. Pendiente para quien integre

- **Licencias** (`docs/licencias.md`): `zxing-wasm` 3.1.9, MIT; contiene el lector ZXing-C++ compilado, que es Apache-2.0. Trae como dependencia `@types/emscripten` (MIT, solo tipos). Datos de Open Food Facts: ODbL y DbCL, con la atribución `ATRIBUCION_DE_OPEN_FOOD_FACTS` visible junto a los datos; las pruebas guardan extractos reales de siete fichas.
- **Correo de contacto para Open Food Facts:** piden uno en el `User-Agent`. No se ha puesto porque el código no lleva datos personales. Decisión del propietario.
- **Service worker:** el `.wasm` no entra en la copia sin conexión (`globPatterns` no incluye `wasm`), y está bien así: el escáner necesita internet de todos modos. El trozo de JavaScript del lector sí se copiará.
- **Actualización automática:** si la app se recarga sola con la cámara abierta, el escáner se cierra (mismo problema ya anotado para el modo sesión).
- **Textos:** los del escáner están en `src/escaner/textosDeEscaner.ts`, sin validar por el redactor. Los de alérgenos debe verlos el revisor científico.
- **Para el revisor científico:** (1) cómo usar el sueño cuando solo hay «tiempo en la cama»; (2) los carbohidratos de la etiqueta europea no incluyen la fibra y los de la base incluida (USDA) sí: las calorías no cambian, pero el macro no es comparable del todo; (3) una bebida se guarda por 100 ml y la app cuenta mililitros como gramos (marcado como aproximado).
- **Marco del visor:** el recorte que analiza el lector (90 % × 60 % del fotograma) y el marco dibujado (márgenes del 20 % arriba y abajo) usan porcentajes, no tokens. A revisar por el diseñador de interfaz junto con el resto del componente, que no ha visto.
- **Qué vía de escritura usar por defecto** se decide tras la prueba 7. Las tres están en `src/salud/entrega.ts`.
