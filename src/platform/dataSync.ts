import { useSyncExternalStore } from 'react';
import { getFile, getToken, onTokenChange, repoIsPrivate, uploadFile } from '../lib/github';
import { getImmo, mergeImmo, replaceImmo, subscribeImmo, type ImmoState } from '../apps/immobilier/store';

/**
 * Sauvegarde des données personnelles de la plateforme (biens, scénarios) dans le dépôt GitHub,
 * fichier donnees/immobilier.json. Uniquement si le dépôt est PRIVÉ. Fusion sans perte entre appareils.
 */

const PATH = 'donnees/immobilier.json';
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

let sha: string | undefined;
let lastSent = '';
let busy = false;
let applying = false;
let timer: ReturnType<typeof setTimeout> | undefined;
let privateChecked: boolean | null = null;

export async function syncData(): Promise<void> {
  if (!getToken() || busy) return;
  busy = true;
  set({ state: 'syncing' });
  try {
    if (privateChecked !== true) {
      privateChecked = await repoIsPrivate();
      if (!privateChecked) {
        set({ state: 'public', msg: 'Dépôt public : tes biens restent sur cet appareil tant que le dépôt n’est pas privé.' });
        return;
      }
    }
    for (let attempt = 0; attempt < 3; attempt++) {
      const f = await getFile(PATH);
      sha = f?.sha;
      let remote: ImmoState | null = null;
      try {
        remote = f ? (JSON.parse(f.text) as ImmoState) : null;
      } catch {
        remote = null;
      }
      const merged = remote?.properties ? mergeImmo(getImmo(), remote) : getImmo();
      const text = JSON.stringify(merged, null, 1);
      if (JSON.stringify(merged) !== JSON.stringify(getImmo())) {
        applying = true;
        replaceImmo(merged);
        applying = false;
      }
      if (f && f.text === text) {
        lastSent = text;
        break;
      }
      try {
        sha = await uploadFile(PATH, text, 'Données immobilier : sauvegarde automatique', sha);
        lastSent = text;
        break;
      } catch (e) {
        const st = (e as { status?: number }).status;
        if ((st === 409 || st === 422) && attempt < 2) continue;
        throw e;
      }
    }
    set({ state: 'ok', at: new Date() });
  } catch (e) {
    set({ state: 'error', msg: (e as Error).message });
  } finally {
    busy = false;
  }
}

export function startDataSync() {
  subscribeImmo(() => {
    if (applying || !getToken() || privateChecked === false) return;
    if (JSON.stringify(getImmo(), null, 1) === lastSent) return;
    clearTimeout(timer);
    timer = setTimeout(syncData, DELAY);
  });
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
