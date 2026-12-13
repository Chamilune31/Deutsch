/** Modèle de contenu de l'application Data Engineering & IA (leçons écrites par Claude, validées au build). */

export type TrackId = 'de' | 'ia';
export type Level = 'debutant' | 'intermediaire' | 'avance';

export interface Book {
  id: string;
  title: string;
  authors: string;
  publisher: string;
  year: string; // « 2026 (2e éd.) »
  tracks: TrackId[];
  level: Level;
  why: string; // pourquoi ce livre fait référence, en une ou deux phrases
  readFirst: string; // par où commencer
  url?: string; // page officielle de l'éditeur ou de l'auteur
  free?: boolean; // lecture gratuite et légale en ligne
  kind?: 'livre' | 'doc';
}

export type Block =
  | { type: 'h'; text: string }
  | { type: 'p'; text: string }
  | { type: 'list'; items: string[]; ordered?: boolean }
  | { type: 'table'; head: string[]; rows: string[][] }
  | { type: 'code'; lang: string; code: string; caption?: string }
  | { type: 'tip'; text: string }
  | { type: 'warn'; text: string }
  | { type: 'key'; items: string[] }
  | { type: 'lab'; lab: string; caption?: string }
  | { type: 'schema'; schema: string; caption?: string };

export interface Question {
  q: string;
  options: string[];
  answer: number;
  why: string;
}

export interface SqlExercise {
  id: string;
  prompt: string;
  setup: string; // CREATE TABLE + INSERT, recréé à chaque essai
  solution: string;
  ordered?: boolean; // l'ordre des lignes compte
  hint?: string;
}

/** Exercice Python exécuté dans le navigateur (Pyodide). `tests` contient des assert avec un message en français. */
export interface PyExercise {
  id: string;
  prompt: string;
  starter: string;
  solution: string;
  tests: string;
  hint?: string;
}

export interface BookRef {
  book: string; // id dans books.ts
  where: string; // partie ou thème du livre à lire
}

export interface Lesson {
  id: string;
  track: TrackId;
  order: number;
  title: string;
  summary: string;
  level: Level;
  minutes: number;
  books: BookRef[];
  blocks: Block[];
  quiz: Question[];
  sql?: SqlExercise[];
  python?: PyExercise[];
  updatedAt: string; // AAAA-MM-JJ
}

export const TRACKS: Record<TrackId, { name: string; short: string; description: string }> = {
  de: {
    name: 'Data Engineering',
    short: 'Data Engineering',
    description: 'Concevoir des pipelines fiables : cycle de vie, stockage, modélisation, SQL, Spark, streaming, orchestration, lakehouse.',
  },
  ia: {
    name: 'Intelligence artificielle',
    short: 'IA',
    description: 'Du machine learning classique aux LLM : évaluation, réseaux de neurones, transformers, RAG, agents, mise en production.',
  },
};

export const LEVEL_LABEL: Record<Level, string> = {
  debutant: 'Débutant',
  intermediaire: 'Intermédiaire',
  avance: 'Avancé',
};
