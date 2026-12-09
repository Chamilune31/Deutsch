/**
 * Moteur de calcul de l'application Investissement immobilier.
 * Fonctions pures, sans dépendance à l'interface : testées dans calc.test.ts.
 * Tous les montants sont en euros ; les taux sont exprimés en pourcentage (3.5 = 3,5 %).
 * Résultats AVANT IMPÔT uniquement : aucun modèle fiscal fiable n'est intégré.
 */

export interface Inputs {
  // Coûts d'acquisition
  price: number;
  notaryPct: number; // frais de notaire et d'acquisition, en % du prix
  agencyFees: number;
  works: number;
  furniture: number;
  otherInitial: number;
  // Financement
  downPayment: number;
  rate: number; // taux nominal annuel
  insurancePct: number; // assurance emprunteur, % annuel du capital emprunté initial
  financingFees: number; // frais de dossier, garantie, courtage
  durationYears: number; // durée personnalisée
  // Location en colocation
  rooms: number;
  rentPerRoom: number; // loyer mensuel par chambre, charges comprises
  occupancyPct: number; // taux d'occupation moyen (100 - vacance)
  rentIncreasePct: number; // hausse annuelle des loyers
  costIncreasePct: number; // hausse annuelle des charges
  // Charges d'exploitation
  managementPct: number; // gestion locative, % des loyers encaissés
  maintenance: number; // entretien et provision travaux, €/an
  propertyTax: number; // taxe foncière, €/an
  insurance: number; // assurance propriétaire non occupant, €/an
  utilities: number; // eau, électricité, chauffage payés par le propriétaire, €/mois
  internet: number; // €/mois
  otherMonthly: number; // autres charges, €/mois
}

export const DEFAULT_INPUTS: Inputs = {
  price: 0,
  notaryPct: 7.5,
  agencyFees: 0,
  works: 0,
  furniture: 0,
  otherInitial: 0,
  downPayment: 0,
  rate: 3.5,
  insurancePct: 0.3,
  financingFees: 0,
  durationYears: 20,
  rooms: 0,
  rentPerRoom: 0,
  occupancyPct: 90,
  rentIncreasePct: 1.5,
  costIncreasePct: 2,
  managementPct: 0,
  maintenance: 0,
  propertyTax: 0,
  insurance: 0,
  utilities: 0,
  internet: 0,
  otherMonthly: 0,
};

/** Champs dont la valeur par défaut est une hypothèse, pas une donnée : à remplacer par tes chiffres. */
export const ASSUMPTIONS: (keyof Inputs)[] = ['notaryPct', 'rate', 'insurancePct', 'occupancyPct', 'rentIncreasePct', 'costIncreasePct'];

/** Charges qui, laissées à 0, rendent le cash-flow trop optimiste. */
export const EXPENSES_TO_FILL: { key: keyof Inputs; label: string }[] = [
  { key: 'maintenance', label: 'entretien' },
  { key: 'propertyTax', label: 'taxe foncière' },
  { key: 'insurance', label: 'assurance propriétaire' },
  { key: 'utilities', label: 'eau, électricité, chauffage' },
];

type Rule = { min?: number; max?: number; int?: boolean; label: string };
const RULES: Partial<Record<keyof Inputs, Rule>> = {
  price: { min: 0, label: "Prix d'achat" },
  notaryPct: { min: 0, max: 20, label: 'Frais de notaire' },
  agencyFees: { min: 0, label: "Frais d'agence" },
  works: { min: 0, label: 'Travaux' },
  furniture: { min: 0, label: 'Ameublement' },
  otherInitial: { min: 0, label: 'Autres frais initiaux' },
  downPayment: { min: 0, label: 'Apport personnel' },
  rate: { min: 0, max: 20, label: "Taux d'intérêt" },
  insurancePct: { min: 0, max: 3, label: 'Assurance emprunteur' },
  financingFees: { min: 0, label: 'Frais de financement' },
  durationYears: { min: 1, max: 35, int: true, label: 'Durée du prêt' },
  rooms: { min: 0, max: 200, int: true, label: 'Nombre de chambres' },
  rentPerRoom: { min: 0, label: 'Loyer par chambre' },
  occupancyPct: { min: 0, max: 100, label: "Taux d'occupation" },
  rentIncreasePct: { min: -10, max: 15, label: 'Hausse des loyers' },
  costIncreasePct: { min: -10, max: 15, label: 'Hausse des charges' },
  managementPct: { min: 0, max: 50, label: 'Gestion locative' },
  maintenance: { min: 0, label: 'Entretien' },
  propertyTax: { min: 0, label: 'Taxe foncière' },
  insurance: { min: 0, label: 'Assurance propriétaire' },
  utilities: { min: 0, label: 'Charges courantes' },
  internet: { min: 0, label: 'Internet' },
  otherMonthly: { min: 0, label: 'Autres charges' },
};

export function validate(i: Inputs): Partial<Record<keyof Inputs, string>> {
  const errors: Partial<Record<keyof Inputs, string>> = {};
  for (const [k, r] of Object.entries(RULES) as [keyof Inputs, Rule][]) {
    const v = i[k];
    if (typeof v !== 'number' || !Number.isFinite(v)) errors[k] = `${r.label} : nombre attendu.`;
    else if (r.min !== undefined && v < r.min) errors[k] = `${r.label} : minimum ${r.min}.`;
    else if (r.max !== undefined && v > r.max) errors[k] = `${r.label} : maximum ${r.max}.`;
    else if (r.int && !Number.isInteger(v)) errors[k] = `${r.label} : nombre entier attendu.`;
  }
  return errors;
}

// ---------------------------------------------------------------- Crédit

export interface Loan {
  principal: number;
  years: number;
  months: number;
  monthlyRate: number;
  payment: number; // mensualité hors assurance (capital + intérêts)
  insuranceMonthly: number;
  paymentWithInsurance: number;
  totalInterest: number;
  totalInsurance: number;
  totalCost: number; // intérêts + assurance + frais de financement
  totalRepayment: number; // tout ce qui est versé à la banque et à l'assureur
}

export function monthlyPayment(principal: number, annualRatePct: number, months: number): number {
  if (principal <= 0 || months <= 0) return 0;
  const r = annualRatePct / 100 / 12;
  if (r === 0) return principal / months;
  return (principal * r) / (1 - Math.pow(1 + r, -months));
}

export function loan(principal: number, annualRatePct: number, years: number, insurancePct: number, financingFees = 0): Loan {
  const months = Math.round(years * 12);
  const payment = monthlyPayment(principal, annualRatePct, months);
  const insuranceMonthly = principal > 0 ? (principal * insurancePct) / 100 / 12 : 0;
  const totalInterest = Math.max(0, payment * months - principal);
  const totalInsurance = insuranceMonthly * months;
  return {
    principal,
    years,
    months,
    monthlyRate: annualRatePct / 100 / 12,
    payment,
    insuranceMonthly,
    paymentWithInsurance: payment + insuranceMonthly,
    totalInterest,
    totalInsurance,
    totalCost: totalInterest + totalInsurance + financingFees,
    totalRepayment: payment * months + totalInsurance,
  };
}

/** Capital restant dû après k mensualités. */
export function remainingBalance(l: Loan, k: number): number {
  if (k <= 0) return l.principal;
  if (k >= l.months) return 0;
  const r = l.monthlyRate;
  if (r === 0) return l.principal - (l.principal / l.months) * k;
  const g = Math.pow(1 + r, k);
  return Math.max(0, l.principal * g - (l.payment * (g - 1)) / r);
}

export interface AmortYear {
  year: number;
  principal: number;
  interest: number;
  insurance: number;
  balance: number; // capital restant dû en fin d'année
}

/** Tableau d'amortissement agrégé par année. */
export function amortization(l: Loan): AmortYear[] {
  const rows: AmortYear[] = [];
  let balance = l.principal;
  for (let y = 1; y <= Math.ceil(l.months / 12); y++) {
    let principal = 0;
    let interest = 0;
    let insurance = 0;
    for (let m = (y - 1) * 12; m < Math.min(y * 12, l.months); m++) {
      const it = balance * l.monthlyRate;
      const pr = m === l.months - 1 ? balance : l.payment - it;
      interest += it;
      principal += pr;
      insurance += l.insuranceMonthly;
      balance = Math.max(0, balance - pr);
    }
    rows.push({ year: y, principal, interest, insurance, balance });
  }
  return rows;
}

// ---------------------------------------------------------------- Projet et exploitation

export interface Result {
  durationYears: number;
  notary: number;
  totalCost: number; // investissement total
  loanAmount: number;
  loan: Loan;
  potentialMonthly: number; // loyers à 100 % d'occupation
  collectedMonthly: number; // loyers encaissés
  operatingMonthly: number; // charges d'exploitation
  noiMonthly: number; // résultat d'exploitation (avant crédit)
  cashflowMonthly: number; // avant impôt
  cashflowAnnual: number;
  grossYield: number; // loyers potentiels annuels / coût total, en %
  grossYieldOnPrice: number; // loyers potentiels annuels / prix d'achat, en %
  netYield: number; // résultat d'exploitation annuel / coût total, en %
  cashOnCash: number | null; // cash-flow annuel / apport, en %
  returnOnEquity: number | null; // (cash-flow + capital remboursé en année 1) / apport, en %
  breakEvenOccupancy: number | null; // en %
  breakEvenRent: number | null; // loyer par chambre pour un cash-flow nul
  principalYear1: number;
}

export function totalProjectCost(i: Inputs) {
  const notary = (i.price * i.notaryPct) / 100;
  return { notary, total: i.price + notary + i.agencyFees + i.works + i.furniture + i.otherInitial + i.financingFees };
}

export function simulate(i: Inputs, durationYears = i.durationYears): Result {
  const { notary, total } = totalProjectCost(i);
  const loanAmount = Math.max(0, total - i.downPayment);
  const l = loan(loanAmount, i.rate, durationYears, i.insurancePct, i.financingFees);

  const potentialMonthly = i.rooms * i.rentPerRoom;
  const occ = i.occupancyPct / 100;
  const collectedMonthly = potentialMonthly * occ;
  const mgmt = i.managementPct / 100;
  const fixedOperating = (i.maintenance + i.propertyTax + i.insurance) / 12 + i.utilities + i.internet + i.otherMonthly;
  const operatingMonthly = collectedMonthly * mgmt + fixedOperating;
  const noiMonthly = collectedMonthly - operatingMonthly;
  const debtMonthly = l.paymentWithInsurance;
  const cashflowMonthly = noiMonthly - debtMonthly;

  const fixedAll = fixedOperating + debtMonthly;
  const variableShare = 1 - mgmt;
  const breakEvenOccupancy = potentialMonthly > 0 && variableShare > 0 ? (fixedAll / (potentialMonthly * variableShare)) * 100 : null;
  const breakEvenRent = i.rooms > 0 && occ > 0 && variableShare > 0 ? fixedAll / (i.rooms * occ * variableShare) : null;

  const principalYear1 = amortization(l)[0]?.principal ?? 0;
  const pct = (num: number, den: number) => (den > 0 ? (num / den) * 100 : 0);

  return {
    durationYears,
    notary,
    totalCost: total,
    loanAmount,
    loan: l,
    potentialMonthly,
    collectedMonthly,
    operatingMonthly,
    noiMonthly,
    cashflowMonthly,
    cashflowAnnual: cashflowMonthly * 12,
    grossYield: pct(potentialMonthly * 12, total),
    grossYieldOnPrice: pct(potentialMonthly * 12, i.price),
    netYield: pct(noiMonthly * 12, total),
    cashOnCash: i.downPayment > 0 ? pct(cashflowMonthly * 12, i.downPayment) : null,
    returnOnEquity: i.downPayment > 0 ? pct(cashflowMonthly * 12 + principalYear1, i.downPayment) : null,
    breakEvenOccupancy,
    breakEvenRent,
    principalYear1,
  };
}

export interface ProjectionYear {
  year: number;
  rent: number; // loyers encaissés de l'année
  operating: number;
  debt: number;
  cashflow: number;
  cumulative: number;
  balance: number;
}

/** Projection année par année : loyers et charges indexés, mensualités fixes jusqu'à la fin du prêt. */
export function projection(i: Inputs, durationYears = i.durationYears, years = Math.max(25, durationYears)): ProjectionYear[] {
  const r = simulate(i, durationYears);
  const rows: ProjectionYear[] = [];
  let cumulative = 0;
  const mgmt = i.managementPct / 100;
  const fixedYear1 = i.maintenance + i.propertyTax + i.insurance + 12 * (i.utilities + i.internet + i.otherMonthly);
  for (let y = 1; y <= years; y++) {
    const rent = r.collectedMonthly * 12 * Math.pow(1 + i.rentIncreasePct / 100, y - 1);
    const operating = rent * mgmt + fixedYear1 * Math.pow(1 + i.costIncreasePct / 100, y - 1);
    const paidMonths = Math.max(0, Math.min(12, r.loan.months - (y - 1) * 12));
    const debt = r.loan.paymentWithInsurance * paidMonths;
    const cashflow = rent - operating - debt;
    cumulative += cashflow;
    rows.push({ year: y, rent, operating, debt, cashflow, cumulative, balance: remainingBalance(r.loan, y * 12) });
  }
  return rows;
}

/** Comparaison automatique de plusieurs durées (par défaut 20 et 25 ans), toutes choses égales par ailleurs. */
export function compareDurations(i: Inputs, durations: number[] = [20, 25]): Result[] {
  return durations.map((d) => simulate(i, d));
}

/** Même bien, autre nombre de chambres (le budget travaux reste celui saisi : à ajuster). */
export function roomScenarios(i: Inputs, counts: number[] = [10, 15, 20, 25]): { rooms: number; result: Result }[] {
  return counts.map((rooms) => ({ rooms, result: simulate({ ...i, rooms }) }));
}

// ---------------------------------------------------------------- Mise en forme

const eur0 = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const eur2 = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct1 = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export const fmtEur = (n: number | null | undefined) => (n == null || !Number.isFinite(n) ? '—' : eur0.format(Math.round(n)).replace(/ | /g, ' '));
export const fmtEur2 = (n: number | null | undefined) => (n == null || !Number.isFinite(n) ? '—' : eur2.format(n));
export const fmtPct = (n: number | null | undefined) => (n == null || !Number.isFinite(n) ? '—' : `${pct1.format(n)} %`);
