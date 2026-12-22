// Lo corre GitHub (.github/workflows/pedidos.yml) cuando Juan crea un issue desde
// «Anotar una prueba». Lee el pedido, lo escribe en la receta y deja en $GITHUB_OUTPUT
// si había algo para hacer. Lo del issue se trata siempre como texto, nunca como comando.
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { anotar, fechaLegible, leerPedido } from '../src/lib/pedido.ts';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));

function dejar(nombre: string, valor: string) {
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${nombre}=${valor}\n`);
  console.log(`${nombre}: ${valor}`);
}

try {
  const evento = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH ?? '', 'utf8'));
  const pedido = leerPedido(String(evento.issue?.body ?? ''));
  if (!pedido) {
    dejar('hay', 'no');
  } else {
    const archivo = `${RAIZ}src/content/recetas/${pedido.receta}.md`;
    if (!existsSync(archivo)) throw new Error(`No hay ninguna receta que se llame ${pedido.receta}.`);
    writeFileSync(archivo, anotar(readFileSync(archivo, 'utf8'), pedido));
    dejar('hay', 'si');
    // Los dos valores ya están revisados: solo letras, números y guiones, y una fecha.
    dejar('receta', pedido.receta);
    dejar('fecha', fechaLegible(pedido.fecha));
  }
} catch (e) {
  dejar('error', (e instanceof Error ? e.message : String(e)).replace(/\s+/g, ' ').slice(0, 300));
  process.exitCode = 1;
}
