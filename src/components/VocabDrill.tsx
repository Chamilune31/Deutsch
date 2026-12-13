import { useEffect, useMemo, useRef, useState } from 'react';
import type { Pack, Result } from '../lib/types';
import { rngFrom, shuffle, wordLabel } from '../lib/generate';
import { answerDrill, checkVocab, startDrill, vocabAnswers, vocabExerciseFor, type Verdict } from '../lib/vocabDrill';
import { TextInput, UmlautBar } from './ExerciseView';
import { SpeakButton, speak } from './Rich';

/**
 * Exercices d'une leçon de vocabulaire : traduire chaque mot du français vers l'allemand.
 * Un mot faux ou passé revient plus tard, jusqu'à ce que tous les mots soient justes.
 */
export function VocabDrill({
  pack,
  onFinish,
  onExam,
}: {
  pack: Pack;
  onFinish: (results: Result[]) => void;
  onExam: () => void;
}) {
  const words = useMemo(() => pack.vocab ?? [], [pack]);
  const [run, setRun] = useState(0);
  const [state, setState] = useState(() => startDrill(words.length, shuffle(words.map((_, i) => i), rngFrom(Date.now()))));
  const [given, setGiven] = useState('');
  const [verdict, setVerdict] = useState<Verdict | 'skip' | null>(null);
  const saved = useRef(false);
  const nextBtn = useRef<HTMLButtonElement>(null);

  const cur = state.queue[0];
  const w = cur === undefined ? undefined : words[cur];
  const total = words.length;
  const learned = total - new Set(state.queue).size;
  const done = cur === undefined;

  useEffect(() => {
    if (verdict) nextBtn.current?.focus();
  }, [verdict]);

  useEffect(() => {
    if (!done || saved.current || !total) return;
    saved.current = true;
    onFinish(words.map((x, i) => ({ ex: vocabExerciseFor(pack, x), score: state.firstTry[i] ? 1 : 0, given: '', expected: wordLabel(x) })));
  }, [done, total, words, pack, state.firstTry, onFinish]);

  function check(skip = false) {
    if (!w || verdict) return;
    const v: Verdict | 'skip' = skip || !given.trim() ? 'skip' : checkVocab(w, given);
    setVerdict(v);
    if (v === 'ok') speak(wordLabel(w));
  }

  function next() {
    setState((s) => answerDrill(s, verdict === 'ok'));
    setGiven('');
    setVerdict(null);
  }

  function restart() {
    saved.current = false;
    setState(startDrill(words.length, shuffle(words.map((_, i) => i), rngFrom(Date.now() + run + 1))));
    setRun((r) => r + 1);
    setGiven('');
    setVerdict(null);
  }

  if (!total) return <p className="muted">Aucun mot dans cette leçon.</p>;

  if (done) {
    const first = state.firstTry.filter(Boolean).length;
    const hard = words.map((x, i) => ({ x, n: state.tries[i] })).filter((r) => r.n > 1).sort((a, b) => b.n - a.n);
    return (
      <div className="results">
        <div className="score-card pass">
          <div className="score-big">{total} / {total}</div>
          <p>
            Tous les mots sont justes ! <strong>{first}</strong> du premier coup sur {total}.
          </p>
        </div>
        {hard.length > 0 && (
          <>
            <h4>Les mots qui t’ont demandé plusieurs essais</h4>
            <ul className="drill-hard">
              {hard.map(({ x, n }) => (
                <li key={x.de}>
                  <span>
                    <SpeakButton text={wordLabel(x)} />
                    <strong>{wordLabel(x)}</strong> — {x.fr}
                  </span>
                  <span className="muted small">{n} essais</span>
                </li>
              ))}
            </ul>
          </>
        )}
        <div className="quiz-actions">
          <button className="btn" type="button" onClick={restart}>
            Recommencer
          </button>
          <button className="btn primary" type="button" onClick={onExam}>
            Passer à l’examen
          </button>
        </div>
      </div>
    );
  }

  const answer = wordLabel(w!);
  const retry = state.tries[cur!] > 0;
  return (
    <div className="quiz drill">
      <div className="quiz-head">
        <span className="muted small">
          {learned} / {total} mots trouvés
          {state.queue.length > 1 && ` · encore ${state.queue.length} questions`}
        </span>
        {retry && <span className="tag ko">Deuxième chance</span>}
      </div>
      <div className="progress-bar">
        <div style={{ width: `${(learned / total) * 100}%` }} />
      </div>

      <div className="drill-card">
        <p className="muted small">Traduis en allemand{w!.article ? ', avec l’article (der, die, das)' : ''} :</p>
        <p className="q big">{w!.fr}</p>
        <TextInput
          key={`${run}-${cur}-${state.tries[cur!]}`}
          value={given}
          onChange={setGiven}
          disabled={!!verdict}
          placeholder={w!.article ? 'der / die / das …' : 'en allemand…'}
          status={verdict === 'ok' ? 'ok' : verdict ? 'ko' : undefined}
          autoFocus
          onEnter={() => check()}
          label={`Traduction de ${w!.fr}`}
        />
        {!verdict && <UmlautBar />}
      </div>

      {verdict && (
        <div className={`feedback ${verdict === 'ok' ? 'ok' : 'ko'}`} role="status">
          <strong>{verdict === 'ok' ? 'Richtig !' : verdict === 'article' ? 'Presque : vérifie l’article' : verdict === 'skip' ? 'La réponse' : 'Pas tout à fait'}</strong>
          <div>
            <SpeakButton text={answer} />
            <strong className="drill-answer">{answer}</strong>
            {vocabAnswers(w!).length > 1 && <span className="muted small"> (ou {vocabAnswers(w!).slice(1).join(', ')})</span>}
            {w!.plural && w!.plural !== '-' && <span className="muted small"> — pl. die {w!.plural}</span>}
          </div>
          {verdict !== 'ok' && verdict !== 'skip' && <div className="muted small">Ta réponse : {given}</div>}
          {w!.ex && (
            <div className="small">
              {w!.ex.de} <span className="muted">— {w!.ex.fr}</span>
            </div>
          )}
          {verdict !== 'ok' && <div className="why">Ce mot reviendra un peu plus tard.</div>}
        </div>
      )}

      <div className="quiz-actions">
        {!verdict ? (
          <>
            <button className="btn ghost" type="button" onClick={() => check(true)}>
              Je ne sais pas
            </button>
            <button className="btn primary" type="button" onClick={() => check()} disabled={!given.trim()}>
              Vérifier
            </button>
          </>
        ) : (
          <button ref={nextBtn} className="btn primary" type="button" onClick={next}>
            {state.queue.length === 1 && verdict === 'ok' ? 'Terminer' : 'Continuer'}
          </button>
        )}
      </div>
    </div>
  );
}
