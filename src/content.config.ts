// El esquema de una receta. Si un archivo no lo cumple, la compilación falla
// con el nombre del archivo y el sitio publicado queda como estaba.
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { idsValidos } from './lib/categorias.ts';
import { GRAMOS_POR_ML, type Liquido } from './lib/densidad.ts';
import { EN_LA_MASA, type EnLaMasa } from './lib/panadero.ts';

const RAMAS = idsValidos();

const cantidad = z.union([
  z.number().positive(),
  z.tuple([z.number().positive(), z.number().positive()]), // rango: [2, 3]
]);

// Solo sistema métrico. Una receta en tazas o cucharadas no compila.
const unidad = z.enum(['g', 'ml'], {
  error: 'la unidad tiene que ser g o ml (nada de tazas ni cucharadas)',
});

const slug = z.string().regex(/^[a-z0-9-]+$/, 'solo minúsculas, números y guiones');

const ingrediente = z
  .object({
    id: slug.optional(), // solo hace falta si un paso lo nombra como {id}
    nombre: z.string(),
    cantidad: cantidad.optional(),
    unidad: unidad.optional(),
    // Lo que va en ml dice qué líquido es: de ahí sale cuánto pesa.
    liquido: z.enum(Object.keys(GRAMOS_POR_ML) as [Liquido, ...Liquido[]]).optional(),
    texto: z.string().optional(), // para lo que no se pesa: "de 1 limón"
    escala: z.boolean().default(true),
    opcional: z.boolean().default(false),
    // Panes y masas: qué es en la masa. Con una «harina», la receta muestra el %
    // panadero de cada ingrediente y la hidratación.
    en_la_masa: z.enum(Object.keys(EN_LA_MASA) as [EnLaMasa, ...EnLaMasa[]]).optional(),
    nota: z.string().optional(),
    funcion: z.string().optional(),
    alternativa: z
      .object({ nombre: z.string(), cantidad: cantidad, unidad: z.literal('g', { error: 'la alternativa va en gramos' }) })
      .optional(),
    // Lo que se cuenta entero: el huevo. Habilita «escalar por huevos».
    unidad_natural: z
      .object({ nombre: z.string(), plural: z.string(), gramos: z.number().positive() })
      .optional(),
  })
  .refine((i) => i.cantidad !== undefined || i.texto !== undefined, {
    message: 'cada ingrediente lleva cantidad + unidad, o texto',
  })
  .refine((i) => i.cantidad === undefined || i.unidad !== undefined, {
    message: 'si tiene cantidad, tiene que tener unidad (g o ml)',
  })
  .refine((i) => i.unidad !== 'ml' || i.liquido !== undefined, {
    message: `lo que va en ml lleva «liquido», para saber cuánto pesa: ${Object.keys(GRAMOS_POR_ML).join(', ')}`,
  });

const molde = z.discriminatedUnion('forma', [
  z.object({ forma: z.literal('rectangular'), ancho: z.number(), largo: z.number() }),
  z.object({ forma: z.literal('redondo'), diametro: z.number() }),
]);

const recetas = defineCollection({
  loader: glob({ pattern: '**/[^_]*.md', base: './src/content/recetas' }),
  schema: z.object({
    titulo: z.string(),
    estado: z.enum(['final', 'en-prueba', 'pendiente']),
    // Las que más se hacen: van primeras en la lista.
    de_la_casa: z.boolean().default(false),
    // Va a «Recetas viejas». El nombre de la receta que la reemplaza, o true si no hay.
    en_desuso: z.union([z.boolean(), slug]).default(false),
    categorias: z
      .array(
        z.string().refine((c) => RAMAS.has(c), {
          error: (issue) => `la rama "${issue.input}" no existe en src/data/categorias.yml`,
        }),
      )
      .min(1),
    sabor: z.enum(['dulce', 'salado']),
    equipo: z.array(z.enum(['horno', 'waflera', 'freezer', 'cacerola', 'sarten', 'sin-horno'])).min(1),
    ingrediente_principal: z.array(slug).min(1),
    fuente: z
      .object({
        autor: z.string().optional(),
        link: z.url().optional(),
        aclaracion: z.string().optional(),
      })
      .optional(),
    rinde: z.object({ cantidad: z.number().positive(), unidad: z.string() }).optional(),
    molde: molde.optional(),
    datos: z.array(z.record(z.string(), z.string())).default([]),
    ingredientes: z
      .array(
        z.object({
          grupo: z.string().optional(),
          aclaracion: z.string().optional(),
          // Correcciones, alternativas, extracciones: no suman a la masa total.
          fuera_de_la_masa: z.boolean().default(false),
          lista: z.array(ingrediente).min(1),
        }),
      )
      .default([]),
  }),
});

export const collections = { recetas };
