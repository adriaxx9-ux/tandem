# App de entrenamiento y nutrición (PWA personal)

PWA instalable en iPhone, de uso personal y exclusivo del propietario. Reúne dos expertos virtuales: un nutricionista (dieta mensual) y un entrenador (entrenamiento semanal). El propietario NO es programador: toda explicación va en lenguaje llano y paso a paso, en español de España.

## Reglas que no se rompen

1. **Las cifras las calcula el código, nunca la IA.** Toda propuesta de la IA se valida con el motor antes de aplicarse.
2. **Sin servidor, sin cuentas, sin suscripciones.** Hosting estático gratuito. Único coste admitido: la IA, con tope mensual fijado por el usuario.
3. **Datos solo en el dispositivo** (IndexedDB). Nunca datos personales ni claves en el código, el repositorio o el hosting.
4. **Solo librerías, datos y recursos gratuitos y de licencia libre.** Cada recurso externo se anota con su licencia en `docs/licencias.md`.
5. **Nada científico se da por bueno sin el revisor científico** y su fuente en `docs/referencias.md`.
6. **El sistema de diseño se define antes de construir pantallas.** Las pantallas solo usan los tokens de `src/styles/tokens.css`.
7. **Una fase solo se cierra** si pasan las pruebas, la revisión de QA y la del revisor científico.
8. Si algo exigiera pagar o complicar la instalación: avisar antes y proponer la alternativa sencilla.
9. Seguridad: aviso de que no sustituye a médico ni dietista colegiado; sin dietas extremas ni cargas temerarias; ante enfermedad, medicación o lesión seria se deriva a un profesional.

## Decisiones tomadas

| Tema | Decisión |
|---|---|
| Dispositivo | iPhone 17 Pro Max, iOS 26.6. Hoy sin reloj, pero el propietario quiere poder sincronizar uno: la app debe aceptar desde Salud sueño, pulso en reposo, calorías activas y entrenamientos cuando existan (cualquier reloj que vuelque en Salud), y funcionar igual sin ellos con el chequeo manual |
| Tecnología | React + TypeScript + Vite, PWA con `vite-plugin-pwa` (Workbox) |
| Datos | IndexedDB con Dexie; copia de seguridad en archivo JSON exportable/importable desde Archivos |
| Hosting | GitHub Pages, repositorio público, despliegue con GitHub Actions tras pasar pruebas |
| Pruebas | Vitest (fórmulas y lógica), Playwright con WebKit en tamaño iPhone |
| IA | Capa con dos conectores: Claude Haiku 5.5 (`claude-haiku-5-5`, pago por uso) y Gemini (nivel gratuito). El usuario elige en Ajustes. Clave guardada solo en el dispositivo. Decisión final del proveedor por defecto: pendiente hasta la Fase 5 |
| Alimentos | Selección de BEDCA + USDA FoodData Central incluida en la app; Open Food Facts en línea para el escáner |
| Ejercicios | free-exercise-db (dominio público), traducida al español |
| Estilo | Oscuro y deportivo. Acento lima para entrenamiento, naranja cálido para nutrición. Modo claro equivalente |
| Avisos | Sin notificaciones push (exigirían servidor): exportación al calendario (.ics) y avisos al abrir la app |
| Salud | Atajos montados a mano por el usuario con guía (no se pueden firmar sin Mac). Entrega prevista: portapapeles; alternativa: archivo |
| Sonido | Generado por código (Web Audio), opcional. Sin vibración |
| Idioma y unidades | Español de España, sistema métrico |
| Navegación | Barra inferior de cinco pestañas (Hoy, Dieta, Entreno, Progreso, Expertos); Perfil como avatar arriba a la derecha. Sin botón "+" global |
| Tema | Oscuro por defecto; Claro y Automático como opciones en Perfil |
| Nombre de la app | "Tándem". Confirmado por el propietario |
| Expertos | Nuria (nutricionista) y Tomás (entrenador), propuesta B del redactor. Confirmado por el propietario |
| Tercer color | Azul hielo solo para agua y recuperación, propuesto por el director de arte. El propietario no se ha pronunciado: se mantiene salvo que diga lo contrario |
| Modo sesión | Siempre en oscuro, propuesto por el diseñador de interfaz. El propietario no se ha pronunciado: se mantiene salvo que diga lo contrario |
| Foto del plato | Adelantada a la Fase 2 a petición del propietario, junto con una versión mínima de la conexión con la IA (clave, conector, contador de gasto). La IA reconoce alimentos y estima gramos; las kcal y macros las calcula el motor; el usuario confirma; siempre marcada como aproximada |
| Uso de subagentes | Encargos pequeños y acotados; no lanzar agentes para lo que el director de proyecto resuelve en pocos pasos |
| Modelo de los subagentes | Decisión del propietario (28 de noviembre): cuando el cupo semanal de Fable esté casi agotado, los subagentes trabajan con Opus 5.5 y el director de proyecto solo coordina. La revisión científica se hace siempre con Fable. Con cupo de Fable disponible, todo con Fable |
| Estado del proyecto | `docs/estado.md` es el registro vivo: qué está hecho y comprobado, qué está sin verificar, qué hay en curso y qué se decidió sin el propietario. Se actualiza al final de cada tramo, con la hora leída del reloj |
| Publicación | Repositorio público `tandem` en la cuenta de GitHub del propietario; GitHub Pages con origen "GitHub Actions". Los commits usan el correo `noreply` de GitHub, nunca el personal |
| Pendiente de QA (Fase 0) | Texto grande rompe el selector segmentado y la fila de series a 375 px: resolver antes de la pantalla de Perfil. Barra de estado en tema claro: comprobar en el iPhone. Tokens añadidos por frontend (bloque 5 de `tokens.css`) sin validar por los diseñadores. Contradicción 1 s / 800 ms en el fin del descanso entre `02-interfaz.md` y `03-movimiento.md` |
| Entorno de este PC | Node.js, Git y GitHub CLI instalados en `C:\Program Files\...`; puede que no estén en el PATH de la terminal de la sesión: usar la ruta completa o anteponer `C:\Program Files\nodejs` al PATH |

## Estructura

- `src/motor/` — motor de planificación: código puro, sin React ni red, con pruebas junto a cada archivo (`*.test.ts`).
- `src/motor/dieta/` — generador de menús (día, semana, mes), cambios y lista de la compra. No importa nada de `src/datos/`: el catálogo de alimentos entra como parámetro. Determinista: la variedad sale de una semilla. Los cambios de alimento son estrictos por defecto (`blandosCeden: true` para relajar). Diseño en `docs/motor-dieta.md`; veredicto en `docs/referencias.md`, apartado 20.
- `src/motor/entreno/` — prueba de nivel, plan semanal, progresión con descargas, ajuste por recuperación y vida real. No importa nada de `src/datos/`: la base de ejercicios entra como parámetro. Reutiliza `dieta/azar.ts` y tiene su propia normalización de texto (`entreno/texto.ts`). Limitaciones graves (embarazo, corazón, cáncer, epilepsia, operación reciente…) dan sin plan; cualquier zona reconocida activa el modo prudente. Diseño y cambios del revisor en `docs/motor-entreno.md`; veredicto en `docs/referencias.md`, apartados 18 y 21.
- `src/motor/progreso/` — tendencia y ritmo de peso, revisión semanal, cumplimiento, rachas, medidas, vida real, `planQueRige` (el plan vigente tras revisiones) y salvaguardas P1–P9 del revisor. Los textos de seguridad de `textos.ts` son literales del revisor: no se tocan. Diseño en `docs/motor-progreso.md`; veredicto en `docs/referencias.md`, apartado 22.
- Pantallas: las cinco pestañas están montadas en `Armazon.tsx` desde el 12 de diciembre, cada una cargada aparte. Si algún día hay que ocultar una pantalla sin visto bueno, se usa `import.meta.env.DEV` y antes de publicar se comprueba que ningún texto exclusivo suyo aparece en `dist/`.
- `src/datos/` — IndexedDB versión 3 (23 tablas; migra desde la 1 y la 2), bases incluidas, copia de seguridad formato 3 (sin los ajustes `secreto.*`, fotos opcionales). Documentado en `docs/datos.md`.
- `src/ia/` — conectores (Claude y Gemini, con `fetch`), instrucciones de Nuria y Tomás, memoria (almacén en `src/datos/ia/`), seguridad (crisis, TCA, urgencia: sin propuestas), validación de propuestas, foto del plato, control de gasto (ajuste `ia.gasto.AAAA-MM`). Clave en el ajuste `secreto.ia.clave.<proveedor>`. Documentado en `docs/ia.md`; veredicto en `docs/referencias.md`, apartado 23.
- `src/escaner/` — lector de códigos de barras (`zxing-wasm`) y consulta a Open Food Facts sin correo en el User-Agent.
- `src/calendario/` — exportación `.ics` de la semana.
- `src/salud/` — lectura y escritura con Apple Health mediante atajos (`docs/guia-atajos-salud.md`); pruebas pendientes en el iPhone en `docs/ios.md`.
- `src/ui/` — componentes del sistema de diseño.
- `src/pantallas/` — Hoy, Dieta, Entrenamiento, Progreso, Expertos, Perfil.
- `src/styles/tokens.css` — tokens de diseño (única fuente de colores, tipografía, espaciado y movimiento).
- `docs/diseno/` — entregables del equipo creativo.
- `docs/referencias.md` — fuentes científicas de cada fórmula y rango.
- `docs/licencias.md` — licencia de cada recurso externo.
- `.claude/agents/` — definición de los subagentes.

## Equipo de subagentes

Desarrollo: `arquitecto`, `frontend`, `pwa-ios`, `datos`, `ingeniero-ia`, `qa`.
Creativo: `director-arte-ux`, `disenador-interfaz`, `disenador-movimiento`, `redactor-ux`.
Independiente: `revisor-cientifico`.

El director de proyecto (la sesión principal) reparte el trabajo, integra y verifica. Dos subagentes nunca escriben los mismos archivos a la vez.

## Fases

| Fase | Contenido | Estado |
|---|---|---|
| 0. Cimientos | Herramientas, GitHub, subagentes, app vacía publicada, sistema de diseño | Cerrada. Publicada en https://adriaxx9-ux.github.io/tandem/ (QA: apta con reservas). Probada por el propietario en su iPhone: instalación, animaciones, los dos temas, carga sin conexión y contraste de tarjetas, sin pegas |
| 1. Motor y perfil | Fórmulas con pruebas y referencias, cuestionario, Perfil, copia de seguridad | Publicada, sin cerrar. Motor aprobado por el revisor científico en dos pasadas. Faltan: QA, validación de los textos nuevos por el redactor, comprobación de los textos de salud por el revisor y la prueba del propietario en el iPhone |
| 2. Dieta | Alimentos, plan mensual, compra, cambios, registro, escáner, agua, foto del plato con IA mínima | Publicada el 12 de diciembre, sin cerrar. Motor y textos de salud con el visto bueno del revisor (apartados 20 a 24); QA: apta con reservas. Faltan: el redactor (textos marcados `NUEVO`) y la prueba del propietario en el iPhone. Faltan también alimentos españoles |
| 3. Entrenamiento | Ejercicios con demostraciones, prueba de nivel, plan semanal, modo sesión | Publicada el 12 de diciembre, sin cerrar. Motor y textos de salud con el visto bueno del revisor (apartados 20 a 24); QA: apta con reservas. Faltan: el redactor (textos marcados `NUEVO`) y la prueba del propietario en el iPhone. Faltan también las demostraciones de los ejercicios |
| 4. Hoy y Progreso | Pantalla Hoy, peso, medidas, fotos, gráficos, rachas, recálculo semanal, vida real, calendario | Publicada el 12 de diciembre, sin cerrar. Motor y textos de salud con el visto bueno del revisor (apartados 20 a 24); QA: apta con reservas. Faltan: el redactor (textos marcados `NUEVO`) y la prueba del propietario en el iPhone |
| 5. Expertos | Chat con memoria, validación, tope de gasto completo, sin conexión, consulta avanzada, revisiones | Publicada el 12 de diciembre, sin cerrar. Motor y textos de salud con el visto bueno del revisor (apartados 20 a 24); QA: apta con reservas. Faltan: el redactor (textos marcados `NUEVO`) y la prueba del propietario en el iPhone. Sin probar con una clave de IA real; proveedor por defecto pendiente del propietario |
| 6. Salud y remate | Atajos de lectura y escritura, suplementos, accesibilidad, pulido | En curso: atajos de Salud hechos (guía en `docs/guia-atajos-salud.md`, 9 pruebas para el iPhone en `docs/ios.md`). Pendientes: suplementos, texto grande, accesibilidad y pulido |

## Comandos

- `npm run dev` — servidor de desarrollo.
- `npm test` — pruebas de fórmulas y lógica.
- `npm run build` — compilar la versión publicable.
- `npm run test:e2e` — pruebas de extremo a extremo con Playwright (WebKit, 440 × 956; 41 pruebas en `e2e/`, unos 6 minutos). Para lanzar varias tandas a la vez, cada una con una copia de `playwright.config.ts` en otro puerto. No se ejecutan en GitHub: hay que lanzarlas aquí antes de publicar cambios de pantallas.
- `node herramientas/alimentos/generar.mjs` — regenera la base de alimentos a partir de `datos-crudos/` (fuera del repositorio).
- En Windows PowerShell usar `npm.cmd` si la política de scripts bloquea `npm`.
