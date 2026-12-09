import { useSyncExternalStore } from 'react';

/** Thème clair / sombre, commun aux quatre applications. « auto » suit le réglage de l'appareil. */
export type ThemeMode = 'auto' | 'light' | 'dark';
const KEY = 'plateforme-theme';
const listeners = new Set<() => void>();

function read(): ThemeMode {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : 'auto';
  } catch {
    return 'auto';
  }
}
let mode: ThemeMode = read();
const mq = typeof matchMedia !== 'undefined' ? matchMedia('(prefers-color-scheme: dark)') : null;

export function resolved(): 'light' | 'dark' {
  return mode === 'auto' ? (mq?.matches ? 'dark' : 'light') : mode;
}

function apply() {
  if (typeof document === 'undefined') return;
  const r = resolved();
  document.documentElement.dataset.theme = r;
  document.documentElement.style.colorScheme = r;
  listeners.forEach((l) => l());
}

export function startTheme() {
  apply();
  mq?.addEventListener('change', () => mode === 'auto' && apply());
}

export function setTheme(m: ThemeMode) {
  mode = m;
  try {
    if (m === 'auto') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, m);
  } catch {
    /* indisponible */
  }
  apply();
}

/** Bascule rapide depuis la barre du haut : clair ↔ sombre. */
export function toggleTheme() {
  setTheme(resolved() === 'dark' ? 'light' : 'dark');
}

export function useTheme() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => `${mode}:${resolved()}`,
    () => 'auto:light',
  );
}
export function themeMode() {
  return mode;
}
