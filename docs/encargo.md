# Encargo del propietario

Este documento recoge lo que el propietario pidió. Es la referencia para todo el equipo. Las decisiones posteriores están en `CLAUDE.md`.

## Misión

App web instalable (PWA) para iPhone, de uso personal y exclusivo del propietario, que reúne en un solo lugar a dos expertos virtuales con IA: un nutricionista que diseña la dieta mensual y un entrenador de élite que diseña los entrenamientos semanales. Precisa, totalmente personalizable, con seguimiento real y una interfaz viva.

Dispositivo: iPhone 17 Pro Max, iOS 26.6. Sin Apple Watch.

## Simplicidad y coste

- Sin Mac, sin Xcode, sin apps nativas, sin depender de un ordenador concreto.
- Sin servidores propios ni suscripciones. Hosting estático gratuito.
- Solo librerías, datos y recursos gratuitos y de licencia libre.
- Única excepción de coste: la IA de los expertos, con un tope mensual que fija el propietario.

## Plataforma y datos

- PWA optimizada para iPhone: icono propio, pantalla completa, sin barras del navegador, zonas seguras respetadas.
- Sin cuentas ni registro. Datos solo en el dispositivo.
- Funciona sin conexión para todo salvo el chat con IA y el escáner de códigos de barras.
- Copia de seguridad exportable e importable desde la app Archivos, con recordatorio periódico.
- Se actualiza sola al publicar una versión nueva, sin perder datos.

## Estructura: navegación inferior

1. **Hoy**: qué toca comer y entrenar, hidratación, sueño y progreso del día.
2. **Dieta**: plan mensual por semanas y días, lista de la compra, cambio de comidas, registro de lo que se come.
3. **Entrenamiento**: plan semanal y modo sesión.
4. **Progreso**: peso, medidas, fotos, marcas y gráficos.
5. **Expertos**: chat con el nutricionista y con el entrenador, con memoria.
6. **Perfil**: datos, gustos, metas, objetivos y ajustes, editables siempre.

## Los expertos

- **Motor de planificación**: código propio que genera y ajusta dietas y entrenamientos. Es el cerebro y funciona siempre, también sin conexión.
- **Chat real con IA**: los dos expertos conversan de verdad. Reciben perfil, historial y datos recientes, y recuerdan conversaciones anteriores. La IA entiende, aconseja, explica y propone cambios, pero las cifras las calcula el motor: toda propuesta se valida por código antes de aplicarse. Los dos expertos comparten información y se coordinan.
- **Coste y clave**: pago por uso con tope mensual fijado en Ajustes, contador de gasto visible y aviso al acercarse al límite. Clave introducida en Ajustes y guardada solo en el dispositivo.
- **Sin conexión o con el tope alcanzado**: los expertos siguen con el motor, peticiones rápidas y respuestas preparadas por el equipo creativo. Botón de consulta avanzada: prepara un resumen de datos y la pregunta para pegarlo en la app de Claude, y permite importar el plan resultante en un formato validado por el motor.

## Precisión: regla central

Todas las cifras las calcula el código, nunca la IA.

- Gasto energético con Mifflin-St Jeor (o Katch-McArdle si hay porcentaje de grasa) y factor de actividad.
- Gasto real recalculado cada semana con la tendencia de peso, lo registrado y los datos de Apple Health.
- Proteína, grasa y carbohidratos según objetivo, dentro de rangos respaldados por evidencia.
- Ritmo de pérdida o ganancia dentro de márgenes saludables, con mínimos calóricos infranqueables.
- Menús compuestos con bases de datos reales y gratuitas (BEDCA, USDA FoodData Central, Open Food Facts), con una selección incluida para funcionar sin conexión; calorías y macros sumados por código.
- Entrenamiento con volumen semanal por grupo muscular, intensidad, frecuencia y progresión dentro de rangos respaldados, con sobrecarga progresiva, periodización y semanas de descarga.
- Pruebas automáticas para todas las fórmulas.

## Prueba de nivel inicial

Antes del primer plan, tests guiados de fuerza, resistencia y movilidad adaptados al material disponible. Con ellos se estiman las cargas de partida (1RM estimado) y el nivel real. Se repiten cada cierto tiempo para medir el avance.

## Personalización total

Cuestionario inicial y perfil vivo con: datos físicos, objetivo y plazo, alergias e intolerancias, alimentos que gustan y que no, tipo de dieta, comidas al día, presupuesto y tiempo de cocina, experiencia, días y minutos disponibles, material, deportes y ejercicios preferidos, lesiones y limitaciones.

Todo se puede cambiar después: sustituir un alimento o una comida entera manteniendo los macros, cambiar un ejercicio por otro equivalente, mover días, pedir una semana centrada en algo concreto. Cualquier cambio recalcula el plan.

## Vida real

El plan se adapta en vez de romperse:

- Comer fuera o saltarse el plan: se registra y se reajusta el resto del día o de la semana.
- Viaje, enfermedad, poco tiempo o sin material: modo alternativo con plan reducido.
- Varios días sin cumplir: los expertos replantean el plan sin reproches y buscan la causa.

## Apple Health mediante Atajos

- Atajo que lee de Salud peso, pasos, sueño, pulso en reposo, calorías activas y entrenamientos de los últimos días, y los entrega a la app en un formato validado.
- Sincronizar en uno o dos toques; automatización diaria si es viable.
- Si es posible, un segundo atajo que escriba en Salud los entrenamientos y el peso registrados en la app.
- Guía paso a paso para instalar los atajos y dar los permisos.
- La entrada manual queda siempre como alternativa.

## Registro rápido de comida

- Escáner de códigos de barras con la cámara y Open Food Facts.
- Buscador de alimentos, favoritos y comidas recientes.
- Estimación por foto del plato a través de la IA, marcada siempre como aproximada y contando para el tope de gasto.

## Entrenamiento guiado

- Base de datos de ejercicios con músculos implicados, material, técnica y alternativas.
- Demostración visual de cada ejercicio con recursos propios o de licencia libre.
- Modo sesión: series, repeticiones y pesos, temporizador de descanso con sonido, carga sugerida según la sesión anterior y pantalla siempre encendida.

## Hidratación, sueño y suplementos

- Objetivo diario de agua con registro de un toque.
- El sueño y la recuperación influyen en la carga de entrenamiento propuesta.
- Suplementos: solo los que tienen evidencia sólida, con dosis respaldadas, y siempre opcionales.

## Seguimiento e interactividad

- Marcar comidas hechas, registrar medidas, fotos, energía y sensaciones.
- Revisión semanal del entrenador y revisión mensual del nutricionista, con ajustes explicados que el propietario acepta o modifica.
- Rachas, récords personales e hitos.
- Recordatorios: exportación de comidas, entrenamientos y pesajes al calendario del iPhone, más avisos dentro de la app al abrirla.

## Interfaz viva

Nada de pantallas planas ni de aspecto de web.

- Animaciones fluidas, transiciones entre pantallas, microinteracciones en cada acción.
- Anillos y barras de progreso que se llenan, gráficos animados, celebraciones al completar un entrenamiento o batir una marca.
- Pantalla de inicio que cambia según la hora, el día y el progreso.
- Cada experto con identidad, avatar y voz propios.
- Gestos táctiles naturales; sonidos sutiles opcionales en lugar de vibración.
- Respeta la preferencia de movimiento reducido y cuida la accesibilidad.

## Seguridad

- Aviso claro de que no sustituye a un médico ni a un dietista colegiado.
- Ante enfermedades, medicación o lesiones serias, los expertos recomiendan acudir a un profesional y no generan planes agresivos.
- Sin dietas extremas ni cargas temerarias.

## Proceso

- Trabajo por fases; cada fase se publica para probarla en el iPhone.
- Una fase solo está terminada si pasa las pruebas, la revisión de QA y la del revisor científico.
- El equipo creativo define el sistema de diseño antes de que se construyan las pantallas.
