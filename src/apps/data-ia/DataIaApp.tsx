import { useEffect, useRef } from 'react';
import { Link, NavLink, Route, Routes, useParams } from 'react-router-dom';
import { Icon } from '../../components/Icons';
import { BOOKS, bookById, READING_ORDER } from './books';
import { LESSONS, lessonById, lessonsOf, sqlCount } from './content';
import { dueReviews, markRead, statusOf, useDataIa, type DataIaState, type LessonStatus } from './progress';
import { EXAM_SIZE, ExamPage, GLOSSARY, GlossaryPage, ReviewPage } from './pages';
import { LEVEL_LABEL, TRACKS, type Lesson, type TrackId } from './types';
import { Blocks, PyBox, Quiz, SqlBox } from './ui';
import { AzurePage } from './AzurePage';
import { AZURE_RESOURCES } from './azureData';
import './data.css';

const STATUS: Record<LessonStatus, { label: string; cls: string }> = {
  nouveau: { label: 'À découvrir', cls: '' },
  lu: { label: 'Lue, quiz à faire', cls: 'accent' },
  reussi: { label: 'Réussie', cls: 'ok' },
  'a-revoir': { label: 'À revoir', cls: 'warn' },
};

const fmtDate = (d: string) => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

/** Prochaine leçon conseillée : d'abord celles à revoir, puis la première non réussie dans l'ordre du parcours. */
export function nextLesson(s: DataIaState, track?: TrackId): Lesson | undefined {
  const pool = track ? lessonsOf(track) : LESSONS;
  return pool.find((l) => statusOf(s.lessons[l.id]) === 'a-revoir') ?? pool.find((l) => statusOf(s.lessons[l.id]) !== 'reussi');
}

export function trackStats(s: DataIaState, t: TrackId) {
  const ls = lessonsOf(t);
  return { total: ls.length, done: ls.filter((l) => statusOf(s.lessons[l.id]) === 'reussi').length };
}

function Nav() {
  const due = dueReviews(useDataIa()).length;
  return (
    <nav className="p-tabs" aria-label="Data Engineering et IA">
      <NavLink to="/data-ia" end>
        <Icon name="apps" size={17} /> Accueil
      </NavLink>
      <NavLink to="/data-ia/parcours/de">
        <Icon name="pipeline" size={17} /> Data Engineering
      </NavLink>
      <NavLink to="/data-ia/parcours/ia">
        <Icon name="ia" size={17} /> IA
      </NavLink>
      <NavLink to="/data-ia/azure">
        <Icon name="cloud" size={17} /> Azure
      </NavLink>
      <NavLink to="/data-ia/revision">
        <Icon name="revision" size={17} /> Révision
        {due > 0 && <span className="di-badge">{due}</span>}
      </NavLink>
      <NavLink to="/data-ia/glossaire">
        <Icon name="vocabulaire" size={17} /> Glossaire
      </NavLink>
      <NavLink to="/data-ia/bibliotheque">
        <Icon name="book" size={17} /> Bibliothèque
      </NavLink>
    </nav>
  );
}

function Progress({ done, total }: { done: number; total: number }) {
  return (
    <div className="di-progress" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label={`${done} leçons réussies sur ${total}`}>
      <span style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
    </div>
  );
}

function LessonRow({ l, s }: { l: Lesson; s: DataIaState }) {
  const st = STATUS[statusOf(s.lessons[l.id])];
  return (
    <li>
      <Link to={`/data-ia/lecon/${l.id}`} className="di-row">
        <span className="di-num">{l.order}</span>
        <span className="di-row-main">
          <strong>{l.title}</strong>
          <span className="small muted">{l.summary}</span>
          <span className="di-meta">
            {LEVEL_LABEL[l.level]}, {l.minutes} min
            {l.sql?.length ? `, ${l.sql.length} SQL` : ''}
            {l.python?.length ? `, ${l.python.length} Python` : ''}
            {l.blocks.some((b) => b.type === 'lab') ? ', laboratoire' : ''}
          </span>
        </span>
        <span className={`p-tag ${st.cls}`}>{st.label}</span>
      </Link>
    </li>
  );
}

function Home() {
  const s = useDataIa();
  const next = nextLesson(s);
  const toReview = LESSONS.filter((l) => statusOf(s.lessons[l.id]) === 'a-revoir');
  const read = LESSONS.filter((l) => s.lessons[l.id]?.readAt).length;
  const solved = Object.keys(s.sql).length;
  const pySolved = Object.keys(s.py ?? {}).length;
  const pyTotal = LESSONS.reduce((n, l) => n + (l.python?.length ?? 0), 0);
  const labCount = LESSONS.reduce((n, l) => n + l.blocks.filter((b) => b.type === 'lab').length, 0);
  const due = dueReviews(s).length;
  return (
    <>
      <div className="p-stack">
        <h1>Data Engineering & Intelligence Artificielle</h1>
        <p className="muted di-lead">
          Deux parcours écrits à partir des ouvrages de référence du domaine, de Kleppmann à Chip Huyen. Chaque leçon renvoie aux chapitres à lire et
          se termine par un quiz ; beaucoup contiennent des laboratoires interactifs et des exercices SQL ou Python exécutés dans ton navigateur.
        </p>
      </div>
      <Nav />

      {next && (
        <Link to={`/data-ia/lecon/${next.id}`} className="di-next">
          <span className="small">{statusOf(s.lessons[next.id]) === 'a-revoir' ? 'À revoir' : read === 0 ? 'Pour commencer' : 'Prochaine leçon'}</span>
          <strong>{next.title}</strong>
          <span className="small">
            {TRACKS[next.track].name}, leçon {next.order}, {next.minutes} min
          </span>
        </Link>
      )}

      <div className="p-kpis">
        <div className="p-kpi">
          <span className="v">
            {read} / {LESSONS.length}
          </span>
          <span className="l">leçons lues</span>
        </div>
        <div className="p-kpi">
          <span className="v">{LESSONS.filter((l) => statusOf(s.lessons[l.id]) === 'reussi').length}</span>
          <span className="l">quiz réussis (80 % et plus)</span>
        </div>
        <div className="p-kpi">
          <span className="v">
            {solved} / {sqlCount()}
          </span>
          <span className="l">exercices SQL réussis</span>
        </div>
        <div className="p-kpi">
          <span className="v">
            {pySolved} / {pyTotal}
          </span>
          <span className="l">exercices Python réussis</span>
        </div>
      </div>

      <div className="di-tools">
        <Link to="/data-ia/revision" className={`p-card di-tool ${due ? 'hot' : ''}`}>
          <Icon name="revision" size={22} />
          <strong>Révision</strong>
          <span className="small muted">{due ? `${due} question${due > 1 ? 's' : ''} à revoir aujourd’hui` : 'Rien à revoir aujourd’hui'}</span>
        </Link>
        <Link to="/data-ia/examen/de" className="p-card di-tool">
          <Icon name="check" size={22} />
          <strong>Examens de synthèse</strong>
          <span className="small muted">
            {EXAM_SIZE} questions par parcours{s.exams?.de || s.exams?.ia ? `, meilleurs scores : ${s.exams?.de ? `${s.exams.de.best}/${s.exams.de.total}` : '—'} et ${s.exams?.ia ? `${s.exams.ia.best}/${s.exams.ia.total}` : '—'}` : ''}
          </span>
        </Link>
        <Link to="/data-ia/glossaire" className="p-card di-tool">
          <Icon name="vocabulaire" size={22} />
          <strong>Glossaire</strong>
          <span className="small muted">{GLOSSARY.length} termes français et anglais</span>
        </Link>
        <Link to="/data-ia/azure" className="p-card di-tool">
          <Icon name="cloud" size={22} />
          <strong>Azure expliqué</strong>
          <span className="small muted">{AZURE_RESOURCES.length} ressources, leur rôle et 4 schémas d’architecture</span>
        </Link>
        <div className="p-card di-tool">
          <Icon name="calc" size={22} />
          <strong>{labCount} laboratoires</strong>
          <span className="small muted">Des simulations à manipuler dans les leçons : Kafka, watermarks, seuil, gradient, BM25…</span>
        </div>
      </div>

      <div className="di-tracks">
        {(['de', 'ia'] as TrackId[]).map((t) => {
          const st = trackStats(s, t);
          return (
            <Link key={t} to={`/data-ia/parcours/${t}`} className={`p-card di-track t-${t}`}>
              <h2>{TRACKS[t].name}</h2>
              <p className="muted small">{TRACKS[t].description}</p>
              <Progress done={st.done} total={st.total} />
              <p className="small">
                <strong>{st.done}</strong> leçon{st.done > 1 ? 's' : ''} réussie{st.done > 1 ? 's' : ''} sur {st.total}
              </p>
              <p className="small muted">Références : {READING_ORDER[t].slice(0, 3).map((id) => bookById(id)!.title.replace(/ \(.*\)$/, '')).join(', ')}…</p>
            </Link>
          );
        })}
      </div>

      {toReview.length > 0 && (
        <section className="p-card">
          <div className="p-card-head">
            <h2>À revoir</h2>
            <span className="muted small">Quiz sous 80 %</span>
          </div>
          <ul className="di-list">
            {toReview.map((l) => (
              <LessonRow key={l.id} l={l} s={s} />
            ))}
          </ul>
        </section>
      )}

      <p className="faint small">Nouvelles leçons ajoutées automatiquement tous les 3 jours, avec leurs sources et leur date de mise à jour.</p>
    </>
  );
}

function TrackPage() {
  const { track } = useParams();
  const s = useDataIa();
  const t = (track === 'ia' ? 'ia' : 'de') as TrackId;
  const st = trackStats(s, t);
  return (
    <>
      <div className="p-stack">
        <h1>Parcours {TRACKS[t].name}</h1>
        <p className="muted di-lead">{TRACKS[t].description}</p>
      </div>
      <Nav />
      <div className="p-card">
        <Progress done={st.done} total={st.total} />
        <p className="small" style={{ marginTop: '0.5rem' }}>
          {st.done} leçon{st.done > 1 ? 's' : ''} réussie{st.done > 1 ? 's' : ''} sur {st.total}. Les leçons se suivent, mais tu peux les ouvrir dans l’ordre que tu veux.
        </p>
        <div className="p-row" style={{ marginTop: '0.7rem' }}>
          <Link to={`/data-ia/examen/${t}`} className="p-btn sm">
            Passer l’examen de synthèse
          </Link>
          {s.exams?.[t] && (
            <span className="small muted">
              Meilleur score : {s.exams[t].best} / {s.exams[t].total}
            </span>
          )}
        </div>
      </div>
      <ul className="di-list">
        {lessonsOf(t).map((l) => (
          <LessonRow key={l.id} l={l} s={s} />
        ))}
      </ul>
    </>
  );
}

function LessonPage() {
  const { id } = useParams();
  const l = id ? lessonById(id) : undefined;
  const end = useRef<HTMLDivElement>(null);
  const s = useDataIa();

  useEffect(() => {
    if (!l || !end.current || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && markRead(l.id), { threshold: 0.1 });
    io.observe(end.current);
    return () => io.disconnect();
  }, [l]);

  if (!l)
    return (
      <div className="p-card p-empty">
        <p>Cette leçon n’existe pas.</p>
        <Link to="/data-ia" className="p-btn ghost">
          Retour
        </Link>
      </div>
    );

  const list = lessonsOf(l.track);
  const i = list.findIndex((x) => x.id === l.id);
  const prev = list[i - 1];
  const next = list[i + 1];
  const st = STATUS[statusOf(s.lessons[l.id])];

  return (
    <article className="di-lesson">
      <div className="p-stack">
        <Link to={`/data-ia/parcours/${l.track}`} className="p-btn quiet sm" style={{ alignSelf: 'flex-start' }}>
          <Icon name="back" size={16} /> {TRACKS[l.track].name}
        </Link>
        <p className="di-meta">
          Leçon {l.order} sur {list.length}, {LEVEL_LABEL[l.level].toLowerCase()}, {l.minutes} min
        </p>
        <h1>{l.title}</h1>
        <p className="di-lead">{l.summary}</p>
        <div className="p-row">
          <span className={`p-tag ${st.cls}`}>{st.label}</span>
          <span className="faint small">Mise à jour le {fmtDate(l.updatedAt)}</span>
        </div>
      </div>

      <aside className="di-sources">
        <h3>Pour aller plus loin dans les livres</h3>
        <ul>
          {l.books.map((r) => {
            const b = bookById(r.book)!;
            return (
              <li key={r.book}>
                <strong>{b.title}</strong> ({b.authors}, {b.year}) : {r.where}.
              </li>
            );
          })}
        </ul>
      </aside>

      <div className="di-prose">
        <Blocks blocks={l.blocks} />
      </div>

      {l.sql && l.sql.length > 0 && (
        <section className="p-stack" style={{ gap: '0.8rem' }}>
          <h2>Exercices SQL</h2>
          <p className="small muted">
            La base est créée dans ton navigateur à chaque essai (SQLite). Rien n’est envoyé sur Internet. Raccourci : Ctrl + Entrée pour vérifier.
          </p>
          {l.sql.map((x, n) => (
            <SqlBox key={x.id} ex={x} n={n + 1} />
          ))}
        </section>
      )}

      {l.python && l.python.length > 0 && (
        <section className="p-stack" style={{ gap: '0.8rem' }}>
          <h2>Exercices Python</h2>
          <p className="small muted">
            Python tourne dans ton navigateur (Pyodide), sans serveur. Le premier lancement télécharge environ 12 Mo. Tab insère quatre espaces ; Ctrl + Entrée vérifie.
          </p>
          {l.python.map((x, n) => (
            <PyBox key={x.id} ex={x} n={n + 1} />
          ))}
        </section>
      )}

      <div ref={end} />
      <Quiz lessonId={l.id} questions={l.quiz} />

      <nav className="di-pager" aria-label="Leçons voisines">
        {prev ? (
          <Link to={`/data-ia/lecon/${prev.id}`} className="p-card flat">
            <span className="small muted">Leçon précédente</span>
            <strong>{prev.title}</strong>
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link to={`/data-ia/lecon/${next.id}`} className="p-card flat di-pager-next">
            <span className="small muted">Leçon suivante</span>
            <strong>{next.title}</strong>
          </Link>
        ) : (
          <span />
        )}
      </nav>
    </article>
  );
}

function Library() {
  return (
    <>
      <div className="p-stack">
        <h1>Bibliothèque</h1>
        <p className="muted di-lead">
          Les ouvrages sur lesquels s’appuient les leçons, dans l’ordre de lecture conseillé. Les leçons sont rédigées avec mes propres mots et
          renvoient aux passages à lire : elles ne remplacent pas les livres.
        </p>
      </div>
      <Nav />
      {(['de', 'ia'] as TrackId[]).map((t) => (
        <section key={t} className="p-stack" style={{ gap: '0.8rem' }}>
          <h2>{TRACKS[t].name}</h2>
          <ol className="di-books">
            {READING_ORDER[t].map((id) => {
              const b = bookById(id)!;
              const used = LESSONS.filter((l) => l.books.some((r) => r.book === id));
              return (
                <li key={id} className="p-card">
                  <div className="p-card-head" style={{ marginBottom: '0.4rem' }}>
                    <h3>{b.title}</h3>
                    <div className="p-row" style={{ gap: '0.35rem' }}>
                      {b.free && <span className="p-tag ok">Gratuit en ligne</span>}
                      {b.kind === 'doc' && <span className="p-tag">Documentation officielle</span>}
                      <span className="p-tag">{LEVEL_LABEL[b.level]}</span>
                    </div>
                  </div>
                  <p className="small muted">
                    {b.authors}, {b.publisher}, {b.year}
                  </p>
                  <p>{b.why}</p>
                  <p className="small">
                    <strong>Par où commencer : </strong>
                    {b.readFirst}
                  </p>
                  {used.length > 0 && (
                    <p className="small">
                      <strong>Leçons liées : </strong>
                      {used.map((l, n) => (
                        <span key={l.id}>
                          {n > 0 && ', '}
                          <Link to={`/data-ia/lecon/${l.id}`}>{l.title}</Link>
                        </span>
                      ))}
                    </p>
                  )}
                  {b.url && (
                    <a className="p-btn ghost sm" href={b.url} target="_blank" rel="noopener noreferrer" style={{ alignSelf: 'flex-start', marginTop: '0.3rem' }}>
                      <Icon name="link" size={15} /> Page officielle
                    </a>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      ))}
      <p className="faint small">Éditions vérifiées le 9 décembre 2026. {BOOKS.length} références.</p>
    </>
  );
}

export function DataIaApp() {
  return (
    <Routes>
      <Route index element={<Home />} />
      <Route path="parcours/:track" element={<TrackPage />} />
      <Route path="lecon/:id" element={<LessonPage />} />
      <Route path="bibliotheque" element={<Library />} />
      <Route path="revision" element={<ReviewPage nav={<Nav />} />} />
      <Route path="examen/:track" element={<ExamPage nav={<Nav />} />} />
      <Route path="glossaire" element={<GlossaryPage nav={<Nav />} />} />
      <Route path="azure" element={<AzurePage nav={<Nav />} />} />
      <Route path="*" element={<Home />} />
    </Routes>
  );
}

