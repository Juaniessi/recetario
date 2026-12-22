// Prepara una foto propia para la tarjeta de una receta:
//   node scripts/foto.mjs "C:/ruta/foto.jpg" pan-dulce
// La endereza, la achica a 800 px y le saca los datos ocultos (entre ellos, la
// ubicación donde se sacó: el repo es público). La deja en src/fotos/.
import { existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const [origen, receta] = process.argv.slice(2);

/** @param {string} mensaje @returns {never} */
function salir(mensaje) {
  console.log(mensaje);
  process.exit(1);
}
if (!origen || !receta) salir('Uso: node scripts/foto.mjs "<foto>" <receta-sin-.md>');
if (!existsSync(origen)) salir(`No encuentro la foto: ${origen}`);
if (!existsSync(`${RAIZ}src/content/recetas/${receta}.md`)) salir(`No hay ninguna receta que se llame ${receta}.md`);

mkdirSync(`${RAIZ}src/fotos`, { recursive: true });
const destino = `${RAIZ}src/fotos/${receta}.jpg`;
// sharp no copia los datos ocultos si no se le pide; rotate() usa la orientación antes de perderla.
await sharp(origen).rotate().resize(800, 800, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 82 }).toFile(destino);
console.log(`Lista: ${destino}`);
