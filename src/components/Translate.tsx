import { createContext, useContext, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from 'react';
import type { TranslationFile } from '../lib/translate';

/** Traductions des leçons, une par pack (src/content/traductions/<id>.json). */
const modules = import.meta.glob('../content/traductions/*.json', { eager: true, import: 'default' });
const BY_ID = new Map<string, TranslationFile>(
  Object.entries(modules).map(([path, t]) => [path.split('/').pop()!.replace(/\.json$/, ''), t as TranslationFile]),
);

export function translationFor(packId: string): TranslationFile | undefined {
  const t = BY_ID.get(packId);
  if (!t) return undefined;
  const has = Object.keys(t.fragments ?? {}).length > 0 || (t.paragraphs?.length ?? 0) > 0 || (t.lines?.length ?? 0) > 0;
  return has ? t : undefined;
}

/* ---------- Réglage « tout traduire » (mémorisé dans le navigateur) ---------- */

const KEY = 'deutsch-show-translations';
const listeners = new Set<() => void>();
function readShow(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}
let showAll = typeof localStorage !== 'undefined' ? readShow() : false;

export function setShowAllTranslations(on: boolean) {
  showAll = on;
  try {
    if (on) localStorage.setItem(KEY, '1');
    else localStorage.removeItem(KEY);
  } catch {
    /* stockage indisponible */
  }
  listeners.forEach((l) => l());
}

export function useShowAllTranslations(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => showAll,
    () => showAll,
  );
}

/* ---------- Contexte : actif seulement dans l'onglet Leçon ---------- */

export const TrContext = createContext<{ fragments: Record<string, string>; showAll: boolean } | null>(null);

export function TranslationProvider({ t, children }: { t: TranslationFile | undefined; children: ReactNode }) {
  const all = useShowAllTranslations();
  if (!t) return <>{children}</>;
  return <TrContext.Provider value={{ fragments: t.fragments ?? {}, showAll: all }}>{children}</TrContext.Provider>;
}

function onKey(e: KeyboardEvent, f: () => void) {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    f();
  }
}

/** Passage allemand souligné en pointillé : un toucher affiche sa traduction juste après. */
export function TrWord({ fr, children }: { fr: string; children: ReactNode }) {
  const ctx = useContext(TrContext);
  const [open, setOpen] = useState(false);
  const shown = (ctx?.showAll ?? false) || open;
  const toggle = () => setOpen((o) => !o);
  return (
    <span className={`tr ${shown ? 'open' : ''}`}>
      <span
        className="tr-de"
        role="button"
        tabIndex={0}
        aria-expanded={shown}
        title={shown ? undefined : 'Toucher pour traduire'}
        onClick={toggle}
        onKeyDown={(e) => onKey(e, toggle)}
      >
        {children}
      </span>
      {shown && <span className="tr-fr"> ({fr})</span>}
    </span>
  );
}

/** Traduction d'un paragraphe ou d'une réplique : affichée si « tout traduire » est actif, sinon sur demande. */
export function TrBlock({ fr, render }: { fr: string | undefined; render: (s: string) => ReactNode }) {
  const all = useShowAllTranslations();
  const [open, setOpen] = useState(false);
  if (!fr?.trim()) return null;
  const shown = all || open;
  return (
    <div className="tr-block">
      {!all && (
        <button type="button" className="tr-toggle" aria-expanded={shown} onClick={() => setOpen((o) => !o)}>
          {shown ? 'Masquer la traduction' : 'Traduire'}
        </button>
      )}
      {shown && <div className="tr-block-fr">{render(fr)}</div>}
    </div>
  );
}

/** Bandeau en haut de la leçon : explication et interrupteur « tout traduire ». */
export function TranslationBar() {
  const all = useShowAllTranslations();
  return (
    <div className="tr-bar">
      <span className="muted small">
        {all ? 'Toutes les traductions sont affichées.' : 'Touche un mot ou une phrase soulignés en pointillé pour voir la traduction.'}
      </span>
      <button type="button" className={`chip ${all ? 'on' : ''}`} aria-pressed={all} onClick={() => setShowAllTranslations(!all)}>
        {all ? 'Masquer les traductions' : 'Tout traduire'}
      </button>
    </div>
  );
}
