import { useEffect, useMemo, useState } from 'react';
import { Icon } from '../../components/Icons';
import {
  amortization,
  ASSUMPTIONS,
  compareDurations,
  EXPENSES_TO_FILL,
  fmtEur,
  fmtEur2,
  fmtPct,
  projection,
  roomScenarios,
  simulate,
  validate,
  type Inputs,
  type Result,
} from './calc';
import { BarChart, LineChart } from './charts';

const C20 = 'var(--c20)';
const C25 = 'var(--c25)';
const CX = 'var(--cx)';

function parseNum(s: string): number {
  const t = s.replace(/\s| | /g, '').replace(',', '.');
  return t === '' ? 0 : Number(t);
}

function NumberField({
  label,
  value,
  unit,
  onChange,
  error,
  hint,
  assumption,
}: {
  label: string;
  value: number;
  unit: string;
  onChange: (v: number) => void;
  error?: string;
  hint?: string;
  assumption?: boolean;
}) {
  const [draft, setDraft] = useState(String(value).replace('.', ','));
  useEffect(() => {
    if (parseNum(draft) !== value) setDraft(String(value).replace('.', ','));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <label className={`p-field ${error ? 'err' : ''}`}>
      <span>
        {label}
        {assumption && <em>hypothèse</em>}
      </span>
      <div className="p-input-unit">
        <input
          type="text"
          inputMode="decimal"
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            const n = parseNum(e.target.value);
            onChange(Number.isNaN(n) ? Number.NaN : n);
          }}
          aria-invalid={!!error}
        />
        <b>{unit}</b>
      </div>
      {error ? <small className="p-err">{error}</small> : hint ? <small className="faint">{hint}</small> : null}
    </label>
  );
}

export function SimulatorForm({ inputs, onChange }: { inputs: Inputs; onChange: (i: Inputs) => void }) {
  const errors = validate(inputs);
  const f = (key: keyof Inputs, label: string, unit: string, hint?: string) => (
    <NumberField
      key={key}
      label={label}
      unit={unit}
      value={inputs[key]}
      error={errors[key]}
      hint={hint}
      assumption={ASSUMPTIONS.includes(key)}
      onChange={(v) => onChange({ ...inputs, [key]: v })}
    />
  );
  const notary = (inputs.price * inputs.notaryPct) / 100;
  return (
    <div className="p-form">
      <fieldset className="p-fieldset">
        <legend>Coûts d’acquisition</legend>
        {f('price', 'Prix d’achat', '€')}
        {f('notaryPct', 'Frais de notaire et d’acquisition', '%', `${fmtEur(notary)} ; dans l’ancien, souvent 7 à 8 % du prix`)}
        {f('agencyFees', 'Frais d’agence', '€', 'Si à ta charge et non inclus dans le prix')}
        {f('works', 'Budget travaux', '€')}
        {f('furniture', 'Ameublement', '€')}
        {f('otherInitial', 'Autres frais initiaux', '€')}
      </fieldset>
      <fieldset className="p-fieldset">
        <legend>Financement</legend>
        {f('downPayment', 'Apport personnel', '€')}
        {f('rate', 'Taux d’intérêt annuel', '%', 'À remplacer par ton offre de prêt')}
        {f('insurancePct', 'Assurance emprunteur', '%/an', 'En % du capital emprunté')}
        {f('financingFees', 'Frais de dossier et de garantie', '€')}
        {f('durationYears', 'Durée personnalisée', 'ans', '20 et 25 ans sont toujours comparés')}
      </fieldset>
      <fieldset className="p-fieldset">
        <legend>Location en colocation</legend>
        {f('rooms', 'Chambres louables', 'ch.')}
        {f('rentPerRoom', 'Loyer par chambre', '€/mois', 'Charges comprises')}
        {f('occupancyPct', 'Taux d’occupation', '%', `Vacance locative : ${fmtPct(100 - inputs.occupancyPct)}`)}
        {f('rentIncreasePct', 'Hausse annuelle des loyers', '%/an')}
        {f('costIncreasePct', 'Hausse annuelle des charges', '%/an')}
      </fieldset>
      <fieldset className="p-fieldset">
        <legend>Charges d’exploitation</legend>
        {f('managementPct', 'Gestion locative', '%', 'En % des loyers encaissés ; 0 si tu gères toi-même')}
        {f('maintenance', 'Entretien et provision travaux', '€/an')}
        {f('propertyTax', 'Taxe foncière', '€/an')}
        {f('insurance', 'Assurance propriétaire (PNO)', '€/an')}
        {f('utilities', 'Eau, électricité, chauffage', '€/mois', 'Payés par toi en colocation « tout inclus »')}
        {f('internet', 'Internet', '€/mois')}
        {f('otherMonthly', 'Autres charges', '€/mois', 'Ménage, copropriété, abonnements…')}
      </fieldset>
    </div>
  );
}

function Warnings({ inputs }: { inputs: Inputs }) {
  const errors = Object.values(validate(inputs));
  const missing = EXPENSES_TO_FILL.filter((e) => inputs[e.key] === 0).map((e) => e.label);
  return (
    <>
      {errors.length > 0 && (
        <div className="p-note ko" role="alert">
          <Icon name="alert" />
          <div>
            Calcul impossible tant que ces valeurs sont invalides :
            <ul>
              {errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
      {errors.length === 0 && missing.length > 0 && (
        <div className="p-note warn">
          <Icon name="alert" />
          <p>
            Charges encore à 0 : <strong>{missing.join(', ')}</strong>. Tant qu’elles ne sont pas renseignées, le cash-flow est trop optimiste.
          </p>
        </div>
      )}
    </>
  );
}

function DurationPicker({ durations, value, onChange }: { durations: number[]; value: number; onChange: (d: number) => void }) {
  return (
    <div className="p-seg" role="radiogroup" aria-label="Durée du prêt">
      {durations.map((d) => (
        <button key={d} type="button" role="radio" aria-checked={value === d} className={value === d ? 'on' : ''} onClick={() => onChange(d)}>
          {d} ans
        </button>
      ))}
    </div>
  );
}

export function Summary({ inputs, duration, setDuration, durations }: { inputs: Inputs; duration: number; setDuration: (d: number) => void; durations: number[] }) {
  const ok = Object.keys(validate(inputs)).length === 0;
  const r = ok ? simulate(inputs, duration) : null;
  return (
    <div className="p-card p-stack" style={{ gap: '0.9rem' }}>
      <div className="p-card-head" style={{ marginBottom: 0 }}>
        <h2>Résultat</h2>
        <DurationPicker durations={durations} value={duration} onChange={setDuration} />
      </div>
      <Warnings inputs={inputs} />
      {r && (
        <>
          <div className="p-kpis">
            <div className="p-kpi big">
              <span className="l">Cash-flow mensuel avant impôt</span>
              <span className={`v num`}>{fmtEur(r.cashflowMonthly)}</span>
              <span className="l num">{fmtEur(r.cashflowAnnual)} par an</span>
            </div>
            <div className="p-kpi">
              <span className="v num">{fmtPct(r.grossYield)}</span>
              <span className="l">Rendement brut</span>
            </div>
            <div className="p-kpi">
              <span className="v num">{fmtPct(r.netYield)}</span>
              <span className="l">Rendement net avant impôt</span>
            </div>
            <div className="p-kpi">
              <span className="v num">{fmtEur(r.loan.paymentWithInsurance)}</span>
              <span className="l">Mensualité, assurance comprise</span>
            </div>
            <div className="p-kpi">
              <span className="v num">{r.breakEvenOccupancy == null ? '—' : r.breakEvenOccupancy > 100 ? 'hors d’atteinte' : fmtPct(r.breakEvenOccupancy)}</span>
              <span className="l">Occupation d’équilibre</span>
            </div>
            <div className="p-kpi">
              <span className="v num">{fmtEur(r.breakEvenRent)}</span>
              <span className="l">Loyer d’équilibre par chambre</span>
            </div>
            <div className="p-kpi">
              <span className="v num">{r.cashOnCash == null ? '—' : fmtPct(r.cashOnCash)}</span>
              <span className="l">Rendement de l’apport (cash-on-cash)</span>
            </div>
          </div>
          <div className="immo-breakdown">
            <table>
              <tbody>
                <tr>
                  <td>Loyers encaissés ({fmtPct(inputs.occupancyPct)} d’occupation)</td>
                  <td className="num">{fmtEur(r.collectedMonthly)}</td>
                </tr>
                <tr>
                  <td>Charges d’exploitation</td>
                  <td className="num">− {fmtEur(r.operatingMonthly)}</td>
                </tr>
                <tr>
                  <td>Crédit : capital et intérêts</td>
                  <td className="num">− {fmtEur(r.loan.payment)}</td>
                </tr>
                <tr>
                  <td>Assurance emprunteur</td>
                  <td className="num">− {fmtEur(r.loan.insuranceMonthly)}</td>
                </tr>
                <tr>
                  <td>
                    <strong>Cash-flow mensuel avant impôt</strong>
                  </td>
                  <td className={`num ${r.cashflowMonthly < 0 ? 'neg' : 'pos'}`}>
                    <strong>{fmtEur(r.cashflowMonthly)}</strong>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="faint small">
            Investissement total {fmtEur(r.totalCost)}, dont {fmtEur(r.loanAmount)} empruntés. Le cash-flow après impôt n’est pas calculé : il dépend
            de ton régime fiscal (LMNP, SCI…) et aucun modèle fiscal fiable n’est intégré.
          </p>
        </>
      )}
    </div>
  );
}

function rowsFor(results: Result[]) {
  const line = (label: string, get: (r: Result) => string, best?: 'min' | 'max', raw?: (r: Result) => number) => ({ label, get, best, raw });
  return [
    line('Mensualité hors assurance', (r) => fmtEur2(r.loan.payment), 'min', (r) => r.loan.payment),
    line('Assurance par mois', (r) => fmtEur2(r.loan.insuranceMonthly)),
    line('Intérêts totaux', (r) => fmtEur(r.loan.totalInterest), 'min', (r) => r.loan.totalInterest),
    line('Coût total du crédit (intérêts, assurance, frais)', (r) => fmtEur(r.loan.totalCost), 'min', (r) => r.loan.totalCost),
    line('Total remboursé', (r) => fmtEur(r.loan.totalRepayment), 'min', (r) => r.loan.totalRepayment),
    line('Cash-flow mensuel', (r) => fmtEur(r.cashflowMonthly), 'max', (r) => r.cashflowMonthly),
    line('Cash-flow annuel', (r) => fmtEur(r.cashflowAnnual), 'max', (r) => r.cashflowAnnual),
    line('Occupation d’équilibre', (r) => (r.breakEvenOccupancy == null ? '—' : fmtPct(r.breakEvenOccupancy)), 'min', (r) => r.breakEvenOccupancy ?? Infinity),
    line('Capital remboursé la 1re année', (r) => fmtEur(r.principalYear1)),
  ].map((l) => {
    const vals = l.raw ? results.map(l.raw) : [];
    const target = l.best === 'min' ? Math.min(...vals) : Math.max(...vals);
    return { ...l, bestIndex: l.best ? vals.indexOf(target) : -1 };
  });
}

export function DurationComparison({ inputs }: { inputs: Inputs }) {
  const durations = [20, 25, ...(inputs.durationYears !== 20 && inputs.durationYears !== 25 ? [inputs.durationYears] : [])];
  const results = compareDurations(inputs, durations);
  const colors = [C20, C25, CX];
  const horizon = Math.max(30, ...durations);
  const proj = durations.map((d) => projection(inputs, d, horizon));
  const rows = rowsFor(results);
  const [a, b] = results;
  return (
    <section className="p-card">
      <div className="p-card-head">
        <h2>Crédit sur 20 ans ou sur 25 ans</h2>
        <span className="muted small">Même taux, même bien, mêmes loyers</span>
      </div>
      <div className="p-table-wrap">
        <table>
          <thead>
            <tr>
              <th />
              {durations.map((d, i) => (
                <th key={d}>
                  <span style={{ color: colors[i] }}>●</span> {d} ans
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label}>
                <td>{row.label}</td>
                {results.map((r, i) => (
                  <td key={i} className="num" style={i === row.bestIndex ? { fontWeight: 800 } : undefined}>
                    {row.get(r)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="p-grid immo-charts">
        <BarChart
          title="Cash-flow mensuel selon la durée"
          categories={['Cash-flow mensuel', 'Mensualité + assurance']}
          series={results.map((r, i) => ({ name: `${durations[i]} ans`, color: colors[i], values: [r.cashflowMonthly, r.loan.paymentWithInsurance] }))}
        />
        <LineChart
          title={`Cash-flow cumulé sur ${horizon} ans`}
          labels={proj[0].map((p) => `${p.year}`)}
          series={proj.map((p, i) => ({ name: `Cumul ${durations[i]} ans`, color: colors[i], values: p.map((y) => y.cumulative) }))}
        />
      </div>
      <p className="muted small" style={{ marginTop: '0.8rem' }}>
        À taux égal, 25 ans abaisse la mensualité de <strong>{fmtEur(a.loan.payment - b.loan.payment)}</strong> et améliore le cash-flow d’autant,
        mais coûte <strong>{fmtEur(b.loan.totalInterest - a.loan.totalInterest)}</strong> d’intérêts en plus. Dans la réalité, les banques
        proposent souvent un taux un peu plus élevé sur 25 ans : saisis-le dans un second scénario pour comparer.
      </p>
    </section>
  );
}

export function LoanDetail({ inputs, duration }: { inputs: Inputs; duration: number }) {
  const r = simulate(inputs, duration);
  const rows = amortization(r.loan);
  const y1 = rows[0];
  if (!y1) return null;
  return (
    <section className="p-card">
      <div className="p-card-head">
        <h2>Détail du crédit sur {duration} ans</h2>
        <span className="muted small">Emprunt de {fmtEur(r.loanAmount)} à {fmtPct(inputs.rate)}</span>
      </div>
      <div className="p-kpis" style={{ marginBottom: '1rem' }}>
        <div className="p-kpi">
          <span className="v num">{fmtEur(y1.principal / 12)}</span>
          <span className="l">Capital remboursé / mois (1re année)</span>
        </div>
        <div className="p-kpi">
          <span className="v num">{fmtEur(y1.interest / 12)}</span>
          <span className="l">Intérêts / mois (1re année)</span>
        </div>
        <div className="p-kpi">
          <span className="v num">{fmtEur(y1.insurance / 12)}</span>
          <span className="l">Assurance / mois</span>
        </div>
        <div className="p-kpi">
          <span className="v num">{fmtEur(rows[Math.min(9, rows.length - 1)].balance)}</span>
          <span className="l">Capital restant dû après 10 ans</span>
        </div>
      </div>
      <details className="p-more">
        <summary>Tableau d’amortissement année par année</summary>
        <div className="p-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Année</th>
                <th>Capital</th>
                <th>Intérêts</th>
                <th>Assurance</th>
                <th>Restant dû</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.year}>
                  <td>{row.year}</td>
                  <td className="num">{fmtEur(row.principal)}</td>
                  <td className="num">{fmtEur(row.interest)}</td>
                  <td className="num">{fmtEur(row.insurance)}</td>
                  <td className="num">{fmtEur(row.balance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}

export const FEASIBILITY = [
  'règles d’urbanisme locales (PLU) et éventuel changement de destination',
  'surface et volume minimaux de chaque chambre',
  'critères du logement décent',
  'sécurité incendie (selon le nombre d’occupants et la configuration)',
  'permis de construire ou déclaration préalable pour les travaux',
  'équipements sanitaires suffisants pour le nombre d’occupants',
  'restrictions liées au DPE pour la mise en location',
  'règles applicables à la colocation et aux baux (bail unique ou individuels)',
];

export function RoomScenarios({ inputs, duration, existingBedrooms }: { inputs: Inputs; duration: number; existingBedrooms?: number | null }) {
  const counts = useMemo(() => [...new Set([10, 15, 20, 25, inputs.rooms].filter((n) => n > 0))].sort((a, b) => a - b), [inputs.rooms]);
  const rows = roomScenarios({ ...inputs, durationYears: duration }, counts);
  return (
    <section className="p-card">
      <div className="p-card-head">
        <h2>Et avec plus ou moins de chambres ?</h2>
        <span className="muted small">Crédit sur {duration} ans, loyer de {fmtEur(inputs.rentPerRoom)} par chambre</span>
      </div>
      <div className="p-note warn" style={{ marginBottom: '1rem' }}>
        <Icon name="alert" />
        <div>
          <strong>Nombres de chambres hypothétiques.</strong> Aucun n’est réputé faisable{existingBedrooms != null ? ` (le bien compte aujourd’hui ${existingBedrooms} chambre(s))` : ''}. Avant
          d’y croire, vérifie notamment :
          <ul>
            {FEASIBILITY.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </div>
      </div>
      <div className="p-table-wrap">
        <table>
          <thead>
            <tr>
              <th>Chambres</th>
              <th>Loyers / mois</th>
              <th>Loyers / an</th>
              <th>Mensualité</th>
              <th>Charges / mois</th>
              <th>Cash-flow / mois</th>
              <th>Rendement brut</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ rooms, result: r }) => (
              <tr key={rooms} className={rooms === inputs.rooms ? 'hl' : ''}>
                <td>
                  {rooms}
                  {rooms === inputs.rooms ? ' (ton scénario)' : ''}
                </td>
                <td className="num">{fmtEur(r.collectedMonthly)}</td>
                <td className="num">{fmtEur(r.collectedMonthly * 12)}</td>
                <td className="num">{fmtEur(r.loan.paymentWithInsurance)}</td>
                <td className="num">{fmtEur(r.operatingMonthly)}</td>
                <td className={`num ${r.cashflowMonthly < 0 ? 'neg' : 'pos'}`}>{fmtEur(r.cashflowMonthly)}</td>
                <td className="num">{fmtPct(r.grossYield)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div style={{ marginTop: '1rem' }}>
        <BarChart
          title="Cash-flow mensuel selon le nombre de chambres"
          categories={rows.map((r) => `${r.rooms} ch.`)}
          series={[{ name: 'Cash-flow mensuel', color: 'var(--cx)', values: rows.map((r) => r.result.cashflowMonthly) }]}
        />
      </div>
      <p className="faint small">Les travaux et les charges restent ceux de ton scénario : plus de chambres demande en général plus de travaux et de charges.</p>
    </section>
  );
}

/** Simulateur complet : formulaire + synthèse, puis comparaisons. */
export function Simulator({ inputs, onChange, existingBedrooms }: { inputs: Inputs; onChange: (i: Inputs) => void; existingBedrooms?: number | null }) {
  const durations = [20, 25, ...(inputs.durationYears !== 20 && inputs.durationYears !== 25 ? [inputs.durationYears] : [])];
  const [duration, setDuration] = useState(inputs.durationYears === 25 ? 25 : 20);
  const d = durations.includes(duration) ? duration : 20;
  const ok = Object.keys(validate(inputs)).length === 0;
  return (
    <div className="immo-sim p-stack" style={{ gap: '1.2rem' }}>
      <div className="p-split">
        <div className="p-card">
          <SimulatorForm inputs={inputs} onChange={onChange} />
        </div>
        <div className="p-sticky">
          <Summary inputs={inputs} duration={d} setDuration={setDuration} durations={durations} />
        </div>
      </div>
      {ok && (
        <>
          <DurationComparison inputs={inputs} />
          <RoomScenarios inputs={inputs} duration={d} existingBedrooms={existingBedrooms} />
          <LoanDetail inputs={inputs} duration={d} />
        </>
      )}
    </div>
  );
}
