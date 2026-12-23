# Recetario

Sitio propio de recetas de Juan, para usar en la cocina desde el celular.
**Personal, no de Chitza.** Arrancó el 28/10/2026.

- Sitio: https://juaniessi.github.io/recetario/ (público, sin indexar: `noindex` y `robots.txt`)
- Repo: `Juaniessi/recetario`
- Agregar o corregir recetas: ver `COMO-AGREGAR-RECETA.md`.
- Publicado el 28/10/2026. Cada push a `main` publica en menos de un minuto; si
  la Action falla (receta mal escrita), el sitio queda como estaba.
- **Para subir cambios: los sube Claude y Juan autoriza en el navegador** (desde
  el 22/12/2026), o Juan con doble click en `subir-recetas.bat` (ver más abajo).
  Guía para Claude: `CLAUDE.md`.

## Cómo está hecho

Astro 7, sitio estático. Cada push a `main` lo compila y publica GitHub Actions
(`.github/workflows/deploy.yml`, copiado del de `comparador-alimentos-mascota-web`).
No hay backend ni base de datos: el escalado y los filtros corren en el navegador.

| Archivo | Qué hace |
|---|---|
| `src/content/recetas/*.md` | Una receta por archivo |
| `src/content.config.ts` | El esquema de la receta. Valida unidades (g, ml) y que las ramas existan |
| `src/data/categorias.yml` | El árbol de categorías por tipo de comida |
| `src/lib/escala.ts` | Cuentas del escalado: factor, redondeo, molde, desde un ingrediente |
| `src/lib/filtros.ts` | Cuentas de los filtros del inicio |
| `src/components/AnotarPrueba.astro` | El formulario «Anotar una prueba», al final de cada receta |
| `src/components/MarcarReceta.astro` | El cuadro «Cómo está esta receta»: probada, de la casa o en desuso |
| `src/components/CorregirReceta.astro`, `src/lib/editor.ts` | La pantalla para corregir la receta, y lo que hace: ocupa el lugar de la receta mientras se corrige |
| `src/lib/arrastrar.ts` | Ordenar una lista arrastrando de la manija, o con las flechas del teclado |
| `src/lib/cuerpo.ts` | Los pasos y las notas del archivo vistos como listas: ordenarlos, agregar, sacar y numerar |
| `src/lib/correccion.ts`, `src/lib/corregir.ts` | El pedido de corrección, y escribirlo en el archivo sin mover lo demás |
| `src/lib/renglon.ts` | Un paso o una nota en trozos (texto, cantidad, link, negrita), para editarlo sin ver Markdown |
| `src/lib/github.ts` | El issue de GitHub en el que viaja un pedido: armar el link y leerlo |
| `src/lib/envio.ts` | Mandar un pedido a GitHub y volver a la receta |
| `src/lib/pedido.ts`, `src/lib/marca.ts` | Los dos pedidos (una prueba, una marca): revisarlos y escribirlos en la receta |
| `src/lib/globo.ts` | El globo rojo de error de un campo |
| `scripts/aplicar-pedido.ts`, `.github/workflows/pedidos.yml` | Lo que corre GitHub cuando Juan aprueba un pedido |
| `src/lib/densidad.ts` | Cuánto pesa cada líquido, para pasar los ml a gramos |
| `src/lib/panadero.ts` | El % sobre la harina y la hidratación de panes y masas |
| `src/lib/dom.ts` | Buscar elementos en la página sabiendo qué son |
| `src/lib/receta.ts` | Reemplaza `{id}` en los pasos por la cantidad escalable; un `{id}` inexistente corta la compilación |
| `src/components/Tarjeta.astro` | La tarjeta de una receta, para la lista y para «Recetas viejas» |
| `src/components/Miniatura.astro` | La imagen de la tarjeta: `src/fotos/<receta>.jpg` si hay, si no `src/dibujos/<receta>.svg`, si no el genérico |
| `scripts/foto.mjs` | Prepara una foto propia: la achica y le saca la ubicación |
| `src/pages/index.astro` | Inicio: árbol, botones transversales, buscador, tarjetas |
| `src/pages/[id].astro` | Página de receta: escalado, ingredientes con tilde, pantalla encendida |

## Subir cambios

La lógica está en `scripts/subir.mjs`. Hay dos maneras de usarlo:

- **Claude** (desde el 22/12/2026, pedido de Juan, como en la buba-app y en
  reparto-feriados): `node scripts/subir.mjs --mensaje "Que cambio"` en la
  terminal de Juan. No pregunta nada: Juan solo autoriza en el navegador.
- **Juan**: doble click en `subir-recetas.bat`. Pregunta antes de subir.

Qué hace:

1. Muestra qué archivos cambiaron.
2. Corre las pruebas y compila. Si una receta tiene un error, dice cuál y en qué
   campo, y no sube nada.
3. Con doble click, pregunta si subir y pide una línea que describa el cambio.
4. Hace el commit y el push. **Se abre el navegador y Juan autoriza.** Nunca
   usuario y contraseña en la terminal.
5. **Borra la autorización de esta PC apenas termina**, haya salido bien o mal, y
   el repo no guarda ninguna (`credential.credentialStore = none`). Así nada (ni
   Claude) puede volver a subir sin que Juan autorice.
6. Espera a que GitHub publique y avisa si salió bien.

Si el push falla (por ejemplo, no se autorizó), el cambio queda guardado en
la PC y la próxima vez que se abre el script lo sube.

Desde el 25/11/2026, antes de empezar, el script **trae lo que se haya subido
desde otra PC o desde la web de GitHub**. Si en esa PC falta configurar el
nombre y el mail de git, frena y avisa.

`subir-recetas.bat --prueba` (o `node scripts/subir.mjs --prueba`) hace los
pasos 1 y 2 y no sube nada: es lo que corre Claude para verificar.

## Correrlo en la PC

```
npm install
npm test          # escalado y filtros
npm run build     # compila; si una receta está mal, dice cuál
npm run tipos     # controla el código (TypeScript)
npm run preview   # http://localhost:4321/recetario/
```

En el navegador de la app de Claude: `preview_start` con el nombre `recetario`
(está en `.claude/launch.json` de este repo).

Para armar otra PC (la de casa, por ejemplo): ver «Preparar otra PC» en
`CLAUDE.md`. Hace falta Git para Windows, Node 22.23 o más, `git clone`,
`npm ci` y decirle a git el nombre y el mail una vez.

## Decisiones (28/10/2026)

- **Las categorías son lo central.** Árbol por tipo de comida en dos niveles,
  con la división principal entre comidas principales (almuerzo y cena) y
  postres. Las ramas grandes se ven siempre, aunque estén vacías; las sub-ramas
  solo si tienen recetas. Tres grupos de botones transversales: Dulce / Salado,
  Equipo e Ingrediente principal. Dentro de un grupo suman; entre grupos restan.
- **Sistema métrico siempre**, también el huevo (50 g = 1 huevo).

## Cambios del 28/10/2026, tarde (pedido de Juan)

- **Brownie con base 20 × 20 y chocolate 70 %** (sus números). La versión de
  30 × 30 con 54 % quedó en el registro de pruebas.
- **Cinco formas de escalar, a la vista en pestañas**: molde, huevos, un
  ingrediente (por ejemplo, «quiero usar 700 g de harina»), masa total («quiero
  1 kg de masa») y lo que rinde; y un número, arriba de todo. **Por huevos** existe porque romper
  un huevo y usar una parte desperdicia: el peso de cada huevo se puede cambiar y
  el navegador lo recuerda entre recetas.
- **Paleta clara y en pastel**, sin modo oscuro: un color por rama grande
  (verde, amarillo, naranja, violeta, celeste, índigo) en `categorias.yml`.
- **Los botones bajan de renglón** en vez de deslizarse de costado: la fila
  cortada a la derecha no le gustaba.
- **La cobertura de chocolate no tenía cantidades** («aceite 5–8 % del
  chocolate»): se le puso una base de 200 g de chocolate para que escale.
- **Astro 7 y no 5**: la 5 tenía avisos de seguridad críticos de npm.
  Astro 7 trae un motor de Markdown propio (Sätteri) con otra API de plugins;
  por eso los `{id}` se reemplazan sobre el HTML ya armado y no con un plugin.

## Cambios del 25/11/2026

- **El brownie de manteca dorada pasa a ser el de la casa**: a Juan le gustó
  más que el brownie húmedo. La sal baja a 4 g y se bate con los huevos, porque
  sumada con la harina no se repartía pareja.
- La pestaña de escalar por molde ahora se llama «Molde o fuente».
- **Todo lo necesario para trabajar desde otra PC quedó en el repo**:
  - `CLAUDE.md`: el flujo, el formato, cómo subir y cómo preparar otra PC;
  - `.claude/launch.json`;
  - el script, que ahora trae lo de la otra PC antes de subir.

## Cambios del 22/12/2026

- Sube Claude y Juan autoriza con un clic en la ventana de GitHub.
- Cada tarjeta tiene su dibujo, o una foto propia si hay.
- «De la casa» (`de_la_casa`) y «Recetas viejas» (`en_desuso`). El brownie de
  manteca dorada es de la casa, y el brownie húmedo pasó a recetas viejas.
- **Seguridad**: Astro 7.5.3, y los commits llevan el mail privado de GitHub (los
  anteriores quedan como estaban). `npm audit` sigue marcando 4 avisos
  moderados, todos por `css-what`, que llega con Astro y se usa solo al compilar:
  se van cuando Astro lo actualice.
- **El código pasó a TypeScript**, sin cambios en el sitio.

- **Un % en cada ingrediente** (pedido de Juan): se escribe 10 en el cuadrito y ese
  ingrediente sube 10 % en la lista, en los pasos y en la masa total, sin mover el
  resto; con «+ / −» baja. Es solo en pantalla: la receta no cambia. Va en la
  dirección (`#p=5:10`), para no perderlo si el celular recarga, y «Anotar una
  prueba» lo copia en «Molde o variante».
- **% sobre la harina e hidratación** en las ocho recetas de panes y masas (pedido de
  Juan). Van dos números: la hidratación (solo agua) y los líquidos en total, con el
  aceite, que es como la recordaba él.
- **Los ml, también en gramos** (pedido de Juan, que pesa todo): «15 ml = 14 g» en la
  lista y en los pasos. La masa total y el % sobre la harina ya no cuentan 1 ml como 1 g.
- **Ingredientes en columnas** (pedido de Juan): Peso, % harina, Ingrediente y Ajuste,
  alineadas entre filas con `subgrid`. En el celular el % va debajo del peso.
- **«Anotar una prueba»**: Juan completa el formulario en el celular, se abre GitHub
  con un issue ya escrito y, al crearlo, el workflow «Pedidos» suma la prueba a la
  receta, controla que compile, publica y cierra el issue. Se eligió esto y no un
  panel en Cloudflare porque la cuenta de Cloudflare es de la empresa: así no hay
  cuenta nueva ni llaves guardadas, y **solo la cuenta de Juan puede aprobar**. Los
  issues de otra persona se cierran y se bloquean solos (GitHub no deja que un
  workflow los elimine: eso lo hace Juan a mano).
- **«Cómo está esta receta»**: Juan la marca desde el celular como probada, de la casa o
  en desuso (con un buscador para elegir la que la reemplaza). Va por el mismo camino.
  El pedido lleva solo lo que cambió, y marcar «De la casa» saca «En desuso» y al revés.
- **«Corregir esta receta»**: cantidades, título, datos, ingredientes, notas y pasos; y además
  ordenar arrastrando, agregar y sacar. Las cantidades de los pasos son globitos que no se
  escriben a mano: se meten con el botón «＋ Cantidad» y, si se borra uno, pregunta. Si se saca un
  ingrediente que un paso nombra, no deja guardar hasta corregir ese paso. Los pasos se numeran
  solos, también cuando siguen la cuenta después de un subtítulo. Se ordena dentro de cada lista,
  y ninguna puede quedar vacía. En las masas, al lado del peso está el % sobre el total de
  harina y se puede escribir en cualquiera de los dos (Juan, 22/12/2026); la hidratación se ve
  siempre en la barra de abajo. Cambiar el % acomoda el peso de ese ingrediente. Las harinas
  suman 100 %: si cambia una, las otras se reparten el resto y el total queda igual. En el archivo
  se guarda siempre el peso. Cada cambio lleva la huella de lo que había: si la receta cambió en el medio, se
  rechaza y no se pisa nada. Lo corregido queda en el navegador hasta que se manda. No se
  tocan desde ahí las categorías, el molde, la fuente ni las tablas.

- **Ir a GitHub y volver** (22/12/2026): con la app de GitHub instalada, el celular abre el pedido
  en la app, y Juan vuelve con el gesto de atrás. Se probó pasar por `github.com/login?return_to=…`
  para que quedara en el navegador: la app se abrió igual, en el paso siguiente, y se sacó.
  Lo que quedó: el pedido va en la misma pestaña y lleva una clave; al volver, de cualquier forma,
  la página busca esa clave en los issues públicos del repo (sin sesión, hasta 60 consultas por
  hora). Si está, borra el borrador y avisa «Mandado»; si no, lo escrito sigue ahí. También sirve el
  link «Volver a la receta» del pedido.
- **Un pedido mandado dos veces** se cierra solo con «Ya estaba hecho en el pedido #N»: el workflow
  compara con los últimos 20 pedidos cumplidos. Si la receta se volvió atrás, el mismo cambio se
  puede pedir de nuevo.
- **Escribir la escala** (Juan, 22/12/2026): al lado de ×½, ×1 y ×2 hay un cuadrito donde se escribe
  «3», «3x», «0,75x» o «3/4». Reemplazó a la pestaña «Un número», que estaba escondida.
  Para que se note que ya quedó aplicado, sin Enter ni botón, el cuadrito se prende como los
  botones y las cantidades que cambian destellan.
- **Timers en los pasos** (Juan, 22/12/2026): los tiempos del Procedimiento se tocan
  y arranca un timer, fijo abajo en todo el sitio. Los reconoce `src/lib/tiempos.ts` al compilar, sin
  marcar nada en la receta (segundos no). Un rango avisa dos veces: al mínimo, unos pitidos; al
  máximo, suena hasta «Parar». Se guarda a qué hora suena, así cerrar la página no lo corta.
  Mantiene la pantalla encendida, salvo los de más de 2 horas, que piden usar también la alarma.
  **Juan usa Firefox en un Samsung**: probar siempre también ahí. Firefox no vibra (no tiene la
  función) y en su celular no sonó el generador de sonidos (`AudioContext`), así que `src/lib/sonido.ts`
  usa `<audio>` común. Con la receta tapada pone de fondo un audio casi mudo, para que el celular no
  duerma la página; a la vista no, porque cortaría la música. **En su celular eso no alcanzó**: con
  otra app adelante o bloqueado no suena (probado por él el 22/12). Decidió dejarlo así: el timer
  es para tener la receta a la vista. Para lo demás, le pide el timer al celular por voz.
  Idea descartada por ahora: una app de Android mínima (Kotlin) que reciba el tiempo desde la página
  y se lo pase al reloj del celular (`ACTION_SET_TIMER`). No se probó. **No se puede abrir el reloj de
  Android con el tiempo cargado**: no acepta pedidos del navegador (no tiene `BROWSABLE`).
- **Todo azúcar dice si va mascabo** (Juan, 22/12/2026): como opción al lado, con su peso, o con un
  aviso en el ingrediente y en las Notas. Hoy va en 5 recetas y no en 5. Lo controla
  `src/lib/azucar.test.ts`, solo en la PC: en GitHub no, para no trabar una corrección del celular.
- **«Escalar por…» arranca sin nada elegido** (Juan, 22/12/2026): cada forma se prende solo mientras
  su cuadro está escalando. Abierta y en blanco queda con el borde marcado; si se borra lo escrito,
  se apaga y la receta vuelve a ×1. Vale también para el cuadrito de arriba. Tocarla de nuevo la cierra.

## Pendientes

- **Editar desde el celular** (22/12/2026, a partir del panel de los feriados).
  Hecho: seguridad, TypeScript, «Anotar una prueba» (probada por Juan en su celular el
  22/12), el % por ingrediente, «Cómo está esta receta» (probada por él el 22/12),
  «Corregir esta receta» (cantidades y textos, probada por él el 22/12) y su segunda etapa:
  ordenar, agregar y sacar. Arrastrar lo probó Juan el 22/12; falta que pruebe
  agregar, sacar y escribir en %. No hace falta cargar
  recetas nuevas desde ahí: Juan pasa el reel y Claude la escribe.
- **Ajuste del repo que hace Juan**: Settings → General → Features → Issues →
  «Creation allowed by: Collaborators only», para que nadie más pueda crear issues.
- Brownie de manteca dorada: probar la sal a 4 g batida con los huevos, y un 5 % más
  de azúcar (con el cuadrito de %, sin cambiar la receta). Al 22/12/2026 Juan no lo
  volvió a hacer; lo hace en estos días y lo anota.
- Pollo «Gourmet de Shanghai» (https://www.instagram.com/reel/DfvA6RLBRJq/): el
  video no da cantidades. Se carga si Juan las averigua. Falta decidir si es una
  variante del pollo agridulce o una receta aparte.
- Pan dulce a máquina (22/12/2026): falta la dosis que dice el dorso del sobre de
  Levex Panes Especiales (los 6 g son estimación) y el resultado de la prueba.
- Pan dulce a mano, del mismo autor
  (https://www.youtube.com/watch?v=5Gnr2myJpUg): visto con Juan el 22/12/2026,
  sin cargar porque eligió hacer el de máquina.
- Tortas fritas: confirmar el título.
- Recetas de otros chats que faltan: yogur, frozen yogurt, puchero, ajo negro.

## Segunda tanda (pendiente, a pedido)

Páginas «Mi cocina» (horno, despensa,
equipamiento) y «Aprendizajes técnicos» · ícono para la pantalla de inicio del
celular.
