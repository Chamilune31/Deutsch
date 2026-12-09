import type { Lesson, TrackId } from './types';

/** Toutes les leçons : fichiers src/content/data-ia/*.json, triés par parcours puis par ordre. */
const files = import.meta.glob<Lesson>('../../content/data-ia/*.json', { eager: true, import: 'default' });

export const LESSONS: Lesson[] = Object.values(files).sort((a, b) => (a.track === b.track ? a.order - b.order : a.track < b.track ? -1 : 1));

export const lessonById = (id: string) => LESSONS.find((l) => l.id === id);
export const lessonsOf = (t: TrackId) => LESSONS.filter((l) => l.track === t);
export const sqlCount = () => LESSONS.reduce((n, l) => n + (l.sql?.length ?? 0), 0);
