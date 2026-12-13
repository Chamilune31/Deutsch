import { bookById } from './books';
import { LABS } from './labIds';
import { SCHEMAS } from './schemaIds';
import type { Block, Lesson } from './types';

/** Vérifie une leçon. Renvoie la liste des problèmes (vide = valide). Utilisé par les tests et par npm run validate. */
export function validateLesson(l: Lesson, file = l?.id ?? '?'): string[] {
  const e: string[] = [];
  const err = (m: string) => e.push(`${file} : ${m}`);
  if (!l || typeof l !== 'object') return [`${file} : leçon vide`];
  if (!/^(de|ia)-[a-z0-9-]+$/.test(l.id ?? '')) err('id invalide (attendu de-… ou ia-…)');
  if (l.track !== 'de' && l.track !== 'ia') err('track doit valoir de ou ia');
  if (l.id && l.track && !l.id.startsWith(l.track + '-')) err('l’id doit commencer par le parcours');
  if (typeof l.order !== 'number') err('order manquant');
  if (!l.title || !l.summary) err('titre ou résumé manquant');
  if (!['debutant', 'intermediaire', 'avance'].includes(l.level)) err('niveau invalide');
  if (!(l.minutes > 0)) err('durée manquante');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(l.updatedAt ?? '')) err('updatedAt au format AAAA-MM-JJ');
  if (!Array.isArray(l.books) || l.books.length === 0) err('au moins une référence d’ouvrage');
  for (const r of l.books ?? []) if (!bookById(r.book)) err(`ouvrage inconnu « ${r.book} » (ajoute-le dans books.ts)`);
  if (!Array.isArray(l.blocks) || l.blocks.length < 4) err('au moins 4 blocs de contenu');
  for (const [i, b] of (l.blocks ?? []).entries()) e.push(...validateBlock(b).map((m) => `${file} : bloc ${i + 1} : ${m}`));
  if (!(l.blocks ?? []).some((b) => b.type === 'key')) err('un bloc « key » (à retenir) est attendu');
  if (!Array.isArray(l.quiz) || l.quiz.length < 5) err('au moins 5 questions de quiz');
  for (const [i, q] of (l.quiz ?? []).entries()) {
    if (!q.q || !Array.isArray(q.options) || q.options.length < 2) err(`question ${i + 1} : énoncé ou options manquants`);
    else if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.options.length) err(`question ${i + 1} : réponse hors des options`);
    if (!q.why) err(`question ${i + 1} : explication manquante`);
    if (new Set(q.options).size !== q.options?.length) err(`question ${i + 1} : options en double`);
  }
  for (const [i, x] of (l.sql ?? []).entries()) {
    if (!x.id || !x.prompt || !x.setup || !x.solution) err(`exercice SQL ${i + 1} : champ manquant`);
  }
  for (const [i, x] of (l.python ?? []).entries()) {
    if (!x.id || !x.prompt || !x.starter || !x.solution || !x.tests) err(`exercice Python ${i + 1} : champ manquant`);
    else if (!/assert/.test(x.tests)) err(`exercice Python ${i + 1} : les tests doivent contenir des assert`);
  }
  return e;
}

function validateBlock(b: Block): string[] {
  const nonEmpty = (s: unknown) => typeof s === 'string' && s.trim().length > 0;
  switch (b?.type) {
    case 'h':
    case 'p':
    case 'tip':
    case 'warn':
      return nonEmpty(b.text) ? [] : ['texte vide'];
    case 'list':
    case 'key':
      return Array.isArray(b.items) && b.items.length > 0 && b.items.every(nonEmpty) ? [] : ['liste vide'];
    case 'table':
      if (!Array.isArray(b.head) || !Array.isArray(b.rows) || b.rows.length === 0) return ['tableau vide'];
      return b.rows.every((r) => Array.isArray(r) && r.length === b.head.length) ? [] : ['ligne de tableau de mauvaise longueur'];
    case 'code':
      return nonEmpty(b.code) && nonEmpty(b.lang) ? [] : ['code ou langage manquant'];
    case 'lab':
      return LABS[b.lab] ? [] : [`laboratoire inconnu « ${b.lab} »`];
    case 'schema':
      return SCHEMAS[b.schema] ? [] : [`schéma inconnu « ${b.schema} »`];
    default:
      return [`type de bloc inconnu`];
  }
}

export function validateAllLessons(lessons: Lesson[]): string[] {
  const e = lessons.flatMap((l) => validateLesson(l));
  const ids = new Set<string>();
  const sqlIds = new Set<string>();
  for (const l of lessons) {
    if (ids.has(l.id)) e.push(`id de leçon en double : ${l.id}`);
    ids.add(l.id);
    for (const x of [...(l.sql ?? []), ...(l.python ?? [])]) {
      if (sqlIds.has(x.id)) e.push(`id d’exercice en double : ${x.id}`);
      sqlIds.add(x.id);
    }
  }
  return e;
}
