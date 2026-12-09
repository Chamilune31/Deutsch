import { useSyncExternalStore } from 'react';
import { getFile, getToken, onTokenChange, repoIsPrivate, uploadFile } from '../lib/github';
import { getImmo, mergeImmo, replaceImmo, subscribeImmo, type ImmoState } from '../apps/immobilier/store';
import { getDataIa, mergeDataIa, replaceDataIa, subscribeDataIa, type DataIaState } from '../apps/data-ia/progress';

/**
 * Sauvegarde des données personnelles de la plateforme dans le dépôt GitHub (dossier donnees/),
 * uniquement si le dépôt est PRIVÉ. Fusion sans perte entre appareils, un fichier par application.
 */

interface Channel<T> {
  path: string;
  label: string;
  get: () => T;
  merge: (local: T, remote: T) => T;
  replace: (s: T) => void;
  subscribe: (l: () => void) => () => void;
  isValid: (x: unknown) => x is T;
  // état interne
  lastSent: string;
  applying: boolean;
  timer?: ReturnType<typeof setTimeout>;
}

function channel<T>(c: Omit<Channel<T>, 'lastSent' | 'applying'>): Channel<T> {
  return { ...c, lastSent: '', applying: false };
}

const CHANNELS: Channel<unknown>[] = [
  channel<ImmoState>({
    path: 'donnees/immobilier.json',
    label: 'Données immobilier',
    get: getImmo,
    merge: mergeImmo,
    replace: replaceImmo,
    subscribe: subscribeImmo,
    isValid: (x): x is ImmoState => !!x && Array.isArray((x as ImmoState).properties),
  }) as Channel<unknown>,
  channel<DataIaState>({
    path: 'donnees/data-ia.json',
    label: 'Progression Data & IA',
    get: getDataIa,
    merge: mergeDataIa,
    replace: replaceDataIa,
    subscribe: subscribeDataIa,
    isValid: (x): x is DataIaState => !!x && typeof (x as DataIaState).lessons === 'object' && typeof (x as DataIaState).sql === 'object',
  }) as Channel<unknown>,
];

const DELAY = 3000;

export type DataSyncStatus = { state: 'off' | 'syncing' | 'ok' | 'error' | 'public'; at?: Date; msg?: string };
let status: DataSyncStatus = { state: 'off' };
const listeners = new Set<() => void>();
function set(s: DataSyncStatus) {
  status = s;
  listeners.forEach((l) => l());
}
export function useDataSyncStatus() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => status,
    () => status,
  );
}

let busy = false;
let again = false;
let privateChecked: boolean | null = null;

async function syncChannel(c: Channel<unknown>) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const f = await getFile(c.path);
    let remote: unknown = null;
    try {
      remote = f ? JSON.parse(f.text) : null;
    } catch {
      remote = null;
    }
    const merged = c.isValid(remote) ? c.merge(c.get(), remote) : c.get();
    const text = JSON.stringify(merged, null, 1);
    if (JSON.stringify(merged) !== JSON.stringify(c.get())) {
      c.applying = true;
      c.replace(merged);
      c.applying = false;
    }
    if (f && f.text === text) {
      c.lastSent = text;
      return;
    }
    try {
      await uploadFile(c.path, text, `${c.label} : sauvegarde automatique`, f?.sha);
      c.lastSent = text;
      return;
    } catch (e) {
      const st = (e as { status?: number }).status;
      if ((st === 409 || st === 422) && attempt < 2) continue;
      throw e;
    }
  }
}

export async function syncData(): Promise<void> {
  if (!getToken()) return;
  if (busy) {
    again = true;
    return;
  }
  busy = true;
  set({ state: 'syncing' });
  try {
    if (privateChecked !== true) {
      privateChecked = await repoIsPrivate();
      if (!privateChecked) {
        set({ state: 'public', msg: 'Dépôt public : tes biens et ta progression Data & IA restent sur cet appareil tant que le dépôt n’est pas privé.' });
        return;
      }
    }
    for (const c of CHANNELS) await syncChannel(c);
    set({ state: 'ok', at: new Date() });
  } catch (e) {
    set({ state: 'error', msg: (e as Error).message });
  } finally {
    busy = false;
    if (again) {
      again = false;
      void syncData();
    }
  }
}

export function startDataSync() {
  for (const c of CHANNELS) {
    c.subscribe(() => {
      if (c.applying || !getToken() || privateChecked === false) return;
      if (JSON.stringify(c.get(), null, 1) === c.lastSent) return;
      clearTimeout(c.timer);
      c.timer = setTimeout(syncData, DELAY);
    });
  }
  onTokenChange(() => {
    privateChecked = null;
    if (getToken()) void syncData();
    else set({ state: 'off' });
  });
  if (getToken()) void syncData();
}

/** À rappeler après avoir passé le dépôt en privé. */
export function recheckPrivacy() {
  privateChecked = null;
  return syncData();
}
