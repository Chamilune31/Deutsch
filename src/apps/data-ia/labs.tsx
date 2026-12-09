import { useMemo, useState, type ReactNode } from 'react';
import { LABS } from './labIds';

/* Laboratoires interactifs : calculs réels sur de petits jeux de données d'exemple. */

const fmt = (n: number, d = 2) => n.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = (n: number) => `${fmt(n * 100, 1)} %`;

function Shell({ id, children, note }: { id: string; children: ReactNode; note?: string }) {
  return (
    <section className="di-lab" aria-label={`Laboratoire : ${LABS[id]}`}>
      <header>
        <span className="di-lab-tag">Laboratoire</span>
        <h3>{LABS[id]}</h3>
      </header>
      {children}
      {note && <p className="di-lab-note">{note}</p>}
    </section>
  );
}

function Range({ label, value, min, max, step, onChange, show }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; show: string }) {
  return (
    <label className="di-range">
      <span>
        {label} <b>{show}</b>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

function Stat({ v, l, tone }: { v: string; l: string; tone?: 'ok' | 'ko' }) {
  return (
    <div className={`di-stat ${tone ?? ''}`}>
      <b>{v}</b>
      <span>{l}</span>
    </div>
  );
}

// ---------------------------------------------------------------- 1. Colonnes

const COLS = [
  { name: 'id_vente', bytes: 8, ratio: 0.5 },
  { name: 'jour', bytes: 4, ratio: 0.02 },
  { name: 'magasin_id', bytes: 4, ratio: 0.05 },
  { name: 'produit_id', bytes: 4, ratio: 0.3 },
  { name: 'client_id', bytes: 8, ratio: 0.45 },
  { name: 'quantite', bytes: 2, ratio: 0.15 },
  { name: 'montant', bytes: 8, ratio: 0.4 },
  { name: 'devise', bytes: 3, ratio: 0.01 },
  { name: 'canal', bytes: 10, ratio: 0.02 },
  { name: 'statut', bytes: 8, ratio: 0.02 },
  { name: 'adresse_livraison', bytes: 80, ratio: 0.35 },
  { name: 'commentaire', bytes: 120, ratio: 0.3 },
];

function LabColonnes() {
  const [sel, setSel] = useState<string[]>(['jour', 'magasin_id', 'montant']);
  const [days, setDays] = useState(30);
  const rows = 500e6; // 500 millions de ventes sur 365 jours
  const rowBytes = COLS.reduce((s, c) => s + c.bytes, 0);
  const rowStore = rows * rowBytes;
  const cols = COLS.filter((c) => sel.includes(c.name));
  const colStore = rows * cols.reduce((s, c) => s + c.bytes * c.ratio, 0);
  const pruned = colStore * (days / 365);
  const go = (b: number) => (b >= 1e9 ? `${fmt(b / 1e9, 1)} Go` : `${fmt(b / 1e6, 0)} Mo`);
  const bars = [
    { l: 'Stockage en lignes : toute la table', v: rowStore },
    { l: `En colonnes : ${cols.length} colonne${cols.length > 1 ? 's' : ''}, compressées`, v: colStore },
    { l: `En colonnes + partitions par jour (${days} j filtrés)`, v: pruned },
  ];
  const max = rowStore;
  return (
    <Shell id="colonnes" note="Table fictive de 500 millions de ventes sur un an. Taux de compression supposés par colonne, plausibles mais illustratifs : l’ordre de grandeur compte, pas le chiffre exact.">
      <p className="small">Coche les colonnes utilisées par ta requête, puis choisis la période filtrée.</p>
      <div className="di-chips" role="group" aria-label="Colonnes lues">
        {COLS.map((c) => (
          <button key={c.name} type="button" aria-pressed={sel.includes(c.name)} className={sel.includes(c.name) ? 'on' : ''} onClick={() => setSel((s) => (s.includes(c.name) ? s.filter((x) => x !== c.name) : [...s, c.name]))}>
            {c.name}
          </button>
        ))}
      </div>
      <Range label="Jours filtrés" value={days} min={1} max={365} step={1} onChange={setDays} show={`${days} sur 365`} />
      <div className="di-bars">
        {bars.map((b) => (
          <div key={b.l}>
            <span className="small">{b.l}</span>
            <div className="di-bar">
              <i style={{ width: `${Math.max(0.4, (b.v / max) * 100)}%` }} />
              <b>{go(b.v)}</b>
            </div>
          </div>
        ))}
      </div>
      <p className="small">
        Données lues divisées par <strong>{fmt(rowStore / Math.max(1, pruned), 0)}</strong> par rapport au stockage en lignes.
      </p>
    </Shell>
  );
}

// ---------------------------------------------------------------- 2. Kafka

const MSGS = ['A', 'B', 'A', 'C', 'D', 'B', 'E', 'A', 'F', 'C', 'B', 'D', 'E', 'A', 'F', 'B'];
const hashKey = (k: string) => [...k].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const PALETTE = ['#2f6fe4', '#0b7a57', '#c2362c', '#9a6200', '#5b3fd6', '#0f8a9a'];

function LabKafka() {
  const [parts, setParts] = useState(3);
  const [cons, setCons] = useState(2);
  const [keyed, setKeyed] = useState(true);
  const lanes: { key: string; n: number }[][] = Array.from({ length: parts }, () => []);
  const seen: Record<string, number> = {};
  MSGS.forEach((k, i) => {
    seen[k] = (seen[k] ?? 0) + 1;
    const p = keyed ? hashKey(k) % parts : i % parts;
    lanes[p].push({ key: k, n: seen[k] });
  });
  const owner = (p: number) => p % cons;
  const idle = Math.max(0, cons - parts);
  const split = Object.keys(seen).filter((k) => new Set(lanes.flatMap((l, p) => (l.some((m) => m.key === k) ? [p] : []))).size > 1);
  return (
    <Shell id="kafka-partitions" note="Seize messages de six clients (A à F), numérotés dans l’ordre d’envoi de chaque client. Le hachage est simplifié, mais le principe est celui de Kafka : même clé, même partition.">
      <div className="di-controls">
        <Range label="Partitions" value={parts} min={1} max={8} step={1} onChange={setParts} show={String(parts)} />
        <Range label="Consommateurs du groupe" value={cons} min={1} max={8} step={1} onChange={setCons} show={String(cons)} />
        <label className="p-check">
          <input type="checkbox" checked={keyed} onChange={(e) => setKeyed(e.target.checked)} /> Messages avec clé (identifiant client)
        </label>
      </div>
      <div className="di-lanes">
        {lanes.map((l, p) => (
          <div key={p} className="di-lane">
            <span className="di-lane-h">
              P{p} <small>→ consommateur {owner(p) + 1}</small>
            </span>
            <div className="di-lane-msgs">
              {l.map((m, i) => (
                <span key={i} className="di-msg" style={{ background: PALETTE['ABCDEF'.indexOf(m.key)] }}>
                  {m.key}
                  {m.n}
                </span>
              ))}
              {l.length === 0 && <span className="faint small">vide</span>}
            </div>
          </div>
        ))}
      </div>
      <div className="di-stats">
        <Stat v={String(Math.min(parts, cons))} l="consommateurs actifs" />
        <Stat v={String(idle)} l="consommateurs inactifs" tone={idle ? 'ko' : undefined} />
        <Stat v={split.length ? split.join(', ') : 'aucun'} l="clients répartis sur plusieurs partitions" tone={split.length ? 'ko' : 'ok'} />
      </div>
      <p className="small">
        {keyed
          ? 'Avec une clé, tous les messages d’un client sont dans la même partition : leur ordre est garanti.'
          : 'Sans clé, les messages sont répartis à tour de rôle : ceux d’un même client peuvent être traités en parallèle par deux consommateurs, donc dans le désordre.'}{' '}
        {idle > 0 && `Au-delà de ${parts} consommateurs, les suivants n’ont aucune partition à lire.`}
      </p>
    </Shell>
  );
}

// ---------------------------------------------------------------- 3. Fenêtres et watermark

// Minutes après 10 h : [temps d'événement, temps d'arrivée]
const EVENTS: [number, number][] = [
  [0.5, 0.7], [1.2, 1.5], [2.0, 2.3], [3.1, 5.8], [4.4, 4.6], [5.2, 5.4], [6.0, 6.1], [4.8, 7.9],
  [7.5, 7.7], [8.3, 8.6], [9.1, 12.4], [10.4, 10.6], [11.0, 11.2], [12.7, 12.9], [13.5, 13.6], [14.2, 14.5],
];
const W = 5;
const hhmm = (m: number) => `10:${String(Math.floor(m)).padStart(2, '0')}`;

export function simulateWindows(delay: number) {
  const byArrival = [...EVENTS].map(([e, a], i) => ({ e, a, i })).sort((x, y) => x.a - y.a);
  let maxEvent = -Infinity;
  const dropped = new Set<number>();
  const emitted: Record<number, number> = {};
  for (const ev of byArrival) {
    const wm = maxEvent - delay;
    const end = (Math.floor(ev.e / W) + 1) * W;
    if (end <= wm) dropped.add(ev.i);
    maxEvent = Math.max(maxEvent, ev.e);
    for (const s of [0, 5, 10]) if (emitted[s] === undefined && s + W <= maxEvent - delay) emitted[s] = ev.a;
  }
  return [0, 5, 10].map((s) => ({
    start: s,
    truth: EVENTS.filter(([e]) => e >= s && e < s + W).length,
    kept: EVENTS.filter(([e], i) => e >= s && e < s + W && !dropped.has(i)).length,
    processing: EVENTS.filter(([, a]) => a >= s && a < s + W).length,
    emittedAt: emitted[s],
    dropped: EVENTS.map((_, i) => i).filter((i) => dropped.has(i) && EVENTS[i][0] >= s && EVENTS[i][0] < s + W).length,
  }));
}

function LabFenetres() {
  const [delay, setDelay] = useState(1);
  const rows = simulateWindows(delay);
  const lost = rows.reduce((n, r) => n + r.dropped, 0);
  return (
    <Shell id="fenetres-watermark" note="Seize événements d’exemple entre 10 h 00 et 10 h 15, dont trois arrivent avec plusieurs minutes de retard. Fenêtres fixes de 5 minutes. Watermark = plus grand temps d’événement vu, moins le délai toléré.">
      <svg className="di-timeline" viewBox="0 0 600 120" role="img" aria-label="Événements selon leur temps d’événement et leur temps d’arrivée">
        {[0, 5, 10, 15].map((m) => (
          <g key={m}>
            <line x1={20 + m * 37} x2={20 + m * 37} y1={10} y2={110} className="grid" />
            <text x={20 + m * 37} y={118} textAnchor="middle">
              {hhmm(m)}
            </text>
          </g>
        ))}
        <text x={4} y={34} className="lbl">événement</text>
        <text x={4} y={88} className="lbl">arrivée</text>
        {EVENTS.map(([e, a], i) => {
          const late = a - e > 1;
          return (
            <g key={i}>
              <line x1={20 + e * 37} y1={42} x2={20 + a * 37} y2={78} className={late ? 'late' : 'link'} />
              <circle cx={20 + e * 37} cy={42} r={4} className={late ? 'late' : 'dot'} />
              <circle cx={20 + a * 37} cy={78} r={4} className={late ? 'late' : 'dot'} />
            </g>
          );
        })}
      </svg>
      <Range label="Délai toléré du watermark" value={delay} min={0} max={4} step={0.5} onChange={setDelay} show={`${fmt(delay, 1)} min`} />
      <div className="di-table">
        <table>
          <thead>
            <tr>
              <th>Fenêtre</th>
              <th>Vrai nombre (temps d’événement)</th>
              <th>Compté avec watermark</th>
              <th>Écartés car en retard</th>
              <th>Résultat émis à</th>
              <th>Par temps de traitement</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.start}>
                <td>
                  {hhmm(r.start)} – {hhmm(r.start + W)}
                </td>
                <td>{r.truth}</td>
                <td className={r.kept < r.truth ? 'neg' : 'pos'}>{r.kept}</td>
                <td>{r.dropped}</td>
                <td>{r.emittedAt === undefined ? 'pas encore' : `10:${fmt(r.emittedAt, 1).replace(',', '.').padStart(4, '0')}`}</td>
                <td className={r.processing !== r.truth ? 'neg' : ''}>{r.processing}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small">
        {lost > 0
          ? `Avec ${fmt(delay, 1)} min de délai, ${lost} événement(s) en retard sont écartés : résultats rapides mais incomplets.`
          : 'Aucun événement écarté : les résultats sont exacts, mais émis plus tard.'}{' '}
        Compter par temps de traitement range les retardataires dans la mauvaise fenêtre.
      </p>
    </Shell>
  );
}

// ---------------------------------------------------------------- 4. Seuil

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const CASES: { y: number; s: number }[] = (() => {
  const r = mulberry32(42);
  const clamp = (x: number) => Math.min(0.99, Math.max(0.01, x));
  const gauss = () => (r() + r() + r() + r() - 2) / 1.2;
  const out: { y: number; s: number }[] = [];
  for (let i = 0; i < 40; i++) out.push({ y: 1, s: clamp(0.64 + 0.36 * gauss()) });
  for (let i = 0; i < 160; i++) out.push({ y: 0, s: clamp(0.36 + 0.36 * gauss()) });
  return out;
})();

export function confusion(t: number) {
  let tp = 0,
    fp = 0,
    fn = 0,
    tn = 0;
  for (const c of CASES) {
    const p = c.s >= t;
    if (p && c.y) tp++;
    else if (p) fp++;
    else if (c.y) fn++;
    else tn++;
  }
  const precision = tp + fp ? tp / (tp + fp) : 1;
  const recall = tp / (tp + fn);
  const f1 = precision + recall ? (2 * precision * recall) / (precision + recall) : 0;
  return { tp, fp, fn, tn, precision, recall, f1, accuracy: (tp + tn) / CASES.length };
}

function LabSeuil() {
  const [t, setT] = useState(0.5);
  const c = confusion(t);
  const curve = useMemo(() => Array.from({ length: 19 }, (_, i) => ({ t: 0.05 + i * 0.05, ...confusion(0.05 + i * 0.05) })), []);
  const x = (r: number) => 30 + r * 250;
  const y = (p: number) => 170 - p * 150;
  return (
    <Shell id="seuil" note="200 cas simulés (graine fixe) : 40 positifs, 160 négatifs, avec des scores qui se chevauchent comme dans la réalité.">
      <Range label="Seuil de décision" value={t} min={0.05} max={0.95} step={0.01} onChange={setT} show={fmt(t)} />
      <div className="di-lab-grid">
        <div className="di-cm" role="table" aria-label="Matrice de confusion">
          <span />
          <span className="h">Prédit +</span>
          <span className="h">Prédit −</span>
          <span className="h">Réel +</span>
          <span className="ok">VP {c.tp}</span>
          <span className="ko">FN {c.fn}</span>
          <span className="h">Réel −</span>
          <span className="ko">FP {c.fp}</span>
          <span className="ok">VN {c.tn}</span>
        </div>
        <svg className="di-pr" viewBox="0 0 300 200" role="img" aria-label="Courbe précision-rappel">
          <line x1={30} y1={170} x2={285} y2={170} className="grid" />
          <line x1={30} y1={20} x2={30} y2={170} className="grid" />
          {[0, 0.5, 1].map((v) => (
            <g key={v}>
              <text x={x(v)} y={182} textAnchor="middle">{fmt(v, 1)}</text>
              <text x={24} y={y(v) + 4} textAnchor="end">{fmt(v, 1)}</text>
            </g>
          ))}
          <text x={157} y={196} textAnchor="middle">rappel</text>
          <text x={6} y={95} transform="rotate(-90 6 95)" textAnchor="middle">précision</text>
          <polyline fill="none" className="curve" points={curve.map((p) => `${x(p.recall)},${y(p.precision)}`).join(' ')} />
          <circle cx={x(c.recall)} cy={y(c.precision)} r={6} className="cur" />
        </svg>
      </div>
      <div className="di-stats">
        <Stat v={pct(c.precision)} l="précision" />
        <Stat v={pct(c.recall)} l="rappel" />
        <Stat v={fmt(c.f1)} l="F1" />
        <Stat v={pct(c.accuracy)} l="exactitude" />
      </div>
      <p className="small">
        Monte le seuil : moins de fausses alertes (précision ↑) mais plus de cas manqués (rappel ↓). Méfie-toi de l’exactitude : avec 80 % de négatifs, un modèle qui ne signale jamais rien obtiendrait déjà 80 %.
      </p>
    </Shell>
  );
}

// ---------------------------------------------------------------- 5. Descente de gradient

export function descend(lr: number, w0: number, steps = 15) {
  const ws = [w0];
  for (let i = 0; i < steps; i++) {
    const w = ws[ws.length - 1];
    ws.push(w - lr * 2 * (w - 2));
  }
  return ws;
}

function LabGradient() {
  const [lr, setLr] = useState(0.1);
  const [w0, setW0] = useState(-1);
  const ws = descend(lr, w0);
  const last = ws[ws.length - 1];
  const f = (w: number) => (w - 2) ** 2;
  const X = (w: number) => 20 + ((w + 3) / 10) * 560;
  const Y = (v: number) => 180 - Math.min(v, 30) * 5.5;
  const curve = Array.from({ length: 101 }, (_, i) => -3 + i * 0.1);
  const state = Math.abs(1 - 2 * lr) < 1 ? (Math.abs(last - 2) < 0.01 ? 'converge' : 'converge lentement') : Math.abs(1 - 2 * lr) === 1 ? 'oscille sans fin' : 'diverge';
  return (
    <Shell id="gradient" note="Perte f(w) = (w − 2)², minimum en w = 2. Mise à jour : w ← w − taux × f′(w), avec f′(w) = 2(w − 2). 15 étapes.">
      <div className="di-controls">
        <Range label="Taux d’apprentissage" value={lr} min={0.01} max={1.1} step={0.01} onChange={setLr} show={fmt(lr)} />
        <Range label="Point de départ w₀" value={w0} min={-3} max={7} step={0.5} onChange={setW0} show={fmt(w0, 1)} />
      </div>
      <svg className="di-grad" viewBox="0 0 600 200" role="img" aria-label="Trajectoire de la descente de gradient">
        <polyline fill="none" className="curve" points={curve.map((w) => `${X(w)},${Y(f(w))}`).join(' ')} />
        <line x1={X(2)} x2={X(2)} y1={20} y2={185} className="grid" />
        <polyline fill="none" className="path" points={ws.filter((w) => Math.abs(w) < 50).map((w) => `${X(Math.max(-3, Math.min(7, w)))},${Y(f(w))}`).join(' ')} />
        {ws.slice(0, 16).map((w, i) => (Math.abs(w) < 50 ? <circle key={i} cx={X(Math.max(-3, Math.min(7, w)))} cy={Y(f(w))} r={i === 0 ? 5 : 3.5} className={i === 0 ? 'start' : 'step'} /> : null))}
        <text x={X(2)} y={196} textAnchor="middle">w = 2</text>
      </svg>
      <div className="di-stats">
        <Stat v={Math.abs(last) > 1e6 ? '∞' : fmt(last, 3)} l="w après 15 étapes" />
        <Stat v={Math.abs(last) > 1e6 ? '∞' : fmt(f(last), 4)} l="perte finale" />
        <Stat v={state} l="comportement" tone={state.startsWith('converge') ? 'ok' : 'ko'} />
      </div>
      <p className="small">
        Chaque pas multiplie l’écart au minimum par 1 − 2 × taux = {fmt(1 - 2 * lr)}. Si ce facteur est entre −1 et 1, on converge ; s’il vaut −1 (taux = 1), on oscille ; au-delà, on diverge. Sur un vrai réseau, la forme de la perte est inconnue : d’où l’importance de régler ce taux.
      </p>
    </Shell>
  );
}

// ---------------------------------------------------------------- 6. Température

const LOGITS: [string, number][] = [
  ['canapé', 3.2],
  ['lit', 2.9],
  ['tapis', 2.1],
  ['toit', 1.2],
  ['clavier', 0.8],
  ['frigo', -0.5],
];

export function softmaxT(logits: number[], t: number) {
  const z = logits.map((l) => l / t);
  const m = Math.max(...z);
  const e = z.map((v) => Math.exp(v - m));
  const s = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / s);
}

function LabTemperature() {
  const [t, setT] = useState(1);
  const [draws, setDraws] = useState<Record<string, number> | null>(null);
  const probs = softmaxT(
    LOGITS.map((l) => l[1]),
    t,
  );
  function sample() {
    const counts: Record<string, number> = {};
    for (let i = 0; i < 20; i++) {
      let r = Math.random();
      let k = 0;
      while (k < probs.length - 1 && r > probs[k]) r -= probs[k++];
      counts[LOGITS[k][0]] = (counts[LOGITS[k][0]] ?? 0) + 1;
    }
    setDraws(counts);
  }
  return (
    <Shell id="temperature" note="Scores (logits) inventés pour l’exemple. Probabilités = softmax(logits / température).">
      <p>
        « Le chat dort sur le <strong>…</strong> »
      </p>
      <Range label="Température" value={t} min={0.1} max={2} step={0.05} onChange={(v) => { setT(v); setDraws(null); }} show={fmt(t)} />
      <div className="di-bars">
        {LOGITS.map(([w], i) => (
          <div key={w} className="di-bar-row">
            <span className="small">{w}</span>
            <div className="di-bar">
              <i style={{ width: `${probs[i] * 100}%` }} />
              <b>{pct(probs[i])}</b>
            </div>
            {draws && <span className="small faint">{draws[w] ?? 0} / 20</span>}
          </div>
        ))}
      </div>
      <div className="p-row">
        <button type="button" className="p-btn ghost sm" onClick={sample}>
          Tirer 20 fois
        </button>
        <span className="small muted">
          {t < 0.4 ? 'Presque toujours le même mot : réponses stables, répétitives.' : t > 1.3 ? 'Les mots improbables sortent souvent : réponses variées, parfois incohérentes.' : 'Compromis entre stabilité et variété.'}
        </span>
      </div>
    </Shell>
  );
}

// ---------------------------------------------------------------- 7. BM25

const CORPUS = [
  { id: 1, titre: 'Partitionner un lac de données', texte: 'Partitionner les fichiers Parquet par date permet au moteur de ne lire que les dossiers utiles. On choisit une colonne souvent filtrée et de cardinalité modérée.' },
  { id: 2, titre: 'Le problème des petits fichiers', texte: 'Des milliers de petits fichiers ralentissent les lectures. La compaction regroupe les fichiers en blocs plus gros, de 100 Mo à 1 Go.' },
  { id: 3, titre: 'Ordre des messages Kafka', texte: 'Kafka garantit l’ordre des messages dans une partition. Les messages qui ont la même clé vont dans la même partition.' },
  { id: 4, titre: 'Groupes de consommateurs', texte: 'Dans un groupe de consommateurs, chaque partition est lue par un seul membre. Le nombre de partitions limite le parallélisme.' },
  { id: 5, titre: 'Précision et rappel', texte: 'La précision mesure la fiabilité des alertes ; le rappel mesure la part des cas positifs retrouvés. Le seuil de décision arbitre entre les deux.' },
  { id: 6, titre: 'Fuite de données', texte: 'Une fuite de données introduit dans l’entraînement une information indisponible au moment de la prédiction, comme une date de clôture.' },
  { id: 7, titre: 'Taux d’apprentissage', texte: 'Un taux d’apprentissage trop grand fait diverger la descente de gradient ; trop petit, l’entraînement n’avance pas.' },
  { id: 8, titre: 'Découper les documents pour RAG', texte: 'Pour la recherche augmentée, on découpe les documents en morceaux de quelques centaines de tokens avec un léger chevauchement.' },
  { id: 9, titre: 'Idempotence des pipelines', texte: 'Une tâche idempotente donne le même résultat si on la relance. Réécrire la partition du jour plutôt qu’ajouter des lignes.' },
  { id: 10, titre: 'Dimensions à évolution lente', texte: 'Une dimension de type 2 ajoute une ligne par version avec des dates de validité et une clé de substitution.' },
  { id: 11, titre: 'Stockage en colonnes', texte: 'Le stockage en colonnes lit seulement les colonnes utiles et compresse mieux les valeurs répétées, ce qui accélère l’analytique.' },
  { id: 12, titre: 'Watermark', texte: 'Le watermark estime que les événements antérieurs à un instant sont arrivés ; il décide quand émettre le résultat d’une fenêtre.' },
];
const STOP = new Set('le la les un une des de du d l et en a au aux dans par pour sur ce ces qui que quoi on ne pas plus est sont avec son sa ses leur leurs entre comme si ou lui elle il ils elles se s y t on quand pourquoi comment quel quelle quels quelles faut il'.split(' '));
const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 1 && !STOP.has(w))
    .map((w) => (w.length > 4 ? w.replace(/(s|x)$/, '') : w));

export function bm25(query: string, k1 = 1.2, b = 0.75) {
  const docs = CORPUS.map((d) => norm(`${d.titre} ${d.texte}`));
  const avg = docs.reduce((s, d) => s + d.length, 0) / docs.length;
  const q = [...new Set(norm(query))];
  const df = (t: string) => docs.filter((d) => d.includes(t)).length;
  return CORPUS.map((d, i) => {
    let score = 0;
    const hits: string[] = [];
    for (const t of q) {
      const tf = docs[i].filter((w) => w === t).length;
      if (!tf) continue;
      hits.push(t);
      const n = df(t);
      const idf = Math.log(1 + (docs.length - n + 0.5) / (n + 0.5));
      score += idf * ((tf * (k1 + 1)) / (tf + k1 * (1 - b + (b * docs[i].length) / avg)));
    }
    return { doc: d, score, hits };
  })
    .filter((r) => r.score > 0)
    .sort((a, b2) => b2.score - a.score);
}

const PRESETS = [
  { q: 'Comment garder les messages d’un client dans l’ordre ?', rel: [3] },
  { q: 'Pourquoi mes requêtes sont lentes avec beaucoup de fichiers ?', rel: [2, 1] },
  { q: 'Le modèle diverge pendant l’entraînement', rel: [7] },
  { q: 'Quand une fenêtre de streaming est-elle complète ?', rel: [12] },
];

function LabBm25() {
  const [q, setQ] = useState(PRESETS[0].q);
  const [k, setK] = useState(3);
  const res = bm25(q);
  const preset = PRESETS.find((p) => p.q === q);
  const top = res.slice(0, k).map((r) => r.doc.id);
  const recall = preset ? preset.rel.filter((id) => top.includes(id)).length / preset.rel.length : null;
  return (
    <Shell id="bm25" note="Douze courts passages rédigés pour l’exemple. BM25 réel (k1 = 1,2 ; b = 0,75) avec une normalisation simple : minuscules, sans accents ni mots vides, pluriels en -s retirés.">
      <div className="di-chips" role="group" aria-label="Questions d’exemple">
        {PRESETS.map((p) => (
          <button key={p.q} type="button" className={q === p.q ? 'on' : ''} onClick={() => setQ(p.q)}>
            {p.q}
          </button>
        ))}
      </div>
      <label className="p-field">
        <span>Ta question</span>
        <input type="text" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>
      <Range label="Nombre de passages retenus (k)" value={k} min={1} max={6} step={1} onChange={setK} show={String(k)} />
      <ol className="di-hits">
        {res.slice(0, k).map((r) => (
          <li key={r.doc.id} className={preset?.rel.includes(r.doc.id) ? 'rel' : ''}>
            <div className="p-row" style={{ justifyContent: 'space-between' }}>
              <strong>{r.doc.titre}</strong>
              <span className="p-tag">score {fmt(r.score)}</span>
            </div>
            <p className="small">{r.doc.texte}</p>
            <p className="small faint">Termes trouvés : {r.hits.join(', ')}</p>
          </li>
        ))}
        {res.length === 0 && <li className="small muted">Aucun passage ne contient les termes de la question. Une recherche sémantique (embeddings) pourrait retrouver des reformulations.</li>}
      </ol>
      {recall !== null && (
        <div className="di-stats">
          <Stat v={pct(recall)} l={`rappel@${k} (passages attendus retrouvés)`} tone={recall === 1 ? 'ok' : 'ko'} />
        </div>
      )}
      <p className="small">Essaie la même idée sans les mots du texte, par exemple « éviter le désordre des clics d’une personne » : BM25 ne trouve plus rien. C’est pour cela qu’on combine mots-clés et embeddings.</p>
    </Shell>
  );
}

const COMPONENTS: Record<string, () => ReactNode> = {
  colonnes: LabColonnes,
  'kafka-partitions': LabKafka,
  'fenetres-watermark': LabFenetres,
  seuil: LabSeuil,
  gradient: LabGradient,
  temperature: LabTemperature,
  bm25: LabBm25,
};

export function Lab({ id }: { id: string }) {
  const C = COMPONENTS[id];
  return C ? <C /> : null;
}
