/// <reference lib="webworker" />
import { HARNESS } from './pyHarness';

type Py = { runPython: (c: string) => unknown; globals: { get: (n: string) => (...a: unknown[]) => { toJs: () => unknown[] } } };
let loading: Promise<Py> | null = null;

self.onmessage = async (e: MessageEvent<{ code: string; tests: string; verify: boolean; indexURL: string }>) => {
  const { code, tests, verify, indexURL } = e.data;
  try {
    if (!loading) {
      loading = import(/* @vite-ignore */ `${indexURL}pyodide.mjs`).then(async (m) => {
        const py = (await m.loadPyodide({ indexURL })) as Py;
        py.runPython(HARNESS);
        return py;
      });
    }
    const py = await loading;
    self.postMessage({ type: 'loaded' });
    const res = py.globals.get('__run_exercise')(code, tests, verify).toJs() as [string, string, string];
    self.postMessage({ type: 'result', status: res[0], msg: res[1], stdout: res[2] });
  } catch (err) {
    loading = null;
    self.postMessage({ type: 'result', status: 'error', msg: `Python n’a pas pu démarrer : ${(err as Error).message}`, stdout: '' });
  }
};
