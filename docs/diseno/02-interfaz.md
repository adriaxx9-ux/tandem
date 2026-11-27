# 02 · Interfaz: tokens y componentes

Documento del diseñador de interfaz. Convierte la identidad de `01-identidad-y-flujos.md` en valores exactos y especifica cada componente. Los valores viven en `src/styles/tokens.css`, que es la única fuente: aquí se explican, no se duplican para usarlos. Las referencias C1-C14, T1-T8 y A1-A11 son las reglas del director de arte; los apartados 3.x son los de `03-movimiento.md`.

Archivos de esta entrega:

| Archivo | Contenido |
|---|---|
| `src/styles/tokens.css` | Todos los tokens: color (oscuro, claro, automático), tipografía, espaciado, radios, elevación, tamaños, capas y movimiento |
| `docs/diseno/02-interfaz.md` | Este documento |
| `public/icono.svg` | Icono de la app, 512 × 512 |
| `src/recursos/avatar-entrenador.svg` | Emblema del entrenador (glifo en `currentColor`) |
| `src/recursos/avatar-nutricionista.svg` | Emblema del nutricionista (glifo en `currentColor`) |

Reglas de uso para quien construya pantallas:

- Ningún color, tamaño, margen, radio, duración o `z-index` se escribe a mano: siempre `var(--…)`.
- Las medidas propias de un componente que aparecen aquí en píxeles (por ejemplo, el mando del interruptor) se escriben una sola vez dentro de ese componente, en `src/ui/`. Las pantallas no llevan medidas.
- 1 px de CSS equivale a 1 pt del iPhone.

---

## 1. Color

### 1.1 Cómo se activa cada tema

| Tema | Cómo | Notas |
|---|---|---|
| Oscuro | Por defecto (sin atributo o `data-tema="oscuro"` en `<html>`) | Es la identidad (C14) |
| Claro | `data-tema="claro"` en `<html>` | |
| Automático | `data-tema="auto"` en `<html>` | Sigue al iPhone con `prefers-color-scheme` |
| Oscuro forzado en una zona | `data-tema="oscuro"` en el contenedor | Lo usan el modo sesión y la prueba de nivel: siempre en negro aunque la app esté en claro (ver 1.5) |

### 1.2 Tabla de colores

| Token | Oscuro | Claro | Uso |
|---|---|---|---|
| `--color-fondo` | `#000000` | `#F2F2EF` | Fondo de las pantallas raíz y del modo sesión |
| `--color-superficie-1` | `#141414` | `#FFFFFF` | Tarjetas, burbuja del experto |
| `--color-superficie-2` | `#1E1E1E` | `#ECECE8` | Campos y elementos sobre una tarjeta, burbuja del usuario |
| `--color-superficie-3` | `#282828` | `#E0E0DB` | Elementos sobre una hoja o sobre superficie 2, relleno de lo desactivado, aviso breve |
| `--color-hoja` | `#1E1E1E` | `#FFFFFF` | Hoja inferior |
| `--color-barra` | negro al 80 % | `#F2F2EF` al 85 % | Barra inferior y cabecera cuando pasa contenido por debajo; lleva desenfoque de `--desenfoque-barra` |
| `--color-velo` | negro al 60 % | negro al 40 % | Oscurece la pantalla detrás de una hoja |
| `--color-pulsado` | blanco al 6 % | negro al 6 % | Capa superpuesta al pulsar tarjetas y filas (3.5) |
| `--color-texto` | `#F5F5F0` | `#111111` | Cifras, títulos, texto |
| `--color-texto-2` | `#B4B4B4` | `#454545` | Etiquetas, unidades, texto de apoyo |
| `--color-texto-3` | `#929292` | `#606060` | Marcas de eje, texto de ejemplo en campos, texto desactivado |
| `--color-borde` | blanco al 10 % | negro al 10 % | Filete de 1 px que separa capas. No informa de nada: no necesita contraste |
| `--color-borde-fuerte` | `#757575` | `#767676` | Contorno de controles (campo, casilla, interruptor apagado, botón secundario). Cumple 3:1 |
| `--color-foco` | = texto | = texto | Contorno de foco con teclado externo |
| `--color-entreno` | `#C6F432` | `#C6F432` | Lima, relleno: botón principal de entrenamiento, disco del avatar, casilla marcada, mini-barra |
| `--color-entreno-trazo` | `#C6F432` | `#587300` | Lima como texto, línea, arco, barra o icono |
| `--color-entreno-tenue` | trazo al 14 % | trazo al 14 % | Pista de progreso y fondo de lo seleccionado. Sobre el fondo equivale a `#1C2207` / `#DCE0CE` |
| `--color-entreno-sobre` | `#000000` | `#000000` | Texto e iconos encima del relleno lima |
| `--color-nutricion` | `#FF8A1F` | `#FF8A1F` | Naranja, relleno: botón principal de nutrición, disco del avatar, casilla marcada |
| `--color-nutricion-trazo` | `#FF8A1F` | `#883F00` | Naranja como texto, línea, arco, barra o icono |
| `--color-nutricion-tenue` | trazo al 14 % | trazo al 14 % | Pista y fondo de lo seleccionado. Sobre el fondo: `#241304` / `#E3D9CE` |
| `--color-nutricion-sobre` | `#000000` | `#000000` | Texto e iconos encima del relleno naranja |
| `--color-cuerpo` | `#9AD4F0` | `#9AD4F0` | Azul hielo, relleno: solo la opción elegida del chequeo diario |
| `--color-cuerpo-trazo` | `#9AD4F0` | `#1C6F99` | Agua y recuperación como texto, arco, barra, línea o icono |
| `--color-cuerpo-tenue` | trazo al 14 % | trazo al 14 % | Pista de agua y de recuperación. Sobre el fondo: `#161E22` / `#D4E0E3` |
| `--color-cuerpo-sobre` | `#000000` | `#000000` | Texto encima del relleno azul hielo |
| `--color-peligro` | `#FF5C77` | `#FF5C77` | Rojo, relleno: botón destructivo, aviso de error |
| `--color-peligro-trazo` | `#FF5C77` | `#BD0F2C` | Mensaje de error, borde de campo no válido, icono de aviso de seguridad |
| `--color-peligro-tenue` | trazo al 14 % | trazo al 14 % | Fondo del aviso de seguridad. Sobre el fondo: `#240D11` / `#EBD2D4` |
| `--color-peligro-sobre` | `#000000` | `#000000` | Texto encima del relleno rojo |
| `--color-neutro` | `#F5F5F0` | `#111111` | Relleno del botón principal neutro (C6) |
| `--color-neutro-trazo` | = texto | = texto | Arcos, líneas y contornos de lo que no es de ningún dominio (peso, medidas, constancia) |
| `--color-neutro-tenue` | texto al 14 % | texto al 14 % | Pista neutra, selección neutra, esqueletos. Sobre el fondo: `#222222` / `#D3D3D0` |
| `--color-neutro-sobre` | `#000000` | `#FFFFFF` | Texto encima del relleno neutro |
| `--sombra-1`, `-2`, `-3` | ninguna | sombras suaves | Tarjeta; elemento flotante; hoja. En oscuro la elevación la dan la superficie y el filete (C11) |
| `--halo-entreno`, `--halo-nutricion`, `--halo-neutro` | degradado radial al 12 % | al 6 % | Halo detrás de la cifra héroe (C12). Único degradado de la app. La intensidad sale de `--halo-opacidad` |

Luminosidad relativa de los rellenos: lima 0,77, naranja 0,40 (razón 1,84:1), así que se distinguen también sin percibir el tono (C9). En el tema claro las variantes `-trazo` son lima 0,14 y naranja 0,09 (razón 1,40:1).

### 1.3 Reglas de uso

1. **Niveles.** Un elemento usa el nivel siguiente al de su contenedor: sobre el fondo, superficie 1; sobre una tarjeta, superficie 2; sobre una hoja o sobre superficie 2, superficie 3. La hoja usa `--color-hoja`, nunca una superficie numerada, porque en claro es blanca.
2. **Dominio.** Cada componente con color recibe un dominio: `entreno`, `nutricion` o `neutro` (además, `cuerpo` en datos de agua y recuperación y `peligro` en lo destructivo). El dominio elige el juego de cuatro variantes; el componente no conoce colores concretos. Un componente, un solo dominio (C5).
3. **Relleno frente a trazo.** El relleno (sin sufijo) solo se usa como fondo de algo que lleva encima texto o un icono en `-sobre`: botones, discos, casillas marcadas. Todo lo que se dibuja directamente sobre el fondo o una superficie (texto, arco, barra, línea, icono, contorno) usa `-trazo`. En oscuro valen lo mismo; en claro no.
4. **Sobre un fondo tenue**, el texto va en `--color-texto` y el icono o el contorno en `-trazo`.
5. **Texto terciario** nunca se usa en el modo sesión (no llega a 7:1) ni para avisos de seguridad (A10).
6. **En el tema claro**, el lima y el azul hielo como texto no se colocan sobre superficie 3 (4,10:1 y 4,19:1). Como icono o contorno sí (3:1).
7. **Rojo** solo para errores, borrado y seguridad. Pasarse de calorías o no cumplir se pinta en texto principal (C8).
8. **Acento escaso** (C3): acción principal, relleno de un dato de progreso, estado activo o seleccionado y logro. Nada más.

### 1.4 Contraste

Razones calculadas con la fórmula de luminosidad relativa de WCAG 2.x sobre los valores sRGB de la tabla. Los colores translúcidos (tenue, barra, capa de pulsado) se componen antes sobre la superficie que tienen debajo. Mínimos: 4,5:1 para texto y 3:1 para texto grande y elementos gráficos (C10).

**Texto neutro sobre superficies**

| Pareja | Mínimo | Oscuro | Claro |
|---|---|---|---|
| Texto principal sobre fondo | 4,5:1 | 19,20:1 | 16,84:1 |
| Texto principal sobre superficie 1 | 4,5:1 | 16,84:1 | 18,88:1 |
| Texto principal sobre superficie 2 | 4,5:1 | 15,24:1 | 15,94:1 |
| Texto principal sobre superficie 3 | 4,5:1 | 13,48:1 | 14,26:1 |
| Texto secundario sobre fondo | 4,5:1 | 10,13:1 | 8,55:1 |
| Texto secundario sobre superficie 1 | 4,5:1 | 8,89:1 | 9,59:1 |
| Texto secundario sobre superficie 2 | 4,5:1 | 8,04:1 | 8,10:1 |
| Texto secundario sobre superficie 3 | 4,5:1 | 7,11:1 | 7,24:1 |
| Texto terciario sobre fondo | 4,5:1 | 6,75:1 | 5,61:1 |
| Texto terciario sobre superficie 1 | 4,5:1 | 5,92:1 | 6,29:1 |
| Texto terciario sobre superficie 2 | 4,5:1 | 5,36:1 | 5,31:1 |
| Texto terciario sobre superficie 3 | 4,5:1 | 4,74:1 | 4,75:1 |

La hoja coincide con superficie 2 en oscuro y con superficie 1 en claro, así que sus razones son las de esas filas.

**Acento usado como texto** (variante `-trazo`)

| Pareja | Mínimo | Oscuro | Claro |
|---|---|---|---|
| Lima sobre fondo | 4,5:1 | 16,39:1 | 4,84:1 |
| Lima sobre superficie 1 | 4,5:1 | 14,38:1 | 5,43:1 |
| Lima sobre superficie 2 | 4,5:1 | 13,01:1 | 4,58:1 |
| Naranja sobre fondo | 4,5:1 | 8,91:1 | 6,79:1 |
| Naranja sobre superficie 1 | 4,5:1 | 7,81:1 | 7,61:1 |
| Naranja sobre superficie 2 | 4,5:1 | 7,07:1 | 6,43:1 |
| Azul hielo sobre fondo | 4,5:1 | 13,05:1 | 4,95:1 |
| Azul hielo sobre superficie 1 | 4,5:1 | 11,45:1 | 5,55:1 |
| Azul hielo sobre superficie 2 | 4,5:1 | 10,36:1 | 4,69:1 |
| Rojo sobre fondo | 4,5:1 | 7,05:1 | 5,73:1 |
| Rojo sobre superficie 1 | 4,5:1 | 6,18:1 | 6,43:1 |
| Rojo sobre superficie 2 | 4,5:1 | 5,60:1 | 5,42:1 |
| Rojo sobre superficie 3 (mensaje de error en una hoja) | 4,5:1 | 4,95:1 | 4,85:1 |

**Texto sobre relleno de acento** (variante `-sobre`)

| Pareja | Mínimo | Oscuro | Claro |
|---|---|---|---|
| Negro sobre lima | 4,5:1 | 16,39:1 | 16,39:1 |
| Negro sobre naranja | 4,5:1 | 8,91:1 | 8,91:1 |
| Negro sobre azul hielo | 4,5:1 | 13,05:1 | 13,05:1 |
| Negro sobre rojo | 4,5:1 | 7,05:1 | 7,05:1 |
| Texto sobre botón neutro | 4,5:1 | 19,20:1 | 18,88:1 |

**Texto sobre fondo tenue** (peor caso entre fondo, superficie 1 y superficie 2)

| Pareja | Mínimo | Oscuro | Claro |
|---|---|---|---|
| Texto principal sobre tenue lima | 4,5:1 | 10,52:1 | 13,36:1 |
| Texto secundario sobre tenue lima | 4,5:1 | 5,55:1 | 6,78:1 |
| Texto principal sobre tenue naranja | 4,5:1 | 12,01:1 | 12,91:1 |
| Texto secundario sobre tenue naranja | 4,5:1 | 6,33:1 | 6,56:1 |
| Texto principal sobre tenue azul hielo | 4,5:1 | 11,10:1 | 13,33:1 |
| Texto secundario sobre tenue azul hielo | 4,5:1 | 5,85:1 | 6,77:1 |
| Texto principal sobre tenue rojo | 4,5:1 | 12,56:1 | 12,55:1 |
| Texto secundario sobre tenue rojo | 4,5:1 | 6,63:1 | 6,37:1 |
| Texto principal sobre tenue neutro | 4,5:1 | 10,10:1 | 11,85:1 |
| Texto secundario sobre tenue neutro | 4,5:1 | 5,33:1 | 6,02:1 |

**Barra de navegación** (fondo translúcido)

| Pareja | Mínimo | Oscuro | Claro |
|---|---|---|---|
| Etiqueta inactiva (texto secundario), barra sobre el fondo | 4,5:1 | 10,13:1 | 8,55:1 |
| Etiqueta activa neutra (texto principal), barra sobre el fondo | 4,5:1 | 19,20:1 | 16,84:1 |
| Etiqueta activa lima, barra sobre el fondo | 4,5:1 | 16,39:1 | 4,84:1 |
| Etiqueta activa naranja, barra sobre el fondo | 4,5:1 | 8,91:1 | 6,79:1 |
| Etiqueta inactiva, peor caso | 3:1 | 6,28:1 | 6,21:1 |
| Etiqueta activa lima, peor caso | 3:1 | 10,16:1 | 3,52:1 |
| Etiqueta activa naranja, peor caso | 3:1 | 5,52:1 | 4,93:1 |

El peor caso supone una mancha continua del color del texto principal pasando justo por debajo de la etiqueta, sin contar el desenfoque, que en la práctica lo suaviza. Es un estado de paso durante el desplazamiento; en reposo, la barra queda sobre el fondo.

**Arcos, barras, líneas e iconos de acento** (variante `-trazo`)

| Pareja | Mínimo | Oscuro | Claro |
|---|---|---|---|
| Lima sobre fondo / superficie 1 / superficie 2 | 3:1 | 16,39 / 14,38 / 13,01 | 4,84 / 5,43 / 4,58 |
| Lima sobre su pista tenue (peor superficie) | 3:1 | 8,98:1 | 3,84:1 |
| Naranja sobre fondo / superficie 1 / superficie 2 | 3:1 | 8,91 / 7,81 / 7,07 | 6,79 / 7,61 / 6,43 |
| Naranja sobre su pista tenue (peor superficie) | 3:1 | 5,57:1 | 5,21:1 |
| Azul hielo sobre fondo / superficie 1 / superficie 2 | 3:1 | 13,05 / 11,45 / 10,36 | 4,95 / 5,55 / 4,69 |
| Azul hielo sobre su pista tenue (peor superficie) | 3:1 | 7,54:1 | 3,92:1 |
| Rojo sobre fondo / superficie 1 / superficie 2 | 3:1 | 7,05 / 6,18 / 5,60 | 5,73 / 6,43 / 5,42 |
| Neutro sobre su pista tenue (peor superficie) | 3:1 | 10,10:1 | 11,85:1 |
| Lima o azul hielo como icono sobre superficie 3 | 3:1 | 11,50 / 9,16 | 4,10 / 4,19 |

**Bordes y elementos gráficos neutros**

| Pareja | Mínimo | Oscuro | Claro |
|---|---|---|---|
| Borde fuerte sobre fondo | 3:1 | 4,56:1 | 4,05:1 |
| Borde fuerte sobre superficie 1 | 3:1 | 4,00:1 | 4,54:1 |
| Borde fuerte sobre superficie 2 | 3:1 | 3,62:1 | 3,83:1 |
| Borde fuerte sobre superficie 3 | 3:1 | 3,20:1 | 3,43:1 |
| Mando del interruptor apagado (texto secundario) sobre superficie 3 | 3:1 | 7,11:1 | 7,24:1 |
| Icono negro sobre lima / naranja (casilla, interruptor, avatar) | 3:1 | 16,39 / 8,91 | 16,39 / 8,91 |
| Línea de objetivo del gráfico (texto terciario) sobre superficie 1 | 3:1 | 5,92:1 | 6,29:1 |
| Punto de aviso (texto principal) sobre la barra | 3:1 | 19,20:1 | 16,84:1 |

**Estados**

| Pareja | Mínimo | Oscuro | Claro |
|---|---|---|---|
| Texto secundario sobre tarjeta pulsada (capa del 6 %) | 4,5:1 | 7,67:1 | 8,41:1 |
| Texto desactivado (terciario) sobre relleno desactivado (superficie 3) | 4,5:1 | 4,74:1 | 4,75:1 |
| Contenido atenuado al 60 %: texto principal sobre superficie 1 | 4,5:1 | 6,61:1 | 4,95:1 |
| Contenido atenuado al 60 %: texto secundario sobre superficie 1 | 4,5:1 | 3,94:1 (no cumple) | 3,23:1 (no cumple) |

La última fila es el motivo de la regla del apartado 6.2: dentro de un bloque atenuado todo el texto va en `--color-texto`.

**Modo sesión y prueba de nivel** (siempre tema oscuro; mínimo 7:1 para texto y cifras, C10)

| Pareja | Mínimo | Razón |
|---|---|---|
| Texto principal sobre fondo | 7:1 | 19,20:1 |
| Texto secundario sobre fondo | 7:1 | 10,13:1 |
| Lima sobre fondo | 7:1 | 16,39:1 |
| Negro sobre lima (botón «Serie hecha», cambio de fondo al acabar el descanso) | 7:1 | 16,39:1 |
| Texto principal sobre superficie 2 (botones − y +) | 7:1 | 15,24:1 |
| Texto terciario sobre fondo | 7:1 | 6,75:1: prohibido en modo sesión |

**Peor contraste medido.** Tema oscuro: 4,74:1 en texto (terciario sobre superficie 3) y 3,20:1 en gráficos (borde fuerte sobre superficie 3). Tema claro: 4,58:1 en texto (lima sobre superficie 2) y 3,43:1 en gráficos (borde fuerte sobre superficie 3). El paso por la barra en el peor caso baja a 3,52:1 en claro, por encima del mínimo de 3:1 que se le exige a ese estado transitorio.

**Lo que no llega a 3:1 y por qué se acepta.** En el tema claro, el contorno de los rellenos de acento contra el fondo es bajo (lima 1,08 a 1,28; naranja 1,99 a 2,36; azul hielo 1,36 a 1,61; rojo 2,52 a 2,98). No se usa como señal: un botón o un disco se reconocen por el texto o el glifo negro que llevan encima (8,91:1 como mínimo). Por eso un relleno nunca aparece vacío, sin texto ni icono. Las superficies entre sí (1,11 a 1,18) tampoco son señal: las separa el filete y, en claro, la sombra.

### 1.5 Modo sesión siempre en oscuro

El contenedor del modo sesión y el de la prueba de nivel llevan `data-tema="oscuro"`. Motivo: el director pide negro puro y 7:1, y en claro el lima como texto se queda en 4,84:1. Dentro solo hay lima, texto principal y texto secundario.

---

## 2. Tipografía

### 2.1 Familias

| Papel | Familia | Token |
|---|---|---|
| Cifras, títulos, etiquetas de cifra, logotipo | Barlow Condensed | `--fuente-cifras` |
| Todo lo demás | La del sistema (San Francisco en el iPhone) | `--fuente-texto` |

Pila de respaldo de las cifras si la fuente no ha cargado: Avenir Next Condensed y DIN Condensed (ambas vienen con iOS), Arial Narrow y, al final, la del sistema.

### 2.2 Fuente de cifras: Barlow Condensed

| | |
|---|---|
| Paquete npm | `@fontsource/barlow-condensed` (comprobada la versión 5.3.0) |
| Licencia | SIL Open Font License 1.1 (OFL-1.1). Anotar en `docs/licencias.md` al instalar |
| Pesos necesarios | 600 (todo) y 700 (solo el logotipo) |
| Peso en disco | 22,3 KB y 22,4 KB (`.woff2`, subconjunto latino) |

Lo que hay que añadir, sin instalar nada todavía:

```
npm install @fontsource/barlow-condensed
```

```ts
// src/main.tsx
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import './styles/tokens.css';
```

Se importan los archivos `latin-…` y no `600.css` a secas para que la app incluya solo el subconjunto latino (cubre el español completo) y no los de vietnamita y latino extendido. Vite copia los `.woff2` a la compilación y la configuración actual de Workbox ya los guarda para funcionar sin conexión.

Por qué esta y no las otras candidatas del director:

- **Barlow Condensed** tiene carácter deportivo (nace de la rotulación de carreteras y matrículas) y terminales ligeramente redondeados que casan con la geometría de anillos y cápsulas. Vista en pantalla a los tamaños de esta escala: 1 con bandera, 7 sin barra, cero sin barra, y 6, 8 y 9 bien diferenciados (T1).
- Comprobado sobre los archivos del paquete: las cifras por defecto son proporcionales (anchos de 274 a 459 milésimas), pero incluye la función OpenType `tnum`, con la que las diez cifras miden lo mismo (475 milésimas en 600, 498 en 700). **Por eso toda cifra debe llevar `font-variant-numeric: var(--cifra-numeros)`.**
- **Saira Condensed**, descartada: su paquete no incluye `tnum` y sus cifras son proporcionales (299 a 489), así que bailarían al contar.
- **Archivo**, descartada sin medir: su versión condensada solo existe como eje de anchura dentro del paquete variable, un archivo mayor para usar un único ancho.

Caracteres que el subconjunto no trae y que el navegador pinta con la fuente del sistema: `≈`, `≤`, `≥`, las flechas y los espacios finos. Consecuencias: el signo `≈` de lo aproximado y los `≤5` y `≥9` del chequeo se verán en San Francisco junto a cifras en Barlow (aceptable; revisar en el iPhone); las flechas de «antes → después» se dibujan con un icono, no con un carácter; y la separación entre cifra y unidad se hace con margen, no con un espacio fino (ver 2.4).

### 2.3 Escala

Cifras: familia de cifras, peso 600, interlineado 1, tabulares. No cambian con el ajuste de tamaño de texto (T7).

| Nivel | Token | Tamaño | Unidad | Uso |
|---|---|---|---|---|
| Temporizador | `--cifra-temporizador` · `--tipo-cifra-temporizador` | 120 px | — | Cuenta atrás del descanso |
| Héroe | `--cifra-heroe` · `--tipo-cifra-heroe` | 80 px | `--unidad-heroe`, 36 px | Una por pantalla |
| Bloque | `--cifra-bloque` · `--tipo-cifra-bloque` | 40 px | `--unidad-bloque`, 18 px | Las tres cifras bajo el anillo, resúmenes |
| Fila | `--cifra-fila` · `--tipo-cifra-fila` | 22 px | `--unidad-fila`, 15 px | Valores en filas y barras |

Altura real de las mayúsculas y cifras: el 70 % del tamaño. Héroe: 56 px, unos 9,5 mm en esta pantalla, por encima de los 8 mm que el director pide para leer a un metro. Temporizador: 84 px, unos 14 mm.

Texto: escala cerrada. Los tamaños se multiplican por `--texto-escala` (1, 1,15 o 1,3 según `data-texto` sin valor, `"grande"` o `"muy-grande"` en `<html>`; A5).

| Nivel | Atajo `font` | Familia | Tamaño / interlineado | Peso | Uso |
|---|---|---|---|---|---|
| Título 1 | `--tipo-titulo-1` | Cifras | 30 / 34 | 600 | Título de pantalla raíz |
| Título 2 | `--tipo-titulo-2` | Cifras | 24 / 28 | 600 | Título de hoja, de la tarjeta «Ahora» y de estado vacío; nombre del ejercicio; texto del botón de sesión |
| Cuerpo | `--tipo-cuerpo` · `--tipo-cuerpo-fuerte` | Sistema | 17 / 24 | 400 · 600 | Texto, burbujas, campos; en 600, botones y títulos de tarjeta y de fila |
| Secundario | `--tipo-secundario` · `--tipo-secundario-fuerte` | Sistema | 15 / 20 | 400 · 600 | Apoyo; en 600, chips y botón compacto |
| Nota | `--tipo-nota` · `--tipo-nota-fuerte` | Sistema | 13 / 18 | 400 · 600 | Mínimo absoluto: ejes, pies, ayudas; en 600, pestañas y etiquetas de estado |
| Etiqueta | `--tipo-etiqueta` | Cifras | 15 / 16 | 600 | Rótulo de una cifra (`PROTEÍNA`, `QUEDAN HOY`) |

Pesos: `--peso-normal` (400), `--peso-fuerte` (600) y `--peso-logo` (700, solo en el logotipo: la palabra TÁNDEM en la familia de cifras, color de texto principal).

Los atajos `--tipo-…` son la forma normal de usar la escala. Si hace falta una propiedad suelta, cada nivel de texto tiene además `--texto-<nivel>-tam` y `--texto-<nivel>-alto` (por ejemplo, `--texto-cuerpo-tam` y `--texto-cuerpo-alto`), y las cifras comparten `--cifra-interlineado`.

### 2.4 Reglas

- `font: var(--tipo-…)` reinicia `font-variant-numeric`. En toda cifra, escribir **después** `font-variant-numeric: var(--cifra-numeros)`.
- La etiqueta lleva `text-transform: uppercase` y `letter-spacing: var(--texto-etiqueta-espaciado)`. El texto se guarda en minúsculas («Quedan hoy»): las versales las pone el estilo (voz, 1.6). Máximo dos palabras (T4).
- Cifra y unidad son dos elementos en la misma línea de base. La unidad va en la familia de cifras, peso 600, color `--color-texto-2`, separada con `margin-inline-start` de `--esp-4` (fila y bloque) o `--esp-8` (héroe). Para lectores de pantalla y al copiar, el texto real lleva un espacio sin corte normal.
- Una cifra nunca se parte ni se trunca: `white-space: nowrap` (T7).
- Ningún texto por debajo de 13 px. Ninguna frase en mayúsculas.
- El texto de interfaz no es seleccionable; el de las burbujas del chat y el de los errores sí, para poder copiarlo.

---

## 3. Espaciado, radios, elevación, tamaños y capas

### 3.1 Espaciado

Escala cerrada: `--esp-4`, `--esp-8`, `--esp-12`, `--esp-16`, `--esp-20`, `--esp-24`, `--esp-32`, `--esp-48` (el número es el valor en píxeles).

| Uso | Token |
|---|---|
| Margen lateral del contenido | `--esp-margen` (20) |
| Relleno interior de tarjeta y de hoja | `--esp-20` |
| Separación entre tarjetas | `--esp-12` |
| Separación entre bloques de una pantalla | `--esp-24` |
| Separación mínima entre zonas de toque (A1) | `--esp-8`; en modo sesión, `--esp-16` |
| Entre icono y texto | `--esp-8` |
| Entre etiqueta y cifra | `--esp-4` |

### 3.2 Radios

| Token | Valor | Uso |
|---|---|---|
| `--radio-s` | 8 | Etiquetas de estado, casillas, bloques de esqueleto, esquina de cola de las burbujas |
| `--radio-m` | 16 | Campos, miniaturas, mini-barra |
| `--radio-l` | 24 | Tarjetas, burbujas, avisos |
| `--radio-xl` | 32 | Esquinas superiores de la hoja inferior |
| `--radio-pildora` | 999 | Botones, chips, barras, interruptor, selector segmentado |

### 3.3 Elevación

| Nivel | Qué | Oscuro | Claro |
|---|---|---|---|
| 0 | Fondo | `--color-fondo` | `--color-fondo` |
| 1 | Tarjeta | `--color-superficie-1` + filete | Blanco + filete + `--sombra-1` |
| 2 | Flotante: botón fijo, mini-barra, aviso | Su relleno + filete | Su relleno + `--sombra-2` |
| 3 | Hoja | `--color-hoja` + filete superior + velo | Blanco + `--sombra-3` + velo |

Filete: `var(--grosor-filete) solid var(--color-borde)`. Las sombras nunca se animan (5.2 de movimiento).

Halo: un elemento de 320 × 320 centrado detrás de la cifra héroe, con `background: var(--halo-<dominio>)`, sin interacción. El dominio es el de la acción principal de la pantalla. De noche (21:00-4:59) se apaga con opacidad 0. Su cambio de color es un fundido entre dos capas (3.21).

### 3.4 Tamaños táctiles y alturas

| Token | Valor | Uso |
|---|---|---|
| `--toque-min` | 44 | Zona de toque mínima de cualquier control, aunque lo visible sea menor |
| `--toque-sesion` | 64 | Zona de toque mínima en modo sesión y prueba de nivel |
| `--alto-control-s` | 44 | Botón compacto, chip, selector segmentado |
| `--alto-control-m` | 52 | Botón, campo de texto, chip grande |
| `--alto-control-l` | 72 | Botón principal del modo sesión |
| `--alto-cabecera` | 56 | Cabecera, sin contar la zona segura |
| `--alto-barra` | 56 | Barra inferior, sin contar la zona segura |
| `--alto-mini-barra` | 52 | Mini-barra de sesión en curso |
| `--cabecera-total`, `--barra-total` | calculados | Altura con su zona segura incluida |

Zonas seguras: `--zona-arriba`, `--zona-abajo`, `--zona-izquierda`, `--zona-derecha` (`env(safe-area-inset-*)`). Nada interactivo dentro de `--zona-abajo`. Alturas de pantalla con `dvh`, nunca `vh`.

### 3.5 Capas

`--capa-base` (0) · `--capa-fija` (10: cabecera y botón fijo) · `--capa-barra` (20: barra inferior y mini-barra) · `--capa-completa` (30: modo sesión, cuestionario, revisión, cámara) · `--capa-velo` (40) · `--capa-hoja` (50) · `--capa-aviso` (60).

### 3.6 Movimiento

`tokens.css` incluye todos los tokens de `03-movimiento.md` con sus nombres y valores exactos (duraciones, curvas, los cuatro muelles como números sin unidad, escalas, distancias y gestos), y los dos mecanismos de movimiento reducido del apartado 6 de ese documento: la preferencia del iPhone (salvo `data-movimiento="completo"`) y `data-movimiento="reducido"`. No se ha añadido ni cambiado ningún valor.

---

## 4. Iconos

| | |
|---|---|
| Juego | Phosphor Icons |
| Paquete npm | `@phosphor-icons/react` (comprobada la versión 2.1.10; admite React 19) |
| Licencia | MIT. Anotar en `docs/licencias.md` al instalar |
| Importación | `import { HouseIcon } from '@phosphor-icons/react';` |

Por qué este: es el único de los juegos libres habituales que ofrece **cada** icono en contorno y en relleno, que es justo la señal que el director pide para la pestaña activa sin depender del color. Sus formas son redondas y de trazo uniforme, como el anillo.

Uso:

- Tres pesos y ninguno más: `regular` (por defecto), `bold` (iconos de 16 y 20 px sobre un relleno de acento, y todo el modo sesión) y `fill` (pestaña activa y estados seleccionados).
- Tamaños: `--icono-xs` 16, `--icono-s` 20, `--icono-m` 24, `--icono-l` 32. El color es siempre `currentColor`.
- Los nombres llevan el sufijo `Icon` (los nombres sin sufijo están marcados como obsoletos en esta versión).
- Un icono sin texto al lado lleva siempre nombre accesible (`aria-label` en su botón).

### 4.1 Pestañas

| Pestaña | Icono | Inactiva | Activa |
|---|---|---|---|
| Hoy | `HouseIcon` | `regular`, texto secundario | `fill`, texto principal |
| Dieta | `BowlFoodIcon` | `regular`, texto secundario | `fill`, naranja (`-trazo`) |
| Entreno | `BarbellIcon` | `regular`, texto secundario | `fill`, lima (`-trazo`) |
| Progreso | `ChartLineUpIcon` | `regular`, texto secundario | `fill`, texto principal |
| Expertos | `ChatsCircleIcon` | `regular`, texto secundario | `fill`, texto principal |
| Perfil (cabecera) | Inicial o foto; sin dato, `UserIcon` | — | — |

### 4.2 Acciones y conceptos frecuentes

| Para | Icono | Para | Icono |
|---|---|---|---|
| Añadir, sumar | `PlusIcon` | Quitar, restar | `MinusIcon` |
| Hecho, visto | `CheckIcon` | Cerrar | `XIcon` |
| Atrás | `CaretLeftIcon` | Entrar a un detalle | `CaretRightIcon` |
| Desplegar, minimizar | `CaretDownIcon` | Antes → después | `ArrowRightIcon` |
| Deshacer | `ArrowCounterClockwiseIcon` | Reintentar, recalcular, sincronizar | `ArrowsClockwiseIcon` |
| Cambiar comida o ejercicio | `SwapIcon` | Mover de día, reordenar | `ArrowsDownUpIcon` |
| Editar | `PencilSimpleIcon` | Borrar | `TrashIcon` |
| Buscar | `MagnifyingGlassIcon` | Más opciones | `DotsThreeIcon` |
| Escanear código | `BarcodeIcon` | Foto del plato, cámara | `CameraIcon` |
| Enviar mensaje | `PaperPlaneRightIcon` | Lista de ejercicios | `ListBulletsIcon` |
| Lista de la compra | `BasketIcon` | Favorito | `HeartIcon` |
| Agua | `DropIcon` | Sueño | `MoonIcon` |
| Energía | `LightningIcon` | Sensaciones | `PulseIcon` |
| Racha | `FlameIcon` | Récord | `TrophyIcon` |
| Hito | `MedalIcon` | Descanso, duración | `TimerIcon` |
| Saltar | `SkipForwardIcon` | Ampliar demostración | `ArrowsOutSimpleIcon` |
| Peso corporal | `ScalesIcon` | Medidas | `RulerIcon` |
| Fotos | `ImagesIcon` | Pasos | `FootprintsIcon` |
| Historial | `ClockCounterClockwiseIcon` | Biblioteca de ejercicios | `BooksIcon` |
| Calendario | `CalendarBlankIcon` | Añadir al calendario | `CalendarPlusIcon` |
| Exportar copia | `ExportIcon` | Restaurar copia | `UploadSimpleIcon` |
| Clave de IA | `KeyIcon` | Ajustes | `GearSixIcon` |
| Sonido activado / apagado | `SpeakerHighIcon` / `SpeakerSlashIcon` | Linterna del escáner | `FlashlightIcon` |
| Sin conexión | `WifiSlashIcon` | Información | `InfoIcon` |
| Error | `WarningCircleIcon` | Aviso de salud o seguridad | `WarningIcon` |
| Comprobado por el motor | `SealCheckIcon` | Lo que recuerda el experto | `BrainIcon` |
| Copiar resumen | `CopyIcon` | Pegar plan | `ClipboardTextIcon` |
| De viaje | `AirplaneTiltIcon` | Enfermedad | `ThermometerIcon` |
| Poco tiempo | `HourglassMediumIcon` | Escribir el código a mano | `KeyboardIcon` |
| Glifo de entrenamiento en línea | `CaretDoubleUpIcon` | Glifo de nutrición en línea | `LeafIcon` |

Los 66 iconos que cita este documento se han comprobado, nombre a nombre, contra la lista de archivos de la versión 2.1.10. Las dos familias de forma del director se respetan al elegir: entrenamiento con iconos de rectas y ángulos (`BarbellIcon`, `LightningIcon`, `CaretDoubleUpIcon`, `TimerIcon`) y nutrición con iconos de curvas (`BowlFoodIcon`, `DropIcon`, `LeafIcon`, `BasketIcon`).

---

## 5. Icono de la app y avatares

### 5.1 Icono (`public/icono.svg`)

Lienzo de 512 × 512, fondo `#000000` a sangre, sin esquinas redondeadas ni transparencia. Coordenadas del director reducidas a la mitad:

| Elemento | Trazado | Color |
|---|---|---|
| Mitad superior derecha | `M190.25 121.2 A150 150 0 0 1 390.8 321.75`, trazo de 56, extremos redondeados | `#C6F432` |
| Mitad inferior izquierda | `M321.75 390.8 A150 150 0 0 1 121.2 190.25`, trazo de 56, extremos redondeados | `#FF8A1F` |
| Punto central | Círculo, centro (256, 256), radio 28 | `#F5F5F0` |

El dibujo ocupa el 69,5 % central (radio exterior de 178 sobre 256), dentro del 80 % que exige un icono «maskable». Sin texto, filtros ni degradados. Los PNG que piden `index.html` y el manifiesto (`apple-touch-icon.png`, `pwa-192x192.png`, `pwa-512x512.png`, `maskable-icon-512x512.png`) se generan a partir de este archivo; no forman parte de esta entrega.

Versión de un solo color (arranque, estados vacíos): los mismos tres elementos en `--color-texto`, dibujados en línea por el componente.

### 5.2 Emblemas de los expertos (`src/recursos/`)

Cada archivo contiene **solo el glifo**, en `currentColor`, sobre un lienzo de 64 × 64 transparente. El disco lo dibuja la interfaz. Así un único archivo sirve para todos los estados.

| | Entrenador (Tomás) | Nutricionista (Nuria) |
|---|---|---|
| Archivo | `avatar-entrenador.svg` | `avatar-nutricionista.svg` |
| Glifo | Dos polilíneas (20,32)-(32,20)-(44,32) y (20,46)-(32,34)-(44,46), trazo de 7, extremos rectos, unión en pico | Hoja `M20 44 A20 20 0 0 1 44 20 A20 20 0 0 1 20 44 Z`; el nervio de (25,39) a (37,27) y 3 de ancho es un hueco |
| Dominio | `entreno` | `nutricion` |

Para que `currentColor` funcione, el SVG tiene que estar en línea en el documento (por ejemplo, importándolo con `?raw` o copiándolo a un componente); con `<img>` saldría en negro. La especificación del componente está en 6.20.

---

## 6. Componentes

### 6.1 Convenciones

- **Dominio:** donde dice `<dominio>` se sustituye por `entreno`, `nutricion` o `neutro` (y `cuerpo` o `peligro` cuando se indique).
- **Sin «hover»** ni resaltado de toque del navegador. La respuesta empieza en `pointerdown`.
- **Zona de toque:** si lo visible mide menos de 44 px, la zona de toque se amplía hasta `--toque-min` sin cambiar el dibujo.
- **VoiceOver:** cada componente dice qué es y su valor en texto (A6). El color nunca es la única señal (A4): se indica en cada componente cuál es la otra.

### 6.2 Estados comunes

Salvo que el componente diga otra cosa:

| Estado | Tratamiento |
|---|---|
| Normal | El descrito en el componente |
| Pulsado | Botones y chips: escala `--mov-escala-boton`. Tarjetas y filas: escala `--mov-escala-tarjeta` y capa `--color-pulsado` encima. Bajada en `--mov-dur-toque`, vuelta con el muelle `toque` (3.5). Con movimiento reducido, solo la capa |
| Desactivado | Relleno `--color-superficie-3`, texto e icono `--color-texto-3`, sin color de acento ni contorno. No se anima. Si el motivo es la falta de conexión o el tope de IA, se escribe debajo en nota (A11) |
| Cargando | Indicador giratorio de 20 px (trazo de 2,5 px, `currentColor`, una vuelta cada 800 ms, lineal; 3.19) en lugar del texto, conservando el ancho. Los bloques de contenido usan esqueleto (6.22) |
| Vacío | Estado vacío (6.23), a tamaño completo o compacto |
| Error | Contorno de `--grosor-contorno` en `--color-peligro-trazo`, icono `WarningCircleIcon` y mensaje en nota de color `--color-peligro-trazo`: qué ha pasado y qué hacer. Siempre icono y texto, nunca solo el color |
| Atenuado | Contenido ya hecho o que hoy no pide nada: opacidad `--opacidad-atenuado`. Dentro de un bloque atenuado **todo el texto pasa a `--color-texto`**, para que siga por encima de 4,5:1 |
| Foco | Solo con teclado externo: contorno de 2 px en `--color-foco`, separado 2 px |

### 6.3 Botón

Cápsula (`--radio-pildora`). Texto en una línea, sin punto final, hasta 22 caracteres.

| Tamaño | Alto | Relleno lateral | Texto | Icono opcional |
|---|---|---|---|---|
| Compacto | `--alto-control-s` (44) | `--esp-16` | `--tipo-secundario-fuerte` | `--icono-s`, a `--esp-8` del texto |
| Normal | `--alto-control-m` (52) | `--esp-24` | `--tipo-cuerpo-fuerte` | `--icono-s` |
| Sesión | `--alto-control-l` (72) | `--esp-24` | `--tipo-titulo-2` | `--icono-l` |

Ancho mínimo de 88 px. El botón principal de una pantalla va a todo el ancho del contenido.

| Variante | Fondo | Texto e icono | Contorno | Cuándo |
|---|---|---|---|---|
| Principal de dominio | `--color-<dominio>` | `--color-<dominio>-sobre` | — | La acción principal de una pantalla de entrenamiento (lima) o de nutrición (naranja). Una por pantalla |
| Principal neutro | `--color-neutro` | `--color-neutro-sobre` | — | La acción principal en pantallas neutras (C6) |
| Secundario | Transparente | `--color-texto` | `--grosor-contorno` en `--color-borde-fuerte`; si representa la acción principal rebajada (día de descanso), en `--color-<dominio>-trazo` | Alternativa junto a un principal; «Guardar copia» cuando no toca |
| Texto | Transparente | `--color-<dominio>-trazo` (neutro: `--color-texto`), peso 600, sin subrayado | — | Acciones de tercer nivel: «Hoy no puedo seguir el plan», «Deshacer», «Ahora no». Alto de 44, relleno lateral de `--esp-12` |
| Destructivo | `--color-peligro` | `--color-peligro-sobre` | — | Solo dentro de una confirmación de borrado o de restauración |
| De icono | Transparente, o `--color-superficie-2` si va sobre una tarjeta | `--color-texto`, icono de `--icono-m` | — | Círculo de 44. Atrás, cerrar, lista de la compra, cámara |

Botón principal fijo sobre la barra: posición fija, a `--esp-12` por encima de `--barra-total` (y de la mini-barra si está visible), márgenes `--esp-margen`, `--capa-fija`, `--sombra-2`. El contenido de la pantalla deja debajo un hueco de 88 px para no quedar tapado.

Botones − y + (modo sesión y cantidades): círculo de 64 (`--toque-sesion`), fondo `--color-superficie-2`, contorno de `--grosor-contorno` en `--color-borde-fuerte`, icono `MinusIcon` o `PlusIcon` de `--icono-l` en peso `bold` y color `--color-texto`. Separación de `--esp-16`. Mantener pulsado repite el paso acelerando; el cambio de la cifra sigue 3.22.

Mantener pulsado («Terminar sesión»): botón secundario; mientras se mantiene, una capa `--color-neutro-tenue` lo recorre de izquierda a derecha con `translateX` durante 1 s, lineal. Si se suelta antes, la capa vuelve en `--mov-dur-rapida`.

Estados:

- **Pulsado:** escala `--mov-escala-boton`; con movimiento reducido, capa `--color-pulsado`.
- **Desactivado:** principal y destructivo, fondo `--color-superficie-3` y texto `--color-texto-3`; secundario, contorno `--color-borde` y texto `--color-texto-3`; de texto, `--color-texto-3`.
- **Cargando:** indicador giratorio en el color del texto; el botón conserva su ancho y no admite toques.
- **Vacío:** no aplica.
- **Error:** el botón no cambia de color; vuelve a su estado normal y el fallo se comunica con un aviso (6.21).

### 6.4 Tarjeta

| | |
|---|---|
| Medidas | Ancho del contenido (400). Relleno `--esp-20`. Radio `--radio-l`. Separación entre tarjetas `--esp-12` |
| Tokens | Fondo `--color-superficie-1`, filete `--color-borde`, `--sombra-1` |
| Contenido | Título en `--tipo-cuerpo-fuerte`; apoyo en `--tipo-secundario` y `--color-texto-2`; como máximo una cifra de bloque |
| Variantes | Informativa (no se pulsa). Pulsable: toda la tarjeta abre un detalle y lleva `CaretRightIcon` de `--icono-s` en `--color-texto-3` a la derecha |

Estados: **pulsado**, solo la pulsable (escala `--mov-escala-tarjeta` y capa `--color-pulsado`); **desactivado**, textos en `--color-texto-3` y sin respuesta al toque; **cargando**, esqueleto con la forma del contenido; **vacío**, estado vacío compacto dentro; **error**, fila con `WarningCircleIcon`, mensaje y botón de texto «Reintentar»; **atenuado** (comida hecha), según 6.2 y con `CheckIcon`.

### 6.5 Tarjeta «Ahora»

Una tarjeta con una sola cosa: lo siguiente que toca. Es de un único dominio.

| Zona | Especificación |
|---|---|
| Contenedor | Como la tarjeta (6.4). No es pulsable entera: se pulsan sus botones |
| Cabecera | Glifo del dominio (`CaretDoubleUpIcon` o `LeafIcon`, `--icono-s`, `--color-<dominio>-trazo`) y etiqueta «Ahora» (`--tipo-etiqueta`, `--color-texto-2`), separados `--esp-8` |
| Título | `--tipo-titulo-2`, `--color-texto`, hasta dos líneas. A `--esp-8` de la cabecera |
| Apoyo | `--tipo-secundario`, `--color-texto-2`, una línea. A `--esp-4` del título |
| Botón principal | Normal (52), a todo el ancho, del dominio. A `--esp-16` del apoyo |
| Botón de texto | Neutro, centrado, a `--esp-4` del principal |

| Contenido | Dominio | Botón |
|---|---|---|
| Sesión a medias | `entreno` | «Seguir con la sesión» |
| Retomar | El del experto, con su avatar de `--avatar-m` en lugar del glifo | Chips de respuesta y «Ver el plan nuevo» |
| Chequeo diario | `cuerpo` | Sin botón principal: tres filas del selector de cinco pasos (6.13) y el botón de texto «Ahora no» |
| Empezar sesión | `entreno` | «Empezar sesión» |
| Comida | `nutricion` | «Marcar como hecha» |
| Día completo | `neutro` | Sin botón principal; `CheckIcon` y resumen |

Estados: **pulsado**, el de sus botones; **desactivado**, no aplica; **cargando**, esqueleto de cabecera, dos líneas de título y un bloque de 52 de alto; **vacío**, «Todavía no hay plan» con el botón neutro «Completar perfil»; **error**, no aplica (la decide el motor, sin red). El cambio de contenido sigue 3.21.

### 6.6 Anillo de progreso

SVG. Pista circular completa en `--color-<dominio>-tenue`; relleno en `--color-<dominio>-trazo`, extremos redondeados, desde las doce y en sentido horario.

| Tamaño | Diámetro | Trazo | Centro |
|---|---|---|---|
| Pequeño | `--anillo-s` (44) | `--anillo-s-trazo` (5) | Vacío o un icono de `--icono-s` |
| Mediano | `--anillo-m` (120) | `--anillo-m-trazo` (12) | Cifra de bloque y etiqueta |
| Descanso | `--anillo-descanso` (304) | `--anillo-descanso-trazo` (16) | Ver 6.25 |

El radio del trazado es (diámetro − trazo) / 2.

| Valor | Qué se ve |
|---|---|
| 0 | Solo la pista. El trazado de relleno se oculta (con extremos redondeados, un trazo de longitud cero dibuja un punto) |
| Entre 0 y 100 % | Arco proporcional |
| 100 % | Círculo cerrado y `CheckIcon` en `bold`, color `--color-<dominio>-sobre`, dentro del extremo final. Pulso de 3.6 |
| Más del 100 % | Círculo cerrado y marca de desbordamiento: un punto del color de la superficie de debajo, de diámetro igual al 40 % del trazo, centrado en el extremo final. La cifra muestra el exceso con signo. Sin rojo (C8) |

Estados: **pulsado**, si lleva a otra pantalla, opacidad `--opacidad-atenuado` mientras dura el toque; **desactivado** (día de descanso), solo la pista, a opacidad `--opacidad-atenuado`; **cargando**, solo la pista en `--color-neutro-tenue`, con el latido del esqueleto; **vacío**, solo la pista y la cifra del objetivo; **error**, no aplica. Lectura para VoiceOver: «Proteína: 92 de 140 gramos».

#### Anillo partido de la pantalla Hoy

La misma forma del icono, con el trazo adelgazado para que quepa la cifra héroe.

| | |
|---|---|
| Lienzo | `--anillo-dia` (232 × 232), `viewBox="0 0 232 232"`, centro (116, 116) |
| Trazo | `--anillo-dia-trazo` (20), extremos redondeados, radio del trazado 106 |
| Mitad lima (arriba a la derecha) | `M41.05 41.05 A106 106 0 0 1 190.95 190.95` (180°, de las diez y media a las cuatro y media) |
| Mitad naranja (abajo a la izquierda) | `M190.95 190.95 A106 106 0 0 1 41.05 41.05` |
| Parte visible | Cada trazado lleva `pathLength="1"`. La pista ocupa de 0,075 a 0,925 (`stroke-dasharray="0.85 1"` y `stroke-dashoffset="-0.075"`): un arco de 153° que deja dos huecos visibles de unos 16°, en diagonal, como en el icono |
| Relleno | Empieza en 0,075 y llega hasta 0,075 + 0,85 × progreso, en sentido horario (3.6) |
| Colores | Pistas en `-tenue` y rellenos en `-trazo` de `entreno` y `nutricion`. Es una de las tres excepciones a «un componente, un acento» (C5) |
| Centro | Cifra héroe en `--color-texto` y, debajo a `--esp-8`, etiqueta de dos palabras con la unidad («kcal quedan»), en `--color-texto-2`. Hueco interior de 192 de diámetro: caben cuatro caracteres a 80 px (152 px de ancho en una cuerda de 175) |
| Halo | 320 × 320 centrado detrás, del dominio de la tarjeta «Ahora» |
| Toque | La mitad superior derecha del cuadrado lleva a Entrenamiento y la inferior izquierda a Dieta, partidas por la diagonal de los huecos |

| Estado | Qué se ve |
|---|---|
| Vacío (primer día) | Las dos pistas; en el centro, el objetivo completo |
| En marcha | Los rellenos avanzan y la cifra baja |
| Una mitad cumplida | Su relleno llega a 0,925 y muestra `CheckIcon` (`--icono-xs`, `bold`, `-sobre`) dentro del extremo final |
| Día completo | Pista y relleno de las dos mitades pasan a ocupar de 0 a 1: los huecos se cierran y queda un anillo entero. Una sola celebración |
| Calorías por encima | Mitad naranja llena con la marca de desbordamiento (punto de 8 px del color del fondo en el extremo final); cifra con signo (`+120`) en `--color-texto` |
| Día de descanso | Mitad lima: solo la pista, a opacidad `--opacidad-atenuado` |
| Pulsado | La mitad tocada baja a opacidad `--opacidad-atenuado` mientras dura el toque |
| Cargando | Las dos pistas en `--color-neutro-tenue` con latido; sin cifra |
| Desactivado, error | No aplican |

Si el centro necesitara cinco caracteres (un exceso de cuatro cifras), se usa la cifra de bloque: es el único caso en que el anillo no lleva cifra héroe. Lectura para VoiceOver: «Calorías: 1060 de 2300. Sesión: 3 de 6 ejercicios».

### 6.7 Barra de macros

| | |
|---|---|
| Medidas | Ancho del contenedor. Línea superior: etiqueta a la izquierda y valor a la derecha. Debajo, a `--esp-8`, la barra de 8 px de alto. Separación entre barras `--esp-16` |
| Valor | Registrado en `--tipo-cifra-fila` y `--color-texto`; después, « / 140 g» en `--unidad-fila` y `--color-texto-2` |
| Tokens | Pista `--color-<dominio>-tenue`, relleno `--color-<dominio>-trazo`, ambos con `--radio-pildora`. El relleno se mueve con `translateX` dentro de un recorte (3.7) |
| Color | Las tres barras de Dieta son naranja: se distinguen por su etiqueta, no por el color. El volumen semanal de Entrenamiento, lima. El agua, azul hielo |

| Estado | Qué se ve |
|---|---|
| Vacío | Solo la pista; valor «0 / 140 g» |
| Cumplido | Barra llena y `CheckIcon` de `--icono-xs` en `-trazo` junto al valor |
| Por encima del objetivo | La barra entera pasa a representar lo registrado; un corte vertical de 2 px (del color de la superficie) marca dónde estaba el objetivo y el tramo que lo supera pasa a `--color-texto` con un fundido de `--mov-dur-rapida`. Sin rojo ni aviso |
| Cargando | Esqueleto de la línea y de la barra |
| Pulsado, desactivado, error | No aplican |

### 6.8 Cifra con unidad

Composición: `[≈] cifra unidad`, y la etiqueta encima o debajo a `--esp-4`.

| | Héroe | Bloque | Fila | Temporizador |
|---|---|---|---|---|
| Cifra | `--tipo-cifra-heroe` | `--tipo-cifra-bloque` | `--tipo-cifra-fila` | `--tipo-cifra-temporizador` |
| Unidad | `--unidad-heroe` | `--unidad-bloque` | `--unidad-fila` | Sin unidad (`m:ss`) |
| Etiqueta | `--tipo-etiqueta` | `--tipo-etiqueta` | Sin etiqueta: la fila ya tiene título | `--tipo-etiqueta` |
| Cuántas | Una por pantalla | Hasta tres en fila | Sin límite | Solo en el descanso |

Colores: cifra `--color-texto`; unidad y etiqueta `--color-texto-2`. La cifra toma `--color-<dominio>-trazo` solo cuando es un logro (C4) y entonces lleva al lado `TrophyIcon` o `CheckIcon`. Lo aproximado lleva `≈` delante, en `--color-texto-2` y al tamaño de la unidad, más la etiqueta de estado «Aproximado» (6.24): nunca otro color (T8).

Estados: **cargando**, bloque de esqueleto del ancho previsto (0,475 × tamaño por cada cifra) y el 70 % de alto; **vacío**, una raya `—` en `--color-texto-3` con su unidad; **atenuado**, según 6.2; **pulsado, desactivado, error**, no aplican. Al cambiar de valor cuenta según 3.8.

### 6.9 Gráfico de línea

| Elemento | Especificación |
|---|---|
| Contenedor | Dentro de una tarjeta. Zona de dibujo de 180 px de alto; a la derecha, 40 px para las marcas del eje vertical; debajo, 24 px para las del horizontal |
| Línea principal | `--grosor-linea` (3), uniones y extremos redondeados, `--color-<dominio>-trazo` (peso y medidas: `neutro`; marcas: `entreno`; nutrición media: `nutricion`; recuperación: `cuerpo`) |
| Área bajo la línea | Color plano `--color-<dominio>-tenue`, sin degradado |
| Puntos de cada registro | Círculos de 6 px en `--color-texto-3`, sin unir |
| Último punto | Círculo de 12 px del color de la línea con un anillo de 3 px del color de la superficie; su valor al lado como cifra de fila |
| Línea de objetivo | 2 px, discontinua (4 de trazo, 4 de hueco), `--color-texto-3`, con su valor en nota a la derecha |
| Rejilla | Tres líneas horizontales de 1 px en `--color-borde`. Sin rejilla vertical |
| Marcas de eje | `--tipo-nota`, `--color-texto-3`, cifras tabulares. Como máximo cuatro en cada eje |
| Cursor al tocar | Línea vertical de 1 px en `--color-borde-fuerte`, punto de 12 px y una píldora encima (`--color-superficie-3`, `--radio-s`, relleno `--esp-8`) con el valor como cifra de fila y la fecha en nota. Sigue al dedo sin suavizado (3.9) |
| Minigráfico | 64 × 24, línea de 2 px, sin ejes ni rejilla, último punto de 6 px |

Estados: **pulsado**, el cursor; **cargando**, esqueleto del tamaño de la zona de dibujo; **vacío**, estado vacío compacto dentro de la tarjeta («Aún no hay pesajes»); **un solo dato**, el punto y su valor, sin línea; **desactivado, error**, no aplican. Debajo, siempre, un resumen en texto que también lee VoiceOver.

### 6.10 Campo de texto

| | |
|---|---|
| Medidas | Alto `--alto-control-m` (52). Radio `--radio-m`. Relleno lateral `--esp-16` |
| Rótulo | Encima, a `--esp-8`: `--tipo-secundario`, `--color-texto-2`. Siempre visible; el texto de ejemplo no lo sustituye |
| Tokens | Fondo `--color-superficie-2` (dentro de una hoja o sobre superficie 2, `--color-superficie-3`). Filete `--color-borde`. Texto `--tipo-cuerpo` en `--color-texto`. Texto de ejemplo en `--color-texto-3` |
| Ayuda | Debajo, a `--esp-4`: `--tipo-nota`, `--color-texto-2` |
| Teclado | `inputmode="decimal"` para cifras (A9). El tamaño de 17 px evita que iOS amplíe la página al enfocar |
| Redactor del chat | Alto de 44 que crece hasta cinco líneas; radio `--radio-l`. A su derecha, botón circular de 44 con fondo `--color-<dominio>` y `PaperPlaneRightIcon` en `-sobre`; a su izquierda, botón de icono `CameraIcon` |

| Estado | Qué se ve |
|---|---|
| Normal | Filete de 1 px |
| Con foco | Contorno de `--grosor-contorno` en `--color-<dominio>-trazo` (neutro: `--color-texto`) |
| Pulsado | Pasa a foco; sin escala |
| Desactivado | Texto `--color-texto-3`, sin filete |
| Cargando | Indicador giratorio de 20 px a la derecha, dentro del campo (por ejemplo, al comprobar la clave) |
| Vacío | Texto de ejemplo |
| Error | Contorno de `--grosor-contorno` en `--color-peligro-trazo`, `WarningCircleIcon` de `--icono-s` a la derecha y mensaje de dos frases debajo en `--color-peligro-trazo`. Sacudida de 3.20 |

### 6.11 Selector segmentado

| | |
|---|---|
| Medidas | Alto `--alto-control-s` (44). Relleno interior `--esp-4`. Radio `--radio-pildora`. De dos a cuatro opciones de igual ancho, mínimo 64 px cada una |
| Tokens | Pista `--color-superficie-2` (en una hoja, `--color-superficie-3`). Opción inactiva: `--tipo-secundario-fuerte`, `--color-texto-2` |
| Opción activa | Pastilla de 36 de alto con fondo `--color-<dominio>-tenue` y contorno de `--grosor-contorno` en `--color-<dominio>-trazo`; texto en `--color-texto`. La pastilla se desliza de una opción a otra (3.22) |
| Otra señal además del color | La pastilla con contorno y `aria-pressed` |

Estados: **pulsado**, capa `--color-pulsado` sobre la opción tocada; **desactivado**, textos en `--color-texto-3` y pastilla sin contorno; **cargando, vacío, error**, no aplican. Conmutador de expertos: la misma pieza con dos opciones; cada una lleva el avatar de `--avatar-s` y el nombre, y el dominio de la pastilla es el del experto elegido.

### 6.12 Interruptor

| | |
|---|---|
| Medidas | Pista de 52 × 32, `--radio-pildora`. Mando circular de 24, a 4 px del borde; recorre 20 px. Zona de toque: la fila entera (6.24) |
| Apagado | Pista `--color-superficie-3` con contorno de `--grosor-contorno` en `--color-borde-fuerte`; mando `--color-texto-2`, a la izquierda |
| Encendido | Pista `--color-<dominio>` sin contorno; mando `--color-<dominio>-sobre`, a la derecha |
| Otra señal además del color | La posición del mando |

Estados: **pulsado**, el mando se desplaza con el muelle `toque` y el color cambia en `--mov-dur-rapida` (3.22); **desactivado**, pista `--color-superficie-2` sin contorno y mando `--color-texto-3`; **cargando**, no aplica (el cambio es inmediato y, si el guardado falla, vuelve atrás con un aviso de error); **vacío, error**, no aplican.

### 6.13 Chip

Cápsula de un toque. Texto en `--tipo-secundario-fuerte`, icono opcional de `--icono-s` a la izquierda, a `--esp-8`.

| Variante | Medidas | Normal | Seleccionado |
|---|---|---|---|
| Acción («+1 vaso», «Chequeo», «Peso», peticiones rápidas) | Alto 44, relleno lateral `--esp-16` | Fondo del nivel siguiente al contenedor, filete `--color-borde`, texto `--color-texto`, icono en el `-trazo` de su dominio | No tiene: ejecuta la acción |
| Selección (cuestionario, filtros) | Alto 44; la grande, 52 y a todo el ancho con `--tipo-cuerpo-fuerte` | Como la de acción, sin icono | Fondo `--color-<dominio>-tenue`, contorno de `--grosor-contorno` en `-trazo`, texto `--color-texto` y `CheckIcon` de `--icono-s` en `-trazo` a la izquierda |
| Paso (chequeo: cinco opciones en fila) | Alto 52, ancho repartido, separación `--esp-8`; número en `--tipo-cifra-fila` | Fondo `--color-superficie-2`, texto `--color-texto` | Fondo `--color-cuerpo`, texto `--color-cuerpo-sobre`. La opción habitual, sin estar elegida, lleva contorno de `--grosor-contorno` en `--color-cuerpo-trazo` |

En la variante de paso, las palabras de los extremos («Baja», «Alta») van debajo en `--tipo-nota` y `--color-texto-2`. En modo sesión («¿Cuántas más habrías podido hacer?») el alto es de 64.

Estados: **pulsado**, escala `--mov-escala-boton`; **desactivado**, según 6.2, con el motivo debajo; **cargando**, el indicador giratorio sustituye al icono; **vacío, error**, no aplican. La otra señal además del color es el visto (selección) o el relleno frente al contorno (paso).

### 6.14 Hoja inferior

| | |
|---|---|
| Medidas | Todo el ancho. Altura según contenido, máximo `90dvh`. Radio `--radio-xl` solo arriba. Relleno lateral `--esp-20`; inferior, `--esp-16` más `--zona-abajo` |
| Asa | 36 × 4, `--radio-pildora`, `--color-borde-fuerte`, a `--esp-8` del borde superior. Su zona de arrastre mide 44 de alto y todo el ancho |
| Cabecera | Título en `--tipo-titulo-2` a la izquierda y botón de icono `XIcon` («Cerrar») a la derecha. Alto de 56 |
| Tokens | Fondo `--color-hoja`, filete superior `--color-borde`, `--sombra-3`, velo `--color-velo`, capas `--capa-velo` y `--capa-hoja` |
| Contenido | Se desplaza por dentro (`overscroll-behavior: contain`). La acción principal queda fija abajo, dentro de la hoja. Los campos y chips de dentro usan `--color-superficie-3` |
| Confirmaciones | Borrar y restaurar se piden con una hoja corta: título, una o dos frases, botón destructivo y botón secundario «Cancelar». Nunca con el diálogo del navegador |

Estados: **pulsado**, el arrastre sigue al dedo (3.4); **cargando**, esqueleto del contenido; **vacío**, estado vacío compacto; **error**, mensaje en línea dentro de la hoja, que no se cierra; **desactivado**, no aplica.

### 6.15 Barra de navegación inferior

| | |
|---|---|
| Medidas | Fija abajo, todo el ancho. Alto `--alto-barra` (56) más `--zona-abajo`. Cinco pestañas de 88 de ancho; cada una es una zona de toque de 88 × 56 |
| Pestaña | Icono de `--icono-m` y, debajo a `--esp-4`, etiqueta en `--tipo-nota-fuerte`; centrados en vertical |
| Tokens | Fondo `--color-barra` con `backdrop-filter: blur(var(--desenfoque-barra))` estático, filete superior `--color-borde`, `--capa-barra` |
| Inactiva | Icono en peso `regular` y etiqueta, ambos en `--color-texto-2` |
| Activa | Icono en peso `fill` y etiqueta en su color: Hoy, Progreso y Expertos, `--color-texto`; Dieta, `--color-nutricion-trazo`; Entreno, `--color-entreno-trazo` |
| Indicador | Pastilla de 24 × 4, `--radio-pildora`, del color de la pestaña activa, pegada al borde superior de la barra y centrada sobre el icono. Se desliza entre pestañas con el muelle `interfaz` (3.2) |
| Punto de aviso | Círculo de 8 px en `--color-texto` con anillo de 2 px en `--color-fondo`, arriba a la derecha del icono. Solo en Expertos, cuando hay una revisión lista. Sin números |
| Otra señal además del color | Relleno frente a contorno, y el indicador |

Estados: **pulsado**, icono a escala 0,90 (3.2); **desactivado, cargando, vacío, error**, no aplican. Se oculta en modo sesión, cuestionario y prueba de nivel, cámara, revisiones a pantalla completa y chat con el teclado abierto.

### 6.16 Mini-barra de sesión en curso

| | |
|---|---|
| Medidas | Alto `--alto-mini-barra` (52). Flota a `--esp-8` por encima de la barra inferior, con márgenes laterales de `--esp-12`. Radio `--radio-m`. Relleno lateral `--esp-16` |
| Tokens | Fondo `--color-entreno`, todo el contenido en `--color-entreno-sobre`, `--sombra-2`, `--capa-barra` |
| Contenido | `BarbellIcon` (`--icono-s`, `bold`); nombre del ejercicio en `--tipo-secundario-fuerte`, una línea con elipsis; «Serie 2 de 4» en `--tipo-nota`; a la derecha, el temporizador o el tiempo de sesión en `--tipo-cifra-fila`, tabular |

Estados: **pulsado**, escala `--mov-escala-tarjeta` y capa `--color-pulsado`; tocarla devuelve a la sesión. **Descanso terminado:** el temporizador se sustituye por «Lista» y `CheckIcon`. **Desactivado, cargando, vacío, error**, no aplican. Ocupa menos del 6 % de la pantalla, dentro del límite de acento de C3.

### 6.17 Cabecera con avatar de perfil

| | |
|---|---|
| Medidas | Alto `--alto-cabecera` (56) más `--zona-arriba`. Relleno lateral `--esp-margen`. `--capa-fija` |
| Raíz | Título a la izquierda en `--tipo-titulo-1`; avatar de perfil a la derecha. Fecha, fichas y racha van en la primera fila del contenido, no en la cabecera |
| Detalle | Botón de icono `CaretLeftIcon` a la izquierda; título centrado en `--tipo-cuerpo-fuerte`, una línea con elipsis; acción opcional a la derecha |
| Fondo | Transparente con el contenido arriba del todo. Cuando pasa contenido por debajo, `--color-barra` con desenfoque y filete inferior, que aparecen con un fundido de `--mov-dur-rapida`. La cabecera no cambia de tamaño |
| Avatar de perfil | Círculo de `--avatar-perfil` (36) con zona de toque de 44. Fondo `--color-superficie-2`, filete `--color-borde`. Inicial en la familia de cifras, 22 px, peso 600, `--color-texto`; o la foto recortada en círculo |
| Punto de pendiente | Círculo de 10 px en `--color-texto` con anillo de 2 px en `--color-fondo`, arriba a la derecha del avatar (copia atrasada, gasto de IA cerca del tope) |

Estados: **pulsado**, avatar y botones a escala `--mov-escala-boton`; **cargando**, el título se sustituye por un bloque de esqueleto de 120 × 24; **desactivado, vacío, error**, no aplican.

### 6.18 Burbujas de chat e indicador de «escribiendo»

| | Experto (Nuria o Tomás) | Usuario |
|---|---|---|
| Alineación | Izquierda, con el avatar de `--avatar-m` abajo a su izquierda, a `--esp-8`. En mensajes seguidos, el avatar solo en el último | Derecha, sin avatar |
| Fondo | `--color-superficie-1` + filete | `--color-superficie-2` + filete |
| Texto | `--tipo-cuerpo`, `--color-texto` | `--tipo-cuerpo`, `--color-texto` |
| Medidas | Relleno `--esp-12` vertical y `--esp-16` lateral. Ancho máximo: 80 % de la columna (descontado el avatar) | Igual. Ancho máximo: 80 % |
| Radio | `--radio-l`; la esquina inferior izquierda, `--radio-s` | `--radio-l`; la esquina inferior derecha, `--radio-s` |
| Separación | `--esp-4` entre burbujas del mismo autor, `--esp-16` al cambiar de autor | Igual |

Las burbujas de Nuria y de Tomás son idénticas y neutras: el experto se reconoce por su avatar (disco de su color y glifo) y por el color de los botones de texto que haya dentro (`-trazo` de su dominio). No se tiñe la burbuja, para no gastar acento (C3). La etiqueta «Respuesta preparada» va encima de la burbuja como etiqueta de estado neutra (6.24). La tarjeta de propuesta es una tarjeta (6.4) alineada como una burbuja del experto.

**«Escribiendo»:** burbuja del experto de 44 de alto con tres puntos de 8 px en `--color-texto-2`, separados `--esp-4`; el avatar pasa a su estado «pensando» (6.20). Animación de 3.18.

Estados: **pulsado**, no aplica (mantener pulsado ofrece copiar); **cargando**, el indicador de «escribiendo»; **vacío**, el estado vacío de cada chat con las peticiones rápidas; **error**, la burbuja del usuario que no se ha podido enviar muestra debajo `WarningCircleIcon`, «No enviado» y el botón de texto «Reintentar» en `--color-peligro-trazo`; **desactivado** (sin conexión o tope alcanzado), una franja neutra encima del redactor (`--color-superficie-2`, `WifiSlashIcon`, texto en `--tipo-secundario`) y el redactor sustituido por la rejilla de peticiones rápidas.

### 6.19 Nota de experto

| | |
|---|---|
| Contenedor | Tarjeta pulsable (6.4): toda ella abre el chat con ese contexto |
| Filete de dominio | Barra vertical de 4 px de ancho y `--radio-pildora`, en `--color-<dominio>-trazo`, a la izquierda del contenido y de su misma altura |
| Cabecera | A `--esp-12` de la barra: avatar de `--avatar-s` y nombre del experto en `--tipo-nota-fuerte` y `--color-texto-2` |
| Texto | `--tipo-cuerpo`, `--color-texto`, hasta tres frases, en primera persona. A `--esp-8` de la cabecera |
| Acción | Opcional: uno o dos botones de texto del dominio («Reajustar», «Dejarlo así»), a `--esp-8` del texto |
| Variante de seguridad | Dominio `peligro`: fondo `--color-peligro-tenue`, barra y `WarningIcon` en `--color-peligro-trazo`, texto en `--color-texto`, completo y sin «ver más» (A10) |

Una nota como máximo por pantalla. Estados: **pulsado**, el de la tarjeta; **cargando**, esqueleto de avatar y dos líneas; **desactivado, vacío, error**, no aplican (si no hay nota, no se muestra nada).

### 6.20 Avatar de experto

Un disco dibujado por la interfaz con el glifo de 5.2 en línea, ocupando todo el disco. Tamaños: `--avatar-s` (24), `--avatar-m` (40) y `--avatar-l` (96).

| Estado | Disco | Glifo | Añadido |
|---|---|---|---|
| Normal | Fondo `--color-<dominio>` | `--color-<dominio>-sobre` | — |
| Sin conexión o tope alcanzado | Sin fondo; contorno de 2 px (4 px a 96) en `--color-<dominio>-trazo`, dibujado hacia dentro | `--color-<dominio>-trazo` | Es la señal de que responde el motor |
| Pensando o escribiendo | Como el normal | Como el normal | Un arco de 90° y 2 px de grosor en `-trazo` gira a 2 px del disco, una vuelta cada 800 ms, lineal. Con movimiento reducido: tres puntos fijos de 4 px bajo el disco |
| Revisión lista | Como el normal | Como el normal | Punto de 10 px (8 px a 24) en `--color-texto` con anillo de 2 px del color del fondo, arriba a la derecha |

A 24 px el nervio de la hoja mide poco más de 1 px y puede no verse: la silueta basta. Texto alternativo: el nombre del experto y, si procede, el estado («Tomás, sin conexión»).

**Sello «Acordado entre los dos»:** dos avatares de `--avatar-s`, el naranja a la izquierda y el lima a la derecha y encima, solapados 6 px, con un anillo de 2 px en `#000000` (`--color-entreno-sobre`) alrededor del lima. Al lado, el texto «Acordado entre los dos» en `--tipo-nota-fuerte`.

Estados **pulsado, desactivado, cargando, vacío, error:** no aplican al avatar por sí solo; cuando va dentro de un botón o una nota, responde ese contenedor.

### 6.21 Aviso breve y aviso con «Deshacer»

| | Con «Deshacer» | Informativo | De error |
|---|---|---|---|
| Dónde | Abajo, a `--esp-8` por encima de la barra inferior (o del botón fijo o la mini-barra, si los hay) | Arriba, a `--esp-8` bajo `--zona-arriba` | Arriba |
| Cuánto dura | 5 s | 2,5 s | 4 s |
| Fondo | `--color-superficie-3` + contorno de 1 px en `--color-borde-fuerte` | Igual | `--color-peligro` |
| Texto | `--tipo-secundario`, `--color-texto`, hasta 50 caracteres | Igual | `--tipo-secundario`, `--color-peligro-sobre` |
| Icono | `CheckIcon` de `--icono-s` en el `-trazo` del dominio de la acción | Igual | `WarningCircleIcon` en `--color-peligro-sobre` |
| Acción | Botón de texto «Deshacer» a la derecha: `--tipo-secundario-fuerte`, `--color-texto`, zona de toque de 44 | — | Opcional: «Reintentar», en `--color-peligro-sobre` |

Comunes: márgenes `--esp-margen`, alto mínimo 52, radio `--radio-l`, relleno lateral `--esp-16`, `--sombra-2`, `--capa-aviso`. Uno cada vez: el nuevo sustituye al anterior. Se retira deslizándolo hacia fuera. Para VoiceOver, `role="status"`; el de error, `role="alert"`.

Estados: **pulsado**, el del botón de texto; **cargando, vacío, desactivado**, no aplican; **error**, la variante de error. Movimiento: los de arriba, según 3.20 y 3.22; el de abajo entra con opacidad y `translateY` de `--mov-dist-media` a 0 con el muelle `interfaz` y sale en `--mov-dur-rapida` con `--mov-curva-salir` (ver «Decisiones y dudas», punto 4).

### 6.22 Esqueleto de carga

| | |
|---|---|
| Forma | Bloques con el tamaño y la posición exactos del contenido final, para que no haya salto al sustituirlos |
| Tokens | Fondo `--color-neutro-tenue`. Radio `--radio-s`; `--radio-pildora` en líneas de texto y barras; círculo en avatares |
| Líneas de texto | 12 px de alto centradas en su interlineado; la última, al 60 % del ancho |
| Cifras | Ancho de 0,475 × tamaño por cada cifra prevista; alto del 70 % del tamaño |
| Anillos | Solo la pista, en `--color-neutro-tenue` |
| Movimiento | Latido de opacidad 0,5 → 1 → 0,5 en `--mov-dur-ciclo`. Con movimiento reducido, fijo a 0,7. Aparece a partir de 200 ms de espera y dura al menos 300 ms (3.19) |

No tiene más estados. Para VoiceOver, el contenedor lleva `aria-busy="true"` y los bloques se ocultan.

### 6.23 Estado vacío

| | Completo (pantalla o sección) | Compacto (dentro de una tarjeta u hoja) |
|---|---|---|
| Icono | `--icono-l` (32), `regular`, `--color-texto-3`. En Hoy, el símbolo de la app en un solo color | `--icono-m` (24) |
| Título | `--tipo-titulo-2`, `--color-texto`, a `--esp-12` del icono | `--tipo-cuerpo-fuerte` |
| Texto | `--tipo-cuerpo`, `--color-texto-2`, una o dos frases, ancho máximo 320, a `--esp-8` | `--tipo-secundario`, `--color-texto-2` |
| Botón | Principal normal del dominio de la sección (o neutro), a `--esp-24`. Opcional | Compacto |
| Alineación | Centrado; `--esp-48` por encima y por debajo | Centrado; `--esp-24` por encima y por debajo |

Los textos son los de `04-voz-y-expertos.md`, apartado 4.3. Estados: los de su botón.

### 6.24 Fila de lista y piezas pequeñas

**Fila de lista**

| | |
|---|---|
| Medidas | Alto mínimo 56. Relleno vertical `--esp-12`; lateral `--esp-20` (el de la tarjeta que la contiene) |
| Izquierda (opcional) | Icono de `--icono-m` en `--color-texto-2`, avatar de `--avatar-m` o casilla. A `--esp-12` del texto |
| Texto | Título en `--tipo-cuerpo` y `--color-texto`, una línea con elipsis. Debajo, opcional, apoyo en `--tipo-secundario` y `--color-texto-2` |
| Derecha (opcional) | Valor como cifra de fila con su unidad; `CaretRightIcon` de `--icono-s` en `--color-texto-3`; interruptor; o botón compacto |
| Separador | Filete de 1 px en `--color-borde`, alineado con el inicio del texto. La última fila no lleva |

Estados: **pulsado**, escala `--mov-escala-tarjeta` y capa `--color-pulsado`; **desactivado**, textos en `--color-texto-3`, con el motivo en el apoyo; **cargando**, tres filas de esqueleto; **vacío**, estado vacío compacto; **error**, fila con `WarningCircleIcon` y botón de texto «Reintentar»; **atenuado** (hecho), según 6.2. Deslizar una fila es siempre un atajo de un botón visible (A2).

**Casilla** (lista de la compra, comida hecha): cuadrado de 28 con zona de toque de 44, `--radio-s`. Sin marcar: contorno de `--grosor-contorno` en `--color-borde-fuerte`. Marcada: fondo `--color-<dominio>` y `CheckIcon` de `--icono-s`, `bold`, en `-sobre`. Animación de 3.10. Desactivada: contorno `--color-borde`.

**Etiqueta de estado** («Aproximado», «Provisional», «Respuesta preparada», «Comprobado», «Récord», tipo de día, «Modo viaje»): no se pulsa. Alto 28, relleno lateral `--esp-8`, `--radio-s`, texto en `--tipo-nota-fuerte`.

| Variante | Fondo | Texto | Icono (`--icono-xs`) |
|---|---|---|---|
| Neutra («Aproximado», «Provisional», «Respuesta preparada», «Descanso») | `--color-neutro-tenue` | `--color-texto` | Opcional, en `--color-texto-2`. «Aproximado» lleva `≈` |
| De dominio («Entreno · Pierna», «Comprobado») | `--color-<dominio>-tenue` | `--color-texto` | En `-trazo`: el glifo del dominio o `SealCheckIcon` |
| Logro («Récord») | `--color-<dominio>` | `--color-<dominio>-sobre` | `TrophyIcon` en `bold` |

### 6.25 Temporizador de descanso

Ocupa la pantalla del modo sesión durante el descanso. Tema oscuro, solo lima, texto principal y texto secundario.

| Zona | Especificación |
|---|---|
| Anillo | `--anillo-descanso` (304), trazo `--anillo-descanso-trazo` (16), centrado. Pista `--color-entreno-tenue`; relleno `--color-entreno-trazo`, que empieza completo y se vacía de forma continua y lineal (3.13) |
| Centro | Etiqueta «Descanso» (`--tipo-etiqueta`, `--color-texto-2`) y, debajo a `--esp-4`, la cuenta atrás en `--tipo-cifra-temporizador`, formato `m:ss`, `--color-texto`. «1:30» mide 201 px de ancho; la cuerda interior, 259 |
| Siguiente serie | Bajo el anillo, a `--esp-24`: «Siguiente: 60 kg × 8» en `--tipo-cuerpo`, `--color-texto-2` |
| Botones | Fila de tres, de 64 de alto e igual ancho, separados `--esp-16`: «−15 s», «+15 s» y «Saltar». Son botones secundarios; los dos primeros llevan el texto en `--tipo-cifra-fila` |
| Pregunta opcional | «¿Cuántas más habrías podido hacer?»: tres chips de paso de 64 de alto, bajo los botones. No bloquea |

| Estado | Qué se ve |
|---|---|
| Contando | Lo descrito |
| Últimos 3 s | La cifra da un pulso en cada segundo (3.13) |
| Fin | Un único cambio de fondo a `--color-entreno` durante 1 s; todo el contenido pasa a `--color-entreno-sobre` (16,39:1) y la cifra se sustituye por la llamada a la acción en `--tipo-cifra-heroe`. Sin parpadeo. Después vuelve la pantalla de serie |
| Al volver de segundo plano | El anillo y la cifra se recalculan con la hora real. Si ya terminó, se muestra terminado, sin sonido ni cambio de fondo |
| Pulsado | El de sus botones. Al sumar o restar 15 s, el anillo se recoloca (3.13) |
| Movimiento reducido | El anillo sigue vaciándose; sin pulsos; el cambio de fondo se mantiene, porque es información |
| Desactivado, vacío, error | No aplican |

Lectura para VoiceOver: se anuncia el inicio, los 10 segundos y el final, no cada segundo.

### 6.26 Contador de series del modo sesión

En el tercio superior de la pantalla de serie, bajo el nombre del ejercicio.

| | |
|---|---|
| Texto | «Serie 2 de 4» en `--tipo-cuerpo-fuerte`, `--color-texto` |
| Marcas | Una por serie, en fila, a `--esp-8` del texto y separadas `--esp-8`. Alto de 16 |
| Serie hecha | Círculo de 16 relleno en `--color-entreno-trazo` |
| Serie actual | Pastilla de 32 × 16 rellena en `--color-texto` |
| Serie pendiente | Círculo de 16 sin relleno, con contorno de `--grosor-contorno` en `--color-borde-fuerte` |
| Otra señal además del color | La forma: relleno, pastilla ancha y hueco |
| Récord | Etiqueta de estado de logro «Récord» a la derecha del texto (3.16) |
| Más de ocho series | Solo el texto, sin marcas |

Encima, en `--tipo-etiqueta` y `--color-texto-2`, la posición del ejercicio en la sesión («Ejercicio 3 de 6»). Estados: al completar una serie, su marca se rellena y la siguiente pasa a pastilla (3.12); **pulsado, desactivado, cargando, vacío, error**, no aplican: no es interactivo.

### 6.27 Piezas del director que se componen con las anteriores

No se pedían en este encargo; se especificarán del todo en su fase, pero no necesitan tokens nuevos.

| Pieza | Se compone de |
|---|---|
| Tira de la semana | Siete chips de paso de 44 de ancho; el estado se dibuja con un anillo pequeño (6.6): lleno, parcial o vacío, y un punto bajo «hoy» |
| Tarjeta de comida | Tarjeta (6.4) con etiqueta de estado (Pendiente, Hecha, Cambiada, Fuera del plan, Aproximada) y dos botones compactos, «Hecha» y «Cambiar» |
| Tarjeta de sesión | Tarjeta con una cifra de bloque (duración), etiquetas de estado y, si procede, una nota de experto |
| Tarjeta de propuesta | Tarjeta con filas «antes → después» (`ArrowRightIcon`), etiqueta «Comprobado» y tres botones: principal del dominio, secundario y de texto |
| Selector de cinco pasos del chequeo | Chip de paso (6.13) |

---

## 7. Estilos base que debe aplicar quien construya la app

No son tokens, pero sin ellos la app delata que es una web (1.3 del director):

- `html, body`: fondo `--color-fondo`, color `--color-texto`, `font: var(--tipo-cuerpo)`, `-webkit-text-size-adjust: 100%`, `overscroll-behavior: none`.
- Texto de interfaz con `user-select: none` y `-webkit-touch-callout: none`; se permite seleccionar en burbujas y mensajes de error.
- `-webkit-tap-highlight-color: transparent` y `touch-action: manipulation` en todo lo pulsable. Ningún estilo `:hover`.
- Barras de desplazamiento ocultas (`scrollbar-width: none` y `::-webkit-scrollbar { display: none }`).
- Enlaces sin subrayado: son botones de texto.
- `<meta name="theme-color">` debe seguir al tema: `#000000` en oscuro y `#F2F2EF` en claro. Hoy está fijo en negro en `index.html`.

---

## 8. Decisiones y dudas

Contradicciones entre documentos, resueltas a favor del director de arte, y decisiones propias que conviene validar.

1. **Arcos en el tema claro (C1 frente a C10 y C13).** C1 dice que el relleno sirve para «botones, arcos». En claro, el lima de relleno sobre blanco da 1,28:1, lejos del 3:1 que C10 exige a los gráficos. Resolución: los arcos, barras y líneas usan siempre la variante `-trazo`, que en oscuro vale lo mismo que el relleno y en claro es la oscurecida. El relleno queda para lo que lleva texto o glifo negro encima.
2. **Lima y naranja en claro (C9).** Para cumplir 4,5:1 como texto, las variantes `-trazo` del tema claro son oscuras por fuerza, y su diferencia de luminosidad baja de 1,84:1 a 1,40:1. Para mantenerla he oscurecido el naranja hasta `#883F00`, que se ve tostado. Los rellenos (botones, avatares, icono) conservan los colores vivos y la separación completa en los dos temas. Si el propietario usa sobre todo el tema claro, convendría revisarlo en el iPhone.
3. **Unidad de la cifra (T3 frente a T5 y T7).** T3 pide la unidad al 40-50 % de la cifra. En la cifra de fila (22 px) eso daría 9 a 11 px, por debajo del mínimo de 13 de T5: la unidad de fila va a 15 px. En el centro del anillo del día, «1240 kcal» no cabe a 80 px y T7 prohíbe reducir la cifra: la unidad pasa a la etiqueta («kcal quedan»).
4. **Aviso con «Deshacer» (principios 3 y 4 del director frente a 3.22 de movimiento).** Movimiento dice que los avisos bajan desde arriba y que el de confirmación dura 2,5 s. El director pide «Deshacer» durante 5 s y que nada que se pulse quede en la zona difícil del pulgar. Resolución: el aviso que lleva «Deshacer» sale abajo, sobre la barra, y dura 5 s; los que solo informan siguen como los define movimiento. La animación de entrada del aviso inferior la he descrito con tokens existentes, pero **debe validarla el diseñador de movimiento**.
5. **Contenido hecho a opacidad 0,6 (3.10 de movimiento frente a C10).** A 0,6, el texto secundario cae a 3,94:1 (oscuro) y 3,23:1 (claro). Resolución: se mantiene la opacidad, pero dentro de un bloque atenuado todo el texto usa `--color-texto` (6,61:1 y 4,95:1). El valor está en el token `--opacidad-atenuado`.
6. **Modo sesión siempre en oscuro.** El director pide negro puro y 7:1 en la sesión, y a la vez un tema claro equivalente. En claro, el lima como texto no puede llegar a 7:1. Resolución: sesión y prueba de nivel fuerzan el tema oscuro con `data-tema="oscuro"` en su contenedor. Duda para el propietario: si con el tema claro elegido prefiere que la sesión también sea clara, habría que renunciar al lima como texto dentro de ella.
7. **Superficies.** El director define dos; he añadido `--color-superficie-3` (lo que va sobre una hoja o sobre superficie 2) y `--color-hoja` (porque en claro la hoja es blanca, como la tarjeta, y en oscuro coincide con superficie 2). Los tres niveles de texto cumplen 4,5:1 sobre todas.
8. **Texto sobre rojo y sobre azul hielo.** El director solo fija el negro sobre lima y naranja (C2). He extendido la regla a los cuatro rellenos (7,05:1 en el peor caso), de modo que los rellenos son idénticos en los dos temas.
9. **Azul hielo.** Sigue pendiente de la decisión 11.2 del director. Si el propietario prefiere solo dos colores, basta con igualar las cuatro variables `--color-cuerpo…` a las de `neutro`; no cambia nada más.
10. **Tamaño de texto.** A5 pide tres pasos. Propongo 100 %, 115 % y 130 % con `data-texto` en `<html>`; escalan el texto y no las cifras. Falta comprobar en el iPhone que ninguna pantalla trunca al 130 %.
11. **Pestañas a 13 px.** iOS usa 10 u 11 px en su barra; T5 fija 13 como mínimo absoluto y manda el director. Con cinco pestañas de 88 px caben «Progreso» y «Expertos».
12. **Barra translúcida.** Con contenido muy contrastado pasando por debajo, la etiqueta lima del tema claro baja a 3,52:1 en el peor caso teórico (4,84:1 en reposo). Si en el iPhone molesta, se sube la opacidad de `--color-barra`.
13. **Familias de forma de los iconos.** El director pide ángulos para entrenamiento y curvas para nutrición. Un juego general no lo garantiza icono a icono: lo he respetado en la elección (4.2) y la señal fuerte la dan los emblemas de los expertos. Cumplirlo al pie de la letra exigiría dibujar iconos propios.
14. **Caracteres que faltan en la fuente de cifras.** `≈`, `≤`, `≥`, flechas y espacios finos no están en el subconjunto latino de Barlow Condensed y se pintan con la fuente del sistema. Hay que mirar en el iPhone cómo queda `≈` junto a una cifra.
15. **Carga de la fuente.** El paquete usa `font-display: swap`: en el primer arranque puede verse un instante la fuente de respaldo. Por comprobar en el iPhone; si se nota, se precarga el peso 600.
16. **Peso 700.** Solo lo usa el logotipo. Si se prefiere ahorrar ese archivo (22 KB), el logotipo puede dibujarse como SVG y prescindir de él.
17. **Sello «Acordado».** El director pide un filete negro entre los dos discos. Lo mantengo también en claro, aunque sobre blanco se verá como un aro oscuro; alternativa, usar el color de la superficie.
18. **Avatares con `currentColor`.** Los archivos contienen solo el glifo y el disco lo pone la interfaz. No hay ningún complemento de SVG instalado: quien construya el componente decide si importa el archivo con `?raw` o copia el trazado.
19. **Nombre de la app.** `index.html` y el manifiesto dicen «Entreno»; el director recomienda «Tándem» y la decisión es del propietario. El icono sirve para cualquiera. No he tocado esos archivos.
20. **Iconos PNG.** `index.html` y el manifiesto piden cuatro PNG que aún no existen; se generan desde `public/icono.svg` (tarea de `pwa-ios`).
21. **`color-mix()`.** Las variantes tenues y los halos se calculan con `color-mix()`, disponible en Safari desde la versión 16.2. No afecta al iPhone del propietario; un navegador más antiguo no vería pistas ni halos.
22. **Por comprobar en el iPhone:** que la tarjeta `#141414` se distingue del negro en la pantalla OLED con poco brillo; que la cifra héroe de 80 px se lee a un metro; y el aspecto general del tema claro.
