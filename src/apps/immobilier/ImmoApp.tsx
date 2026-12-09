import { useMemo, useState } from 'react';
import { Link, NavLink, Route, Routes } from 'react-router-dom';
import { Icon } from '../../components/Icons';
import { fmtEur, fmtPct, simulate, validate } from './calc';
import { PropertyForm } from './PropertyForm';
import { PropertyPage } from './PropertyPage';
import { ComparePage } from './ComparePage';
import { Simulator } from './Simulator';
import { setSandbox, TYPE_LABEL, updateProperty, useImmo, visible, type Property, type PropertyType } from './store';
import { risks } from './risk';
import './immo.css';

function ImmoNav() {
  return (
    <nav className="p-tabs" aria-label="Investissement immobilier">
      <NavLink to="/immobilier" end>
        <Icon name="immeuble" size={17} /> Mes biens
      </NavLink>
      <NavLink to="/immobilier/simulation">
        <Icon name="calc" size={17} /> Simulation libre
      </NavLink>
      <NavLink to="/immobilier/comparer">
        <Icon name="compare" size={17} /> Comparer
      </NavLink>
    </nav>
  );
}

export function quickResult(p: Property, duration = 20) {
  const s = p.scenarios[0];
  if (!s || Object.keys(validate(s.inputs)).length) return null;
  return simulate(s.inputs, duration);
}

export function Dpe({ v }: { v: Property['dpe'] }) {
  return (
    <span className={`p-dpe ${v ?? 'unknown'}`} title={v ? `DPE ${v}` : 'DPE inconnu'} aria-label={v ? `DPE ${v}` : 'DPE inconnu'}>
      {v ?? '?'}
    </span>
  );
}

type Sort = 'recent' | 'price' | 'cashflow' | 'yield';

function PropertyRow({ p }: { p: Property }) {
  const r = quickResult(p);
  const rk = risks(p, p.scenarios[0]);
  const perM2 = p.price != null && p.surface ? p.price / p.surface : null;
  return (
    <article className="immo-row p-card">
      <div className="immo-row-main">
        <div className="p-row" style={{ gap: '0.5rem' }}>
          <Dpe v={p.dpe} />
          <Link to={`/immobilier/bien/${p.id}`} className="immo-title">
            {p.title}
          </Link>
        </div>
        <p className="muted small">
          {p.city || 'Commune inconnue'}
          {p.postalCode ? ` (${p.postalCode})` : ''}, {TYPE_LABEL[p.type].toLowerCase()}
          {p.source ? `, vu sur ${p.source}` : ''}
        </p>
        <div className="immo-facts">
          <span>
            <b>{fmtEur(p.price)}</b> prix
          </span>
          <span>
            <b>{p.surface == null ? '—' : `${p.surface} m²`}</b> {perM2 ? `${fmtEur(perM2)}/m²` : 'surface'}
          </span>
          <span>
            <b>{p.bedrooms ?? '—'}</b> chambres
          </span>
          <span>
            <b>{p.apartments ?? '—'}</b> lots
          </span>
        </div>
      </div>
      <div className="immo-row-side">
        <div className="immo-cf">
          <span className={`num ${r && r.cashflowMonthly < 0 ? 'neg' : 'pos'}`}>{r ? fmtEur(r.cashflowMonthly) : '—'}</span>
          <small>cash-flow / mois, 20 ans</small>
        </div>
        <div className="p-row" style={{ justifyContent: 'flex-end', gap: '0.35rem' }}>
          {r && <span className="p-tag">{fmtPct(r.grossYield)} brut</span>}
          {rk.some((x) => x.level === 'ko') ? <span className="p-tag ko">À risque</span> : rk.length ? <span className="p-tag warn">{rk.length} point(s) à vérifier</span> : null}
          <button
            type="button"
            className={`p-iconbtn immo-star ${p.favorite ? 'on' : ''}`}
            aria-pressed={p.favorite}
            aria-label={p.favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
            onClick={() => updateProperty(p.id, { favorite: !p.favorite })}
          >
            <Icon name="star" size={17} />
          </button>
        </div>
      </div>
    </article>
  );
}

function PropertyList() {
  const all = visible(useImmo());
  const [q, setQ] = useState('');
  const [city, setCity] = useState('');
  const [type, setType] = useState<PropertyType | ''>('');
  const [fav, setFav] = useState(false);
  const [sort, setSort] = useState<Sort>('recent');
  const cities = useMemo(() => [...new Set(all.map((p) => p.city).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr')), [all]);

  const list = all
    .filter((p) => (!q || `${p.title} ${p.city} ${p.description}`.toLowerCase().includes(q.toLowerCase())) && (!city || p.city === city) && (!type || p.type === type) && (!fav || p.favorite))
    .sort((a, b) => {
      if (sort === 'price') return (a.price ?? Infinity) - (b.price ?? Infinity);
      if (sort === 'cashflow') return (quickResult(b)?.cashflowMonthly ?? -Infinity) - (quickResult(a)?.cashflowMonthly ?? -Infinity);
      if (sort === 'yield') return (quickResult(b)?.grossYield ?? -Infinity) - (quickResult(a)?.grossYield ?? -Infinity);
      return a.createdAt < b.createdAt ? 1 : -1;
    });

  return (
    <>
      <div className="p-row" style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div className="p-stack">
          <h1>Investissement immobilier</h1>
          <p className="muted">Grand Est, en priorité les communes proches du Luxembourg. Immeubles de rapport et biens adaptés à la colocation.</p>
        </div>
        <Link to="/immobilier/nouveau" className="p-btn">
          <Icon name="plus" size={18} /> Ajouter un bien
        </Link>
      </div>
      <ImmoNav />

      {all.length === 0 ? (
        <div className="p-card p-empty">
          <Icon name="immeuble" size={40} />
          <h2>Aucun bien pour l’instant</h2>
          <p className="muted" style={{ maxWidth: '56ch' }}>
            Repère une annonce (immeuble de rapport, grande maison divisible…), colle son adresse et recopie ses informations. Le calcul de rentabilité,
            la comparaison 20 / 25 ans et la simulation de colocation se font ensuite automatiquement.
          </p>
          <div className="p-row" style={{ justifyContent: 'center' }}>
            <Link to="/immobilier/nouveau" className="p-btn">
              Ajouter mon premier bien
            </Link>
            <Link to="/immobilier/simulation" className="p-btn ghost">
              Essayer la simulation libre
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="immo-filters">
            <input type="text" placeholder="Filtrer par mot-clé" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Filtrer par mot-clé" />
            <select value={city} onChange={(e) => setCity(e.target.value)} aria-label="Commune">
              <option value="">Toutes les communes</option>
              {cities.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <select value={type} onChange={(e) => setType(e.target.value as PropertyType | '')} aria-label="Type de bien">
              <option value="">Tous les types</option>
              {Object.entries(TYPE_LABEL).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Trier">
              <option value="recent">Plus récents</option>
              <option value="price">Prix croissant</option>
              <option value="cashflow">Meilleur cash-flow</option>
              <option value="yield">Meilleur rendement brut</option>
            </select>
            <label className="p-check">
              <input type="checkbox" checked={fav} onChange={(e) => setFav(e.target.checked)} /> Favoris
            </label>
          </div>
          <div className="p-stack" style={{ gap: '0.7rem' }}>
            {list.map((p) => (
              <PropertyRow key={p.id} p={p} />
            ))}
            {list.length === 0 && <p className="muted">Aucun bien ne correspond à ces filtres.</p>}
          </div>
        </>
      )}

      <div className="p-note">
        <Icon name="link" />
        <p className="small">
          Les annonces ne sont pas récupérées automatiquement : il n’existe pas de source gratuite qui autorise cette collecte pour un particulier, et les
          sites d’annonces l’interdisent dans leurs conditions. Tu les ajoutes depuis leur adresse ; les doublons (même annonce sur plusieurs sites) sont signalés.
        </p>
      </div>
    </>
  );
}

function SandboxPage() {
  const { sandbox } = useImmo();
  return (
    <>
      <div className="p-stack">
        <h1>Simulation libre</h1>
        <p className="muted">Teste un projet sans créer de fiche. Les valeurs de départ reprennent ton exemple : 500 000 €, 150 000 € de travaux, 20 chambres à 450 €.</p>
      </div>
      <ImmoNav />
      <Simulator inputs={sandbox} onChange={setSandbox} />
    </>
  );
}

export function ImmoApp() {
  return (
    <Routes>
      <Route index element={<PropertyList />} />
      <Route path="nouveau" element={<PropertyForm />} />
      <Route path="simulation" element={<SandboxPage />} />
      <Route path="comparer" element={<ComparePage nav={<ImmoNav />} />} />
      <Route path="bien/:id" element={<PropertyPage />} />
      <Route path="bien/:id/modifier" element={<PropertyForm />} />
      <Route path="*" element={<PropertyList />} />
    </Routes>
  );
}
