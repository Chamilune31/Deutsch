import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Icon } from '../../components/Icons';
import {
  addProperty,
  findDuplicates,
  PRIORITY_CITIES,
  RENOVATION_LABEL,
  TYPE_LABEL,
  updateProperty,
  useImmo,
  type Dpe,
  type Property,
  type PropertyType,
  type Renovation,
} from './store';

type Draft = Omit<Property, 'id' | 'createdAt' | 'updatedAt' | 'scenarios' | 'favorite'>;

const EMPTY: Draft = {
  title: '',
  type: 'immeuble-rapport',
  city: '',
  postalCode: null,
  price: null,
  surface: null,
  rooms: null,
  bedrooms: null,
  apartments: null,
  description: '',
  dpe: null,
  renovation: null,
  publishedAt: null,
  source: null,
  url: null,
  verifiedAt: new Date().toISOString().slice(0, 10),
  notes: '',
};

/** Devine le site d'origine à partir de l'adresse de l'annonce (rien n'est téléchargé). */
function sourceFromUrl(u: string): string | null {
  try {
    const host = new URL(u).host.replace(/^www\./, '');
    return host || null;
  } catch {
    return null;
  }
}

const num = (s: string): number | null => {
  const t = s.replace(/\s| /g, '').replace(',', '.');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

function NumOrUnknown({ label, value, unit, onChange }: { label: string; value: number | null; unit: string; onChange: (v: number | null) => void }) {
  const [draft, setDraft] = useState(value == null ? '' : String(value));
  return (
    <label className="p-field">
      <span>{label}</span>
      <div className="p-input-unit">
        <input
          type="text"
          inputMode="decimal"
          placeholder="inconnu"
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            onChange(num(e.target.value));
          }}
        />
        <b>{unit}</b>
      </div>
    </label>
  );
}

export function PropertyForm() {
  const { id } = useParams();
  const state = useImmo();
  const existing = id ? state.properties.find((p) => p.id === id && !p.deleted) : undefined;
  const [d, setD] = useState<Draft>(() => (existing ? { ...EMPTY, ...existing } : EMPTY));
  const [err, setErr] = useState('');
  const navigate = useNavigate();
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));
  const dups = d.url || (d.city && d.price) ? findDuplicates({ id: existing?.id ?? '', url: d.url, city: d.city, price: d.price, surface: d.surface }, state.properties) : [];

  if (id && !existing)
    return (
      <div className="p-empty p-card">
        <p>Ce bien n’existe plus.</p>
        <Link className="p-btn ghost" to="/immobilier">
          Retour aux biens
        </Link>
      </div>
    );

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!d.title.trim()) return setErr('Donne un titre au bien (par exemple « Immeuble 4 lots, Thionville centre »).');
    if (!d.city.trim()) return setErr('Indique la commune.');
    const clean: Draft = { ...d, title: d.title.trim(), city: d.city.trim(), url: d.url?.trim() || null, source: d.source?.trim() || (d.url ? sourceFromUrl(d.url) : null) };
    if (existing) {
      updateProperty(existing.id, clean);
      navigate(`/immobilier/bien/${existing.id}`);
    } else {
      const p = addProperty(clean);
      navigate(`/immobilier/bien/${p.id}`);
    }
  }

  return (
    <form className="p-stack" style={{ gap: '1.2rem' }} onSubmit={submit}>
      <div className="p-stack">
        <Link to={existing ? `/immobilier/bien/${existing.id}` : '/immobilier'} className="p-btn quiet sm" style={{ alignSelf: 'flex-start' }}>
          <Icon name="back" size={16} /> Retour
        </Link>
        <h1>{existing ? 'Modifier le bien' : 'Ajouter un bien'}</h1>
        <p className="muted">
          Colle l’adresse de l’annonce puis recopie ce qu’elle indique. Laisse vide ce que l’annonce ne précise pas : la valeur sera affichée comme
          « inconnue », jamais devinée.
        </p>
      </div>

      <div className="p-card p-form">
        <fieldset className="p-fieldset">
          <legend>Annonce</legend>
          <label className="p-field wide">
            <span>Adresse de l’annonce</span>
            <input
              type="url"
              placeholder="https://…"
              value={d.url ?? ''}
              onChange={(e) => {
                set('url', e.target.value || null);
                if (!d.source) set('source', sourceFromUrl(e.target.value));
              }}
            />
          </label>
          <label className="p-field wide">
            <span>Titre</span>
            <input type="text" value={d.title} onChange={(e) => set('title', e.target.value)} placeholder="Immeuble de rapport 5 lots" required />
          </label>
          <label className="p-field">
            <span>Type de bien</span>
            <select value={d.type} onChange={(e) => set('type', e.target.value as PropertyType)}>
              {Object.entries(TYPE_LABEL).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
          </label>
          <label className="p-field">
            <span>Site d’origine</span>
            <input type="text" value={d.source ?? ''} onChange={(e) => set('source', e.target.value || null)} placeholder="inconnu" />
          </label>
          <label className="p-field">
            <span>Date de publication</span>
            <input type="date" value={d.publishedAt ?? ''} onChange={(e) => set('publishedAt', e.target.value || null)} />
          </label>
          <label className="p-field">
            <span>Dernière vérification</span>
            <input type="date" value={d.verifiedAt ?? ''} onChange={(e) => set('verifiedAt', e.target.value || null)} />
          </label>
        </fieldset>

        <fieldset className="p-fieldset">
          <legend>Localisation et prix</legend>
          <label className="p-field">
            <span>Commune</span>
            <input type="text" list="immo-cities" value={d.city} onChange={(e) => set('city', e.target.value)} required />
            <datalist id="immo-cities">
              {PRIORITY_CITIES.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </label>
          <label className="p-field">
            <span>Code postal</span>
            <input type="text" inputMode="numeric" value={d.postalCode ?? ''} onChange={(e) => set('postalCode', e.target.value || null)} placeholder="inconnu" />
          </label>
          <NumOrUnknown label="Prix demandé" unit="€" value={d.price} onChange={(v) => set('price', v)} />
          <NumOrUnknown label="Surface" unit="m²" value={d.surface} onChange={(v) => set('surface', v)} />
        </fieldset>

        <fieldset className="p-fieldset">
          <legend>Composition et état</legend>
          <NumOrUnknown label="Pièces" unit="p." value={d.rooms} onChange={(v) => set('rooms', v)} />
          <NumOrUnknown label="Chambres existantes" unit="ch." value={d.bedrooms} onChange={(v) => set('bedrooms', v)} />
          <NumOrUnknown label="Appartements" unit="lots" value={d.apartments} onChange={(v) => set('apartments', v)} />
          <label className="p-field">
            <span>DPE</span>
            <select value={d.dpe ?? ''} onChange={(e) => set('dpe', (e.target.value || null) as Dpe | null)}>
              <option value="">inconnu</option>
              {'ABCDEFG'.split('').map((x) => (
                <option key={x} value={x}>
                  {x}
                </option>
              ))}
            </select>
          </label>
          <label className="p-field">
            <span>Travaux estimés</span>
            <select value={d.renovation ?? ''} onChange={(e) => set('renovation', (e.target.value || null) as Renovation | null)}>
              <option value="">inconnu</option>
              {Object.entries(RENOVATION_LABEL).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
          </label>
          <label className="p-field wide">
            <span>Description (copiée de l’annonce)</span>
            <textarea value={d.description} onChange={(e) => set('description', e.target.value)} />
          </label>
          <label className="p-field wide">
            <span>Mes notes</span>
            <textarea value={d.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Visite, questions à poser à l’agence, points à vérifier…" />
          </label>
        </fieldset>
      </div>

      {dups.length > 0 && (
        <div className="p-note warn">
          <Icon name="alert" />
          <div>
            Doublon probable : {dups.map((p, i) => (
              <span key={p.id}>
                {i > 0 && ', '}
                <Link to={`/immobilier/bien/${p.id}`}>{p.title}</Link>
              </span>
            ))}
            . Même annonce, ou même commune avec un prix et une surface presque identiques.
          </div>
        </div>
      )}
      {err && <p className="p-err">{err}</p>}
      <div className="p-row">
        <button type="submit" className="p-btn">
          {existing ? 'Enregistrer' : 'Ajouter le bien'}
        </button>
        <Link to={existing ? `/immobilier/bien/${existing.id}` : '/immobilier'} className="p-btn ghost">
          Annuler
        </Link>
      </div>
    </form>
  );
}
