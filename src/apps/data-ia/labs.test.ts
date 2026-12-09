import { describe, expect, it } from 'vitest';
import glossaire from '../../content/glossaire-data-ia.json';
import { bm25, CASES, confusion, descend, simulateWindows, softmaxT } from './labs';
import { addDays, nextReview } from './progress';
import { LESSONS } from './content';

describe('laboratoires', () => {
  it('seuil : précision et rappel évoluent en sens inverse', () => {
    expect(CASES).toHaveLength(200);
    const low = confusion(0.3);
    const high = confusion(0.7);
    expect(high.precision).toBeGreaterThan(low.precision);
    expect(high.recall).toBeLessThan(low.recall);
    expect(low.tp + low.fp + low.fn + low.tn).toBe(200);
  });

  it('gradient : converge, oscille ou diverge selon le taux', () => {
    expect(Math.abs(descend(0.1, -1, 60).at(-1)! - 2)).toBeLessThan(1e-3);
    const osc = descend(1, -1, 4);
    expect(osc[2]).toBeCloseTo(-1);
    expect(Math.abs(descend(1.1, 0, 30).at(-1)!)).toBeGreaterThan(100);
  });

  it('température : softmax somme à 1 et se concentre à basse température', () => {
    const p = softmaxT([3.2, 2.9, 2.1], 1);
    expect(p.reduce((a, b) => a + b, 0)).toBeCloseTo(1);
    expect(softmaxT([3.2, 2.9, 2.1], 0.1)[0]).toBeGreaterThan(0.94);
    expect(Math.max(...softmaxT([3.2, 2.9, 2.1], 5)) - Math.min(...softmaxT([3.2, 2.9, 2.1], 5))).toBeLessThan(0.1);
  });

  it('watermark : plus de délai = moins d’événements écartés', () => {
    const lost = (d: number) => simulateWindows(d).reduce((n, r) => n + r.dropped, 0);
    expect(lost(0)).toBeGreaterThan(0);
    expect(lost(4)).toBe(0);
    expect(lost(1)).toBeGreaterThanOrEqual(lost(2));
    expect(simulateWindows(4).every((r) => r.kept === r.truth)).toBe(true);
  });

  it('BM25 : les questions d’exemple retrouvent le bon passage en tête de liste', () => {
    expect(bm25('Comment garder les messages d’un client dans l’ordre ?')[0].doc.id).toBe(3);
    expect(bm25('Quand une fenêtre de streaming est-elle complète ?')[0].doc.id).toBe(12);
    expect(bm25('Pourquoi mes requêtes sont lentes avec beaucoup de fichiers ?').slice(0, 3).map((r) => r.doc.id)).toContain(2);
    expect(bm25('éviter le désordre des clics d’une personne')).toHaveLength(0);
  });
});

describe('révision espacée', () => {
  it('programme une erreur au lendemain et espace les bonnes réponses', () => {
    expect(nextReview(undefined, false, '2026-12-09')).toEqual({ box: 0, due: '2026-12-10' });
    expect(nextReview({ box: 0, due: '2026-12-10' }, true, '2026-12-10')).toEqual({ box: 1, due: '2026-12-13' });
    expect(nextReview({ box: 4, due: 'x' }, true, '2026-12-10')).toBeNull();
    expect(nextReview(undefined, true)).toBeNull();
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
  });
});

describe('glossaire', () => {
  it('chaque terme renvoie à une leçon existante', () => {
    const ids = new Set(LESSONS.map((l) => l.id));
    for (const g of glossaire as { terme: string; lecon: string; def: string }[]) {
      expect(ids.has(g.lecon), g.terme).toBe(true);
      expect(g.def.length, g.terme).toBeGreaterThan(20);
    }
  });
});
