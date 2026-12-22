# Recetario: cómo trabaja Claude acá

Este archivo se carga solo en cualquier sesión de Claude Code que trabaje en
esta carpeta, en cualquier PC. Lo pidió Juan el 09/11/2026 (armar recetas con
él desde cualquier sesión y subirlas) y lo amplió el 25/11/2026: **todo lo que
hace falta saber vive en el repo**, para que el Claude de su casa lo lea y Juan
suba recetas desde allá.

Sitio: https://juaniessi.github.io/recetario/ (personal, público pero sin indexar).
Repo: `Juaniessi/recetario`. Una receta = un archivo `.md` en `src/content/recetas/`.

Qué leer, según lo que haya que hacer:

| Para | Leer |
|---|---|
| Escribir o corregir una receta | `COMO-AGREGAR-RECETA.md` (el formato), `_plantilla.md`, `src/data/categorias.yml` (el árbol) y una receta parecida |
| Entender cómo está hecho el sitio, las decisiones y lo pendiente | `LEEME.md` |
| Subir | la sección «Subir» de acá abajo |

## Quién es Juan y cómo trabajar con él

- Juan usa el sitio **en la cocina, desde el celular: un Samsung con Firefox**. La vista previa es
  Chrome: lo que toque sonido, pantalla o permisos hay que probarlo también en Firefox. Lo central son las
  **categorías** (árbol por tipo de comida, con comidas principales separadas
  de postres, más botones Dulce / Salado, Equipo e Ingrediente principal) y
  **escalar** (por molde o fuente, por huevos enteros, por un ingrediente, por
  masa total y por rinde, a la vista en pestañas; y por un número, escrito arriba de todo).
- Escribir en castellano rioplatense, con voseo. Nombres y marcas locales
  (Tronador, Pehuenia, Las Tres Niñas).
- **Ante la duda, preguntar.** Juan puede dar por sentado que Claude se acuerda
  de algo que no tiene: preguntarle si ya se trabajó.
- Estética: clara, en pastel, fondo blanco, sin modo oscuro. **Nada cortado a la
  derecha**: los botones bajan de renglón, no se deslizan de costado.

## El flujo

1. **Juan pasa la receta**: texto, otro chat, una foto o un video.
   - **Mutear el video apenas se abre** (YouTube o Instagram): en la misma
     llamada, poner `muted` y `pause()` a todos los `<video>`, y repetirlo cada
     medio segundo, porque el sitio lo vuelve a reproducir. Juan lo pidió dos
     veces.
   - YouTube: abrir el panel «Transcripción» del video en el navegador.
   - Reel de Instagram: se ve sin iniciar sesión. El texto del posteo (tocar
     «más» y leer `main.innerText`) suele traer solo los ingredientes.
   - Si el reel tiene subtítulos pegados en la imagen: poner un `<canvas>`
     propio, fijo y encima de todo, y dibujar ahí cuadros del `<video>` en una
     grilla (por ejemplo 3 × 3, un cuadro cada 2 segundos, recortando la franja
     de los subtítulos); después, captura de pantalla y leer. **No esconder el
     cartel de inicio de sesión**: se lleva el video con él.
   - Si el panel del navegador está oculto, mover el video (`currentTime`) se
     cuelga: pedirle a Juan que lo muestre, o trabajar en tandas chicas.
   - Si el video no da cantidades ni las dice, **no inventarlas**: decírselo a
     Juan y que él decida.
2. **Se discute antes de escribir.** Mostrale lo que hay que decidir:
   conversiones de tazas o cucharadas a gramos, cantidades estimadas porque la
   fuente no las da, en qué ramas va, qué cambia de la original.
3. **Escribir el `.md`.** Nuevas recetas sin probar van con `estado: en-prueba`.
   - **Con su dibujo**: `src/dibujos/<archivo-sin-.md>.svg`, para la tarjeta del
     inicio (pedido de Juan, 22/12/2026). Mismo estilo que los otros: `viewBox="0 0
     64 64"`, contorno `#4a3328` de 2, colores planos, sin fondo, y algo que
     distinga la receta de las parecidas (el brownie de manteca dorada lleva la
     manteca arriba). Sin dibujo sale uno genérico.
   - **Si Juan pasa una foto suya**: `node scripts/foto.mjs "<foto>" <receta>`. La
     achica, le saca la ubicación y reemplaza al dibujo. Nunca fotos de los videos:
     son de sus autores y el repo es público.
4. **Verificar**: `npm run build` (si una receta está mal, dice cuál y qué
   campo), y mirarla en la vista previa: `preview_start` con el nombre
   `recetario` (está en `.claude/launch.json` de este repo), página
   `http://localhost:4321/recetario/<archivo-sin-.md>/`. La vista previa muestra
   lo último compilado: correr `npm run build` antes. Revisar que los pasos se
   lean bien con las cantidades reemplazadas.
5. **Subir** (ver abajo): con la receta aprobada por Juan y verificada, Claude
   lanza la subida sin volver a preguntar, y Juan la autoriza en el navegador.
   Si Juan dice que todavía no, se deja sin subir.

## Subir: lo hace Claude, y Juan autoriza en el navegador

**Desde el 22/12/2026, a pedido de Juan, sube Claude** (como en la buba-app y en
reparto-feriados). Antes tenía que responder él en la terminal. Lo que no cambió:
**cada subida la autoriza Juan en el navegador y no queda ninguna autorización
guardada en la PC.**

Se sube siempre con el script, no con `git push` suelto, porque el script revisa
las recetas antes y borra las autorizaciones después:

```
node scripts/subir.mjs --mensaje "Pan dulce a maquina, sin masa madre"
```

1. Antes, `git status --short`, y contale a Juan qué va: el script sube **todo**
   lo que cambió en la carpeta.
2. Correrlo **en la terminal de Juan** (`run_in_terminal`, pestaña nueva, con esta
   carpeta como `cwd`). Desde el Bash de Claude falla: no puede abrir el
   navegador. El mensaje va en castellano y **sin tildes ni eñes**, porque esa
   herramienta solo acepta ASCII. Si la sesión no tiene esa herramienta, pedirle a
   Juan que haga doble click en `subir-recetas.bat`, que pregunta antes de subir.
3. Avisarle a Juan que se abrió la ventana de GitHub y que toque *Sign in with
   your browser*. **Ese clic es su aprobación y lo hace siempre él**: Claude no toca
   esa ventana ni escribe usuarios ni contraseñas. Si en el navegador tiene la
   sesión de GitHub abierta, después del clic no le pide nada más.
4. Leer la terminal hasta que diga «Listo».
5. **Comprobar, siempre**, antes de decir que terminó:
   - que la página responde: `https://juaniessi.github.io/recetario/<archivo-sin-.md>/`;
   - que no quedó ninguna autorización, en PowerShell:
     `cmdkey /list | Select-String github` no tiene que mostrar nada. Si
     muestra algo, borrarlo y averiguar qué repo lo dejó.

Lo que hace el script: trae lo que se haya subido desde otra PC, muestra qué
cambió, corre las pruebas y compila (si algo está mal, frena), hace el commit y
el push, borra las autorizaciones de GitHub que haya en Windows y espera a que se
publique. En cada corrida le pone al repo `credential.credentialStore = none`,
para que no use ni guarde ninguna: el 25/11 y el 14/12 la subida salió sin
preguntarle a Juan, porque otro repo había dejado una guardada.

- **No sacar** el `credentialStore = none` ni el borrado del final, ni poner
  `credential.gitHubAuthModes=browser`: saltea la ventana y, con la sesión de
  GitHub abierta en el navegador, sube sin que Juan toque nada (pasó dos veces el
  22/12/2026). **No decirle a Juan «autorizaste» sin saberlo**: si entre el commit
  y el push pasaron pocos segundos, no hubo aprobación.
- Probar sin subir: `node scripts/subir.mjs --prueba`.
- Si el push falla (no se autorizó), el commit queda guardado en la PC y la
  próxima corrida lo sube.

## Lo que Juan anota desde el celular

Desde el 22/12/2026 cada receta tiene «Anotar una prueba», «Cómo está esta receta»
(probada, de la casa, en desuso) y «Corregir esta receta» (cantidades, textos, ordenar, agregar
y sacar). Lo aprueba Juan en GitHub y lo escribe el workflow «Pedidos», sin pasar por la PC. Entonces:

- **Antes de tocar una receta, `git pull`**: puede tener pruebas, marcas o correcciones nuevas.
- Juan no escribe recetas: pasa el reel y Claude la arma. Él las corrige con la
  práctica. Si una prueba anotada pide un cambio («4 g de sal alcanza»), proponerle
  pasarlo a la receta.
- Si Juan corrigió una cantidad, vale la suya: no volverla a la de la original. Revisar que
  la nota del ingrediente siga siendo cierta («estimación») y anotar el cambio en «Cambios
  respecto de la original».
- En `pedidos.yml`, lo que viene de un issue va siempre por variables de entorno,
  nunca con `${{ }}` adentro de un `run`. No sacar el control del dueño del repo.

## Preparar otra PC (una sola vez)

Lo que necesita, y cómo comprobarlo:

1. **Git para Windows** (`git --version`), que trae el Git Credential Manager:
   es el que abre la ventana de GitHub al subir.
2. **Node 22.23.4 o más** (`node --version`). Lo pide Astro 7.
3. Traer el repo (es público: no pide autorización):
   ```
   git clone https://github.com/Juaniessi/recetario.git
   cd recetario
   npm ci
   ```
4. El nombre y el mail de los commits los pone el script en este repo: es el mail
   privado de GitHub (`…@users.noreply.github.com`), porque el repo es público y el
   mail de cada commit se ve. No cambiarlo por el Gmail de Juan.
5. Probar: `node scripts/subir.mjs --prueba` tiene que terminar en «Todo bien:
   compila sin errores».
6. Abrir las sesiones de Claude **en la carpeta del repo**, así se carga este
   archivo y la vista previa (`.claude/launch.json`) funciona.

**Trabajar en dos PC:** cada una tiene su copia. Antes de tocar una receta,
`git pull` (traer no es subir: está permitido y no pide autorización). El
script igual trae lo nuevo antes de subir. Si la misma receta cambió en las
dos PC, el script frena y lo avisa: resolver el choque con Juan, mirando las
dos versiones.

## Reglas del formato (las que más se olvidan)

- **Gramos y mililitros siempre**, también el huevo (`unidad_natural`, 50 g = 1). Tazas y
  cucharadas no van ni en las notas, ni como aclaración (Juan, 22/12/2026). Si la original
  usa tazas, armarla sobre un peso redondo de harina (250 g) y no sobre «1 taza».
- **Lo que va en ml lleva `liquido`** (`agua`, `leche`, `aceite-de-oliva`…): el sitio
  muestra al lado cuántos gramos son, porque Juan pesa todo (22/12/2026). La lista y las
  densidades están en `src/lib/densidad.ts`; si falta un líquido, se agrega ahí con una
  fuente. Sin `liquido` no compila.
- **Las cantidades dentro de los pasos van como `{id}`**, nunca un número fijo.
  `{rinde}` da lo que rinde. Un `{id}` que no existe corta la compilación.
  Los `id` van solo con minúsculas, números y guiones: `agua-gelatina`, no
  `agua_gelatina`.
- **Todo azúcar dice si va mascabo** (Juan, 22/12/2026: lo prefieren, y es fácil creer que
  cualquier azúcar sirve). Si va, `alternativa` con el mismo peso; si no conviene, `nota: no uses
  mascabo, …` en el ingrediente. En los dos casos, también una línea en Notas. Cuándo sí y cuándo
  no: `COMO-AGREGAR-RECETA.md`. Lo controla `npm test`.
- Para que se pueda escalar por molde o fuente, la receta lleva `molde`
  (`forma: rectangular` con `ancho` y `largo`, o `forma: redondo` con
  `diametro`, en cm).
- Correcciones, coberturas, alternativas y extracciones van en un grupo con
  `fuera_de_la_masa: true`.
- `datos` es una lista de `Clave: valor`. **No poner la línea entre comillas**:
  queda como texto y el esquema la rechaza.
- **Un valor con `: ` adentro** (un título de video, por ejemplo) **va entre
  comillas**, o el YAML se rompe.
- **Panes y masas**: cada harina y líquido lleva `en_la_masa` (ver
  `COMO-AGREGAR-RECETA.md`): de ahí salen el % sobre la harina y la hidratación.
- **Una receta que se deja de hacer no se borra**: va con `en_desuso: <la que la
  reemplaza>` (o `true`) y pasa a «Recetas viejas». Las que más hace Juan llevan
  `de_la_casa: true`. Las dos las decide él (22/12/2026).
- `categorias` tiene que existir en `categorias.yml`. Para una rama nueva, se
  agrega ahí. `equipo`: horno, waflera, cacerola, sarten, freezer, sin-horno.
  `sabor`: dulce o salado.
- **La fuente nunca se inventa**: si no hay link real, va solo el autor. Las
  cantidades que no son de la fuente se dicen en `fuente.aclaracion` y en las
  notas («estimación»).
- **El nombre de una persona sale de lo que dijo Juan**, nunca de deducirlo
  (en un video, el usuario de la cuenta y no un nombre sacado de los comentarios).
- Secciones en este orden: Procedimiento, Notas, Cambios respecto de la
  original, Registro de pruebas, Pendiente.
- **Registro de pruebas**: `- **DD/MM/AAAA — molde o variante.**` y después qué
  pasó, con el tiempo real en su horno, temperaturas medidas y qué cambiaría.
  Si la prueba cambia un dato (tiempo de horno, una cantidad), actualizar
  también `datos` o el ingrediente, y explicarlo en «Cambios respecto de la
  original».

## El código

- **TypeScript desde el 22/12/2026** (`src/lib/*.ts` y lo que va adentro de los
  `.astro`). `npm run tipos` lo controla y tiene que dar 0 errores; también corre
  antes de subir y en GitHub. Los scripts de `scripts/` siguen en `.mjs`, con los
  tipos en comentarios.
- En el navegador, los elementos se buscan con `src/lib/dom.ts`, no con
  `document.getElementById`.
- **Los números que escribe Juan se leen con `leerNumero`**: el punto separa miles y la coma,
  decimales (22/12/2026). Los que guarda la página, con `Number`.
- TypeScript va en la versión 6: `@astrojs/check` todavía no acepta la 7.

## Trampas

- En la PC del trabajo no hay Python: para scripts, Node.
- `npm run build` a veces termina con «Assertion failed … async.c»: es ruido de
  Node en Windows después de terminar; lo que vale es si dice `Complete!` o un error.
- Astro 7 trae su propio motor de Markdown: los `{id}` se reemplazan sobre el
  HTML ya armado (`src/lib/receta.ts`), no con un plugin de remark.

## Al terminar

- Si se armó o cambió algo del proyecto (no una receta suelta), actualizar
  `LEEME.md` de este repo: es el registro que ven todas las PC.
- Lo pendiente (recetas que faltan, pruebas por anotar) va en la sección
  «Pendientes» de `LEEME.md`.
- En la PC del trabajo, además: la sección `PP\recetario` del `LEEME.md` de
  `C:\Proyectos Claude` y la memoria compartida (`recetario.md`).
