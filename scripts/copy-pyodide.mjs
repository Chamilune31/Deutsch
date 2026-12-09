// Copie Pyodide (Python compilé en WebAssembly) dans public/pyodide pour l'héberger avec le site, sans CDN.
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const src = dirname(require.resolve('pyodide/package.json'));
const dest = join(import.meta.dirname, '..', 'public', 'pyodide');
mkdirSync(dest, { recursive: true });
for (const f of ['pyodide.mjs', 'pyodide.asm.mjs', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json']) {
  if (!existsSync(join(src, f))) throw new Error(`Fichier Pyodide manquant : ${f}`);
  copyFileSync(join(src, f), join(dest, f));
}
console.log('Pyodide copié dans public/pyodide');
