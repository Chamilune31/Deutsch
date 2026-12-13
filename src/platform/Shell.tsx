import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icons';
import { STATIC_PACKS, SECTION_LABEL } from '../lib/packs';
import { g } from '../germanPath';
import { getImmo, visible } from '../apps/immobilier/store';
import { auth } from './auth';
import { LESSONS } from '../apps/data-ia/content';
import { TRACKS } from '../apps/data-ia/types';
import { AZURE_RESOURCES } from '../apps/data-ia/azureData';
import { APPS, type AppDef } from './apps';
import { toggleTheme, useTheme } from './theme';

function currentApp(pathname: string): AppDef | null {
  return APPS.find((a) => pathname === a.path || pathname.startsWith(a.path + '/')) ?? null;
}

function Brand() {
  return (
    <Link to="/" className="p-brand">
      <span className="p-brand-mark" aria-hidden>
        <i />
        <i />
        <i />
        <i />
      </span>
      <span>Mon espace</span>
    </Link>
  );
}

function ThemeButton() {
  const t = useTheme();
  const dark = t.endsWith(':dark');
  return (
    <button type="button" className="p-iconbtn" onClick={toggleTheme} aria-label={dark ? 'Passer en thème clair' : 'Passer en thème sombre'} title={dark ? 'Thème clair' : 'Thème sombre'}>
      <Icon name={dark ? 'sun' : 'moon'} size={18} />
    </button>
  );
}

interface Hit {
  kind: string;
  label: string;
  to: string;
}

function useSearchIndex(open: boolean): Hit[] {
  return useMemo(() => {
    if (!open) return [];
    const hits: Hit[] = APPS.map((a) => ({ kind: 'Application', label: a.name, to: a.path }));
    hits.push({ kind: 'Immobilier', label: 'Simulation libre (crédit et colocation)', to: '/immobilier/simulation' });
    hits.push({ kind: 'Immobilier', label: 'Comparer des biens', to: '/immobilier/comparer' });
    hits.push({ kind: 'Réglages', label: 'Paramètres : mot de passe, thème, GitHub, sauvegarde', to: '/parametres' });
    hits.push({ kind: 'Data & IA', label: 'Bibliothèque des ouvrages de référence', to: '/data-ia/bibliotheque' });
    hits.push({ kind: 'Data & IA', label: 'Azure : les ressources expliquées, avec schémas', to: '/data-ia/azure' });
    for (const r of AZURE_RESOURCES) hits.push({ kind: 'Data & IA, Azure', label: r.ancienNom ? `${r.nom} (ex-${r.ancienNom})` : r.nom, to: `/data-ia/azure?r=${r.id}` });
    for (const l of LESSONS) hits.push({ kind: `Data & IA, ${TRACKS[l.track].name.toLowerCase()}`, label: l.title, to: `/data-ia/lecon/${l.id}` });
    for (const p of visible(getImmo())) hits.push({ kind: 'Bien immobilier', label: `${p.title} (${p.city || 'ville inconnue'})`, to: `/immobilier/bien/${p.id}` });
    for (const p of STATIC_PACKS) hits.push({ kind: `Allemand, ${SECTION_LABEL[p.section].toLowerCase()}`, label: `${p.title} ${p.topic ? `(${p.topic})` : ''}`, to: g(`/pack/${p.id}`) });
    return hits;
  }, [open]);
}

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function Search() {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [sel, setSel] = useState(0);
  const index = useSearchIndex(open);
  const navigate = useNavigate();
  const box = useRef<HTMLDivElement>(null);
  const words = fold(q).split(/\s+/).filter(Boolean);
  const results = words.length ? index.filter((h) => words.every((w) => fold(h.label + ' ' + h.kind).includes(w))).slice(0, 12) : [];

  useEffect(() => {
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  function go(h: Hit) {
    setQ('');
    setOpen(false);
    navigate(h.to);
  }

  return (
    <div className="p-search" ref={box}>
      <Icon name="search" size={17} />
      <input
        type="search"
        value={q}
        placeholder="Rechercher une leçon, un bien…"
        aria-label="Recherche dans les applications"
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQ(e.target.value);
          setSel(0);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') setSel((s) => Math.min(s + 1, results.length - 1));
          else if (e.key === 'ArrowUp') setSel((s) => Math.max(s - 1, 0));
          else if (e.key === 'Enter' && results[sel]) go(results[sel]);
          else if (e.key === 'Escape') setOpen(false);
        }}
      />
      {open && words.length > 0 && (
        <ul className="p-search-results" role="listbox">
          {results.length === 0 && <li className="p-search-empty">Aucun résultat pour « {q} ».</li>}
          {results.map((h, i) => (
            <li key={h.to + i}>
              <a
                href={`#${h.to}`}
                className={i === sel ? 'on' : ''}
                onClick={(e) => {
                  e.preventDefault();
                  go(h);
                }}
              >
                <span className="k">{h.kind}</span>
                <span>{h.label}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function PlatformShell({ title, children }: { title?: ReactNode; children: ReactNode }) {
  const { pathname } = useLocation();
  const app = currentApp(pathname);
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    <div className={`p ${app ? `a-${app.key}` : ''}`}>
      <div className="p-shell">
        <aside className="p-side" aria-label="Applications">
          <Brand />
          <div>
            <p className="p-side-label">Applications</p>
            <ul className="p-nav">
              <li>
                <NavLink to="/" end>
                  <span className="p-dot plain">
                    <Icon name="apps" size={17} />
                  </span>
                  Accueil
                </NavLink>
              </li>
              {APPS.map((a) => (
                <li key={a.key} className={`a-${a.key}`}>
                  <NavLink to={a.path}>
                    <span className="p-dot">
                      <Icon name={a.icon} size={17} />
                    </span>
                    {a.short}
                    {!a.ready && <span className="p-soon">bientôt</span>}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
          <ul className="p-nav p-side-foot">
            <li>
              <NavLink to="/parametres">
                <span className="p-dot plain">
                  <Icon name="settings" size={17} />
                </span>
                Paramètres
              </NavLink>
            </li>
            <li>
              <a
                href="#/"
                onClick={(e) => {
                  e.preventDefault();
                  auth.logout();
                }}
              >
                <span className="p-dot plain">
                  <Icon name="logout" size={17} />
                </span>
                Se déconnecter
              </a>
            </li>
          </ul>
        </aside>

        <div className="p-body">
          <header className="p-top">
            <div className="p-top-title">{title ?? <strong>{app?.name ?? 'Accueil'}</strong>}</div>
            <Search />
            <div className="p-top-actions">
              <ThemeButton />
              <Link to="/parametres" className="p-iconbtn" aria-label="Paramètres" title="Paramètres">
                <Icon name="settings" size={18} />
              </Link>
            </div>
          </header>
          <main className="p-main">{children}</main>
        </div>
      </div>

      <nav className="p-bottom" aria-label="Applications">
        <NavLink to="/" end>
          <span className="p-dot">
            <Icon name="apps" size={20} />
          </span>
          Accueil
        </NavLink>
        {APPS.map((a) => (
          <NavLink key={a.key} to={a.path} className={({ isActive }) => `a-${a.key} ${isActive ? 'active' : ''}`}>
            <span className="p-dot">
              <Icon name={a.icon} size={20} />
            </span>
            {a.short}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
