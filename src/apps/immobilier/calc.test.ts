import { describe, expect, it } from 'vitest';
import {
  amortization,
  compareDurations,
  DEFAULT_INPUTS,
  loan,
  monthlyPayment,
  projection,
  remainingBalance,
  roomScenarios,
  simulate,
  validate,
  type Inputs,
} from './calc';

const base: Inputs = {
  ...DEFAULT_INPUTS,
  price: 500_000,
  notaryPct: 8,
  works: 150_000,
  downPayment: 90_000,
  rate: 3.5,
  insurancePct: 0.3,
  durationYears: 20,
  rooms: 20,
  rentPerRoom: 450,
  occupancyPct: 90,
  maintenance: 6000,
  propertyTax: 5000,
  insurance: 1500,
  utilities: 1500,
  internet: 60,
};

describe('crédit amortissable', () => {
  it('calcule la mensualité classique', () => {
    expect(monthlyPayment(200_000, 3.5, 240)).toBeCloseTo(1159.92, 1);
    expect(monthlyPayment(200_000, 3.5, 300)).toBeCloseTo(1001.25, 1);
  });

  it('gère un taux à zéro', () => {
    const l = loan(120_000, 0, 20, 0);
    expect(l.payment).toBeCloseTo(500, 6);
    expect(l.totalInterest).toBe(0);
    expect(remainingBalance(l, 120)).toBeCloseTo(60_000, 6);
  });

  it('sépare capital, intérêts et assurance', () => {
    const l = loan(200_000, 3.5, 20, 0.3, 1000);
    expect(l.insuranceMonthly).toBeCloseTo(50, 6);
    const rows = amortization(l);
    expect(rows).toHaveLength(20);
    const principal = rows.reduce((s, r) => s + r.principal, 0);
    const interest = rows.reduce((s, r) => s + r.interest, 0);
    expect(principal).toBeCloseTo(200_000, 4);
    expect(interest).toBeCloseTo(l.totalInterest, 2);
    expect(rows[19].balance).toBeCloseTo(0, 4);
    expect(l.totalCost).toBeCloseTo(l.totalInterest + l.totalInsurance + 1000, 6);
    const long = amortization(loan(300_000, 4, 25, 0));
    expect(long[0].interest).toBeGreaterThan(long[0].principal); // 25 ans à 4 % : surtout des intérêts au début
    expect(long[24].principal).toBeGreaterThan(long[24].interest);
  });

  it('le capital restant dû suit le tableau d’amortissement', () => {
    const l = loan(300_000, 4, 25, 0);
    const rows = amortization(l);
    expect(remainingBalance(l, 60)).toBeCloseTo(rows[4].balance, 2);
    expect(remainingBalance(l, 0)).toBe(300_000);
    expect(remainingBalance(l, 400)).toBe(0);
  });

  it('un prêt nul ne coûte rien', () => {
    const l = loan(0, 3.5, 20, 0.3);
    expect(l.payment).toBe(0);
    expect(l.insuranceMonthly).toBe(0);
  });
});

describe('20 ans contre 25 ans', () => {
  it('25 ans : mensualité plus basse, intérêts plus élevés', () => {
    const [a, b] = compareDurations(base);
    expect(a.durationYears).toBe(20);
    expect(b.durationYears).toBe(25);
    expect(b.loan.payment).toBeLessThan(a.loan.payment);
    expect(b.loan.totalInterest).toBeGreaterThan(a.loan.totalInterest);
    expect(b.cashflowMonthly).toBeGreaterThan(a.cashflowMonthly);
    expect(b.breakEvenOccupancy!).toBeLessThan(a.breakEvenOccupancy!);
  });
});

describe('colocation et cash-flow', () => {
  it('reproduit le calcul à la main', () => {
    const r = simulate(base);
    expect(r.totalCost).toBeCloseTo(500_000 + 40_000 + 150_000, 6);
    expect(r.loanAmount).toBeCloseTo(600_000, 6);
    expect(r.potentialMonthly).toBe(9000);
    expect(r.collectedMonthly).toBeCloseTo(8100, 6);
    const operating = (6000 + 5000 + 1500) / 12 + 1500 + 60;
    expect(r.operatingMonthly).toBeCloseTo(operating, 6);
    const debt = monthlyPayment(600_000, 3.5, 240) + 150;
    expect(r.cashflowMonthly).toBeCloseTo(8100 - operating - debt, 6);
    expect(r.grossYield).toBeCloseTo((9000 * 12 * 100) / 690_000, 6);
    expect(r.grossYieldOnPrice).toBeCloseTo((9000 * 12 * 100) / 500_000, 6);
    expect(r.cashOnCash).toBeCloseTo((r.cashflowAnnual / 90_000) * 100, 6);
  });

  it('le seuil d’occupation donne un cash-flow nul', () => {
    const r = simulate(base);
    const atBreakEven = simulate({ ...base, occupancyPct: r.breakEvenOccupancy! });
    expect(atBreakEven.cashflowMonthly).toBeCloseTo(0, 6);
    const atRent = simulate({ ...base, rentPerRoom: r.breakEvenRent! });
    expect(atRent.cashflowMonthly).toBeCloseTo(0, 6);
  });

  it('la vacance réduit le cash-flow et la gestion s’applique aux loyers encaissés', () => {
    const full = simulate({ ...base, occupancyPct: 100 });
    const half = simulate({ ...base, occupancyPct: 50 });
    expect(full.cashflowMonthly - half.cashflowMonthly).toBeCloseTo(4500, 6);
    const managed = simulate({ ...base, managementPct: 10 });
    expect(simulate(base).cashflowMonthly - managed.cashflowMonthly).toBeCloseTo(810, 6);
  });

  it('pas de rendement sur apport sans apport', () => {
    const r = simulate({ ...base, downPayment: 0 });
    expect(r.cashOnCash).toBeNull();
    expect(r.loanAmount).toBeCloseTo(690_000, 6);
  });

  it('teste plusieurs nombres de chambres', () => {
    const rows = roomScenarios(base);
    expect(rows.map((r) => r.rooms)).toEqual([10, 15, 20, 25]);
    expect(rows[3].result.cashflowMonthly).toBeGreaterThan(rows[0].result.cashflowMonthly);
  });

  it('projette les loyers indexés et s’arrête de rembourser à la fin du prêt', () => {
    const rows = projection({ ...base, rentIncreasePct: 2, costIncreasePct: 0 }, 20, 25);
    expect(rows).toHaveLength(25);
    expect(rows[1].rent).toBeCloseTo(rows[0].rent * 1.02, 6);
    expect(rows[20].debt).toBe(0);
    expect(rows[19].balance).toBe(0);
    expect(rows[24].cumulative).toBeCloseTo(rows.reduce((s, r) => s + r.cashflow, 0), 4);
  });
});

describe('saisies invalides', () => {
  it('signale les valeurs impossibles', () => {
    const e = validate({ ...base, price: -1, occupancyPct: 120, durationYears: 20.5, rate: Number.NaN });
    expect(Object.keys(e).sort()).toEqual(['durationYears', 'occupancyPct', 'price', 'rate']);
    expect(Object.keys(validate(base))).toHaveLength(0);
  });
});
