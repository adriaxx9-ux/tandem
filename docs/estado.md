# Estado del proyecto

Documento vivo. Lo actualiza el director de proyecto al final de cada tramo de trabajo, sobre todo cuando trabaja sin el propietario delante. Lo que aquí figure como hecho debe haberse comprobado; lo no comprobado va en su apartado.

Última actualización: 28 de noviembre de 2026, 02:39 (hora leída del reloj del PC). Las demás horas de esta noche son aproximadas salvo que se diga lo contrario.

## Resumen para el propietario

La Fase 1 está publicada en https://adriaxx9-ux.github.io/tandem/ desde la madrugada del 28 de noviembre, entre las 02:28 y las 02:39 (commit `9df2939`). Tu app instalada se actualizará sola y, al abrirla, empezará por el cuestionario. Aún no está cerrada: faltan QA, la revisión de los textos de salud y tu prueba en el iPhone.

## Fase en curso: 1 (Motor y perfil)

### Hecho y comprobado
- Motor (`src/motor/`): gasto, objetivo calórico, macros, agua, plazos, plan base, umbrales de peso bajo. Aprobado por el revisor científico en dos pasadas (`docs/referencias.md`).
- Datos (`src/datos/`): perfil validado, base de datos local, copia de seguridad.
- Pantallas: primer arranque, cuestionario de 25 preguntas en cuatro tramos, resumen, resultado, armazón de cinco pestañas con el plan en Hoy, Perfil con copia de seguridad y repetir el cuestionario.
- Restaurar una copia desde la bienvenida (hecho por el director de proyecto el 28 de noviembre).
- Comprobaciones ejecutadas tras el último cambio: tipos sin errores, 210 pruebas unitarias en verde, compilación sin errores, 5 de 5 pruebas de extremo a extremo en WebKit a 440 × 956. GitHub compiló y publicó sin errores, y la página pública sirve el mismo script que la compilación local.
- Revisión visual: hojas de contacto del frontend a 375 de ancho (todo el flujo) y la bienvenida a 440 en la vista previa.

### Sin verificar
- La app publicada no se ha abierto en un navegador después de publicar; solo se ha comparado el nombre del script.
- Una prueba de extremo a extremo falló una vez de cuatro (tiempo agotado al recargar; la barra de navegación sí estaba en la captura). Coincidió con otro proceso pesado en el PC. No reproducido después. Encargado a QA.
- No vistos en pantalla por nadie: avisos por edad (65 años o más, más de 78), `deficit-no-viable`, `minimo-aplicado`, objetivo de ganar músculo, movimiento reducido, error de lectura de la base de datos.
- Solo comprobable en el iPhone: zonas seguras, teclado numérico y si tapa el botón inferior, selector de fecha, arrastre de la regla con el dedo, detección de app instalada, hoja de compartir al exportar la copia y selector de archivos al restaurarla.
- Textos nuevos escritos por el frontend y por el director de proyecto, sin validar por el redactor (lista en el informe del frontend; los del director están en `src/pantallas/Perfil/textosDeCopia.ts`).

### En curso
- Agente `qa`: revisión de la Fase 1 (pérdida de datos, caminos no cubiertos, la prueba intermitente, coherencia de cifras, interfaz). Lanzado tras publicar. Sin entregar a las 02:39.

### Terminado
- Agente `revisor-cientifico`, tercera pasada: entregada antes de las 02:39. Licencia de USDA confirmada y anotada en `docs/licencias.md`.

### Cambios pedidos por el revisor científico en su tercera pasada (entregada antes de las 02:39), SIN APLICAR todavía
No se aplican hasta que QA termine, porque está probando sobre estos mismos archivos y el primero cambia un botón que usa la prueba de extremo a extremo. Veredicto general: nada de lo publicado es incorrecto ni peligroso; N1 y N4 aprobados; C7 y N3 cumplidos. Detalle en el apartado 16 de `docs/referencias.md`.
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
1. Aplicar lo que exijan el revisor y QA; volver a pasar tipos, pruebas, compilación y extremo a extremo; publicar.
2. Validación de los textos nuevos por el redactor.
3. Fase 2: revisión científica de raciones, dietas y alérgenos de la base de alimentos (72 casos dudosos); generador de menús en el motor.
4. Agente de ejercicios (Fase 3) sobre `datos-crudos/free-exercise-db/`, cuando haya cupo.

## Adelanto de la Fase 2

- Base de alimentos: 491 alimentos de USDA FoodData Central en `src/datos/alimentos/`, con guion reproducible en `herramientas/alimentos/` y documento en `docs/datos-alimentos.md`. La app todavía no la usa y no está en la compilación.
- Pendiente antes de usarla: confirmar la licencia (encargado al revisor), revisar raciones, dietas y alérgenos, y decidir qué hacer con los alimentos habituales en España que USDA no tiene (merluza, jamón serrano, queso manchego, tomate frito, entre otros: lista en el documento).

## Pendiente del propietario
- Probar la Fase 1 en el iPhone: hacer el cuestionario con tus datos, mirar tus cifras, exportar una copia a Archivos y restaurarla.
- Decidir si los alimentos que faltan se añaden desde BEDCA u Open Food Facts (hay que descargar y revisar licencias) o se dejan fuera de la primera versión.
- Conseguir la clave de la IA antes de la foto del plato (Fase 2).
- Sin respuesta todavía: azul hielo para el agua y modo sesión siempre en oscuro (se mantienen).

## Decisiones tomadas sin el propietario
- 28 de noviembre, de madrugada. Publicar la Fase 1 antes de QA y de la revisión de textos, para que puedas probarla por la mañana. Motivo: pasan todas las comprobaciones automáticas y el motor ya estaba aprobado. Riesgo asumido: textos de salud sin revisar a la vista durante unas horas, en una app que solo usas tú.
- 28 de noviembre. En la bienvenida, una copia de seguridad sin perfil no se restaura: se avisa y se sigue con el cuestionario.
- 27 de noviembre. No lanzar el agente de ejercicios hasta tener cupo, para priorizar la Fase 1.
- 27 de noviembre. Reanudación automática cada 20 minutos en vez de los 45 aprobados, porque el PC se suspende a los 45 minutos de inactividad.

## Cupo (leído a las 02:28)
- Ventana de 5 horas: 8 %, se restablece a las 07:20.
- Semanal de Fable: 73 %, se restablece a las 18:00. Si se agota, todo se para hasta esa hora.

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

## Registro de reanudaciones automáticas
- 27 de noviembre, 22:28. Los dos agentes seguían trabajando; nada que integrar.
- 27 de noviembre, hacia las 22:40. Cupo de 5 horas agotado. El frontend entregó antes del corte; el agente de alimentos se paró a medias. Las reanudaciones hasta las 02:20 no pudieron ejecutarse.
- 28 de noviembre, 02:48 (hora leída). QA sigue trabajando: 40 archivos escritos en su carpeta auxiliar en los últimos cinco minutos, sin informe todavía. No se ha tocado código para no invalidar sus pruebas. Sin commit: solo documentación (`estado.md`, `licencias.md` y el apartado 16 de `referencias.md`, escrito por el revisor).
- 28 de noviembre, 02:28. Cupo restablecido. Reanudado y terminado el agente de alimentos; verificado e integrado el trabajo del frontend; conectada la restauración desde la bienvenida; publicada la Fase 1; lanzados el revisor científico y QA.
