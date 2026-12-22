# Cómo agregar o corregir una receta

**Una receta es un archivo** en `src/content/recetas/`. Agregar una es crear un
archivo; corregirla es editarlo. No hay que tocar código.

## La vía corta: pedírselo a Claude

Pasale la receta o el chat y pedile que la cargue en el recetario. Claude escribe
el archivo, compila para ver que no tenga errores y **la sube**: se te abre el
navegador, autorizás en GitHub y se publica. Si no autorizás, no se sube nada.
También la podés subir vos, con doble click en `subir-recetas.bat` (en la carpeta
del recetario).

## A mano, desde la web de GitHub (sirve desde el celular)

1. Entrá a `github.com/Juaniessi/recetario`, carpeta `src/content/recetas`.
2. **Para corregir:** abrí el archivo, tocá el lápiz, cambiá lo que haga falta y
   tocá **Commit changes**.
3. **Para agregar:** copiá el contenido de `_plantilla.md` (está en la raíz del
   repo), tocá **Add file → Create new file** dentro de `src/content/recetas`,
   poné un nombre en minúsculas con guiones y `.md` al final
   (`pan-de-campo.md`), pegá y completá.
4. En un par de minutos el sitio se actualiza solo.

**Si te equivocás, el sitio no se rompe.** Si el archivo tiene un error, la
publicación se frena, el sitio sigue mostrando la versión anterior y GitHub te
manda un mail. El error dice qué archivo y qué campo. Los más comunes:

| El error dice | Qué pasó |
|---|---|
| `la rama "..." no existe en src/data/categorias.yml` | Una categoría mal escrita, o una nueva que hay que agregar al árbol |
| `la unidad tiene que ser g o ml` | Quedó una taza, una cucharada o una unidad sin pasar a gramos |
| `un paso usa {xxx} y no hay ningún ingrediente con «id: xxx»` | Un paso nombra un ingrediente que no tiene ese `id` |
| `cada ingrediente lleva cantidad + unidad, o texto` | Un ingrediente sin cantidad ni texto |

## Las reglas del formato

- **Gramos y mililitros siempre.** Nada de tazas ni cucharadas: si la receta
  viene en volumen, se pasa a peso. Un huevo va en gramos (unos 50 g) para que
  escale bien.
- **Las cantidades de los pasos van entre llaves**: `{harina}` muestra la cantidad
  del ingrediente con `id: harina`, ya escalada. `{rinde}` muestra cuánto rinde.
  Así nunca queda un «8 piezas» fijo cuando duplicás la receta.
- Lo que no tiene sentido pesar va con `texto` en vez de `cantidad` («de 1
  limón», «2 o 3 gotas») y no escala.
- Lo que se pesa pero no conviene escalar lleva `escala: false`.
- **El huevo** lleva `unidad_natural` (ver la plantilla): así la receta muestra
  «≈ 3,5 huevos» y se puede escalar por huevos enteros.
- **Masa total**: suma todo lo que tiene cantidad, menos los opcionales y los
  grupos con `fuera_de_la_masa: true`. Marcá así las correcciones, las
  alternativas, las coberturas y las extracciones (como la leche de coco), que
  no son parte de la masa.
- **Los tiempos de los pasos se vuelven timers solos**: escribirlos con número («28 a 35 minutos»,
  «1,5 a 2 horas», «media hora», «2 h 30») y nombrando para qué son («Horneá…», «Dejala leudar…»).
- Los números fijos en las notas y el registro de pruebas están bien: cuentan lo
  que pasó, no se escalan.
- Secciones del cuerpo, en este orden: **Procedimiento**, **Notas**, **Cambios
  respecto de la original**, **Registro de pruebas**, **Pendiente**. Las que no
  hagan falta se sacan.

## Lo que va en ml: sus gramos al lado

Debajo de `unidad: ml` va `liquido`, que dice qué es:

```yaml
      - id: aceite
        nombre: Aceite de oliva
        cantidad: 15
        unidad: ml
        liquido: aceite-de-oliva
```

El sitio muestra solo «15 ml = 14 g», en la lista y en los pasos, y usa esos gramos
para la masa total y el % sobre la harina. Los líquidos que hay y cuánto pesa cada uno
están en `src/lib/densidad.ts`. Son valores habituales: el puré de tomate y la esencia
de vainilla cambian según la marca.

## El azúcar: siempre decir si va mascabo

En casa prefieren el mascabo, y es fácil creer que cualquier azúcar da lo mismo (Juan,
22/12/2026). Entonces **todo ingrediente que sea azúcar dice si se puede cambiar por mascabo**,
y las Notas lo explican. `npm test` lo controla, y sin eso no se sube desde la PC.

Si va, como opción al lado, con su peso (que también escala):

```yaml
      - id: azucar
        nombre: Azúcar
        cantidad: 105
        unidad: g
        alternativa:
          nombre: azúcar mascabo
          cantidad: 105
          unidad: g
```

Si no conviene, en el ingrediente (`nota: no uses mascabo, tapa la frutilla`; lo que empieza con
«no uses» sale en rojo) y en las Notas
(«**No va azúcar mascabo, solo blanca.**» y por qué).

- **Equivalencia: gramo por gramo**, sin tocar los líquidos. El mascabo trae poca agua: entre 1,45
  y 6,8 % medido en Filipinas, 2,74 % para el azúcar integral en grano (no se encontraron análisis
  de marcas argentinas). En 100 g son unos 3 g.
- **Lo que cambia es el gusto** (melaza, caramelo casi quemado), el color y la ternura.
- **Va bien** con chocolate, manteca tostada, frutos secos, especias, panes dulces, salsas oscuras.
- **No conviene** con frutas o sabores suaves, en lo que tiene que quedar blanco, en merengues y
  caramelo en seco, ni en jarabes neutros. Donde el azúcar batido con huevo da la costra
  brillante (brownies), se cambia solo la parte rubia.
- Es criterio de cocina hasta que Juan lo pruebe: la nota dice «Sin probar todavía», y se saca
  cuando haya una prueba.

## Panes y masas: el % sobre la harina

En una receta de panes o masas, cada harina y cada cosa que aporta líquido lleva
`en_la_masa`, debajo del `nombre`: `harina`, `agua`, `leche`, `huevo`, `aceite`,
`manteca` o `miel`. Con eso el sitio muestra solo, sin escribir ningún número:

- el **% sobre la harina** de cada ingrediente de la masa (toda la harina, también
  la de la biga o la masa previa);
- la **hidratación**: solo el agua, también la que traen la leche (87 % de su
  peso), el huevo (75 %), la manteca (16 %) y la miel (17 %). Son valores
  habituales, aproximados; están en `src/lib/panadero.ts`;
- los **líquidos en total**: agua, leche, huevo y aceite, enteros.

El azúcar, la sal, la levadura, la grasa vacuna y el relleno no llevan `en_la_masa`,
pero igual muestran su %. Los grupos con `fuera_de_la_masa` no cuentan.

## Las de la casa y las recetas viejas

Juan las marca desde el celular, en «Cómo está esta receta», al final de cada una. En el
archivo quedan así:

- `de_la_casa: true`: la receta va primera en la lista, con la etiqueta «De la casa».
- `en_desuso: brownie-manteca-dorada`: la receta pasa a **«Recetas viejas»**, al
  final del inicio, y arriba muestra el link a la que la reemplaza (se pone el
  nombre del archivo, sin `.md`). Si no la reemplaza ninguna, `en_desuso: true`.
  No suma en los números de los botones, pero el buscador la encuentra. Para
  volver a usarla, se borra esa línea. **Una receta vieja no se borra**: guarda
  las notas y las pruebas.

## Categorías

El árbol vive en `src/data/categorias.yml`. Una receta puede estar en varias
ramas (la ganache está en «Postres y pastelería › Chocolate» y en «Básicos»).
Para sumar una rama o una sub-rama, se agrega ahí. Las sub-ramas aparecen en el
sitio solas cuando alguna receta las usa. Las ramas con `principal: true`
(hoy Comidas principales y Postres y pastelería) van arriba, grandes, junto a
«Todas las recetas»; el resto queda abajo, en «Filtrar por». Cada rama grande lleva un `color`
(verde, amarillo, naranja, violeta, indigo o celeste), que pinta sus botones,
sus tarjetas y la cabecera de sus recetas.

Los botones de **Dulce / Salado** y **Equipo** salen de cada receta (`sabor`,
`equipo`). **Ingrediente** no son botones: se escribe, y busca en los nombres de
los ingredientes de cada receta (más `ingrediente_principal`, que sirve para
encontrar las recetas pendientes que todavía no tienen ingredientes cargados).
