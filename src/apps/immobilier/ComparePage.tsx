import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../../components/Icons';
import { fmtEur, fmtPct, simulate, validate, type Result } from './calc';
import { BarChart } from './charts';
import { useImmo, visible, type Property } from './store';
import { risks } from './risk';

type Col = { key: string; label: string; get: (p: Property, r: Result | null) => number | string | null; fmt?: (v: number) => string; num?: boolean };

export function ComparePage({ nav }: { nav: ReactNode }) {
  const props = visible(useImmo());
  const [duration, setDuration] = useState(20);
  const [onlyFav, setOnlyFav] = useState(false);
  const [city, setCity] = useState('');
  const [picked, setPicked] = useState<Record<string, string>>({}); // bien -> scénario
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 }>({ key: 'cf', dir: -1 });

  const cities = [...new Set(props.map((p) => p.city).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
  const rows = props
    .filter((p) => (!onlyFav || p.favorite) && (!city || p.city === city))
    .map((p) => {
      const s = p.scenarios.find((x) => x.id === picked[p.id]) ?? p.scenarios[0];
      const r = s && Object.keys(validate(s.inputs)).length === 0 ? simulate(s.inputs, duration) : null;
      return { p, s, r, rk: risks(p, s, duration) };
    });

  const cols: Col[] = [
    { key: 'city', label: 'Commune', get: (p) => p.city },
    { key: 'price', label: 'Prix', get: (p) => p.price, fmt: fmtEur, num: true },
    { key: 'surface', label: 'Surface', get: (p) => p.surface, fmt: (v) => `${v} m²`, num: true },
    { key: 'works', label: 'Travaux', get: (p) => (p.scenarios.find((x) => x.id === picked[p.id]) ?? p.scenarios[0])?.inputs.works ?? null, fmt: fmtEur, num: true },
    { key: 'rooms', label: 'Chambres louables', get: (p) => (p.scenarios.find((x) => x.id === picked[p.id]) ?? p.scenarios[0])?.inputs.rooms ?? null, num: true },
    { key: 'rent', label: 'Loyers / mois', get: (_p, r) => r?.collectedMonthly ?? null, fmt: fmtEur, num: true },
    { key: 'gross', label: 'Rendement brut', get: (_p, r) => r?.grossYield ?? null, fmt: fmtPct, num: true },
    { key: 'net', label: 'Rendement net', get: (_p, r) => r?.netYield ?? null, fmt: fmtPct, num: true },
    { key: 'cf', label: 'Cash-flow / mois', get: (_p, r) => r?.cashflowMonthly ?? null, fmt: fmtEur, num: true },
    { key: 'total', label: 'Investissement total', get: (_p, r) => r?.totalCost ?? null, fmt: fmtEur, num: true },
  ];

  const col = cols.find((c) => c.key === sort.key)!;
  const sorted = [...rows].sort((a, b) => {
    const va = col.get(a.p, a.r);
    const vb = col.get(b.p, b.r);
    if (va == null) return 1;
    if (vb == null) return -1;
    return (typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb), 'fr')) * sort.dir;
  });

  return (
    <>
      <div className="p-stack">
        <h1>Comparer mes biens</h1>
        <p className="muted">Chaque bien est évalué avec le scénario choisi, sur la même durée de crédit. Clique sur un titre de colonne pour trier.</p>
      </div>
      {nav}
      {props.length < 2 ? (
        <div className="p-card p-empty">
          <Icon name="compare" size={36} />
          <p className="muted">Il faut au moins deux biens pour comparer. Tu en as {props.length}.</p>
          <Link to="/immobilier/nouveau" className="p-btn">
            Ajouter un bien
          </Link>
        </div>
      ) : (
        <>
          <div className="immo-filters">
            <div className="p-seg" role="radiogroup" aria-label="Durée du crédit">
              {[20, 25].map((d) => (
                <button key={d} type="button" role="radio" aria-checked={duration === d} className={duration === d ? 'on' : ''} onClick={() => setDuration(d)}>
                  {d} ans
                </button>
              ))}
            </div>
            <select value={city} onChange={(e) => setCity(e.target.value)} aria-label="Commune">
              <option value="">Toutes les communes</option>
              {cities.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <label className="p-check">
              <input type="checkbox" checked={onlyFav} onChange={(e) => setOnlyFav(e.target.checked)} /> Favoris seulement
            </label>
          </div>
          <section className="p-card">
            <div className="p-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Bien et scénario</th>
                    {cols.map((c) => (
                      <th key={c.key} aria-sort={sort.key === c.key ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
                        <button type="button" onClick={() => setSort((s) => ({ key: c.key, dir: s.key === c.key ? ((-s.dir) as 1 | -1) : -1 }))}>
                          {c.label}
                          {sort.key === c.key ? (sort.dir === 1 ? ' ↑' : ' ↓') : ''}
                        </button>
                      </th>
                    ))}
                    <th>Vigilance</th>
                  </tr>
                </thead>
                <tbody>
                  {sorted.map(({ p, s, r, rk }) => (
                    <tr key={p.id}>
                      <td className="wrap" style={{ minWidth: 200 }}>
                        <Link to={`/immobilier/bien/${p.id}`}>
                          <strong>{p.title}</strong>
                        </Link>
                        {p.scenarios.length > 1 && (
                          <select value={s?.id} onChange={(e) => setPicked((x) => ({ ...x, [p.id]: e.target.value }))} aria-label={`Scénario pour ${p.title}`} style={{ height: 30, marginTop: 4, fontSize: '0.82rem' }}>
                            {p.scenarios.map((x) => (
                              <option key={x.id} value={x.id}>
                                {x.name}
                              </option>
                            ))}
                          </select>
                        )}
                      </td>
                      {cols.map((c) => {
                        const v = c.get(p, r);
                        const neg = c.key === 'cf' && typeof v === 'number' && v < 0;
                        return (
                          <td key={c.key} className={`${c.num ? 'num' : ''} ${neg ? 'neg' : c.key === 'cf' && v != null ? 'pos' : ''}`}>
                            {v == null ? <span className="faint">inconnu</span> : typeof v === 'number' && c.fmt ? c.fmt(v) : v}
                          </td>
                        );
                      })}
                      <td>
                        {rk.some((x) => x.level === 'ko') ? <span className="p-tag ko">{rk.length}</span> : rk.length ? <span className="p-tag warn">{rk.length}</span> : <span className="p-tag ok">0</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          {sorted.some((x) => x.r) && (
            <section className="p-card">
              <div className="p-card-head">
                <h2>Cash-flow mensuel avant impôt, crédit sur {duration} ans</h2>
              </div>
              <BarChart
                title="Cash-flow mensuel par bien"
                categories={sorted.filter((x) => x.r).map((x) => (x.p.title.length > 18 ? x.p.title.slice(0, 17) + '…' : x.p.title))}
                series={[{ name: 'Cash-flow', color: 'var(--cx)', values: sorted.filter((x) => x.r).map((x) => x.r!.cashflowMonthly) }]}
              />
            </section>
          )}
        </>
      )}
    </>
  );
}
