import type { Exercise, Pack, VocabItem } from './types';
import { normalize } from './grade';

/**
 * Entraînement du vocabulaire : le mot français s'affiche, l'utilisatrice écrit l'allemand.
 * Un mot faux ou passé revient à la fin de la file jusqu'à ce qu'il soit juste.
 */

/** Réponses acceptées : le nom avec son article ; un verbe réfléchi avec ou sans « sich ». */
export function vocabAnswers(w: VocabItem): string[] {
  if (w.article) return [`${w.article} ${w.de}`];
  const m = /^sich\s+(.+)$/.exec(w.de);
  return m ? [w.de, m[1]] : [w.de];
}

export type Verdict = 'ok' | 'article' | 'ko';

/** « article » : le nom est juste, mais l'article manque ou est faux. */
export function checkVocab(w: VocabItem, given: string): Verdict {
  const g = normalize(given);
  if (!g) return 'ko';
  if (vocabAnswers(w).some((a) => normalize(a) === g)) return 'ok';
  if (w.article) {
    const noun = normalize(w.de);
    const words = g.split(' ');
    if (words[words.length - 1] === noun && words.length <= 2) return 'article';
  }
  return 'ko';
}

export interface DrillState {
  /** Indices des mots restant à trouver ; le premier est la question en cours. */
  queue: number[];
  /** Nombre d'essais par mot. */
  tries: number[];
  /** Mots justes du premier coup. */
  firstTry: boolean[];
}

export function startDrill(n: number, order: number[]): DrillState {
  return { queue: order, tries: new Array(n).fill(0), firstTry: new Array(n).fill(false) };
}

/** Applique une réponse à la question en cours : juste → retirée ; fausse ou passée → remise à la fin. */
export function answerDrill(s: DrillState, correct: boolean): DrillState {
  const [cur, ...rest] = s.queue;
  if (cur === undefined) return s;
  const tries = [...s.tries];
  tries[cur] += 1;
  const firstTry = [...s.firstTry];
  if (correct && tries[cur] === 1) firstTry[cur] = true;
  return { queue: correct ? rest : [...rest, cur], tries, firstTry };
}

/** Exercice équivalent, pour enregistrer le résultat (statistiques et révision espacée). */
export function vocabExerciseFor(pack: Pack, w: VocabItem): Exercise {
  return {
    type: 'translate',
    dir: 'fr-de',
    q: w.fr,
    answers: vocabAnswers(w),
    tag: pack.topic,
    ref: { k: 'vocab', pack: pack.id, de: w.de },
  };
}
