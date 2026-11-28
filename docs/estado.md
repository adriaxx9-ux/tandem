# Estado del proyecto

Documento vivo. Lo actualiza el director de proyecto al final de cada tramo de trabajo, sobre todo cuando trabaja sin el propietario delante. Lo que aquí figure como hecho debe haberse comprobado; lo no comprobado va en su apartado.

Última actualización: 27 de noviembre de 2026, 22:29.

## Registro de reanudaciones automáticas
- 22:28. Los dos agentes siguen trabajando y ninguno ha entregado: el frontend ha modificado `src/App.tsx`, `src/pantallas/Armazon/`, `src/pantallas/PrimerArranque/` y `e2e/` en los últimos minutos; el de alimentos lleva dos minutos y aún no ha escrito archivos. Nada que integrar. Cupo de 5 horas al 89 % (se restablece a las 02:20); es probable que se agote antes y los agentes se paren a medias. No he ejecutado pruebas ni tocado código para no chocar con ellos ni gastar el cupo que les queda.

## Fase en curso: 1 (Motor y perfil)

### Hecho y comprobado
- Motor (`src/motor/`): gasto, objetivo calórico, macros, agua, plazos, plan base, umbrales de peso bajo. 152 pruebas en verde, aquí y en GitHub (commit `bcf9efe`).
- Revisión científica: dos pasadas; visto bueno para mostrar un plan. Detalle en `docs/referencias.md`.
- Datos (`src/datos/`): perfil validado, base de datos local, copia de seguridad (crear, validar, restaurar de forma atómica, exportar, importar).

### Hecho sin verificar
- `src/pantallas/Perfil/CopiaDeSeguridad.tsx`: bloque de copia para Perfil. Compila, pero no está montado ni visto en pantalla. Sin commit.
- Guardar la copia con la hoja de compartir y recuperarla con el selector de archivos: solo comprobable en el iPhone.

### En curso
- Agente `frontend`: primer arranque, cuestionario y armazón de la app. Ha recibido tres avisos con cambios (API del motor, bloque de copia, textos exigidos por el revisor). Su trabajo está sin commit en `src/App.tsx`, `src/pantallas/`, `src/ui/` y `src/styles/tokens.css`.
- Agente `datos`: base de alimentos de la Fase 2 a partir de USDA (`herramientas/alimentos/`, `src/datos/alimentos/`, `docs/datos-alimentos.md`). Lanzado a las 22:26.

### Siguiente
1. Recibir el informe del frontend; ejecutar pruebas, compilación y su prueba de extremo a extremo; mirar las pantallas a 440 × 956 y 375 × 667.
2. Conectar el botón "Tengo una copia de seguridad" de la bienvenida.
3. Pasar los textos nuevos al redactor y el conjunto a QA.
4. Tercera comprobación del revisor científico solo sobre los textos de salud (C7, N3).
5. Publicar la Fase 1 y actualizar `CLAUDE.md`.
6. Fase 2: base de alimentos a partir de `datos-crudos/usda-*` (licencias revisadas antes de incluir nada).

## Pendiente del propietario
- Probar la Fase 1 en el iPhone cuando se publique: cuestionario completo, cifras, exportar y restaurar una copia.
- Conseguir la clave de la IA antes de la foto del plato (Fase 2).
- Sin respuesta todavía: azul hielo para el agua y modo sesión siempre en oscuro (se mantienen).

## Decisiones tomadas sin el propietario
Ninguna todavía.

## Datos descargados (fuera del repositorio, en `datos-crudos/`)
- `usda-sr-legacy/`: FoodData Central SR Legacy, JSON de 210,8 MB. Descargado y descomprimido.
- `usda-foundation/`: FoodData Central Foundation Foods, JSON de 6,6 MB. Descargado y descomprimido.
- `free-exercise-db/`: descargado completo (2668 archivos, 97 MB, 873 carpetas de ejercicios, `dist/exercises.json` y `LICENSE.md`). Sin procesar todavía: el agente de ejercicios se lanzará cuando termine el frontend, para no agotar el cupo con tres agentes a la vez.
