import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import glossaire from '../../content/glossaire-data-ia.json';
import { Icon } from '../../components/Icons';
import { lessonById, lessonsOf } from './content';
import { dueReviews, INTERVALS, recordAnswers, recordExam, useDataIa } from './progress';
import { TRACKS, type Question, type TrackId } from './types';
import { Inline, QuizCore, type QuizItem } from './ui';

export interface Term {
  terme: string;
  def: string;
  lecon: string;
  en?: string;
}
export const GLOSSARY = glossaire as Term[];

/** Retrouve une question à partir de sa clé « idLeçon#index ». */
export function questionOf(key: string): { q: Question; lessonId: string } | null {
  const [id, i] = key.split('#');
  const q = lessonById(id)?.quiz[Number(i)];
  return q ? { q, lessonId: id } : null;
}

function shuffle<T>(xs: T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------------------------------------------------------------- Révision

export function ReviewPage({ nav }: { nav: React.ReactNode }) {
  const s = useDataIa();
  const [queue] = useState(() => dueReviews(s).filter((k) => questionOf(k)));
  const [pos, setPos] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const key = queue[pos];
  const item = key ? questionOf(key) : null;
  const order = useMemo(() => (item ? shuffle(item.q.options.map((_, i) => i)) : []), [key]);
  const total = Object.keys(s.review ?? {}).length;

  function answer(i: number) {
    if (picked !== null || !item) return;
    setPicked(i);
    const ok = i === item.q.answer;
    if (ok) setScore((n) => n + 1);
    recordAnswers([{ key, correct: ok }]);
  }

  return (
    <>
      <div className="p-stack">
        <h1>Révision</h1>
        <p className="muted di-lead">
          Les questions que tu as ratées reviennent après {INTERVALS.join(', ')} jours. Une bonne réponse espace la prochaine révision ; une erreur la ramène au lendemain.
          Après cinq bonnes réponses d’affilée, la question est considérée comme acquise.
        </p>
      </div>
      {nav}
      {queue.length === 0 ? (
        <div className="p-card p-empty">
          <Icon name="check" size={36} />
          <h2>Rien à réviser aujourd’hui</h2>
          <p className="muted">{total > 0 ? `${total} question(s) programmée(s) pour les prochains jours.` : 'Les questions ratées dans les quiz et les examens apparaîtront ici.'}</p>
        </div>
      ) : pos >= queue.length ? (
        <div className="p-card p-empty">
          <Icon name="star" size={36} />
          <h2>
            Révision terminée : {score} / {queue.length}
          </h2>
          <p className="muted">Les questions ratées reviendront demain.</p>
          <Link to="/data-ia" className="p-btn ghost">
            Retour à l’accueil
          </Link>
        </div>
      ) : (
        item && (
          <section className="p-card di-review">
            <div className="p-row" style={{ justifyContent: 'space-between' }}>
              <span className="p-tag">
                Question {pos + 1} sur {queue.length}
              </span>
              <Link to={`/data-ia/lecon/${item.lessonId}`} className="small">
                {lessonById(item.lessonId)?.title}
              </Link>
            </div>
            <div className="di-progress">
              <span style={{ width: `${(pos / queue.length) * 100}%` }} />
            </div>
            <p className="di-q">
              <Inline text={item.q.q} />
            </p>
            <div className="di-options" role="radiogroup" aria-label="Réponses">
              {order.map((oi) => {
                const state = picked === null ? '' : oi === item.q.answer ? 'ok' : oi === picked ? 'ko' : '';
                return (
                  <button key={oi} type="button" role="radio" aria-checked={picked === oi} disabled={picked !== null} className={`di-option ${state}`} onClick={() => answer(oi)}>
                    <Inline text={item.q.options[oi]} />
                  </button>
                );
              })}
            </div>
            {picked !== null && (
              <>
                <p className={`di-why ${picked === item.q.answer ? 'ok' : 'ko'}`}>
                  <strong>{picked === item.q.answer ? 'Juste. ' : 'Pas tout à fait. '}</strong>
                  <Inline text={item.q.why} />
                </p>
                <div className="p-row">
                  <button
                    type="button"
                    className="p-btn"
                    autoFocus
                    onClick={() => {
                      setPos((n) => n + 1);
                      setPicked(null);
                    }}
                  >
                    {pos + 1 < queue.length ? 'Question suivante' : 'Terminer'}
                  </button>
                </div>
              </>
            )}
          </section>
        )
      )}
    </>
  );
}

// ---------------------------------------------------------------- Examen de synthèse

export const EXAM_SIZE = 15;

export function ExamPage({ nav }: { nav: React.ReactNode }) {
  const { track } = useParams();
  const t = (track === 'ia' ? 'ia' : 'de') as TrackId;
  const best = useDataIa().exams?.[t];
  const [round, setRound] = useState(0);
  const items: QuizItem[] = useMemo(
    () =>
      shuffle(lessonsOf(t).flatMap((l) => l.quiz.map((q, i) => ({ key: `${l.id}#${i}`, q, source: <Link to={`/data-ia/lecon/${l.id}`}>Revoir « {l.title} »</Link> }))))
        .slice(0, EXAM_SIZE),
    [t, round],
  );
  return (
    <>
      <div className="p-stack">
        <h1>Examen de synthèse : {TRACKS[t].name}</h1>
        <p className="muted di-lead">
          {EXAM_SIZE} questions tirées au hasard dans toutes les leçons du parcours. Objectif : 80 %. Chaque nouvel examen propose un autre tirage.
        </p>
      </div>
      {nav}
      <QuizCore
        key={round}
        items={items}
        title={`${EXAM_SIZE} questions`}
        passLabel="examen réussi."
        badge={best ? <span className="p-tag">Meilleur score : {best.best} / {best.total}</span> : undefined}
        onSubmit={(score) => recordExam(t, score, items.length)}
      />
      <div className="p-row">
        <button type="button" className="p-btn ghost" onClick={() => setRound((r) => r + 1)}>
          Nouveau tirage
        </button>
      </div>
    </>
  );
}

// ---------------------------------------------------------------- Glossaire

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function GlossaryPage({ nav }: { nav: React.ReactNode }) {
  const [q, setQ] = useState('');
  const [track, setTrack] = useState<'' | TrackId>('');
  const list = GLOSSARY.filter((g) => (!track || g.lecon.startsWith(track + '-')) && (!q || fold(`${g.terme} ${g.en ?? ''} ${g.def}`).includes(fold(q))));
  const groups = new Map<string, Term[]>();
  for (const g of list) {
    const k = fold(g.terme[0]).toUpperCase();
    groups.set(k, [...(groups.get(k) ?? []), g]);
  }
  return (
    <>
      <div className="p-stack">
        <h1>Glossaire</h1>
        <p className="muted di-lead">
          {GLOSSARY.length} termes, avec leur équivalent anglais quand on le rencontre souvent en entreprise, et la leçon où ils sont expliqués.
        </p>
      </div>
      {nav}
      <div className="p-row">
        <input type="text" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher un terme" aria-label="Chercher un terme" style={{ maxWidth: 320 }} />
        <div className="p-seg" role="radiogroup" aria-label="Parcours">
          {(
            [
              ['', 'Tout'],
              ['de', 'Data Engineering'],
              ['ia', 'IA'],
            ] as const
          ).map(([k, l]) => (
            <button key={k} type="button" role="radio" aria-checked={track === k} className={track === k ? 'on' : ''} onClick={() => setTrack(k)}>
              {l}
            </button>
          ))}
        </div>
      </div>
      {list.length === 0 && <p className="muted">Aucun terme ne correspond.</p>}
      {[...groups.entries()].map(([letter, terms]) => (
        <section key={letter} className="di-gloss">
          <h2>{letter}</h2>
          <dl>
            {terms.map((g) => (
              <div key={g.terme}>
                <dt>
                  {g.terme}
                  {g.en && <span className="faint"> ({g.en})</span>}
                </dt>
                <dd>
                  {g.def} <Link to={`/data-ia/lecon/${g.lecon}`}>{lessonById(g.lecon)?.title}</Link>
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </>
  );
}
