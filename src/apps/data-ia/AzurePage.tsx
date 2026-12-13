import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Icon } from '../../components/Icons';
import { AZURE_CATEGORIES, AZURE_CHECKED, AZURE_RESOURCES, RES_BY_ID, type AzureResource } from './azureData';
import { AzureSchema, SCHEMA_STEPS } from './azureSchemas';
import { SCHEMAS } from './schemaIds';
import { lessonById } from './content';
import { Inline } from './ui';

const CAT_NAME = new Map(AZURE_CATEGORIES.map((c) => [c.id, c]));

/** « Quel service pour quel besoin ? » */
const BESOINS: [string, string[]][] = [
  ['Stocker des fichiers bruts, construire un lac de données', ['adls', 'storage-account']],
  ['Copier des données chaque nuit et enchaîner les traitements', ['data-factory']],
  ['Recevoir des événements en continu (clics, capteurs)', ['event-hubs', 'stream-analytics']],
  ['Transformer de gros volumes avec Spark', ['databricks', 'fabric']],
  ['La base de données d’une application', ['azure-sql', 'postgresql', 'cosmos']],
  ['Des tableaux de bord pour les équipes métier', ['power-bi']],
  ['Appeler un grand modèle de langage (GPT…) ou créer un agent', ['foundry']],
  ['Chercher dans des documents pour un assistant (RAG)', ['ai-search']],
  ['Entraîner et déployer son propre modèle de machine learning', ['azure-ml']],
  ['Extraire les champs de factures, transcrire la voix', ['foundry-tools']],
  ['Une petite API ou du code qui réagit à un événement', ['functions', 'container-apps']],
  ['Garder un mot de passe ou une clé d’API', ['key-vault']],
  ['Donner un accès à un service sans mot de passe', ['identite-managee', 'rbac']],
  ['Couper les données d’Internet', ['private-endpoint', 'vnet']],
  ['Savoir combien on dépense et être prévenue', ['cost']],
];

function ResChip({ id, onPick }: { id: string; onPick: (id: string) => void }) {
  const r = RES_BY_ID.get(id);
  if (!r) return null;
  return (
    <button type="button" className={`az-chip c-${r.categorie}`} onClick={() => onPick(id)}>
      {r.nom}
    </button>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="az-fact">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

export function ResourceDetail({ r, onPick }: { r: AzureResource; onPick: (id: string) => void }) {
  return (
    <div className="az-detail">
      <p>
        <Inline text={r.role} />
      </p>
      <dl>
        <Fact label="Exemple">
          <Inline text={r.exemple} />
        </Fact>
        {r.analogie && (
          <Fact label="Pour se le représenter">
            <Inline text={r.analogie} />
          </Fact>
        )}
        <Fact label="Quand l’utiliser">
          <ul>
            {r.quand.map((q) => (
              <li key={q}>
                <Inline text={q} />
              </li>
            ))}
          </ul>
        </Fact>
        {r.eviter && (
          <Fact label="Pas pour">
            <Inline text={r.eviter} />
          </Fact>
        )}
        <Fact label="Ce qu’on paie">
          <Inline text={r.facturation} />
        </Fact>
      </dl>
      {r.astuce && (
        <p className="az-tip">
          <Inline text={r.astuce} />
        </p>
      )}
      <div className="az-detail-foot">
        {r.liens.length > 0 && (
          <div className="az-links">
            <span className="small muted">Souvent utilisé avec :</span>
            {r.liens.map((l) => (
              <ResChip key={l} id={l} onPick={onPick} />
            ))}
          </div>
        )}
        <a className="p-btn ghost sm" href={r.doc} target="_blank" rel="noopener noreferrer">
          <Icon name="link" size={15} /> Documentation officielle
        </a>
      </div>
    </div>
  );
}

function ResourceCard({ r, open, onToggle, onPick }: { r: AzureResource; open: boolean; onToggle: () => void; onPick: (id: string) => void }) {
  return (
    <li id={`az-${r.id}`} className={`p-card az-card c-${r.categorie} ${open ? 'open' : ''}`}>
      <button type="button" className="az-card-head" aria-expanded={open} onClick={onToggle}>
        <span className="az-card-title">
          <strong>{r.nom}</strong>
          {(r.ancienNom || r.anglais) && <span className="small muted">{r.ancienNom ? `anciennement ${r.ancienNom}` : r.anglais}</span>}
        </span>
        <span className="az-card-sum">
          <Inline text={r.resume} />
        </span>
        <span className={`az-cat c-${r.categorie}`}>{CAT_NAME.get(r.categorie)?.court}</span>
      </button>
      {open && <ResourceDetail r={r} onPick={onPick} />}
    </li>
  );
}

export function AzurePage({ nav }: { nav: ReactNode }) {
  const [params, setParams] = useSearchParams();
  const [schema, setSchema] = useState('azure-organisation');
  const [picked, setPicked] = useState<string | undefined>();
  const [cat, setCat] = useState<string>('');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<Set<string>>(() => new Set());
  const pickedRef = useRef<HTMLDivElement>(null);

  const focusResource = (r: string) => {
    setCat('');
    setQ('');
    setOpen((s) => new Set(s).add(r));
    setTimeout(() => document.getElementById(`az-${r}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  };

  // Lien direct vers une fiche : #/data-ia/azure?r=key-vault
  useEffect(() => {
    const r = params.get('r');
    if (r && RES_BY_ID.has(r)) focusResource(r);
  }, [params]);

  const list = useMemo(() => {
    const n = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
    const nq = n(q.trim());
    return AZURE_RESOURCES.filter(
      (r) => (!cat || r.categorie === cat) && (!nq || n([r.nom, r.ancienNom, r.anglais, r.resume, r.role].join(' ')).includes(nq)),
    );
  }, [cat, q]);

  const pick = (id: string) => {
    setPicked(id);
    requestAnimationFrame(() => pickedRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
  };
  const openInCatalog = (id: string) => {
    focusResource(id);
    setParams({ r: id }, { replace: true });
  };
  const pr = picked ? RES_BY_ID.get(picked) : undefined;
  const steps = SCHEMA_STEPS[schema];
  const lesson = lessonById('de-cloud-azure');

  return (
    <>
      <div className="p-stack">
        <h1>Azure : les ressources expliquées</h1>
        <p className="muted di-lead">
          Ce que fait chaque service d’Azure, à quoi il sert dans un projet data ou IA, et comment ils s’assemblent. Clique sur une boîte des
          schémas pour ouvrir sa fiche.
        </p>
      </div>
      {nav}

      <section className="di-key az-intro">
        <h3>Trois idées pour s’y retrouver</h3>
        <ul>
          <li>
            Une <strong>ressource</strong> est un service que l’on crée (un stockage, une base, un modèle). Elle vit dans un{' '}
            <strong>groupe de ressources</strong>, lui-même dans un <strong>abonnement</strong> qui reçoit la facture.
          </li>
          <li>
            On choisit entre <strong>IaaS</strong> (une machine à administrer), <strong>PaaS</strong> (un service géré : Azure SQL, Data Factory) et{' '}
            <strong>SaaS</strong> (un produit fini : Fabric, Power BI). Plus c’est géré, moins il y a de travail… et de liberté.
          </li>
          <li>
            Deux questions de sécurité reviennent partout : <strong>qui</strong> a le droit (Entra ID, RBAC, identité managée) et <strong>d’où</strong>{' '}
            on se connecte (réseau privé).
          </li>
        </ul>
      </section>

      <section className="p-card az-schemas">
        <div className="p-card-head">
          <h2>Les schémas</h2>
          <div className="p-seg" role="tablist" aria-label="Schéma">
            {Object.entries(SCHEMAS).map(([id, title]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={schema === id}
                className={schema === id ? 'on' : ''}
                onClick={() => {
                  setSchema(id);
                  setPicked(undefined);
                }}
              >
                {title.replace(/ sur Azure$/, '')}
              </button>
            ))}
          </div>
        </div>
        <p className="di-lead">
          <Inline text={steps.intro} />
        </p>
        <AzureSchema id={schema} onPick={pick} active={picked} />
        <p className="faint small">Sur mobile, fais glisser le schéma de côté. Les boîtes au contour plein ouvrent une fiche.</p>
        <ol className="az-steps">
          {steps.etapes.map((e) => (
            <li key={e}>
              <Inline text={e} />
            </li>
          ))}
        </ol>
        <div ref={pickedRef}>
          {pr && (
            <div className={`az-picked c-${pr.categorie}`}>
              <div className="p-card-head">
                <h3>{pr.nom}</h3>
                <div className="p-row" style={{ gap: '0.4rem' }}>
                  <button type="button" className="p-btn ghost sm" onClick={() => openInCatalog(pr.id)}>
                    Voir dans le catalogue
                  </button>
                  <button type="button" className="p-btn quiet sm" onClick={() => setPicked(undefined)} aria-label="Fermer la fiche">
                    Fermer
                  </button>
                </div>
              </div>
              <p className="muted">
                <Inline text={pr.resume} />
              </p>
              <ResourceDetail r={pr} onPick={pick} />
            </div>
          )}
        </div>
      </section>

      <section className="p-card">
        <div className="p-card-head">
          <h2>Quel service pour quel besoin ?</h2>
        </div>
        <div className="di-table">
          <table>
            <thead>
              <tr>
                <th>Tu veux…</th>
                <th>Regarde</th>
              </tr>
            </thead>
            <tbody>
              {BESOINS.map(([b, ids]) => (
                <tr key={b}>
                  <td>{b}</td>
                  <td>
                    <div className="az-links">
                      {ids.map((id) => (
                        <ResChip key={id} id={id} onPick={openInCatalog} />
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="p-stack" style={{ gap: '0.8rem' }}>
        <div className="p-card-head">
          <h2>Le catalogue ({AZURE_RESOURCES.length} ressources)</h2>
          <input className="az-search" type="search" placeholder="Chercher : stockage, secret, GPT…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Chercher une ressource" />
        </div>
        <div className="az-filters" role="group" aria-label="Catégories">
          <button type="button" className={`az-filter ${cat === '' ? 'on' : ''}`} onClick={() => setCat('')}>
            Tout
          </button>
          {AZURE_CATEGORIES.map((c) => (
            <button key={c.id} type="button" className={`az-filter c-${c.id} ${cat === c.id ? 'on' : ''}`} onClick={() => setCat(c.id)} title={c.resume}>
              {c.nom}
            </button>
          ))}
        </div>
        {cat && <p className="small muted">{CAT_NAME.get(cat)?.resume}</p>}
        {list.length === 0 && <p className="muted">Aucune ressource ne correspond à « {q} ».</p>}
        <ul className="az-grid">
          {list.map((r) => (
            <ResourceCard
              key={r.id}
              r={r}
              open={open.has(r.id)}
              onToggle={() =>
                setOpen((s) => {
                  const n = new Set(s);
                  if (n.has(r.id)) n.delete(r.id);
                  else n.add(r.id);
                  return n;
                })
              }
              onPick={openInCatalog}
            />
          ))}
        </ul>
      </section>

      {lesson && (
        <Link to={`/data-ia/lecon/${lesson.id}`} className="di-next">
          <span className="small">Pour vérifier que tu as compris</span>
          <strong>{lesson.title}</strong>
          <span className="small">Leçon du parcours Data Engineering, avec son quiz</span>
        </Link>
      )}

      <p className="faint small">
        Noms et rôles vérifiés sur la documentation Microsoft le {new Date(AZURE_CHECKED).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}.
        Azure renomme souvent ses services : l’ancien nom est indiqué quand il a changé. Les prix exacts dépendent de la région et évoluent : vérifie-les sur la page de
        tarification officielle.
      </p>
    </>
  );
}
