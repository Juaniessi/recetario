// Sube al sitio los cambios del recetario. Hay dos maneras de usarlo:
//
// - Claude: node scripts/subir.mjs --mensaje "Pan dulce a maquina"
//   No pregunta nada en la terminal: Juan solo autoriza en la ventana de GitHub.
// - Juan: doble click en subir-recetas.bat. Pregunta antes de subir.
//
// 0. Si se subió algo desde otra PC o desde la web de GitHub, lo trae primero.
// 1. Muestra qué archivos cambiaron.
// 2. Corre las pruebas y compila: si una receta tiene un error, frena acá.
// 3. Hace el commit y el push. El push abre la ventana para autorizar en GitHub.
//    (Sin --mensaje, antes pide confirmación.)
// 4. Este repo no usa ni guarda autorizaciones (credentialStore = none): cada
//    subida pide autorizar. Y al terminar borra cualquier autorización de GitHub
//    que haya dejado otro repo, así nadie (ni Claude) puede volver a subir sin
//    que Juan autorice en el navegador.
// 5. Espera a que GitHub termine de publicar.
//
// «node scripts/subir.mjs --prueba» hace los pasos 1 y 2 y no sube nada.

import { spawnSync } from 'node:child_process';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const REPO = 'Juaniessi/recetario';
const SITIO = 'https://juaniessi.github.io/recetario/';
const prueba = process.argv.includes('--prueba');
const conMensaje = process.argv.includes('--mensaje');
const mensajeDado = conMensaje ? (process.argv[process.argv.indexOf('--mensaje') + 1] ?? '').trim() : '';

// Corre un comando en la carpeta del recetario. «ver» muestra la salida en pantalla.
/**
 * @param {string} cmd
 * @param {string[]} args
 * @param {{ ver?: boolean, entrada?: string }} [opciones]
 */
function correr(cmd, args, { ver = false, entrada } = {}) {
  const r = spawnSync(cmd, args, {
    cwd: RAIZ,
    encoding: 'utf8',
    shell: process.platform === 'win32' && cmd === 'npm',
    stdio: ver ? 'inherit' : ['pipe', 'pipe', 'pipe'],
    input: entrada,
  });
  return { ok: r.status === 0, salida: (r.stdout ?? '') + (r.stderr ?? '') };
}

/** @param {string[]} args */
const git = (...args) => correr('git', args);
/** @param {string} t */
const titulo = (t) => console.log(`\n=== ${t} ===\n`);

/** @param {string} mensaje @returns {never} */
function salir(mensaje) {
  console.log(`\n${mensaje}`);
  process.exit(1);
}

// Qué significa cada letra de «git status --short».
/** @param {string} linea */
function explicar(linea) {
  const estado = linea.slice(0, 2).trim();
  const archivo = linea.slice(3).replace(/^"|"$/g, '');
  /** @type {Record<string, string>} */
  const nombres = { '??': 'nuevo', A: 'nuevo', M: 'cambiado', D: 'borrado', R: 'renombrado' };
  const que = nombres[estado] ?? nombres[estado[0]] ?? estado;
  return `  ${que.padEnd(11)} ${archivo}`;
}

/** @param {string} sha */
async function esperarPublicacion(sha) {
  // La Action del repo es pública: se puede consultar sin autorización.
  const url = `https://api.github.com/repos/${REPO}/actions/runs?head_sha=${sha}&per_page=1`;
  const hasta = Date.now() + 5 * 60_000;
  process.stdout.write('Esperando a GitHub (suele tardar 1 o 2 minutos; un punto cada 10 segundos)');
  while (Date.now() < hasta) {
    await new Promise((r) => setTimeout(r, 10_000));
    process.stdout.write('.');
    try {
      const run = (await (await fetch(url)).json()).workflow_runs?.[0];
      if (run?.status === 'completed') {
        console.log('');
        return run.conclusion === 'success'
          ? `Listo: el sitio ya está actualizado. ${SITIO}`
          : `La publicación falló (${run.conclusion}). Mirá el detalle en ${run.html_url}`;
      }
    } catch {
      // Sin internet o GitHub lento: se vuelve a probar en 10 segundos.
    }
  }
  console.log('');
  return `GitHub sigue publicando. Mirá cómo va en https://github.com/${REPO}/actions`;
}

if (conMensaje && (!mensajeDado || mensajeDado.startsWith('--'))) {
  salir('Falta el texto después de --mensaje. No se subió nada.');
}

// Que el Git Credential Manager de este repo no use ni guarde autorizaciones: así
// cada subida pide autorizar en GitHub, aunque otro repo de la PC haya dejado una
// guardada (pasó el 25/11 y el 14/12). Es lo mismo que tiene la buba-app desde el
// 25/11. Se pone cada vez porque .git/config no viaja con el repo a otra PC.
git('config', '--local', 'credential.credentialStore', 'none');

// A nombre de quién queda cada cambio. El repo es público y el mail del commit se
// ve: va el mail privado que da GitHub, que igual lo reconoce como de Juan
// (22/12/2026). Se pone en este repo, no en toda la PC, y sirve en una PC nueva.
git('config', '--local', 'user.name', 'Juan');
git('config', '--local', 'user.email', '67612517+Juaniessi@users.noreply.github.com');

// Si se subió algo desde otra PC (o desde la web de GitHub), primero se trae.
// El repo es público: traer no pide autorización.
git('fetch', '--quiet', 'origin');
if (Number(git('rev-list', '--count', 'HEAD..origin/main').salida.trim()) > 0) {
  titulo('Trayendo lo que se subió desde otro lado');
  const traer = git('pull', '--rebase', '--autostash', '--quiet', 'origin', 'main');
  if (!traer.ok) {
    salir(
      `No se pudo traer lo de GitHub: la misma receta cambió acá y allá.\n${traer.salida}\n` +
        'No se subió nada. Pedile a Claude que lo resuelva.',
    );
  }
  console.log('Listo: esta PC ya tiene lo último del sitio.');
}

titulo('Qué cambió');
const cambios = git('status', '--short', '--untracked-files=all').salida.split('\n').filter(Boolean);
const sinSubir = git('rev-list', '--count', 'origin/main..HEAD').salida.trim();
const pendientes = Number(sinSubir) || 0;

if (!cambios.length && !pendientes) {
  console.log('No hay nada para subir: el sitio ya tiene todo.');
  process.exit(0);
}
cambios.forEach((l) => console.log(explicar(l)));
if (pendientes) console.log(`  ...y ${pendientes} cambio(s) guardado(s) de antes que todavía no se subieron.`);

titulo('Revisando que las recetas estén bien');
const pruebas = correr('npm', ['test', '--silent']);
if (!pruebas.ok) salir(`${pruebas.salida}\nLas pruebas fallaron. No se subió nada.`);
const build = correr('npm', ['run', 'build', '--silent']);
if (!build.ok) {
  // Del error de Astro sirve el principio: dice qué receta y qué campo. El resto es ruido.
  const lineas = build.salida.replace(/\x1b\[[0-9;]*m/g, '').split('\n');
  const desde = Math.max(0, lineas.findIndex((l) => /Error\]/.test(l)));
  const hasta = lineas.findIndex((l, i) => i > desde && /^\s*(Hint:|Stack trace:|Location:)/.test(l));
  const util = lineas.slice(desde, hasta === -1 ? desde + 15 : hasta).filter((l) => l.trim()).join('\n');
  salir(`${util}\n\nHay un error en una receta (arriba dice cuál). No se subió nada.`);
}
const tipos = correr('npm', ['run', 'tipos', '--silent']);
if (!tipos.ok) salir(`${tipos.salida}\nHay un error en el código del sitio (no en una receta). No se subió nada.`);
console.log('Todo bien: compila sin errores.');

if (prueba) {
  console.log('\nModo prueba: no se sube nada.');
  process.exit(0);
}

titulo('Subir');
let nota = mensajeDado;
if (!conMensaje) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const sigue = (await rl.question('¿Subo estos cambios al sitio? (s/n): ')).trim().toLowerCase() === 's';
  if (sigue && cambios.length) {
    nota = (await rl.question('Una línea que describa el cambio (Enter para dejarla en blanco): ')).trim();
  }
  rl.close();
  if (!sigue) salir('No se subió nada.');
}
if (cambios.length) {
  // Si otro programa está mirando el repo justo en ese momento, git no deja tocar el
  // índice (index.lock): se prueba de nuevo. Pasó el 22/12/2026 y el error no se veía.
  let agregar = git('add', '--all');
  for (let i = 0; i < 5 && !agregar.ok && agregar.salida.includes('index.lock'); i++) {
    await new Promise((r) => setTimeout(r, 1000));
    agregar = git('add', '--all');
  }
  if (!agregar.ok) salir(`No se pudo preparar el cambio. No se subió nada.\n${agregar.salida}`);
  const commit = git('commit', '--quiet', '-m', nota || `Recetas: ${cambios.length} archivo(s) actualizado(s)`);
  if (!commit.ok) salir(`No se pudo guardar el cambio:\n${commit.salida}`);
}

console.log('Se abre la ventana de GitHub: tocá «Sign in with your browser». Sin ese clic no se sube nada.');
console.log('(No escribas usuario ni contraseña acá: GitHub no los acepta.)\n');
// No poner credential.gitHubAuthModes=browser: saltea esta ventana, y si el navegador
// tiene la sesión de GitHub abierta, autoriza solo, sin que Juan toque nada (pasó el
// 22/12/2026, dos veces). El clic en la ventana es la aprobación.
const push = correr('git', ['push', '--quiet', 'origin', 'main'], { ver: true });

// Este repo ya no guarda nada (credentialStore = none), pero por si otro repo de
// la PC dejó una autorización de GitHub guardada en Windows, se borra igual.
correr('git', ['-c', 'credential.credentialStore=wincredman', 'credential', 'reject'], {
  entrada: 'protocol=https\nhost=github.com\n\n',
});

if (!push.ok) {
  salir('No se pudo subir (¿faltó autorizar en el navegador?). El cambio quedó guardado en esta PC: al correr el script de nuevo, se sube.');
}

titulo('Publicando');
console.log(await esperarPublicacion(git('rev-parse', 'HEAD').salida.trim()));
