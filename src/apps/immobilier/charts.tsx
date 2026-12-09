import { useEffect, useRef, useState } from 'react';

/** Largeur réelle du conteneur : le texte du graphique garde sa taille sur mobile comme sur grand écran. */
function useWidth(initial = 640) {
  const ref = useRef<HTMLElement>(null);
  const [w, setW] = useState(initial);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/** Petits graphiques SVG sans bibliothèque : courbes et barres, lisibles en clair comme en sombre. */

export interface Series {
  name: string;
  color: string;
  values: number[];
  dashed?: boolean;
}

function niceStep(range: number, target = 5) {
  const raw = range / target;
  const mag = Math.pow(10, Math.floor(Math.log10(raw || 1)));
  const n = raw / mag;
  return (n < 1.5 ? 1 : n < 3 ? 2 : n < 7 ? 5 : 10) * mag;
}

function compact(v: number) {
  const a = Math.abs(v);
  if (a >= 1e6) return `${(v / 1e6).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} M€`;
  if (a >= 1e3) return `${(v / 1e3).toLocaleString('fr-FR', { maximumFractionDigits: a < 1e4 ? 1 : 0 })} k€`;
  return `${Math.round(v)} €`;
}

export function LineChart({ series, labels, title, height = 240, format = compact }: { series: Series[]; labels: (string | number)[]; title: string; height?: number; format?: (v: number) => string }) {
  const [ref, W] = useWidth();
  const H = height;
  const pad = { l: 58, r: 14, t: 12, b: 28 };
  const all = series.flatMap((s) => s.values).filter(Number.isFinite);
  let min = Math.min(0, ...all);
  let max = Math.max(0, ...all);
  if (min === max) max = min + 1;
  const step = niceStep(max - min);
  min = Math.floor(min / step) * step;
  max = Math.ceil(max / step) * step;
  const n = Math.max(1, labels.length - 1);
  const x = (i: number) => pad.l + (i / n) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - (v - min) / (max - min)) * (H - pad.t - pad.b);
  const ticks: number[] = [];
  for (let v = min; v <= max + step / 2; v += step) ticks.push(v);
  const every = Math.ceil(labels.length / Math.max(3, Math.floor(W / 70)));

  return (
    <figure ref={ref as React.RefObject<HTMLElement>} className="p-stack" style={{ margin: 0, gap: '0.5rem', minWidth: 0 }}>
      <svg className="p-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title}>
        <title>{title}</title>
        {ticks.map((t) => (
          <g key={t}>
            <line className={t === 0 ? 'zero' : 'grid'} x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} />
            <text x={pad.l - 8} y={y(t) + 4} textAnchor="end">
              {format(t)}
            </text>
          </g>
        ))}
        {labels.map((l, i) =>
          i % every === 0 || i === labels.length - 1 ? (
            <text key={i} x={x(i)} y={H - 8} textAnchor="middle">
              {l}
            </text>
          ) : null,
        )}
        {series.map((s) => (
          <polyline
            key={s.name}
            fill="none"
            style={{ stroke: s.color }}
            strokeWidth={2.4}
            strokeLinejoin="round"
            strokeDasharray={s.dashed ? '6 5' : undefined}
            points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ')}
          />
        ))}
      </svg>
      <figcaption className="p-legend">
        {series.map((s) => (
          <span key={s.name}>
            <i style={{ background: s.color }} />
            {s.name}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}

/** Barres groupées : une catégorie par groupe, une barre par série. Valeurs négatives sous l'axe. */
export function BarChart({ categories, series, title, height = 220, format = compact }: { categories: string[]; series: Series[]; title: string; height?: number; format?: (v: number) => string }) {
  const [ref, W] = useWidth();
  const H = height;
  const pad = { l: 58, r: 10, t: 18, b: 30 };
  const all = series.flatMap((s) => s.values).filter(Number.isFinite);
  let min = Math.min(0, ...all);
  let max = Math.max(0, ...all);
  if (min === max) max = 1;
  const step = niceStep(max - min, 4);
  min = Math.floor(min / step) * step;
  max = Math.ceil(max / step) * step;
  const y = (v: number) => pad.t + (1 - (v - min) / (max - min)) * (H - pad.t - pad.b);
  const gw = (W - pad.l - pad.r) / categories.length;
  const bw = Math.min(46, (gw * 0.7) / series.length);
  const ticks: number[] = [];
  for (let v = min; v <= max + step / 2; v += step) ticks.push(v);

  return (
    <figure ref={ref as React.RefObject<HTMLElement>} className="p-stack" style={{ margin: 0, gap: '0.5rem', minWidth: 0 }}>
      <svg className="p-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title}>
        <title>{title}</title>
        {ticks.map((t) => (
          <g key={t}>
            <line className={t === 0 ? 'zero' : 'grid'} x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} />
            <text x={pad.l - 8} y={y(t) + 4} textAnchor="end">
              {format(t)}
            </text>
          </g>
        ))}
        {categories.map((c, ci) => {
          const gx = pad.l + ci * gw + (gw - bw * series.length) / 2;
          return (
            <g key={c}>
              {series.map((s, si) => {
                const v = s.values[ci];
                const top = y(Math.max(0, v));
                const h = Math.abs(y(v) - y(0));
                return (
                  <g key={s.name}>
                    <rect x={gx + si * bw + 1} y={top} width={bw - 2} height={Math.max(1, h)} rx={4} style={{ fill: s.color }} opacity={v < 0 ? 0.75 : 1} />
                    <text x={gx + si * bw + bw / 2} y={v < 0 ? y(v) + 13 : top - 5} textAnchor="middle" style={{ fontWeight: 700 }}>
                      {`${Math.round(v).toLocaleString('fr-FR')} €`}
                    </text>
                  </g>
                );
              })}
              <text x={pad.l + ci * gw + gw / 2} y={H - 9} textAnchor="middle">
                {c}
              </text>
            </g>
          );
        })}
      </svg>
      {series.length > 1 && (
        <figcaption className="p-legend">
          {series.map((s) => (
            <span key={s.name}>
              <i style={{ background: s.color }} />
              {s.name}
            </span>
          ))}
        </figcaption>
      )}
    </figure>
  );
}
