import { richSegments } from './richText';

/**
 * Traductions françaises des leçons (mots et phrases allemands, textes de lecture, dialogues d'écoute).
 * Un fichier par pack : src/content/traductions/<id>.json — voir docs/FORMAT-CONTENU.md.
 */
export interface PackTranslation {
  /** Mot ou phrase allemande, tel qu'il apparaît dans la leçon (sans **gras** ni *italique*) → traduction. */
  fragments?: Record<string, string>;
  /** Traduction de chaque paragraphe de `reading.paragraphs` (même ordre, "" pour un séparateur « --- »). */
  paragraphs?: string[];
  /** Traduction de chaque réplique de `listening.lines` (même ordre). */
  lines?: string[];
}

/** Clé de recherche : texte sans balises, espaces normalisés. */
export function plainKey(text: string): string {
  return richSegments(text)
    .map((s) => s.t)
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Passages en *italique* consécutifs d'un texte (c'est ainsi que l'allemand est marqué dans les explications). */
export function italicRuns(text: string): string[] {
  const runs: string[] = [];
  let cur: string | null = null;
  for (const s of richSegments(text)) {
    if (s.i && !s.s) cur = (cur ?? '') + s.t;
    else {
      if (cur !== null) runs.push(cur);
      cur = null;
    }
  }
  if (cur !== null) runs.push(cur);
  return runs.map((r) => r.replace(/\s+/g, ' ').trim()).filter(Boolean);
}

export interface TranslationFile extends PackTranslation {
  /** Passages repérés automatiquement mais volontairement non traduits (texte français, terminaisons seules…). */
  sans?: string[];
}

type LessonLike = {
  id: string;
  lesson: { type: string; text?: string; items?: unknown[]; head?: string[]; rows?: string[][] }[];
  reading?: { paragraphs: string[] };
  listening?: { lines: unknown[] };
};

const TRANSLATED_COLUMN = /^(sens|traduction|français|en français|signification)\b/i;
const hasLetter = (s: string) => /\p{L}/u.test(s);

/**
 * Passages d'une leçon qui doivent avoir une traduction (ou figurer dans « sans ») :
 * l'allemand en *italique* dans les explications, et les cellules des tableaux qui ne sont pas déjà traduites par une colonne « Sens ».
 */
export function lessonCandidates(pack: LessonLike): string[] {
  const out = new Set<string>();
  const add = (s: string) => {
    if (hasLetter(s)) out.add(s);
  };
  for (const b of pack.lesson ?? []) {
    if ((b.type === 'h' || b.type === 'p' || b.type === 'tip') && b.text) italicRuns(b.text).forEach(add);
    else if (b.type === 'list') (b.items as string[]).forEach((it) => italicRuns(it).forEach(add));
    else if (b.type === 'table') {
      (b.head ?? []).forEach((h) => italicRuns(h).forEach(add));
      // Une colonne « Sens » traduit les colonnes placées avant elle ; celles d'après (exemples…) restent à traduire.
      const sens = (b.head ?? []).findIndex((h) => TRANSLATED_COLUMN.test(plainKey(h)));
      for (const row of b.rows ?? [])
        row.forEach((cell, k) => {
          italicRuns(cell).forEach(add);
          if (sens < 0 || k > sens) add(plainKey(cell));
        });
    }
  }
  return [...out];
}

/** Vérifie la cohérence d'un fichier de traduction avec son pack. `strict` : chaque passage repéré doit être traité. */
export function validateTranslation(pack: LessonLike, t: TranslationFile | undefined, strict: boolean): string[] {
  const e: string[] = [];
  const err = (m: string) => e.push(`traductions/${pack.id}.json : ${m}`);
  if (!t) return strict ? [`traductions/${pack.id}.json : fichier manquant`] : [];
  if (pack.reading) {
    if (!t.paragraphs || t.paragraphs.length !== pack.reading.paragraphs.length)
      err(`paragraphs doit contenir ${pack.reading.paragraphs.length} traductions (une par paragraphe)`);
    else
      pack.reading.paragraphs.forEach((p, i) => {
        if (p.trim() !== '---' && !t.paragraphs![i]?.trim()) err(`paragraphe ${i + 1} non traduit`);
      });
  }
  if (pack.listening) {
    if (!t.lines || t.lines.length !== pack.listening.lines.length)
      err(`lines doit contenir ${pack.listening.lines.length} traductions (une par réplique)`);
    else if (t.lines.some((l) => !l?.trim())) err('réplique non traduite');
  }
  const cands = new Set(lessonCandidates(pack));
  const done = new Set([...Object.keys(t.fragments ?? {}), ...(t.sans ?? [])]);
  for (const [k, v] of Object.entries(t.fragments ?? {})) {
    if (!cands.has(k)) err(`« ${k} » n'apparaît plus dans la leçon`);
    if (!v?.trim()) err(`traduction vide pour « ${k} »`);
  }
  if (strict) for (const c of cands) if (!done.has(c)) err(`« ${c} » sans traduction (l'ajouter dans fragments, ou dans sans si c'est du français)`);
  return e;
}
