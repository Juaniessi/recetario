---
titulo: Nombre de la receta
estado: en-prueba            # final | en-prueba | pendiente
# de_la_casa: true           # las que más se hacen: van primeras en la lista
# (en panes y masas, cada harina y líquido lleva en_la_masa: ver COMO-AGREGAR-RECETA.md)
# en_desuso: otra-receta     # va a «Recetas viejas» y manda a la que la reemplaza (o true, si no hay)
categorias:                  # una o varias, de src/data/categorias.yml
  - postres-y-pasteleria/tortas-budines-y-brownies
sabor: dulce                 # dulce | salado
equipo: [horno]              # horno | waflera | cacerola | sarten | freezer | sin-horno (una o varias)
ingrediente_principal: [chocolate]   # minúsculas, guiones en vez de espacios
fuente:                      # opcional; sacalo entero si la receta es propia
  autor: Quién la hizo
  link: https://...
  aclaracion: Qué se cambió o de dónde salió.
rinde:                       # opcional; habilita «escalar por lo que rinde»
  cantidad: 12
  unidad: porciones
molde:                       # opcional; habilita «escalar por molde»
  forma: rectangular         # o: forma: redondo + diametro: 24
  ancho: 20
  largo: 20
datos:                       # opcional; lo que sirve tener a mano
  - Horno: 180 °C
ingredientes:
  - lista:
      - id: harina           # solo si un paso la nombra como {harina}
        nombre: Harina 0000
        cantidad: 200
        unidad: g            # g o ml, nada más
      - id: huevo
        nombre: Huevos, pesados sin cáscara
        cantidad: 100
        unidad: g
        unidad_natural:      # habilita «escalar por huevos» y muestra «≈ 2 huevos»
          nombre: huevo
          plural: huevos
          gramos: 50
      - id: azucar
        nombre: Azúcar
        cantidad: 100
        unidad: g
        alternativa:         # todo azúcar dice si va mascabo: así si va, o con
          nombre: azúcar mascabo   # «nota: no uses mascabo, …» si no conviene
          cantidad: 100      # gramo por gramo
          unidad: g
      - nombre: Sal
        cantidad: [1, 2]     # rango
        unidad: g
      - nombre: Ralladura de limón
        texto: de 1 limón    # lo que no se pesa: no escala
  - grupo: Cobertura         # opcional: un segundo grupo con título
    fuera_de_la_masa: true   # no suma a la «masa total» (correcciones, coberturas, extracciones)
    lista:
      - nombre: Chocolate
        cantidad: 100
        unidad: g
        opcional: true
        nota: picado
---

## Procedimiento

1. Tamizá {harina} de harina. Las cantidades van entre llaves y escalan solas.
2. Cortá en {rinde}.

## Notas

- **Azúcar mascabo:** si va o no, y qué cambia.

## Cambios respecto de la original

## Registro de pruebas

- **DD/MM/AAAA** — qué pasó, tiempo real en mi horno.

## Pendiente
