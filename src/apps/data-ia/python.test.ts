import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadPyodide } from 'pyodide';
import { beforeAll, describe, expect, it } from 'vitest';
import { HARNESS } from './pyHarness';
import type { Lesson } from './types';

const dir = join(__dirname, '..', '..', 'content', 'data-ia');
const exercises = readdirSync(dir)
  .filter((f) => f.endsWith('.json'))
  .flatMap((f) => ((JSON.parse(readFileSync(join(dir, f), 'utf8')) as Lesson).python ?? []));

type Run = (code: string, tests: string, verify: boolean) => [string, string, string];
let run: Run;

beforeAll(async () => {
  const py = await loadPyodide();
  py.runPython(HARNESS);
  const fn = py.globals.get('__run_exercise');
  run = (c, t, v) => fn(c, t, v).toJs() as [string, string, string];
}, 60_000);

describe('exercices Python (exécutés avec Pyodide, comme dans le navigateur)', () => {
  it('il y a des exercices', () => expect(exercises.length).toBeGreaterThanOrEqual(8));

  it('chaque solution passe ses tests', () => {
    for (const x of exercises) expect(run(x.solution, x.tests, true)[0], `${x.id} : ${run(x.solution, x.tests, true)[1]}`).toBe('ok');
  });

  it('le code de départ ne passe pas les tests (les tests vérifient vraiment quelque chose)', () => {
    for (const x of exercises) expect(run(x.starter, x.tests, true)[0], x.id).not.toBe('ok');
  });

  it('le code de départ s’exécute sans erreur', () => {
    for (const x of exercises) expect(run(x.starter, '', false)[0], `${x.id} : ${run(x.starter, '', false)[1]}`).toBe('ok');
  });

  it('signale les erreurs avec leur ligne et capture print()', () => {
    expect(run('x = 1\ny = x +', '', false)[1]).toMatch(/syntaxe ligne 2/);
    expect(run('a = 1\nb = a / 0', '', false)[1]).toMatch(/ZeroDivisionError \(ligne 2\)/);
    expect(run('print("bonjour")', '', false)[2]).toBe('bonjour\n');
    expect(run('def f(): return 1', 'assert f() == 2, "f doit renvoyer 2"', true)).toEqual(['ko', 'f doit renvoyer 2', '']);
  });
});
