// Lo corre GitHub (.github/workflows/pedidos.yml) cuando Juan crea un issue desde el
// sitio: «Anotar una prueba», «Cómo está esta receta» o «Corregir esta receta». Lee el pedido, lo escribe en la
// receta y deja en $GITHUB_OUTPUT si había algo para hacer. Lo del issue se trata
// siempre como texto, nunca como comando.
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { esCorreccion, revisarCorreccion } from '../src/lib/correccion.ts';
import { corregir } from '../src/lib/corregir.ts';
import { datosDelIssue } from '../src/lib/github.ts';
import { describir, esMarca, estaEnDesuso, marcar, revisarMarca } from '../src/lib/marca.ts';
import { anotar, fechaLegible, revisar } from '../src/lib/pedido.ts';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));

function dejar(nombre: string, valor: string) {
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${nombre}=${valor}\n`);
  console.log(`${nombre}: ${valor}`);
}

// El archivo de una receta. El nombre ya está revisado: letras, números y guiones.
function archivoDe(receta: string): string {
  const archivo = `${RAIZ}src/content/recetas/${receta}.md`;
  if (!existsSync(archivo)) throw new Error(`No hay ninguna receta que se llame ${receta}.`);
  return archivo;
}

// Cambia la receta y cuenta qué hizo. Los textos se arman con valores ya revisados.
function aplicar(datos: unknown) {
  if (esMarca(datos)) {
    const m = revisarMarca(datos);
    const archivo = archivoDe(m.receta);
    if (typeof m.en_desuso === 'string' && estaEnDesuso(readFileSync(archivoDe(m.en_desuso), 'utf8'))) {
      throw new Error(`${m.en_desuso} también está en desuso: elegí una que se siga haciendo.`);
    }
    const antes = readFileSync(archivo, 'utf8').replaceAll('\r\n', '\n');
    const despues = marcar(antes, m);
    if (antes === despues) throw new Error('La receta ya estaba así.');
    writeFileSync(archivo, despues);
    return { receta: m.receta, mensaje: `Receta marcada: ${m.receta} (${describir(m)})`, aviso: `la receta quedó marcada: ${describir(m)}.` };
  }
  if (esCorreccion(datos)) {
    const c = revisarCorreccion(datos);
    const archivo = archivoDe(c.receta);
    writeFileSync(archivo, corregir(readFileSync(archivo, 'utf8'), c));
    const cuantos = c.cambios.length === 1 ? '1 cambio' : `${c.cambios.length} cambios`;
    return { receta: c.receta, mensaje: `Receta corregida: ${c.receta} (${cuantos})`, aviso: `la receta quedó corregida, con ${cuantos}.` };
  }
  const p = revisar(datos);
  const archivo = archivoDe(p.receta);
  writeFileSync(archivo, anotar(readFileSync(archivo, 'utf8'), p));
  return { receta: p.receta, mensaje: `Prueba anotada: ${p.receta} (${fechaLegible(p.fecha)})`, aviso: 'la prueba quedó anotada.' };
}

try {
  const evento = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH ?? '', 'utf8'));
  const datos = datosDelIssue(String(evento.issue?.body ?? ''));
  if (datos === null) {
    dejar('hay', 'no');
  } else {
    const hecho = aplicar(datos);
    dejar('hay', 'si');
    dejar('receta', hecho.receta);
    dejar('mensaje', hecho.mensaje);
    dejar('aviso', hecho.aviso);
  }
} catch (e) {
  dejar('error', (e instanceof Error ? e.message : String(e)).replace(/\s+/g, ' ').slice(0, 300));
  process.exitCode = 1;
}
