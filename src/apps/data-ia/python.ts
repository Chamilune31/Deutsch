import type { PyResult } from './pyHarness';

/**
 * Exécute du Python dans un worker (Pyodide hébergé avec le site, chargé au premier usage, ~12 Mo).
 * Au-delà de 6 secondes d'exécution, le worker est arrêté (boucle infinie probable).
 */
let worker: Worker | null = null;
const RUN_TIMEOUT = 6000;

function getWorker() {
  if (!worker) worker = new Worker(new URL('./py.worker.ts', import.meta.url), { type: 'module' });
  return worker;
}

export function runPython(code: string, tests: string, verify: boolean, onLoading?: () => void): Promise<PyResult> {
  return new Promise((resolve) => {
    const w = getWorker();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const loadTimer = setTimeout(() => onLoading?.(), 300);
    w.onmessage = (e) => {
      if (e.data.type === 'loaded') {
        clearTimeout(loadTimer);
        timer = setTimeout(() => {
          w.terminate();
          worker = null;
          resolve({ status: 'timeout', msg: 'Exécution arrêtée après 6 secondes : ton code contient peut-être une boucle infinie.', stdout: '' });
        }, RUN_TIMEOUT);
      } else if (e.data.type === 'result') {
        clearTimeout(timer);
        clearTimeout(loadTimer);
        resolve({ status: e.data.status, msg: e.data.msg, stdout: e.data.stdout });
      }
    };
    w.postMessage({ code, tests, verify, indexURL: new URL('pyodide/', document.baseURI).href });
  });
}
