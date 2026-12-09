import { useSyncExternalStore } from 'react';

/** Progression Data & IA : leçons lues, meilleur score aux quiz, exercices SQL réussis. */

export interface LessonProgress {
  readAt?: string;
  quizBest?: number; // nombre de bonnes réponses
  quizTotal?: number;
  quizAt?: string;
  attempts?: number;
}

export interface DataIaState {
  version: 1;
  lessons: Record<string, LessonProgress>;
  sql: Record<string, string>; // id d'exercice -> date de réussite
  updatedAt: string;
}

const KEY = 'plateforme-data-ia-v1';
const empty = (): DataIaState => ({ version: 1, lessons: {}, sql: {}, updatedAt: '1970-01-01T00:00:00.000Z' });

function read(): DataIaState {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as DataIaState | null;
    if (s && s.lessons && s.sql) return { ...empty(), ...s };
  } catch {
    /* rien */
  }
  return empty();
}

let state: DataIaState = typeof localStorage !== 'undefined' ? read() : empty();
const listeners = new Set<() => void>();

function commit(next: DataIaState) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* indisponible */
  }
  listeners.forEach((l) => l());
}

export function subscribeDataIa(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}
export const getDataIa = () => state;
export const useDataIa = () => useSyncExternalStore(subscribeDataIa, getDataIa, getDataIa);
export const replaceDataIa = (s: DataIaState) => commit({ ...empty(), ...s });

const now = () => new Date().toISOString();

export function markRead(id: string) {
  if (state.lessons[id]?.readAt) return;
  commit({ ...state, updatedAt: now(), lessons: { ...state.lessons, [id]: { ...state.lessons[id], readAt: now() } } });
}

export function recordQuiz(id: string, score: number, total: number) {
  const cur = state.lessons[id] ?? {};
  commit({
    ...state,
    updatedAt: now(),
    lessons: {
      ...state.lessons,
      [id]: {
        ...cur,
        readAt: cur.readAt ?? now(),
        quizBest: Math.max(cur.quizBest ?? 0, score),
        quizTotal: total,
        quizAt: now(),
        attempts: (cur.attempts ?? 0) + 1,
      },
    },
  });
}

export function recordSql(exId: string) {
  if (state.sql[exId]) return;
  commit({ ...state, updatedAt: now(), sql: { ...state.sql, [exId]: now() } });
}

/** Fusion sans perte entre appareils : on garde le meilleur de chaque côté. */
export function mergeDataIa(a: DataIaState, b: DataIaState): DataIaState {
  const lessons: Record<string, LessonProgress> = { ...a.lessons };
  for (const [id, p] of Object.entries(b.lessons ?? {})) {
    const c = lessons[id] ?? {};
    const minDate = (x?: string, y?: string) => (!x ? y : !y ? x : x < y ? x : y);
    const maxDate = (x?: string, y?: string) => (!x ? y : !y ? x : x > y ? x : y);
    lessons[id] = {
      readAt: minDate(c.readAt, p.readAt),
      quizBest: Math.max(c.quizBest ?? 0, p.quizBest ?? 0) || undefined,
      quizTotal: c.quizTotal ?? p.quizTotal,
      quizAt: maxDate(c.quizAt, p.quizAt),
      attempts: Math.max(c.attempts ?? 0, p.attempts ?? 0) || undefined,
    };
    for (const k of Object.keys(lessons[id]) as (keyof LessonProgress)[]) if (lessons[id][k] === undefined) delete lessons[id][k];
  }
  const sql = { ...b.sql, ...a.sql };
  for (const [k, v] of Object.entries(b.sql ?? {})) if (a.sql[k] && v < a.sql[k]) sql[k] = v;
  return { version: 1, lessons, sql, updatedAt: a.updatedAt > b.updatedAt ? a.updatedAt : b.updatedAt };
}

export type LessonStatus = 'nouveau' | 'lu' | 'reussi' | 'a-revoir';

/** Réussi = au moins 80 % au quiz ; à revoir = quiz tenté sous 80 %. */
export function statusOf(p: LessonProgress | undefined): LessonStatus {
  if (!p) return 'nouveau';
  if (p.quizBest != null && p.quizTotal) return p.quizBest / p.quizTotal >= 0.8 ? 'reussi' : 'a-revoir';
  return p.readAt ? 'lu' : 'nouveau';
}
