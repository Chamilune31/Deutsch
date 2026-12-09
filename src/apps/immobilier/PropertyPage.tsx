import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Icon } from '../../components/Icons';
import { fmtEur } from './calc';
import { Simulator } from './Simulator';
import { addScenario, deleteProperty, deleteScenario, findDuplicates, RENOVATION_LABEL, TYPE_LABEL, updateProperty, updateScenario, useImmo } from './store';
import { risks } from './risk';
import { Dpe } from './ImmoApp';

const unknown = <span className="faint">inconnu</span>;
const date = (d: string | null) => (d ? new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : null);

export function PropertyPage() {
  const { id } = useParams();
  const state = useImmo();
  const p = state.properties.find((x) => x.id === id && !x.deleted);
  const [sid, setSid] = useState<string | null>(null);
  const [renaming, setRenaming] = useState(false);
  const navigate = useNavigate();

  if (!p)
    return (
      <div className="p-card p-empty">
        <p>Ce bien n’existe pas ou a été supprimé.</p>
        <Link className="p-btn ghost" to="/immobilier">
          Retour aux biens
        </Link>
      </div>
    );

  const s = p.scenarios.find((x) => x.id === sid) ?? p.scenarios[0];
  const rk = risks(p, s);
  const dups = findDuplicates(p, state.properties);
  const facts: [string, React.ReactNode][] = [
    ['Prix demandé', p.price == null ? unknown : fmtEur(p.price)],
    ['Surface', p.surface == null ? unknown : `${p.surface} m²`],
    ['Prix au m²', p.price != null && p.surface ? fmtEur(p.price / p.surface) : unknown],
    ['Pièces', p.rooms ?? unknown],
    ['Chambres existantes', p.bedrooms ?? unknown],
    ['Appartements', p.apartments ?? unknown],
    ['DPE', p.dpe ? <Dpe v={p.dpe} /> : unknown],
    ['Travaux estimés', p.renovation ? RENOVATION_LABEL[p.renovation] : unknown],
    ['Publication', date(p.publishedAt) ?? unknown],
    ['Dernière vérification', date(p.verifiedAt) ?? unknown],
    ['Source', p.source ?? unknown],
  ];

  return (
    <>
      <div className="p-stack">
        <Link to="/immobilier" className="p-btn quiet sm" style={{ alignSelf: 'flex-start' }}>
          <Icon name="back" size={16} /> Mes biens
        </Link>
        <div className="p-row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div className="p-stack" style={{ gap: '0.3rem' }}>
            <h1>{p.title}</h1>
            <p className="muted">
              {p.city}
              {p.postalCode ? ` (${p.postalCode})` : ''}, {TYPE_LABEL[p.type].toLowerCase()}
            </p>
          </div>
          <div className="p-row">
            <button type="button" className={`p-iconbtn immo-star ${p.favorite ? 'on' : ''}`} aria-pressed={p.favorite} aria-label="Favori" onClick={() => updateProperty(p.id, { favorite: !p.favorite })}>
              <Icon name="star" size={17} />
            </button>
            {p.url && (
              <a className="p-btn ghost sm" href={p.url} target="_blank" rel="noopener noreferrer">
                <Icon name="link" size={16} /> Annonce
              </a>
            )}
            <Link className="p-btn ghost sm" to={`/immobilier/bien/${p.id}/modifier`}>
              Modifier
            </Link>
          </div>
        </div>
      </div>

      <div className="p-grid immo-top">
        <section className="p-card">
          <div className="p-card-head">
            <h2>Fiche du bien</h2>
          </div>
          <dl className="immo-facts-list">
            {facts.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          {p.description && (
            <details className="p-more" style={{ marginTop: '0.8rem' }}>
              <summary>Description de l’annonce</summary>
              <p className="small" style={{ whiteSpace: 'pre-wrap' }}>
                {p.description}
              </p>
            </details>
          )}
          {p.notes && (
            <p className="small" style={{ marginTop: '0.8rem', whiteSpace: 'pre-wrap' }}>
              <strong>Mes notes : </strong>
              {p.notes}
            </p>
          )}
        </section>
        <section className="p-card">
          <div className="p-card-head">
            <h2>Points de vigilance</h2>
            <span className="muted small">Scénario « {s?.name} », 20 ans</span>
          </div>
          {rk.length === 0 ? (
            <p className="muted">Aucun signal particulier avec les informations saisies.</p>
          ) : (
            <ul className="immo-risks">
              {rk.map((r) => (
                <li key={r.text} className={r.level}>
                  <Icon name="alert" size={16} />
                  {r.text}
                </li>
              ))}
            </ul>
          )}
          {dups.length > 0 && (
            <p className="small" style={{ marginTop: '0.7rem' }}>
              Doublon probable avec{' '}
              {dups.map((d) => (
                <Link key={d.id} to={`/immobilier/bien/${d.id}`}>
                  {d.title}
                </Link>
              ))}
              .
            </p>
          )}
        </section>
      </div>

      <section className="p-stack" style={{ gap: '0.8rem' }}>
        <div className="p-row" style={{ justifyContent: 'space-between' }}>
          <h2>Scénarios d’investissement</h2>
          <div className="p-row">
            <button type="button" className="p-btn ghost sm" onClick={() => setSid(addScenario(p.id, s)?.id ?? null)}>
              <Icon name="copy" size={16} /> Dupliquer
            </button>
            <button type="button" className="p-btn ghost sm" onClick={() => setSid(addScenario(p.id)?.id ?? null)}>
              <Icon name="plus" size={16} /> Nouveau
            </button>
          </div>
        </div>
        <div className="p-tabs" role="tablist">
          {p.scenarios.map((x) => (
            <button key={x.id} type="button" role="tab" aria-selected={x.id === s?.id} className={x.id === s?.id ? 'active' : ''} onClick={() => setSid(x.id)}>
              {x.name}
            </button>
          ))}
        </div>
        {s && (
          <div className="p-row">
            {renaming ? (
              <input
                type="text"
                autoFocus
                defaultValue={s.name}
                aria-label="Nom du scénario"
                style={{ maxWidth: 280 }}
                onBlur={(e) => {
                  updateScenario(p.id, s.id, { name: e.target.value.trim() || s.name });
                  setRenaming(false);
                }}
                onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
              />
            ) : (
              <button type="button" className="p-btn quiet sm" onClick={() => setRenaming(true)}>
                Renommer
              </button>
            )}
            {p.scenarios.length > 1 && (
              <button
                type="button"
                className="p-btn quiet sm"
                onClick={() => {
                  if (confirm(`Supprimer le scénario « ${s.name} » ?`)) {
                    deleteScenario(p.id, s.id);
                    setSid(null);
                  }
                }}
              >
                Supprimer ce scénario
              </button>
            )}
            <span className="faint small">Enregistré automatiquement</span>
          </div>
        )}
        {s && <Simulator key={s.id} inputs={s.inputs} existingBedrooms={p.bedrooms} onChange={(inputs) => updateScenario(p.id, s.id, { inputs })} />}
      </section>

      <div className="p-row">
        <button
          type="button"
          className="p-btn danger sm"
          onClick={() => {
            if (confirm(`Supprimer le bien « ${p.title} » et ses scénarios ?`)) {
              deleteProperty(p.id);
              navigate('/immobilier');
            }
          }}
        >
          <Icon name="trash" size={16} /> Supprimer ce bien
        </button>
      </div>
    </>
  );
}
