import type { Database, SqlJsStatic } from 'sql.js';
import type { SqlExercise } from './types';

/**
 * Exercices SQL exécutés dans le navigateur avec SQLite compilé en WebAssembly (sql.js).
 * Rien n'est envoyé sur Internet : la base est recréée en mémoire à chaque essai.
 */

export interface QueryResult {
  columns: string[];
  rows: (string | number | null)[][];
}

let loader: Promise<SqlJsStatic> | null = null;
export function loadSql(locate?: (file: string) => string): Promise<SqlJsStatic> {
  if (!loader) loader = import('sql.js').then((m) => (m.default as unknown as (c?: object) => Promise<SqlJsStatic>)(locate ? { locateFile: locate } : undefined));
  return loader;
}

export function runOn(SQL: SqlJsStatic, setup: string, query: string): QueryResult {
  const db: Database = new SQL.Database();
  try {
    db.run(setup);
    const res = db.exec(query);
    const last = res[res.length - 1];
    if (!last) return { columns: [], rows: [] };
    return { columns: last.columns, rows: last.values as (string | number | null)[][] };
  } finally {
    db.close();
  }
}

/** Normalise une valeur pour la comparaison : nombres arrondis à 2 décimales, texte tel quel. */
function norm(v: string | number | null | Uint8Array): string {
  if (v === null) return '∅';
  if (typeof v === 'number') return String(Math.round(v * 100) / 100);
  if (typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v)) return String(Math.round(Number(v) * 100) / 100);
  return String(v);
}

export type Verdict = { ok: true } | { ok: false; reason: string };

/** Compare le résultat de l'utilisatrice à celui de la solution. Les noms de colonnes ne comptent pas. */
export function compare(got: QueryResult, expected: QueryResult, ordered = false): Verdict {
  if (got.columns.length !== expected.columns.length)
    return { ok: false, reason: `Ta requête renvoie ${got.columns.length} colonne(s), il en faut ${expected.columns.length}.` };
  if (got.rows.length !== expected.rows.length)
    return { ok: false, reason: `Ta requête renvoie ${got.rows.length} ligne(s), il en faut ${expected.rows.length}.` };
  const a = got.rows.map((r) => r.map(norm).join('\u0001'));
  const b = expected.rows.map((r) => r.map(norm).join('\u0001'));
  if (!ordered) {
    a.sort();
    b.sort();
  }
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) {
      if (ordered && [...a].sort().join() === [...b].sort().join()) return { ok: false, reason: 'Les bonnes lignes, mais pas dans le bon ordre : vérifie ton ORDER BY.' };
      return { ok: false, reason: 'Le nombre de lignes et de colonnes est bon, mais certaines valeurs diffèrent.' };
    }
  }
  return { ok: true };
}

export function check(SQL: SqlJsStatic, ex: SqlExercise, query: string): { verdict: Verdict; got?: QueryResult; error?: string } {
  let got: QueryResult;
  try {
    got = runOn(SQL, ex.setup, query);
  } catch (e) {
    return { verdict: { ok: false, reason: 'Erreur SQL' }, error: (e as Error).message };
  }
  const expected = runOn(SQL, ex.setup, ex.solution);
  return { verdict: compare(got, expected, ex.ordered), got };
}

/** Noms des tables créées par l'énoncé, pour les afficher. */
export function tablesOf(setup: string): string[] {
  return [...setup.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?["`]?(\w+)/gi)].map((m) => m[1]);
}
