import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { HomePage, HubPage } from './pages/HomePage';
import { SectionPage } from './pages/SectionPage';
import { CoursPage } from './pages/CoursPage';
import { PackPage } from './pages/PackPage';
import { ReviewPage } from './pages/ReviewPage';
import { ProgressPage } from './pages/ProgressPage';
import { SessionPage } from './pages/SessionPage';
import { dueItems, useProgress } from './lib/storage';
import { Icon } from './components/Icons';
import { G, g } from './germanPath';

type Item = { to: string; label: string; icon: string; end?: boolean; badge?: number };

function Side({ due }: { due: number }) {
  const groups: { title?: string; items: Item[] }[] = [
    { items: [{ to: G, label: 'Accueil', icon: 'home', end: true }] },
    {
      title: 'Apprendre',
      items: [
        { to: g('/grammaire'), label: 'Grammaire', icon: 'grammaire' },
        { to: g('/verbes'), label: 'Verbes', icon: 'verbes' },
        { to: g('/vocabulaire'), label: 'Vocabulaire', icon: 'vocabulaire' },
      ],
    },
    {
      title: 'Pratiquer',
      items: [
        { to: g('/lecture'), label: 'Lire', icon: 'lecture' },
        { to: g('/ecoute'), label: 'Écouter', icon: 'ecoute' },
        { to: g('/ecriture'), label: 'Écrire', icon: 'ecriture' },
        { to: g('/oral'), label: 'Parler', icon: 'oral' },
      ],
    },
    {
      title: 'Mon suivi',
      items: [
        { to: g('/cours'), label: 'Mes cours', icon: 'cours' },
        { to: g('/revision'), label: 'Révision', icon: 'revision', badge: due },
        { to: g('/progres'), label: 'Progrès', icon: 'progres' },
      ],
    },
  ];
  return (
    <nav className="side" aria-label="Navigation principale">
      <Link to="/" className="g-back">
        <Icon name="apps" size={16} />
        <span>Mes applications</span>
      </Link>
      <div className="brand">
        <span className="brand-mark" aria-hidden>
          D
        </span>
        <span>Deutsch B1</span>
      </div>
      {groups.map((g, i) => (
        <div key={i} className="side-group">
          {g.title && <p className="side-title">{g.title}</p>}
          <ul>
            {g.items.map((it) => (
              <li key={it.to}>
                <NavLink to={it.to} end={it.end} className={({ isActive }) => (isActive ? 'active' : '')}>
                  <Icon name={it.icon} />
                  <span>{it.label}</span>
                  {it.badge ? <span className="nav-badge">{it.badge}</span> : null}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

const LEARN_PATHS = ['/apprendre', '/grammaire', '/verbes', '/vocabulaire'].map(g);
const SKILL_PATHS = ['/pratiquer', '/lecture', '/ecoute', '/ecriture', '/oral'].map(g);

function Bottom({ due }: { due: number }) {
  const { pathname } = useLocation();
  const items: (Item & { match?: string[] })[] = [
    { to: G, label: 'Accueil', icon: 'home', end: true },
    { to: g('/apprendre'), label: 'Apprendre', icon: 'apprendre', match: LEARN_PATHS },
    { to: g('/pratiquer'), label: 'Pratiquer', icon: 'pratiquer', match: SKILL_PATHS },
    { to: g('/cours'), label: 'Cours', icon: 'cours' },
    { to: g('/revision'), label: 'Révision', icon: 'revision', badge: due },
  ];
  return (
    <nav className="bottom" aria-label="Navigation">
      {items.map((it) => (
        <NavLink
          key={it.to}
          to={it.to}
          end={it.end}
          className={({ isActive }) => (isActive || it.match?.includes(pathname) ? 'active' : '')}
        >
          <Icon name={it.icon} size={22} />
          <span>{it.label}</span>
          {it.badge ? <span className="nav-badge">{it.badge}</span> : null}
        </NavLink>
      ))}
    </nav>
  );
}

/** L'application d'allemand, inchangée, servie sous /german. */
export default function GermanApp() {
  const due = dueItems(useProgress()).length;
  return (
    <div className="app german">
      <Side due={due} />
      <main className="main">
        <Link to="/" className="g-switch">
          <Icon name="apps" size={18} />
          <span>Mes applications</span>
        </Link>
        <Routes>
          <Route index element={<HomePage />} />
          <Route path="apprendre" element={<HubPage kind="apprendre" />} />
          <Route path="pratiquer" element={<HubPage kind="pratiquer" />} />
          <Route path="seance" element={<SessionPage />} />
          <Route path="cours" element={<CoursPage />} />
          <Route path="grammaire" element={<SectionPage section="grammaire" />} />
          <Route path="verbes" element={<SectionPage section="verbes" />} />
          <Route path="vocabulaire" element={<SectionPage section="vocabulaire" />} />
          <Route path="lecture" element={<SectionPage section="lecture" />} />
          <Route path="ecoute" element={<SectionPage section="ecoute" />} />
          <Route path="ecriture" element={<SectionPage section="ecriture" />} />
          <Route path="oral" element={<SectionPage section="oral" />} />
          <Route path="pack/:id" element={<PackPage />} />
          <Route path="revision" element={<ReviewPage />} />
          <Route path="progres" element={<ProgressPage />} />
          <Route path="*" element={<HomePage />} />
        </Routes>
      </main>
      <Bottom due={due} />
    </div>
  );
}

/** Anciennes adresses (avant la plateforme) : elles mènent toujours au bon endroit. */
export const OLD_GERMAN_PATHS = ['apprendre', 'pratiquer', 'seance', 'cours', 'grammaire', 'verbes', 'vocabulaire', 'lecture', 'ecoute', 'ecriture', 'oral', 'revision', 'progres'];

