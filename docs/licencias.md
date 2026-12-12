# Licencias de recursos externos

Todo lo que entra en la app o se usa para construirla, con su licencia. Las licencias de los paquetes se han leído del campo `license` de cada paquete instalado.

## Incluido en la app

| Recurso | Versión | Licencia | Uso |
|---|---|---|---|
| React y React DOM | 19.3.1 | MIT | Interfaz |
| Motion | 14.14.0 | MIT | Animaciones |
| Dexie | 4.4.7 | Apache-2.0 | Almacenamiento local (IndexedDB) |
| Zod | 4.6.7 | MIT | Validación de datos |
| Barlow Condensed (`@fontsource/barlow-condensed`) | 5.3.0 | OFL-1.1 | Fuente de cifras y títulos |
| Phosphor Icons (`@phosphor-icons/react`) | 2.1.10 | MIT | Iconos de interfaz |
| Workbox (vía `vite-plugin-pwa`) | 7.4.1 | MIT | Funcionamiento sin conexión y actualización |
| `zxing-wasm` | 3.1.9 | MIT | Lector de códigos de barras cuando Safari no trae `BarcodeDetector`; se descarga solo al abrir la cámara |
| ZXing-C++ (compilado dentro de `zxing-wasm`) | la que trae 3.1.9 | Apache-2.0 (según su proyecto; sin comprobar el texto dentro del paquete) | Motor de lectura del código |
| Open Food Facts (consulta en línea, no se incluye la base) | API v2 | Base de datos ODbL; fichas DbCL; imágenes CC BY-SA (no se usan) | Datos del producto escaneado. Atribución en la pantalla del escáner. Las pruebas guardan siete fichas de su servidor de pruebas como extractos |

## Solo para construir y probar (no viaja en la app)

| Recurso | Versión | Licencia | Uso |
|---|---|---|---|
| Vite | 8.3.8 | MIT | Compilación |
| `@vitejs/plugin-react` | 6.3.0 | MIT | Compilación |
| `vite-plugin-pwa` | 2.0.0 | MIT | Generación de la PWA |
| `@vite-pwa/assets-generator` | 2.0.0 | MIT | Generación de los iconos PNG |
| TypeScript | 7.0.2 | Apache-2.0 | Comprobación de tipos |
| Vitest | 5.1.1 | MIT | Pruebas de fórmulas y lógica |
| Playwright (con WebKit) | 1.65.1 | Apache-2.0 | Pruebas en tamaño de iPhone |
| fake-indexeddb | 6.2.8 | Apache-2.0 | Base de datos simulada para las pruebas de almacenamiento y copia |

## Recursos propios

| Recurso | Autor | Notas |
|---|---|---|
| Icono de la app (`public/icono.svg` y sus PNG) | Equipo del proyecto | Dibujo original |
| Emblemas de los expertos (`src/recursos/avatar-*.svg`) | Equipo del proyecto | Dibujo original |
| Sonidos | Equipo del proyecto | Generados por código con Web Audio; no hay archivos de audio |

## Pendientes de revisar antes de incluirlos

Estas fuentes de datos todavía no están en la app. El revisor científico debe comprobar su licencia leyendo la fuente original antes de incluir nada.

| Recurso | Fase | Estado |
|---|---|---|
| BEDCA (composición de alimentos) | 2 | Por revisar |
| USDA FoodData Central (SR Legacy 2018-04 y Foundation Foods 2025-04-24) | 2 | **Licencia confirmada** por el revisor científico el 28 de noviembre de 2026, leyendo el apartado "Licensing" de https://fdc.nal.usda.gov/api-guide/: dominio público, CC0 1.0 Universal, sin necesidad de permiso. El USDA pide citar la fuente. Cita: «U.S. Department of Agriculture, Agricultural Research Service. FoodData Central, 2019. fdc.nal.usda.gov.» Pendiente: mostrar esa cita dentro de la app cuando use estos datos. Hay una base de 491 alimentos derivada en `src/datos/alimentos/`, que la app todavía no usa; sus raciones, dietas y alérgenos son clasificación propia sin revisar. Detalle en `docs/datos-alimentos.md` |
| Open Food Facts | 2 | **Licencia confirmada** por el revisor científico el 12 de diciembre de 2026 en su página oficial de condiciones: ODbL para la base, DbCL para los contenidos individuales, CC BY-SA para las imágenes (no se usan); atribución con enlace obligatoria (está en el escáner). El límite de 15 consultas por minuto no figura en esa página y no se ha comprobado |
| free-exercise-db (fichas de ejercicios) | 3 | Fichas bajo Unlicense (dominio público), según el `LICENSE.md` descargado. Hay una base de 198 ejercicios traducidos en `src/datos/ejercicios/`, que la app todavía no usa. Matiz anotado por el agente de datos: ninguna fuente dice de dónde salen los textos originales. Detalle en `docs/datos-ejercicios.md` |
| free-exercise-db (imágenes) | 3 | **No se incluyen.** El repositorio del que proceden dice que se tomaron de internet y que su autor no tiene los derechos. La app necesitará demostraciones propias o de otra fuente con licencia libre |
