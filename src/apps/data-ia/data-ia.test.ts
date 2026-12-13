import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import initSqlJs, { type SqlJsStatic } from 'sql.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { BOOKS, READING_ORDER } from './books';
import { mergeDataIa, statusOf, type DataIaState } from './progress';
import { check, compare, runOn, tablesOf } from './sql';
import type { Lesson } from './types';
import { validateAllLessons, validateLesson } from './validate';

const dir = join(__dirname, '..', '..', 'content', 'data-ia');
const lessons: Lesson[] = readdirSync(dir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')));

let SQL: SqlJsStatic;
beforeAll(async () => {
  SQL = await initSqlJs();
});

describe('contenu Data & IA', () => {
  it('toutes les leçons sont valides', () => {
    expect(validateAllLessons(lessons)).toEqual([]);
    expect(lessons.filter((l) => l.track === 'de').length).toBeGreaterThanOrEqual(8);
    expect(lessons.filter((l) => l.track === 'ia').length).toBeGreaterThanOrEqual(8);
  });

  it('chaque ouvrage de la bibliothèque est rangé dans un ordre de lecture', () => {
    const ordered = new Set([...READING_ORDER.de, ...READING_ORDER.ia]);
    for (const b of BOOKS) expect(ordered.has(b.id), b.id).toBe(true);
  });

  it('le validateur repère les erreurs', () => {
    const bad = { ...lessons[0], id: 'xx', books: [{ book: 'inconnu', where: '' }], quiz: [{ q: 'Q', options: ['a', 'a'], answer: 3, why: '' }] } as Lesson;
    const e = validateLesson(bad).join('\n');
    expect(e).toMatch(/id invalide/);
    expect(e).toMatch(/ouvrage inconnu/);
    expect(e).toMatch(/réponse hors des options/);
    expect(e).toMatch(/options en double/);
  });
});

describe('exercices SQL', () => {
  it('chaque solution s’exécute, renvoie des lignes et se valide elle-même', () => {
    for (const l of lessons)
      for (const x of l.sql ?? []) {
        const r = runOn(SQL, x.setup, x.solution);
        expect(r.rows.length, x.id).toBeGreaterThan(0);
        expect(check(SQL, x, x.solution).verdict.ok, x.id).toBe(true);
        expect(tablesOf(x.setup).length, x.id).toBeGreaterThan(0);
      }
  });

  it('accepte une solution équivalente écrite autrement', () => {
    const ex = lessons.flatMap((l) => l.sql ?? []).find((x) => x.id === 'dq-nulls')!;
    expect(check(SQL, ex, 'SELECT COUNT(*) - COUNT(email), COUNT(*) - COUNT(pays) FROM clients_bruts').verdict.ok).toBe(true);
  });

  it('explique pourquoi une requête est fausse', () => {
    const ex = lessons.flatMap((l) => l.sql ?? []).find((x) => x.id === 'sql-total-client')!;
    const wrongOrder = check(SQL, ex, 'SELECT client, SUM(montant) FROM commandes GROUP BY client ORDER BY client');
    expect(wrongOrder.verdict.ok).toBe(false);
    expect(!wrongOrder.verdict.ok && wrongOrder.verdict.reason).toMatch(/ordre/);
    const err = check(SQL, ex, 'SELEC nimporte');
    expect(err.error).toBeTruthy();
    const cols = check(SQL, ex, 'SELECT client FROM commandes');
    expect(!cols.verdict.ok && cols.verdict.reason).toMatch(/colonne/);
  });

  it('compare sans tenir compte de l’ordre quand il n’est pas demandé, et arrondit les nombres', () => {
    expect(compare({ columns: ['a'], rows: [[2], [1.004]] }, { columns: ['x'], rows: [[1], [2]] }).ok).toBe(true);
    expect(compare({ columns: ['a'], rows: [[2], [1]] }, { columns: ['x'], rows: [[1], [2]] }, true).ok).toBe(false);
  });
});

describe('progression', () => {
  const base: DataIaState = { version: 1, lessons: {}, sql: {}, updatedAt: '2026-12-01T00:00:00Z' };
  it('fusionne sans perte entre appareils', () => {
    const a: DataIaState = { ...base, lessons: { x: { readAt: '2026-12-02', quizBest: 3, quizTotal: 6 } }, sql: { s1: '2026-12-02' } };
    const b: DataIaState = { ...base, lessons: { x: { readAt: '2026-12-01', quizBest: 5, quizTotal: 6 }, y: { readAt: '2026-12-03' } }, sql: { s2: '2026-12-03' }, updatedAt: '2026-12-05T00:00:00Z' };
    const m = mergeDataIa(a, b);
    expect(m.lessons.x.quizBest).toBe(5);
    expect(m.lessons.x.readAt).toBe('2026-12-01');
    expect(m.lessons.y.readAt).toBe('2026-12-03');
    expect(Object.keys(m.sql).sort()).toEqual(['s1', 's2']);
    expect(m.updatedAt).toBe('2026-12-05T00:00:00Z');
  });
  it('calcule le statut d’une leçon', () => {
    expect(statusOf(undefined)).toBe('nouveau');
    expect(statusOf({ readAt: 'x' })).toBe('lu');
    expect(statusOf({ quizBest: 5, quizTotal: 6 })).toBe('reussi');
    expect(statusOf({ quizBest: 3, quizTotal: 6 })).toBe('a-revoir');
  });
});

import { RES_BY_ID, validateAzure } from './azureData';
import { SCHEMAS } from './schemaIds';
import { SCHEMA_STEPS } from './azureSchemas';
describe('Azure', () => {
  it('le catalogue est cohérent', () => {
    expect(validateAzure()).toEqual([]);
  });
  it('chaque boîte des schémas renvoie à une ressource du catalogue', () => {
    const src = readFileSync(join(__dirname, 'azureSchemas.tsx'), 'utf8');
    const refs = [...src.matchAll(/res="([^"]+)"/g), ...src.matchAll(/\['[^']+', '([a-z-]+)'\]/g)].map((m) => m[1]);
    expect(refs.length).toBeGreaterThan(30);
    for (const r of refs) expect(RES_BY_ID.has(r), r).toBe(true);
    for (const id of Object.keys(SCHEMAS)) expect(SCHEMA_STEPS[id]?.etapes.length, id).toBeGreaterThan(2);
  });
});
