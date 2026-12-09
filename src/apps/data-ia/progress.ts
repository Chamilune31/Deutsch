import { useSyncExternalStore } from 'react';

/** Progression Data & IA : leçons lues, meilleur score aux quiz, exercices SQL réussis. */

export interface LessonProgress {
  readAt?: string;
  quizBest?: number; // nombre de bonnes réponses
  quizTotal?: number;
  quizAt?: string;
  attempts?: number;
}

/** Révision espacée d'une question ratée : boîte de Leitner et date de prochaine révision. */
export interface ReviewItem {
  box: number;
  due: string; // AAAA-MM-JJ
}

export interface ExamResult {
  best: number;
  total: number;
  last: number;
  at: string;
  attempts: number;
}

export interface DataIaState {
  version: 1;
  lessons: Record<string, LessonProgress>;
  sql: Record<string, string>; // id d'exercice SQL -> date de réussite
  py?: Record<string, string>; // id d'exercice Python -> date de réussite
  review?: Record<string, ReviewItem>; // « idLeçon#indexQuestion »
  exams?: Record<string, ExamResult>; // par parcours
  updatedAt: string;
}

const KEY = 'plateforme-data-ia-v1';
const empty = (): DataIaState => ({ version: 1, lessons: {}, sql: {}, py: {}, review: {}, exams: {}, updatedAt: '1970-01-01T00:00:00.000Z' });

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

export function recordPy(exId: string) {
  if (state.py?.[exId]) return;
  commit({ ...state, updatedAt: now(), py: { ...state.py, [exId]: now() } });
}

// ---------------------------------------------------------------- Révision espacée

/** Intervalles en jours selon la boîte ; au-delà de la dernière boîte, la question est considérée comme acquise. */
export const INTERVALS = [1, 3, 7, 14, 30];
export const qKey = (lessonId: string, index: number) => `${lessonId}#${index}`;

export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Nouvel état de révision après une réponse. `null` = question acquise, retirée de la révision. */
export function nextReview(cur: ReviewItem | undefined, correct: boolean, day = today()): ReviewItem | null {
  if (!correct) return { box: 0, due: addDays(day, INTERVALS[0]) };
  if (!cur) return null;
  const box = cur.box + 1;
  if (box >= INTERVALS.length) return null;
  return { box, due: addDays(day, INTERVALS[box]) };
}

/** Enregistre des réponses (quiz, examen ou révision) dans la file de révision. */
export function recordAnswers(answers: { key: string; correct: boolean }[]) {
  const review = { ...state.review };
  let changed = false;
  for (const a of answers) {
    const cur = review[a.key];
    if (a.correct && !cur) continue;
    const n = nextReview(cur, a.correct);
    if (n) review[a.key] = n;
    else delete review[a.key];
    changed = true;
  }
  if (changed) commit({ ...state, updatedAt: now(), review });
}

export function dueReviews(s: DataIaState, day = today()): string[] {
  return Object.entries(s.review ?? {})
    .filter(([, r]) => r.due <= day)
    .sort((a, b) => (a[1].due < b[1].due ? -1 : 1))
    .map(([k]) => k);
}

export function recordExam(track: string, score: number, total: number) {
  const cur = state.exams?.[track];
  commit({
    ...state,
    updatedAt: now(),
    exams: { ...state.exams, [track]: { best: Math.max(cur?.best ?? 0, score), total, last: score, at: now(), attempts: (cur?.attempts ?? 0) + 1 } },
  });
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
  const py = { ...(b.py ?? {}), ...(a.py ?? {}) };
  const review: Record<string, ReviewItem> = { ...(b.review ?? {}) };
  const newer = a.updatedAt >= b.updatedAt;
  for (const [k, v] of Object.entries(a.review ?? {})) if (!review[k] || newer) review[k] = v;
  const exams: Record<string, ExamResult> = { ...(b.exams ?? {}) };
  for (const [k, v] of Object.entries(a.exams ?? {})) {
    const o = exams[k];
    exams[k] = !o ? v : { best: Math.max(o.best, v.best), total: v.total, last: v.at > o.at ? v.last : o.last, at: v.at > o.at ? v.at : o.at, attempts: Math.max(o.attempts, v.attempts) };
  }
  return { version: 1, lessons, sql, py, review, exams, updatedAt: a.updatedAt > b.updatedAt ? a.updatedAt : b.updatedAt };
}

export type LessonStatus = 'nouveau' | 'lu' | 'reussi' | 'a-revoir';

/** Réussi = au moins 80 % au quiz ; à revoir = quiz tenté sous 80 %. */
export function statusOf(p: LessonProgress | undefined): LessonStatus {
  if (!p) return 'nouveau';
  if (p.quizBest != null && p.quizTotal) return p.quizBest / p.quizTotal >= 0.8 ? 'reussi' : 'a-revoir';
  return p.readAt ? 'lu' : 'nouveau';
}
