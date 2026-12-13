import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { validateAll } from '../src/lib/validate';
import type { Pack } from '../src/lib/types';
import { validateAllLessons } from '../src/apps/data-ia/validate';
import { AZURE_RESOURCES, validateAzure } from '../src/apps/data-ia/azureData';
import type { Lesson } from '../src/apps/data-ia/types';
import initSqlJs from 'sql.js';
import { runOn } from '../src/apps/data-ia/sql';
import { existsSync } from 'node:fs';
import { validateTranslation, type TranslationFile } from '../src/lib/translate';

const dir = join(import.meta.dirname, '..', 'src', 'content', 'packs');
const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
const packs: Pack[] = [];
const errs: string[] = [];
for (const f of files) {
  try {
    const p = JSON.parse(readFileSync(join(dir, f), 'utf8')) as Pack;
    if (`${p.id}.json` !== f) errs.push(`${f} : le nom du fichier doit être « ${p.id}.json »`);
    packs.push(p);
  } catch (e) {
    errs.push(`${f} : JSON invalide — ${(e as Error).message}`);
  }
}
errs.push(...validateAll(packs));
// ---- Traductions des leçons : un fichier par pack, chaque passage allemand repéré doit être traduit (ou listé dans « sans »)
const trDir = join(import.meta.dirname, '..', 'src', 'content', 'traductions');
const packIds = new Set(packs.map((p) => p.id));
let nTr = 0;
for (const p of packs) {
  const f = join(trDir, `${p.id}.json`);
  let t: TranslationFile | undefined;
  if (existsSync(f))
    try {
      t = JSON.parse(readFileSync(f, 'utf8')) as TranslationFile;
      nTr += Object.keys(t.fragments ?? {}).length;
    } catch (e) {
      errs.push(`traductions/${p.id}.json : JSON invalide — ${(e as Error).message}`);
      continue;
    }
  errs.push(...validateTranslation(p, t, true));
}
for (const f of readdirSync(trDir).filter((x) => x.endsWith('.json')))
  if (!packIds.has(f.replace(/\.json$/, ''))) errs.push(`traductions/${f} : aucun pack ne porte ce nom`);
const by = (s: string) => packs.filter((p) => p.section === s).length;
console.log(`${packs.length} packs — grammaire ${by('grammaire')}, verbes ${by('verbes')}, vocabulaire ${by('vocabulaire')}, lire ${by('lecture')}, écouter ${by('ecoute')}, écrire ${by('ecriture')}, parler ${by('oral')}, cours ${by('cours')} ; ${nTr} passages traduits`);
// ---- Data & IA : leçons et exercices SQL (chaque solution doit s'exécuter et renvoyer au moins une ligne)
const diDir = join(import.meta.dirname, '..', 'src', 'content', 'data-ia');
const lessons: Lesson[] = [];
for (const f of readdirSync(diDir).filter((x) => x.endsWith('.json'))) {
  try {
    const l = JSON.parse(readFileSync(join(diDir, f), 'utf8')) as Lesson;
    if (`${l.id}.json` !== f) errs.push(`data-ia/${f} : le nom du fichier doit être « ${l.id}.json »`);
    lessons.push(l);
  } catch (e) {
    errs.push(`data-ia/${f} : JSON invalide — ${(e as Error).message}`);
  }
}
errs.push(...validateAllLessons(lessons));
errs.push(...validateAzure());
const SQL = await initSqlJs();
let nSql = 0;
for (const l of lessons)
  for (const x of l.sql ?? []) {
    nSql++;
    try {
      if (runOn(SQL, x.setup, x.solution).rows.length === 0) errs.push(`${l.id} / ${x.id} : la solution ne renvoie aucune ligne`);
    } catch (e) {
      errs.push(`${l.id} / ${x.id} : la solution échoue — ${(e as Error).message}`);
    }
  }
const t = (k: string) => lessons.filter((l) => l.track === k).length;
const nPy = lessons.reduce((n, l) => n + (l.python?.length ?? 0), 0);
const nLab = lessons.reduce((n, l) => n + l.blocks.filter((b) => b.type === 'lab').length, 0);
console.log(`Data & IA : ${lessons.length} leçons (data engineering ${t('de')}, IA ${t('ia')}), ${nSql} exercices SQL, ${nPy} exercices Python, ${nLab} laboratoires, ${AZURE_RESOURCES.length} ressources Azure`);

if (errs.length) {
  console.error(`\n❌ ${errs.length} erreur(s) :\n- ` + errs.join('\n- '));
  process.exit(1);
}
console.log('✅ Contenu valide');
