import { describe, expect, it } from 'vitest';
import { sampleDeals } from '../data/sampleDeals';
import { defaultBudgetState, monthlyBudgetSummary, normalizeBudgetState } from './budget';

describe('monthly grocery budget estimate', () => {
  const summary = monthlyBudgetSummary();

  it('uses the six confirmed sample usual groceries', () => {
    expect(summary.lines).toHaveLength(6);
    expect(summary.trackedItems).toBe(12);
  });

  it('sums monthly saving from normal price minus deal price times usual quantity', () => {
    expect(summary.normalMonthly).toBe(608.88);
    expect(summary.dealMonthly).toBe(492.88);
    expect(summary.savingMonthly).toBe(116);
    expect(summary.savingPct).toBe(19.1);
  });

  it('projects six months only from the same monthly estimate', () => {
    expect(summary.projection6Month).toBe(696);
  });

  it('skips a deal when its normal price is not confirmed', () => {
    const first = summary.lines[0].deal;
    const altered = monthlyBudgetSummary([{ ...first, normalPriceZar: null }, ...summary.lines.slice(1).map(l => l.deal)]);
    expect(altered.lines).toHaveLength(5);
    expect(altered.savingMonthly).toBe(96);
  });

  it('handles an empty usual list with zeroed figures', () => {
    const empty = monthlyBudgetSummary(sampleDeals, []);
    expect(empty.lines).toHaveLength(0);
    expect(empty.dealMonthly).toBe(0);
    expect(empty.savingMonthly).toBe(0);
    expect(empty.projection6Month).toBe(0);
  });

  it('restores saved local state and ignores unknown or invalid usual items', () => {
    const saved = normalizeBudgetState({
      budgetInput: '4000',
      usualGroceries: [
        { dealId: 'pnp-maize-ace-2_5kg', monthlyQty: 3 },
        { dealId: 'not-a-real-deal', monthlyQty: 2 },
        { dealId: 'checkers-rice-tastic-2kg', monthlyQty: 0 },
      ],
    });
    expect(saved.budgetInput).toBe('4000');
    expect(saved.usualGroceries).toEqual([{ dealId: 'pnp-maize-ace-2_5kg', monthlyQty: 3 }]);
  });

  it('accepts an empty budget value so the UI can show its zero state', () => {
    expect(normalizeBudgetState({ budgetInput: '', usualGroceries: [] })).toEqual({ budgetInput: '', usualGroceries: [] });
    expect(normalizeBudgetState(null)).toEqual(defaultBudgetState());
  });
});
