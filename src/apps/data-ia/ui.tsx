import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { SqlJsStatic } from 'sql.js';
import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url';
import { Icon } from '../../components/Icons';
import { recordQuiz, recordSql, useDataIa } from './progress';
import { check, loadSql, runOn, tablesOf, type QueryResult } from './sql';
import type { Block, Question, SqlExercise } from './types';

/** Texte enrichi : **gras**, *italique*, `code`. */
export function Inline({ text }: { text: string }) {
  const out: ReactNode[] = [];
  const re = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const t = m[0];
    if (t.startsWith('`')) out.push(<code key={k++}>{t.slice(1, -1)}</code>);
    else if (t.startsWith('**')) out.push(<strong key={k++}>{t.slice(2, -2)}</strong>);
    else out.push(<em key={k++}>{t.slice(1, -1)}</em>);
    last = m.index + t.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}

export function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <>
      {blocks.map((b, i) => {
        switch (b.type) {
          case 'h':
            return <h2 key={i}>{b.text}</h2>;
          case 'p':
            return (
              <p key={i}>
                <Inline text={b.text} />
              </p>
            );
          case 'list': {
            const L = b.ordered ? 'ol' : 'ul';
            return (
              <L key={i}>
                {b.items.map((it, j) => (
                  <li key={j}>
                    <Inline text={it} />
                  </li>
                ))}
              </L>
            );
          }
          case 'table':
            return (
              <div key={i} className="di-table">
                <table>
                  <thead>
                    <tr>
                      {b.head.map((h, j) => (
                        <th key={j}>
                          <Inline text={h} />
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {b.rows.map((r, j) => (
                      <tr key={j}>
                        {r.map((c, n) => (
                          <td key={n}>
                            <Inline text={c} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          case 'code':
            return (
              <figure key={i} className="di-code">
                <pre>
                  <code>{b.code}</code>
                </pre>
                {b.caption && <figcaption>{b.caption}</figcaption>}
              </figure>
            );
          case 'tip':
          case 'warn':
            return (
              <div key={i} className={`p-note ${b.type === 'warn' ? 'warn' : ''}`}>
                <Icon name={b.type === 'warn' ? 'alert' : 'star'} />
                <p>
                  <Inline text={b.text} />
                </p>
              </div>
            );
          case 'key':
            return (
              <aside key={i} className="di-key">
                <h3>À retenir</h3>
                <ul>
                  {b.items.map((it, j) => (
                    <li key={j}>
                      <Inline text={it} />
                    </li>
                  ))}
                </ul>
              </aside>
            );
          default:
            return <Fragment key={i} />;
        }
      })}
    </>
  );
}

function shuffle<T>(xs: T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Quiz : options mélangées à chaque tentative, correction et explication après validation. */
export function Quiz({ lessonId, questions }: { lessonId: string; questions: Question[] }) {
  const [round, setRound] = useState(0);
  const orders = useMemo(() => questions.map((q) => shuffle(q.options.map((_, i) => i))), [questions, round]);
  const [picked, setPicked] = useState<(number | null)[]>(() => questions.map(() => null));
  const [done, setDone] = useState(false);
  const best = useDataIa().lessons[lessonId];
  const score = picked.filter((p, i) => p === questions[i].answer).length;
  const all = picked.every((p) => p !== null);

  function submit() {
    setDone(true);
    recordQuiz(lessonId, score, questions.length);
  }
  function retry() {
    setPicked(questions.map(() => null));
    setDone(false);
    setRound((r) => r + 1);
  }

  return (
    <section className="di-quiz" aria-labelledby={`quiz-${lessonId}`}>
      <div className="p-card-head">
        <h2 id={`quiz-${lessonId}`}>Quiz</h2>
        {best?.quizBest != null && (
          <span className="p-tag">
            Meilleur score : {best.quizBest} / {best.quizTotal}
          </span>
        )}
      </div>
      <ol className="di-questions">
        {questions.map((q, qi) => (
          <li key={qi} className="p-card flat">
            <p className="di-q">
              <Inline text={q.q} />
            </p>
            <div className="di-options" role="radiogroup" aria-label={`Question ${qi + 1}`}>
              {orders[qi].map((oi) => {
                const chosen = picked[qi] === oi;
                const state = done ? (oi === q.answer ? 'ok' : chosen ? 'ko' : '') : chosen ? 'on' : '';
                return (
                  <button
                    key={oi}
                    type="button"
                    role="radio"
                    aria-checked={chosen}
                    disabled={done}
                    className={`di-option ${state}`}
                    onClick={() => setPicked((p) => p.map((x, i) => (i === qi ? oi : x)))}
                  >
                    <Inline text={q.options[oi]} />
                  </button>
                );
              })}
            </div>
            {done && (
              <p className={`di-why ${picked[qi] === q.answer ? 'ok' : 'ko'}`}>
                <strong>{picked[qi] === q.answer ? 'Juste. ' : 'Pas tout à fait. '}</strong>
                <Inline text={q.why} />
              </p>
            )}
          </li>
        ))}
      </ol>
      <div className="p-row">
        {!done ? (
          <>
            <button type="button" className="p-btn" disabled={!all} onClick={submit}>
              Valider mes réponses
            </button>
            {!all && <span className="small muted">Réponds à toutes les questions pour valider.</span>}
          </>
        ) : (
          <>
            <p className={`di-score ${score / questions.length >= 0.8 ? 'pos' : 'neg'}`}>
              {score} / {questions.length}
              {score / questions.length >= 0.8 ? ' : leçon réussie.' : ' : relis les passages concernés, puis réessaie.'}
            </p>
            <button type="button" className="p-btn ghost" onClick={retry}>
              Recommencer
            </button>
          </>
        )}
      </div>
    </section>
  );
}

let sqlReady: Promise<SqlJsStatic> | null = null;
const getSql = () => (sqlReady ??= loadSql(() => wasmUrl));

function ResultTable({ r }: { r: QueryResult }) {
  if (r.columns.length === 0) return <p className="small muted">Aucun résultat.</p>;
  return (
    <div className="di-table di-result">
      <table>
        <thead>
          <tr>
            {r.columns.map((c, i) => (
              <th key={i}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {r.rows.slice(0, 50).map((row, i) => (
            <tr key={i}>
              {row.map((v, j) => (
                <td key={j}>{v === null ? <span className="faint">NULL</span> : String(v)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {r.rows.length > 50 && <p className="small muted">50 premières lignes sur {r.rows.length}.</p>}
    </div>
  );
}

/** Exercice SQL : éditeur, exécution locale, vérification, aperçu des tables. */
export function SqlBox({ ex, n }: { ex: SqlExercise; n: number }) {
  const solved = !!useDataIa().sql[ex.id];
  const [query, setQuery] = useState('');
  const [state, setState] = useState<{ kind: 'idle' | 'loading' | 'run' | 'ok' | 'ko' | 'error'; msg?: string; res?: QueryResult }>({ kind: 'idle' });
  const [showHint, setShowHint] = useState(false);
  const [showSol, setShowSol] = useState(false);
  const [preview, setPreview] = useState<{ name: string; r: QueryResult }[] | null>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const tables = tablesOf(ex.setup);

  useEffect(() => {
    if (area.current) {
      area.current.style.height = 'auto';
      area.current.style.height = `${Math.max(96, area.current.scrollHeight)}px`;
    }
  }, [query]);

  async function run(verify: boolean) {
    if (!query.trim()) return;
    setState({ kind: 'loading' });
    try {
      const SQL = await getSql();
      if (!verify) {
        setState({ kind: 'run', res: runOn(SQL, ex.setup, query) });
        return;
      }
      const r = check(SQL, ex, query);
      if (r.error) setState({ kind: 'error', msg: r.error });
      else if (r.verdict.ok) {
        recordSql(ex.id);
        setState({ kind: 'ok', res: r.got });
      } else setState({ kind: 'ko', msg: r.verdict.reason, res: r.got });
    } catch (e) {
      setState({ kind: 'error', msg: (e as Error).message });
    }
  }

  async function showTables() {
    if (preview) return setPreview(null);
    const SQL = await getSql();
    setPreview(tables.map((name) => ({ name, r: runOn(SQL, ex.setup, `SELECT * FROM ${name}`) })));
  }

  return (
    <div className="p-card flat di-sql">
      <div className="p-card-head" style={{ marginBottom: '0.5rem' }}>
        <h3>Exercice SQL {n}</h3>
        {solved ? <span className="p-tag ok">Réussi</span> : <span className="p-tag">À faire</span>}
      </div>
      <p>
        <Inline text={ex.prompt} />
      </p>
      <p className="small muted">
        Tables : {tables.map((t, i) => (
          <span key={t}>
            {i > 0 && ', '}
            <code>{t}</code>
          </span>
        ))}
        {'. '}
        <button type="button" className="di-link" onClick={showTables}>
          {preview ? 'Masquer le contenu' : 'Voir le contenu'}
        </button>
      </p>
      {preview?.map((p) => (
        <div key={p.name}>
          <p className="small">
            <strong>{p.name}</strong>
          </p>
          <ResultTable r={p.r} />
        </div>
      ))}
      <label className="p-field">
        <span>Ta requête</span>
        <textarea
          ref={area}
          className="di-editor"
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          value={query}
          placeholder="SELECT …"
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              void run(true);
            }
          }}
        />
      </label>
      <div className="p-row">
        <button type="button" className="p-btn sm" disabled={!query.trim() || state.kind === 'loading'} onClick={() => run(true)}>
          Vérifier
        </button>
        <button type="button" className="p-btn ghost sm" disabled={!query.trim() || state.kind === 'loading'} onClick={() => run(false)}>
          Exécuter sans vérifier
        </button>
        {ex.hint && (
          <button type="button" className="p-btn quiet sm" onClick={() => setShowHint((s) => !s)}>
            Indice
          </button>
        )}
        <button type="button" className="p-btn quiet sm" onClick={() => setShowSol((s) => !s)}>
          {showSol ? 'Masquer la solution' : 'Voir une solution'}
        </button>
      </div>
      {state.kind === 'loading' && <p className="small muted">Exécution dans ton navigateur…</p>}
      {showHint && ex.hint && (
        <p className="small">
          <strong>Indice : </strong>
          <Inline text={ex.hint} />
        </p>
      )}
      {state.kind === 'ok' && <p className="di-why ok">Bravo, le résultat est exact.</p>}
      {state.kind === 'ko' && <p className="di-why ko">{state.msg}</p>}
      {state.kind === 'error' && (
        <p className="di-why ko">
          Erreur SQL : <code>{state.msg}</code>
        </p>
      )}
      {state.res && <ResultTable r={state.res} />}
      {showSol && (
        <figure className="di-code">
          <pre>
            <code>{ex.solution}</code>
          </pre>
          <figcaption>Une solution possible parmi d’autres</figcaption>
        </figure>
      )}
    </div>
  );
}
