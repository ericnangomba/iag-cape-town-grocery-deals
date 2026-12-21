import type { BasketLine, Deal } from './types';

export function savingZar(deal: Deal): number | null {
  if (deal.normalPriceZar == null) return null;
  return Math.max(0, round2(deal.normalPriceZar - deal.dealPriceZar));
}

export function savingPct(deal: Deal): number | null {
  if (deal.normalPriceZar == null || deal.normalPriceZar === 0) return null;
  return round1((savingZar(deal)! / deal.normalPriceZar) * 100);
}

export function round2(n: number) { return Math.round(n * 100) / 100; }
export function round1(n: number) { return Math.round(n * 10) / 10; }
export function formatZar(n: number) { return `R ${n.toFixed(2)}`; }

export function freshness(lastCheckedAt: string, now = new Date()): 'fresh' | 'stale' | 'expired' {
  const ageHours = (now.getTime() - new Date(lastCheckedAt).getTime()) / 36e5;
  if (ageHours <= 12) return 'fresh';
  if (ageHours <= 48) return 'stale';
  return 'expired';
}

export function basketTotals(lines: BasketLine[], deals: Deal[]) {
  const byId = new Map(deals.map(d => [d.dealId, d]));
  let totalNormal = 0;
  let totalDeal = 0;
  let knownLines = 0;
  const shopSaving = new Map<string, { zar: number; pct: number; items: number }>();

  for (const line of lines) {
    const deal = byId.get(line.dealId);
    if (!deal) continue;
    totalDeal += deal.dealPriceZar * line.quantity;
    const sz = savingZar(deal);
    if (sz != null) {
      totalNormal += (deal.normalPriceZar ?? deal.dealPriceZar) * line.quantity;
      knownLines += line.quantity;
      const cur = shopSaving.get(deal.retailer) || { zar: 0, pct: 0, items: 0 };
      shopSaving.set(deal.retailer, {
        zar: round2(cur.zar + sz * line.quantity),
        pct: 0,
        items: cur.items + line.quantity,
      });
    }
  }

  const ranking = Array.from(shopSaving.entries())
    .map(([retailer, v]) => ({
      retailer,
      savingZar: v.zar,
      covered: v.items,
      savingPct: totalNormal > 0 ? round1((v.zar / totalNormal) * 100) : 0,
    }))
    .sort((a, b) => b.savingZar - a.savingZar || b.savingPct - a.savingPct || b.covered - a.covered);

  return {
    totalNormal: round2(totalNormal),
    totalDeal: round2(totalDeal),
    totalSaving: round2(totalNormal - totalDeal),
    totalPct: totalNormal > 0 ? round1(((totalNormal - totalDeal) / totalNormal) * 100) : 0,
    knownLines,
    ranking,
  };
}
