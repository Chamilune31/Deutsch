/**
 * Aide pour écrire src/content/traductions/<id>.json :
 *   npm run traductions -- <id> [<id>…]
 * Affiche, pour chaque pack, les passages allemands repérés qui n'ont pas encore de traduction
 * (à ajouter dans « fragments », ou dans « sans » si c'est du français), et le nombre de paragraphes / répliques attendus.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { lessonCandidates, type TranslationFile } from '../src/lib/translate';

const root = join(import.meta.dirname, '..', 'src', 'content');
for (const id of process.argv.slice(2)) {
  const pack = JSON.parse(readFileSync(join(root, 'packs', `${id}.json`), 'utf8'));
  const f = join(root, 'traductions', `${id}.json`);
  const t: TranslationFile = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {};
  const done = new Set([...Object.keys(t.fragments ?? {}), ...(t.sans ?? [])]);
  const missing = lessonCandidates(pack).filter((c) => !done.has(c));
  console.log(
    JSON.stringify(
      {
        id,
        a_traduire: missing,
        paragraphs: pack.reading ? `${pack.reading.paragraphs.length} attendus (${t.paragraphs?.length ?? 0} présents)` : undefined,
        lines: pack.listening ? `${pack.listening.lines.length} attendues (${t.lines?.length ?? 0} présentes)` : undefined,
      },
      null,
      1,
    ),
  );
}
