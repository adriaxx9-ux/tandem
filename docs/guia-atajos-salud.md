# Guía: conectar Tándem con la app Salud mediante Atajos

Tándem no puede leer la app Salud por sí sola: Apple solo deja hacerlo a las apps de la App Store. El puente es la app **Atajos**, que ya viene en tu iPhone. Vas a montar dos atajos a mano, una sola vez:

| Atajo | Qué hace | Cuánto se tarda en montarlo |
|---|---|---|
| **Tandem leer Salud** | Saca de Salud tu peso, sueño, calorías activas, pasos, pulso en reposo y entrenamientos de los últimos días y se los pasa a Tándem | 10 minutos la versión mínima (solo el peso); unos 30 con todo |
| **Tandem guardar en Salud** | Guarda en Salud el peso, el agua y el entrenamiento que apuntas en Tándem | 15 minutos |

Cosas que conviene saber antes de empezar:

- **Funciona igual sin reloj.** Sin reloj, Salud suele tener el peso (si lo apuntas), los pasos, las calorías activas que calcula el iPhone y, si usas el horario de sueño del iPhone, el tiempo en la cama. El pulso en reposo y los entrenamientos solo aparecen con un reloj o una pulsera que vuelque sus datos en Salud. Si un dato no existe, el atajo simplemente no lo envía y Tándem sigue con lo que apuntes a mano.
- **Los nombres de los atajos tienen que ser exactamente los de la tabla**, sin tilde en «Tandem». Tándem los llama por su nombre.
- **Esta guía está escrita sin tener tu iPhone delante.** Apple cambia a veces el nombre de un botón de una versión a otra. Si no encuentras algo con el nombre exacto que pone aquí, usa el buscador de acciones con la palabra clave que te indico («salud», «repetir», «texto»…) y elige lo que más se parezca. Al final hay un apartado «Si algo falla».
- Los botones de Tándem que usan estos atajos («Pegar desde Salud», «Enviar a Salud») llegan en una versión posterior de la app. Puedes dejar los atajos montados ya: la guía incluye cómo probarlos sin Tándem.

---

## Parte 1. El atajo «Tandem leer Salud»

Empezamos con la versión mínima, que lee solo el peso. Cuando funcione, añadir los demás datos es repetir lo mismo cambiando dos cosas.

### 1.1. Crear el atajo y ponerle nombre

1. Abre la app **Atajos** (icono con dos cuadrados de colores superpuestos).
2. Abajo, toca la pestaña **Atajos** (o **Biblioteca**).
3. Arriba a la derecha, toca **+**. Se abre un atajo vacío.
4. Arriba, toca el nombre («Atajo nuevo») y elige **Renombrar**.
5. Escribe exactamente: `Tandem leer Salud` y toca **OK**.

### 1.2. Primera acción: buscar el peso en Salud

1. Toca el buscador de abajo (**Buscar acciones**) y escribe `salud`.
2. Toca la acción **Buscar muestras de salud**. Aparece una tarjeta con texto en azul.
3. En la tarjeta, toca la palabra azul **Tipo** (o el tipo que venga puesto) y elige **Peso**. Puedes escribir `peso` en el buscador de la lista.
4. Toca **Añadir filtro**. Aparece una línea nueva.
5. En esa línea deja o elige: **Fecha de inicio** · **está en los últimos** · `7` · **días**.
   - Si pone otra cosa en azul (por ejemplo «es hoy»), tócala y elige **está en los últimos**; luego toca el número y escribe `7`.
6. Si ves una línea **Unidad**, elige **kg**.
7. Lo demás (**Ordenar por**, **Límite**) déjalo como está.

### 1.3. Segunda acción: repetir con cada muestra

1. Toca el buscador de abajo y escribe `repetir`.
2. Toca **Repetir con cada** (ojo: no «Repetir» a secas). Aparecen dos tarjetas: **Repetir con cada elemento de «Muestras de salud»** y, debajo, **Fin de la repetición**.
3. Comprueba que en la primera pone «Muestras de salud» en azul. Si pone otra cosa, tócala y elige **Muestras de salud**.

### 1.4. Tercera acción: escribir la línea del peso

Esta acción tiene que quedar **entre** «Repetir con cada» y «Fin de la repetición».

1. Toca el buscador y escribe `texto`.
2. Toca la acción **Texto**. Si aparece debajo de «Fin de la repetición», mantenla pulsada y arrástrala hacia arriba hasta dejarla dentro de la repetición (queda un poco metida hacia la derecha).
3. Toca dentro del cuadro de texto y escribe exactamente, en minúsculas y sin espacios:

   `peso;`

4. Justo encima del teclado hay una fila con variables. Toca **Elemento de repetición**. Aparece una etiqueta azul dentro del texto.
5. Toca esa etiqueta azul. Se abre un panel:
   - Toca **Fecha de inicio**.
   - En **Formato de fecha**, elige **ISO 8601**.
   - Activa **Incluir hora ISO 8601**.
   - Cierra el panel tocando fuera.
6. Detrás de la etiqueta escribe un punto y coma: `;`
7. Toca otra vez **Elemento de repetición** en la fila de encima del teclado. Aparece una segunda etiqueta azul.
8. Toca esa segunda etiqueta y, en el panel, elige **Valor**. Cierra el panel.

El cuadro debe quedar así (lo que va entre corchetes son las etiquetas azules):

`peso;[Fecha de inicio];[Valor]`

### 1.5. Cuarta acción: guardar la línea en una lista

También va **dentro** de la repetición, justo debajo de «Texto».

1. Toca el buscador y escribe `variable`.
2. Toca **Añadir a variable**.
3. En la tarjeta pone «Añadir **Texto** a **Nombre de la variable**». Toca **Nombre de la variable** y escribe: `Lineas` (sin tilde).
4. Si la tarjeta ha quedado debajo de «Fin de la repetición», arrástrala hacia arriba, debajo de «Texto».

### 1.6. Acciones finales: juntarlo todo y copiarlo

Estas dos van **al final del todo**, debajo de «Fin de la repetición».

1. Busca `texto` y añade otra acción **Texto**. Comprueba que queda la última.
2. Escribe en ella, en la primera línea, exactamente:

   `TANDEM-SALUD;1`

3. Pulsa **Intro** en el teclado para pasar a la línea siguiente.
4. En la fila de encima del teclado, toca la variable **Lineas**. (Si no la ves, toca **Seleccionar variable** y luego «Lineas» en cualquiera de las tarjetas «Añadir a variable».)
5. Busca `portapapeles` y añade la acción **Copiar al portapapeles**. Debe poner «Copiar **Texto** al portapapeles».

El atajo completo, de arriba abajo, queda así:

```
Buscar muestras de salud  (Tipo: Peso · Fecha de inicio está en los últimos 7 días)
Repetir con cada elemento de Muestras de salud
    Texto:  peso;[Fecha de inicio];[Valor]
    Añadir Texto a Lineas
Fin de la repetición
Texto:  TANDEM-SALUD;1
        [Lineas]
Copiar Texto al portapapeles
```

### 1.7. Primera prueba y permiso de Salud

1. Abajo a la derecha, toca el botón de reproducir **▶**.
2. La primera vez, el iPhone pregunta si dejas que **Atajos** lea datos de **Salud**. Toca **Permitir** (si sale la lista de Salud, activa **Peso** y toca **Permitir** arriba).
3. Cuando termine, sal de Atajos, abre la app **Notas**, crea una nota, mantén pulsado y toca **Pegar**.

Debe salir algo parecido a esto (con tus datos):

```
TANDEM-SALUD;1
peso;2026-12-08T07:31:00+01:00;72,4
peso;2026-12-09T07:28:00+01:00;72,1
```

- Si solo sale `TANDEM-SALUD;1`: el atajo funciona, pero Salud no tiene pesos de los últimos 7 días. Apunta uno en Salud (**Salud → Buscar → Medidas corporales → Peso → Añadir datos**) y repite.
- Si la fecha sale de otra forma («8 dic 2026, 7:31»), no pasa nada: Tándem la entiende igual.
- Toca **Listo** (arriba) para guardar el atajo.

### 1.8. Usarlo con Tándem

1. Ejecuta el atajo (tócalo en la app Atajos).
2. Abre **Tándem** y toca **Pegar desde Salud**.
3. El iPhone enseña un globito negro que dice **Pegar**: tócalo. Es el permiso de Apple para leer lo copiado; sale cada vez.
4. Tándem te dice qué ha leído y qué falta.

Para tenerlo más a mano: en Atajos, mantén pulsado el atajo → **Detalles** (o **Compartir**) → **Añadir a pantalla de inicio**. Tendrás un icono junto al de Tándem.

### 1.9. Añadir los demás datos

Cada dato es **un bloque de cuatro acciones igual que el del peso** (pasos 1.2 a 1.5), colocado **encima** del «Texto» final que empieza por `TANDEM-SALUD;1`. Cambian solo el **Tipo** de la primera acción, a veces un ajuste, y lo que escribes en «Texto». En «Añadir a variable» elige siempre la misma variable **Lineas**.

Truco: prueba a mantener pulsada la tarjeta «Repetir con cada» de un bloque ya hecho; si te ofrece **Duplicar**, copia el bloque entero y solo tienes que cambiar el texto.

| Dato | Tipo en «Buscar muestras de salud» | Ajuste extra en esa acción | Qué escribir en «Texto» |
|---|---|---|---|
| Sueño | **Sueño** | Ninguno | `sueno;[Fecha de inicio];[Fecha final];[Valor]` |
| Calorías activas | **Energía activa** | **Agrupar por: Día** · Unidad: **kcal** | `activas;[Fecha de inicio];[Valor]` |
| Pasos | **Pasos** | **Agrupar por: Día** | `pasos;[Fecha de inicio];[Valor]` |
| Pulso en reposo (solo con reloj) | **Frecuencia cardiaca en reposo** | Ninguno | `pulso;[Fecha de inicio];[Valor]` |
| Entrenamientos (solo con reloj o apps de deporte) | **Entrenos** | Ninguno | `entreno;[Fecha de inicio];[Fecha final];[Nombre]` |

Notas:

- La palabra del principio (`sueno`, `activas`, `pasos`, `pulso`, `entreno`) va en minúsculas y **sin eñe ni tildes**.
- **[Fecha final]** se pone igual que [Fecha de inicio]: tocas la etiqueta azul, eliges **Fecha final** (o **Fecha de finalización**), formato **ISO 8601** e **Incluir hora ISO 8601**.
- **Agrupar por: Día** es importante en calorías y pasos. Sin él, el atajo tarda mucho y, si algún día tienes reloj, contaría dos veces lo que apuntan el reloj y el iPhone a la vez.
- Si en la lista de tipos **no aparece «Entrenos»**, sáltate ese bloque: tu versión de Atajos no deja leerlos. Tándem funciona igual con lo que apuntes en la app.
- La primera vez que ejecutes el atajo con un dato nuevo, el iPhone volverá a pedir permiso para ese dato. Toca **Permitir**.
- Sin reloj, en el sueño solo saldrá «En la cama»: Tándem lo trata como una aproximación.

Después de cada bloque nuevo, toca **▶**, pega en Notas y comprueba que salen líneas que empiezan por la palabra nueva.

---

## Parte 2. El atajo «Tandem guardar en Salud»

Este atajo recibe de Tándem un texto corto como este y guarda cada dato en Salud:

`{"tandem":1,"peso":72.4,"agua":500,"entreno":48}`

Solo llegan los datos que haya que guardar: unas veces el peso, otras el agua, otras las tres cosas. Por eso el atajo comprueba cada dato antes de guardarlo.

### 2.1. Crear el atajo

1. En **Atajos**, toca **+**.
2. Toca el nombre, **Renombrar**, y escribe exactamente: `Tandem guardar en Salud`.

### 2.2. Decirle de dónde recibe el texto

1. Abajo, toca el botón **ⓘ** (Detalles).
2. Activa **Mostrar en la hoja de compartir**. Toca **OK** u **Hecho**.
3. Arriba del atajo aparece una tarjeta que dice algo como «Recibir **Imágenes y 18 más** de **Hoja de compartir**».
   - Toca la parte azul de los tipos («Imágenes y 18 más»), pulsa **Borrar** (o desmarca todo) y deja marcado solo **Texto**. Toca **OK**.
4. En la misma tarjeta, donde dice «Si no hay ninguna entrada: **Continuar**», toca **Continuar** y elige **Obtener portapapeles**.

Con esto el atajo acepta el texto por los tres caminos que usa Tándem: el enlace directo, la hoja de compartir y el portapapeles.

### 2.3. Leer el texto

1. Busca `diccionario` y añade **Obtener diccionario de la entrada**.
2. Debe poner «Obtener diccionario de **Entrada del atajo**». Si pone otra cosa, tócala y elige **Entrada del atajo**.

### 2.4. Bloque del peso

1. Busca `diccionario` y añade **Obtener valor del diccionario**.
   - Debe quedar: «Obtener **Valor** para **Clave** en **Diccionario**».
   - Toca **Clave** y escribe: `peso`
2. Busca `si` y añade la acción **Si**. Aparecen tres tarjetas: **Si**, **Si no** y **Fin de si**.
   - En la tarjeta **Si**, debe poner «Si **Valor del diccionario**». Toca **Condición** y elige **tiene cualquier valor**.
3. Busca `salud` y añade **Registrar muestra de salud**. Arrástrala para que quede **entre «Si» y «Si no»**.
   - **Tipo**: elige **Peso**.
   - **Valor**: toca el campo y, en la fila de variables de encima del teclado, elige **Valor del diccionario**.
   - **Unidad**: **kg**.
   - **Fecha**: déjala en **Fecha actual**.
4. La tarjeta **Si no** se queda vacía. No pasa nada.

### 2.5. Bloque del agua

Repite el punto 2.4 debajo de «Fin de si», con estos cambios:

- En «Obtener valor del diccionario», la clave es: `agua`
- En «Registrar muestra de salud»: **Tipo**: **Agua** · **Unidad**: **mL** (mililitros).
- Importante: en «Obtener valor del diccionario», comprueba que la última palabra azul sigue siendo **Diccionario** (el del punto 2.3) y no «Valor del diccionario». Si no, tócala → **Seleccionar variable** → toca la tarjeta «Obtener diccionario de la entrada».

### 2.6. Bloque del entrenamiento

Otra vez lo mismo, debajo del anterior:

- Clave: `entreno`
- En lugar de «Registrar muestra de salud», busca `entreno` y añade **Registrar entreno**, entre «Si» y «Si no».
  - **Tipo de entreno**: elige **Entrenamiento de fuerza tradicional** (o el que más se parezca a lo que haces).
  - Toca la flecha **›** de la tarjeta para ver más opciones.
  - **Duración**: toca el campo, elige la variable **Valor del diccionario** y deja la unidad en **minutos**.
  - **Fecha**: **Fecha actual**.
- Comprueba, como antes, que «Obtener valor del diccionario» lee de **Diccionario**.

### 2.7. Aviso final (opcional, recomendable)

1. Busca `notificación` y añade **Mostrar notificación** al final del todo.
2. Escribe: `Guardado en Salud`.

El atajo completo queda así:

```
Recibir Texto de Hoja de compartir · Si no hay ninguna entrada: Obtener portapapeles
Obtener diccionario de Entrada del atajo
Obtener Valor para «peso» en Diccionario
Si Valor del diccionario tiene cualquier valor
    Registrar muestra de salud  (Peso · Valor del diccionario · kg · Fecha actual)
Si no
Fin de si
Obtener Valor para «agua» en Diccionario
Si Valor del diccionario tiene cualquier valor
    Registrar muestra de salud  (Agua · Valor del diccionario · mL · Fecha actual)
Si no
Fin de si
Obtener Valor para «entreno» en Diccionario
Si Valor del diccionario tiene cualquier valor
    Registrar entreno  (Entrenamiento de fuerza tradicional · Valor del diccionario minutos · Fecha actual)
Si no
Fin de si
Mostrar notificación: Guardado en Salud
```

### 2.8. Probarlo sin Tándem

1. Abre **Notas** y escribe exactamente (las comillas tienen que ser rectas; si Notas las convierte en comillas curvas, mantén pulsada la tecla de comillas y elige las rectas):

   `{"tandem":1,"agua":250}`

2. Selecciona ese texto y toca **Copiar**.
3. Abre **Atajos** y toca **Tandem guardar en Salud**.
4. La primera vez pide permiso para **escribir** en Salud: toca **Permitir** (activa **Agua**, **Peso** y **Entrenos** si sale la lista).
5. Abre **Salud → Buscar → Nutrición → Agua**. Debe haber 250 ml de hoy.
6. Repite con `{"tandem":1,"peso":72.4}` y con `{"tandem":1,"entreno":30}` y comprueba en Salud el peso (**Medidas corporales → Peso**) y el entrenamiento (**Actividad → Entrenos**), que debe durar **30 minutos**.
   - Si el entrenamiento sale con 0 segundos o con 30 segundos, apunta cuál de los dos y dímelo: hay que cambiar un ajuste de la acción «Registrar entreno» y depende de tu versión.

**Para borrar los datos de prueba:** en Salud, entra en el dato (por ejemplo Agua) → **Mostrar todos los datos** → **Editar** → borra las líneas de prueba.

### 2.9. Usarlo con Tándem

Tándem tiene tres formas de pasarle los datos. Al principio usará la primera que funcione en tu iPhone:

1. **Compartir.** Tocas **Enviar a Salud** en Tándem, se abre la hoja de compartir del iPhone y eliges **Tandem guardar en Salud** en la lista de acciones (la primera vez quizá esté abajo del todo; con **Editar acciones** puedes subirla). El atajo se ejecuta sin salir de Tándem.
2. **Enlace directo.** Tándem abre la app Atajos, que ejecuta el atajo sola. Para volver a Tándem, toca **◀ Tándem** arriba a la izquierda o cambia de app.
3. **Portapapeles.** Tándem copia los datos y tú abres el atajo a mano. Es la que funciona siempre.

Dos cosas a tener en cuenta:

- Salud **no sabe si un dato ya se le envió**. Tándem lleva la cuenta de lo enviado, pero si ejecutas el atajo dos veces a mano con el mismo texto copiado, el dato se guarda dos veces.
- Los datos se guardan con **la hora en que se ejecuta el atajo**. Envía el peso y el entrenamiento el mismo día en que los apuntas.

---

## Parte 3. Opcional: archivo en lugar de portapapeles, y lectura diaria automática

### 3.1. Guardar los datos en un archivo

Sirve si el portapapeles te da problemas, o para la lectura automática.

1. Abre el atajo **Tandem leer Salud** para editarlo (toca los tres puntos **···** de su tarjeta).
2. Al final, debajo de «Copiar al portapapeles», busca `archivo` y añade **Guardar archivo**.
3. Toca la flecha **›** de la tarjeta y ajusta:
   - Debe poner «Guardar **Texto**». Si pone «Portapapeles», tócalo → **Seleccionar variable** → toca la última tarjeta «Texto».
   - **Preguntar dónde guardar**: desactivado.
   - **Ruta de destino** (o **Subruta**): `tandem-salud.txt`
   - **Sobrescribir si el archivo existe**: activado.
4. El archivo queda en la app **Archivos**, dentro de la carpeta **Atajos**.
5. En Tándem: **Importar archivo de Salud** → se abre Archivos → carpeta **Atajos** → `tandem-salud.txt`.

### 3.2. Que se ejecute solo cada día

1. En **Atajos**, pestaña **Automatización** → **+** (o **Nueva automatización**).
2. Elige **Hora del día**. Pon una hora a la que suelas tener el iPhone en la mano (por ejemplo, las 8:00) y **Diariamente**.
3. Elige **Ejecutar inmediatamente** y desactiva **Notificar al ejecutar** si no quieres avisos.
4. Toca **Siguiente** y elige el atajo **Tandem leer Salud**.

Limitaciones que no dependen de Tándem:

- El iPhone protege los datos de Salud mientras está **bloqueado**: si la automatización salta con el teléfono bloqueado, puede fallar o no traer datos. Por eso conviene una hora en la que lo estés usando.
- La automatización deja los datos preparados (en el portapapeles y en el archivo), pero **Tándem solo los recoge cuando la abres** y tocas «Pegar desde Salud» o «Importar archivo de Salud». Una app web no puede recibir datos estando cerrada.
- Lo que copies después de la automatización pisa el portapapeles: para la lectura automática, usa el archivo.

---

## Si algo falla

| Qué pasa | Qué hacer |
|---|---|
| No encuentro «Buscar muestras de salud» | Escribe solo `muestras` o `salud` en el buscador de acciones. Si no aparece ninguna acción de Salud, abre una vez la app **Salud** y completa su bienvenida; luego vuelve a Atajos |
| El atajo no pide permiso y no trae datos | **Ajustes → Apps → Salud → Acceso a datos y dispositivos → Atajos** y activa todo lo que aparezca |
| En Notas solo sale `TANDEM-SALUD;1` | Salud no tiene ese dato en los últimos 7 días. No es un fallo |
| Las líneas salen sin fecha o sin número (`peso;;`) | En «Texto», toca cada etiqueta azul y comprueba que una es **Fecha de inicio** y la otra **Valor** |
| Sale todo en una sola línea, muy larga | La acción «Texto» del bloque no está dentro de la repetición, o falta «Añadir a variable». Revisa el orden del punto 1.6 |
| Tándem dice que lo pegado no son datos de Salud | Ejecuta el atajo otra vez justo antes de pegar: habías copiado otra cosa después |
| Al tocar «Pegar desde Salud» no pasa nada | Hay que tocar el globito **Pegar** que enseña el iPhone. Si lo cierras sin tocarlo, Tándem no puede leer nada |
| «Tandem guardar en Salud» da error al ejecutarse | Casi siempre es el texto copiado: debe empezar por `{` y acabar por `}`, con comillas rectas. Con Tándem no pasa, porque lo escribe ella |
| No aparece el atajo en la hoja de compartir | Abre el atajo → **ⓘ** → activa **Mostrar en la hoja de compartir**, y comprueba que acepta **Texto**. En la hoja de compartir, baja hasta **Editar acciones** y actívalo |
| Tándem abre Atajos pero dice que no encuentra el atajo | El nombre no coincide. Debe ser `Tandem leer Salud` o `Tandem guardar en Salud`, sin tilde, con esas mayúsculas y esos espacios |
| El peso sale con un número raro (por ejemplo 159) | El iPhone tiene el peso en libras. En «Buscar muestras de salud» elige **Unidad: kg** |

Si un botón no se llama como dice esta guía, apunta cómo se llama en tu iPhone y dímelo: se corrige la guía.
