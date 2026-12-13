import data from '../../content/azure/ressources.json';

/** Catalogue des ressources Azure (src/content/azure/ressources.json), vérifié sur la documentation Microsoft. */

export interface AzureCategory {
  id: string;
  nom: string;
  court: string;
  resume: string;
}

export interface AzureResource {
  id: string;
  nom: string;
  ancienNom?: string;
  anglais?: string;
  categorie: string;
  resume: string;
  role: string;
  exemple: string;
  analogie?: string;
  quand: string[];
  eviter?: string;
  facturation: string;
  astuce?: string;
  liens: string[];
  doc: string;
}

export const AZURE_CHECKED: string = data.verifieLe;
export const AZURE_CATEGORIES = data.categories as AzureCategory[];
export const AZURE_RESOURCES = data.ressources as AzureResource[];
export const RES_BY_ID = new Map(AZURE_RESOURCES.map((r) => [r.id, r]));

/** Vérifie le catalogue : catégories et liens existants, documentation officielle en https. */
export function validateAzure(): string[] {
  const e: string[] = [];
  const cats = new Set(AZURE_CATEGORIES.map((c) => c.id));
  const seen = new Set<string>();
  for (const r of AZURE_RESOURCES) {
    const w = `azure/${r.id}`;
    if (seen.has(r.id)) e.push(`${w} : id en double`);
    seen.add(r.id);
    if (!cats.has(r.categorie)) e.push(`${w} : catégorie inconnue « ${r.categorie} »`);
    for (const k of ['nom', 'resume', 'role', 'exemple', 'facturation'] as const) if (!r[k]?.trim()) e.push(`${w} : ${k} manquant`);
    if (!r.quand?.length) e.push(`${w} : quand vide`);
    if (!/^https:\/\/(learn|azure)\.microsoft\.com\//.test(r.doc)) e.push(`${w} : doc doit pointer vers learn.microsoft.com ou azure.microsoft.com`);
    for (const l of r.liens ?? []) if (!RES_BY_ID.has(l)) e.push(`${w} : lien inconnu « ${l} »`);
  }
  return e;
}
