import { useContext, type ReactNode } from 'react';
import type { Block } from '../lib/types';
import { canSpeak, speak } from '../lib/speech';
import { richSegments } from '../lib/richText';
import { plainKey } from '../lib/translate';
import { TrContext, TrWord } from './Translate';

export { richSegments };

export { speak };

type Seg = ReturnType<typeof richSegments>[number];

function renderSeg(s: Seg, k: number): ReactNode {
  let node: ReactNode = s.t;
  if (s.i) node = <em>{node}</em>;
  if (s.b) node = <strong>{node}</strong>;
  if (s.s) node = <s className="wrong">{node}</s>;
  return <span key={k}>{node}</span>;
}

/**
 * Rend **gras** et *italique*. Dans une leçon qui a des traductions, chaque passage allemand en italique
 * (ou toute la cellule de tableau avec `whole`) devient touchable pour afficher sa traduction.
 */
export function Rich({ text, whole }: { text: string; whole?: boolean }) {
  const tr = useContext(TrContext);
  const segs = richSegments(text);
  if (!tr) return <>{segs.map(renderSeg)}</>;
  if (whole) {
    const fr = tr.fragments[plainKey(text)];
    if (fr) return <TrWord fr={fr}>{segs.map(renderSeg)}</TrWord>;
  }
  const out: ReactNode[] = [];
  let run: [Seg, number][] = [];
  const flush = () => {
    if (!run.length) return;
    const key = run.map(([s]) => s.t).join('').replace(/\s+/g, ' ').trim();
    const fr = tr.fragments[key];
    const nodes = run.map(([s, k]) => renderSeg(s, k));
    out.push(fr ? <TrWord key={`tr${run[0][1]}`} fr={fr}>{nodes}</TrWord> : nodes);
    run = [];
  };
  segs.forEach((s, k) => {
    if (s.i && !s.s) run.push([s, k]);
    else {
      flush();
      out.push(renderSeg(s, k));
    }
  });
  flush();
  return <>{out}</>;
}

export function SpeakButton({ text }: { text: string }) {
  if (!canSpeak) return null;
  return (
    <button className="speak" type="button" title="Écouter" aria-label={`Écouter : ${text}`} onClick={() => speak(text)}>
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
        <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" />
        <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    </button>
  );
}

export function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <div className="lesson">
      {blocks.map((b, i) => {
        switch (b.type) {
          case 'h':
            return (
              <h3 key={i}>
                <Rich text={b.text} />
              </h3>
            );
          case 'p':
            return (
              <p key={i}>
                <Rich text={b.text} />
              </p>
            );
          case 'tip':
            return (
              <div key={i} className="tip">
                <div>
                  <Rich text={b.text} />
                </div>
              </div>
            );
          case 'list':
            return (
              <ul key={i}>
                {b.items.map((it, j) => (
                  <li key={j}>
                    <Rich text={it} />
                  </li>
                ))}
              </ul>
            );
          case 'table':
            return (
              <div key={i} className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      {b.head.map((h, j) => (
                        <th key={j}>
                          <Rich text={h} />
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {b.rows.map((r, j) => (
                      <tr key={j}>
                        {r.map((c, k) => (
                          <td key={k}>
                            <Rich text={c} whole />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          case 'examples':
            return (
              <ul key={i} className="examples">
                {b.items.map((x, j) => (
                  <li key={j}>
                    <div className="de">
                      <SpeakButton text={x.de} />
                      <Rich text={x.de} />
                    </div>
                    <div className="fr">
                      <Rich text={x.fr} />
                    </div>
                  </li>
                ))}
              </ul>
            );
        }
      })}
    </div>
  );
}
