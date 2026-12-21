import { sampleDeals } from '../data/sampleDeals';
import { round1, round2 } from './calc';
import type { Deal } from './types';

/* Preview sample habits. In the real-data step this list comes from Neon user_usual_groceries. */
export interface UsualGrocery {
  dealId: string;
  monthlyQty: number;
}

export const USUAL_GROCERIES: readonly UsualGrocery[] = [
  { dealId: 'pnp-maize-ace-2_5kg', monthlyQty: 2 },
  { dealId: 'checkers-rice-tastic-2kg', monthlyQty: 2 },
  { dealId: 'pnp-sugar-huletts-2kg', monthlyQty: 1 },
  { dealId: 'checkers-margarine-rama-500g', monthlyQty: 2 },
  { dealId: 'pnp-washing-omo-2kg', monthlyQty: 1 },
  { dealId: 'pnp-dairy-amasi-2l', monthlyQty: 4 },
];

export interface BudgetLine {
  deal: Deal;
  monthlyQty: number;
  normalMonthly: number;
  dealMonthly: number;
  savingMonthly: number;
  savingPct: number;
}

export interface BudgetSummary {
  lines: BudgetLine[];
  normalMonthly: number;
  dealMonthly: number;
  savingMonthly: number;
  savingPct: number;
  projection6Month: number;
  trackedItems: number;
}

/* Local preview state only. The same shape can later be loaded from Neon user rows. */
export interface LocalBudgetState {
  budgetInput: string;
  usualGroceries: UsualGrocery[];
}

export function defaultBudgetState(): LocalBudgetState {
  return {
    budgetInput: '3200',
    usualGroceries: USUAL_GROCERIES.map(item => ({ ...item })),
  };
}

export function normalizeBudgetState(value: unknown, deals: Deal[] = sampleDeals): LocalBudgetState {
  const fallback = defaultBudgetState();
  if (!value || typeof value !== 'object') return fallback;

  const raw = value as Record<string, unknown>;
  const budgetInput = typeof raw.budgetInput === 'string' ? raw.budgetInput
    : typeof raw.budgetInput === 'number' ? String(raw.budgetInput)
    : fallback.budgetInput;
  const safeBudgetInput = budgetInput === '' || /^\d+(\.\d{0,2})?$/.test(budgetInput) ? budgetInput : fallback.budgetInput;

  const known = new Set(
    deals.filter(d => d.confidence === 'confirmed' && d.normalPriceZar != null).map(d => d.dealId)
  );
  const usualGroceries = Array.isArray(raw.usualGroceries)
    ? raw.usualGroceries.flatMap((item): UsualGrocery[] => {
        if (!item || typeof item !== 'object') return [];
        const row = item as Record<string, unknown>;
        if (typeof row.dealId !== 'string' || !known.has(row.dealId)) return [];
        const qty = Number(row.monthlyQty);
        if (!Number.isFinite(qty) || qty < 1) return [];
        return [{ dealId: row.dealId, monthlyQty: Math.min(24, Math.floor(qty)) }];
      })
    : fallback.usualGroceries;

  return { budgetInput: safeBudgetInput, usualGroceries };
}

export function monthlyBudgetSummary(
  deals: Deal[] = sampleDeals,
  usualGroceries: readonly UsualGrocery[] = USUAL_GROCERIES
): BudgetSummary {
  const byId = new Map(deals.map(d => [d.dealId, d]));
  const lines: BudgetLine[] = [];

  for (const item of usualGroceries) {
    const deal = byId.get(item.dealId);
    if (!deal || deal.confidence !== 'confirmed' || deal.normalPriceZar == null) continue;
    const normalMonthly = round2(deal.normalPriceZar * item.monthlyQty);
    const dealMonthly = round2(deal.dealPriceZar * item.monthlyQty);
    const savingMonthly = round2(normalMonthly - dealMonthly);
    lines.push({
      deal,
      monthlyQty: item.monthlyQty,
      normalMonthly,
      dealMonthly,
      savingMonthly,
      savingPct: normalMonthly > 0 ? round1((savingMonthly / normalMonthly) * 100) : 0,
    });
  }

  const normalMonthly = round2(lines.reduce((sum, l) => sum + l.normalMonthly, 0));
  const dealMonthly = round2(lines.reduce((sum, l) => sum + l.dealMonthly, 0));
  const savingMonthly = round2(normalMonthly - dealMonthly);
  return {
    lines,
    normalMonthly,
    dealMonthly,
    savingMonthly,
    savingPct: normalMonthly > 0 ? round1((savingMonthly / normalMonthly) * 100) : 0,
    projection6Month: round2(savingMonthly * 6),
    trackedItems: lines.reduce((sum, l) => sum + l.monthlyQty, 0),
  };
}
