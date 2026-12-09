import { useSyncExternalStore } from 'react';
import { DEFAULT_INPUTS, type Inputs } from './calc';

/** Biens et scénarios, enregistrés dans ce navigateur et (si GitHub est connecté) dans le dépôt privé. */

export type PropertyType = 'immeuble-rapport' | 'immeuble-renover' | 'plusieurs-appartements' | 'maison-divisible' | 'autre';
export type Dpe = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';
export type Renovation = 'aucune' | 'legere' | 'moyenne' | 'lourde';

export const TYPE_LABEL: Record<PropertyType, string> = {
  'immeuble-rapport': 'Immeuble de rapport',
  'immeuble-renover': 'Immeuble à rénover',
  'plusieurs-appartements': 'Immeuble de plusieurs appartements',
  'maison-divisible': 'Grande maison divisible',
  autre: 'Autre bien',
};
export const RENOVATION_LABEL: Record<Renovation, string> = {
  aucune: 'Aucuns travaux',
  legere: 'Rafraîchissement',
  moyenne: 'Rénovation moyenne',
  lourde: 'Rénovation lourde',
};

/** Communes prioritaires, proches du Luxembourg. */
export const PRIORITY_CITIES = [
  'Thionville', 'Metz', 'Yutz', 'Hayange', 'Florange', 'Fameck', 'Rombas', 'Amnéville', 'Longwy', 'Audun-le-Tiche', 'Villerupt',
];

export interface Scenario {
  id: string;
  name: string;
  inputs: Inputs;
  updatedAt: string;
}

/** `null` = information inconnue : jamais inventée. */
export interface Property {
  id: string;
  title: string;
  type: PropertyType;
  city: string;
  postalCode: string | null;
  price: number | null;
  surface: number | null;
  rooms: number | null;
  bedrooms: number | null;
  apartments: number | null;
  description: string;
  dpe: Dpe | null;
  renovation: Renovation | null;
  publishedAt: string | null;
  source: string | null;
  url: string | null;
  verifiedAt: string | null;
  favorite: boolean;
  notes: string;
  scenarios: Scenario[];
  createdAt: string;
  updatedAt: string;
  deleted?: boolean;
}

export interface ImmoState {
  version: 1;
  properties: Property[];
  sandbox: Inputs; // simulation libre, sans bien rattaché
}

const KEY = 'plateforme-immobilier-v1';
const now = () => new Date().toISOString();
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

/** Exemple de ton brief : 500 000 € + 150 000 € de travaux, 20 chambres à 450 €. Les charges restent à renseigner. */
export const SANDBOX_DEFAULT: Inputs = {
  ...DEFAULT_INPUTS,
  price: 500_000,
  works: 150_000,
  downPayment: 100_000,
  rooms: 20,
  rentPerRoom: 450,
};

function empty(): ImmoState {
  return { version: 1, properties: [], sandbox: SANDBOX_DEFAULT };
}

function read(): ImmoState {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as ImmoState | null;
    if (s && Array.isArray(s.properties)) return { ...empty(), ...s, sandbox: { ...SANDBOX_DEFAULT, ...s.sandbox } };
  } catch {
    /* rien */
  }
  return empty();
}

let state: ImmoState = typeof localStorage !== 'undefined' ? read() : empty();
const listeners = new Set<() => void>();

function commit(next: ImmoState) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* stockage plein ou indisponible */
  }
  listeners.forEach((l) => l());
}

export function subscribeImmo(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}
export function getImmo() {
  return state;
}
export function useImmo(): ImmoState {
  return useSyncExternalStore(subscribeImmo, getImmo, getImmo);
}
export function visible(s: ImmoState) {
  return s.properties.filter((p) => !p.deleted);
}

// ---------------------------------------------------------------- Biens

export function normalizeUrl(u: string | null): string | null {
  if (!u) return null;
  try {
    const x = new URL(u.trim());
    x.hash = '';
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'xtor', 'at_medium'].forEach((k) => x.searchParams.delete(k));
    return (x.host.replace(/^www\./, '') + x.pathname.replace(/\/$/, '') + (x.search || '')).toLowerCase();
  } catch {
    return u.trim().toLowerCase();
  }
}

/** Doublons probables : même annonce, ou même ville + prix et surface à 2 % près (annonce publiée sur plusieurs sites). */
export function findDuplicates(p: Pick<Property, 'id' | 'url' | 'city' | 'price' | 'surface'>, all: Property[]): Property[] {
  const u = normalizeUrl(p.url);
  const close = (a: number | null, b: number | null) => a != null && b != null && a > 0 && Math.abs(a - b) / a <= 0.02;
  return all.filter(
    (q) =>
      !q.deleted &&
      q.id !== p.id &&
      ((u && normalizeUrl(q.url) === u) ||
        (q.city.trim().toLowerCase() === p.city.trim().toLowerCase() && close(p.price, q.price) && close(p.surface, q.surface))),
  );
}

export function scenarioFor(p: Partial<Property>, name = 'Scénario 1'): Scenario {
  return {
    id: uid(),
    name,
    updatedAt: now(),
    inputs: {
      ...DEFAULT_INPUTS,
      price: p.price ?? 0,
      rooms: p.bedrooms ?? 0,
      works: p.renovation === 'aucune' ? 0 : DEFAULT_INPUTS.works,
    },
  };
}

export function addProperty(data: Omit<Property, 'id' | 'createdAt' | 'updatedAt' | 'scenarios' | 'favorite'>): Property {
  const p: Property = { ...data, id: uid(), favorite: false, createdAt: now(), updatedAt: now(), scenarios: [] };
  p.scenarios = [scenarioFor(p)];
  commit({ ...state, properties: [p, ...state.properties] });
  return p;
}

export function updateProperty(id: string, patch: Partial<Property>) {
  commit({
    ...state,
    properties: state.properties.map((p) => (p.id === id ? { ...p, ...patch, updatedAt: now() } : p)),
  });
}

export function deleteProperty(id: string) {
  updateProperty(id, { deleted: true, scenarios: [] });
}

export function updateScenario(pid: string, sid: string, patch: Partial<Scenario>) {
  const p = state.properties.find((x) => x.id === pid);
  if (!p) return;
  updateProperty(pid, { scenarios: p.scenarios.map((s) => (s.id === sid ? { ...s, ...patch, updatedAt: now() } : s)) });
}

export function addScenario(pid: string, from?: Scenario): Scenario | undefined {
  const p = state.properties.find((x) => x.id === pid);
  if (!p) return;
  const s: Scenario = from
    ? { ...from, id: uid(), name: `${from.name} (copie)`, updatedAt: now(), inputs: { ...from.inputs } }
    : scenarioFor(p, `Scénario ${p.scenarios.length + 1}`);
  updateProperty(pid, { scenarios: [...p.scenarios, s] });
  return s;
}

export function deleteScenario(pid: string, sid: string) {
  const p = state.properties.find((x) => x.id === pid);
  if (!p || p.scenarios.length <= 1) return;
  updateProperty(pid, { scenarios: p.scenarios.filter((s) => s.id !== sid) });
}

export function setSandbox(inputs: Inputs) {
  commit({ ...state, sandbox: inputs });
}

// ---------------------------------------------------------------- Sauvegarde

/** Fusion sans perte : pour chaque bien, la version la plus récente gagne (les suppressions sont conservées). */
export function mergeImmo(a: ImmoState, b: ImmoState): ImmoState {
  const byId = new Map<string, Property>();
  for (const p of [...a.properties, ...b.properties]) {
    const cur = byId.get(p.id);
    if (!cur || p.updatedAt > cur.updatedAt) byId.set(p.id, p);
  }
  const properties = [...byId.values()].sort((x, y) => (x.createdAt < y.createdAt ? 1 : -1));
  return { version: 1, properties, sandbox: a.sandbox ?? b.sandbox };
}

export function replaceImmo(s: ImmoState) {
  commit({ ...empty(), ...s });
}

export function exportImmo(): string {
  return JSON.stringify(state, null, 2);
}

export function importImmo(text: string): number {
  const data = JSON.parse(text) as ImmoState;
  if (!data || !Array.isArray(data.properties)) throw new Error('Fichier non reconnu : il ne contient pas de liste de biens.');
  const merged = mergeImmo(state, data);
  commit(merged);
  return visible(merged).length;
}
