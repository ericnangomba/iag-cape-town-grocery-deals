import { useEffect, useMemo, useState } from 'react';
import { sampleDeals } from './data/sampleDeals';
import type { BasketLine, Category, Deal } from './lib/types';
import { CATEGORIES } from './lib/types';
import { basketTotals, formatZar, freshness, savingPct, savingZar } from './lib/calc';
import { defaultBudgetState, monthlyBudgetSummary, normalizeBudgetState } from './lib/budget';
import type { BudgetLine as MonthlyBudgetLine, BudgetSummary as MonthlyBudgetSummary, LocalBudgetState, UsualGrocery } from './lib/budget';

const LAST_CHECKED = '2026-12-21T07:00:00+02:00';
const BUDGET_STORAGE_KEY = 'ctdeals-preview-budget-v1';

/* Built from the sample deals, so the card rail stays honest if the data changes. */
const REWARD_SHOPS = Array.from(
  new Map(
    sampleDeals
      .filter((d) => d.promoType === 'rewards' && d.rewardsProgram)
      .map((d) => [d.retailer, d.rewardsProgram as string])
  ).entries()
).map(([retailer, program]) => ({ retailer, program }));
const REWARD_DEAL_COUNT = sampleDeals.filter((d) => d.promoType === 'rewards').length;

type AccountMode = 'guest' | 'signed-in';
type BudgetEntry = 'signin' | 'signup';
type IconName = 'cart'|'check'|'clock'|'warn'|'plus'|'minus'|'copy'|'tag'|'pin'|'spark'|'install'|'card'|'user'|'wallet'|'trend';

function fmtChecked(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString('en-ZA', { day:'2-digit', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit', hour12:false, timeZone:'Africa/Johannesburg' }) + ' SAST';
}
function fmtShort(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString('en-ZA', { day:'2-digit', month:'short', hour:'2-digit', minute:'2-digit', hour12:false, timeZone:'Africa/Johannesburg' });
}

function Icon({ name }: { name: IconName }) {
  const common = { width:16, height:16, viewBox:'0 0 24 24', fill:'none', stroke:'currentColor', strokeWidth:1.7, strokeLinecap:'round' as const, strokeLinejoin:'round' as const, 'aria-hidden':true };
  switch(name){
    case 'cart': return <svg {...common}><path d="M3 5h2l2 11h10l2-8H7"/><circle cx="9" cy="19" r="1.2" fill="currentColor" stroke="none"/><circle cx="16" cy="19" r="1.2" fill="currentColor" stroke="none"/></svg>;
    case 'check': return <svg {...common}><path d="M4 12.5l5 5L20 6.5"/></svg>;
    case 'clock': return <svg {...common}><circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/></svg>;
    case 'warn': return <svg {...common}><path d="M12 3l9 16H3l9-16z"/><path d="M12 9v4"/><circle cx="12" cy="16" r=".8" fill="currentColor" stroke="none"/></svg>;
    case 'plus': return <svg {...common}><path d="M12 5v14M5 12h14"/></svg>;
    case 'minus': return <svg {...common}><path d="M5 12h14"/></svg>;
    case 'copy': return <svg {...common}><rect x="9" y="9" width="10" height="10" rx="2"/><path d="M7 15H6a2 2 0 01-2-2V6a2 2 0 012-2h7a2 2 0 012 2v1"/></svg>;
    case 'tag': return <svg {...common}><path d="M20 13.5 13.5 20 4 10.5V4h6.5L20 13.5z"/><circle cx="8" cy="8" r="1.2" fill="currentColor" stroke="none"/></svg>;
    case 'pin': return <svg {...common}><path d="M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.4"/></svg>;
    case 'spark': return <svg {...common}><path d="M12 3l1.8 6.2L20 11l-6.2 1.8L12 19l-1.8-6.2L4 11l6.2-1.8L12 3z"/></svg>;
    case 'install': return <svg {...common}><path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 20h16"/></svg>;
    case 'card': return <svg {...common}><rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10.5h18"/><path d="M7 15h4"/></svg>;
    case 'user': return <svg {...common}><circle cx="12" cy="8" r="3.5"/><path d="M5 20c.8-3.5 3.4-5.5 7-5.5s6.2 2 7 5.5"/></svg>;
    case 'wallet': return <svg {...common}><rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10h18"/><path d="M16 14.5h2"/></svg>;
    case 'trend': return <svg {...common}><path d="M4 17l5-5 3.5 3.5L20 8"/><path d="M15 8h5v5"/></svg>;
  }
}

/* One lockup, reused in header, hero and footer. The tail is deliberately smaller. */
function NameLockup({ compact = false }: { compact?: boolean }) {
  return (
    <span className={`name-lockup ${compact ? 'name-lockup--compact' : ''}`}>
      <span className="name-lead">IAG Cape Town Grocery</span>{' '}
      <span className="name-tail">Deals &amp; Discounts</span>
    </span>
  );
}

/* Original, non-retailer stamp marks. Shapes are geometric, not copied logos. */
function ShopStamp({ retailer }: { retailer: Deal['retailer'] }) {
  const cfg = retailer === 'Checkers'
    ? { cls:'stamp-checkers', sub:'Xtra Savings', glyph:<><path d="M16 4 28 16 16 28 4 16 16 4z"/><path d="M16 9v14M9 16h14"/></> }
    : retailer === 'Pick n Pay'
      ? { cls:'stamp-pnp', sub:'Smart Shopper', glyph:<><circle cx="16" cy="16" r="12"/><circle cx="11" cy="16" r="2"/><circle cx="16" cy="16" r="2"/><circle cx="21" cy="16" r="2"/></> }
      : { cls:'stamp-shoprite', sub:'Everyday low prices', glyph:<><path d="M16 3 27 9.5v13L16 29 5 22.5v-13L16 3z"/><path d="M10 16h12M16 10v12"/></> };
  return (
    <div className="shop-stamp" aria-label={`Retailer ${retailer}`}>
      <svg className={`stamp-glyph ${cfg.cls}`} viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{cfg.glyph}</svg>
      <div className="stamp-copy">
        <span className="stamp-name">{retailer}</span>
        <span className="stamp-sub">{cfg.sub}</span>
      </div>
    </div>
  );
}

/* Illustrative card art only. Original abstract geometry; no retailer logo or card artwork. */
function RewardCardVisual({ retailer, program }: { retailer: string; program: string }) {
  const tone = retailer === 'Checkers' ? 'light' : 'dark';
  return (
    <div className={`sample-card sample-card--${tone}`} role="img" aria-label={`Illustrative sample card for ${retailer} ${program}. Not official card artwork.`}>
      <div className="sample-card-top">
        <span>Sample card · Illustrative</span>
        <span className="sample-card-mark" aria-hidden="true" />
      </div>
      <div className="sample-card-middle">
        <span className="sample-card-retailer">{retailer}</span>
        <span className="sample-card-program">{program}</span>
      </div>
      <div className="sample-card-bottom">
        <span>Not official artwork</span>
        <span>check shop terms</span>
      </div>
    </div>
  );
}

function DealTypeChip({ deal }: { deal: Deal }) {
  if (deal.promoType === 'rewards') return <span className="chip chip-rewards"><Icon name="check" />Rewards card{deal.rewardsProgram ? ` · ${deal.rewardsProgram}` : ''}</span>;
  if (deal.promoType === 'multibuy') return <span className="chip chip-multibuy"><Icon name="tag" />Multibuy deal</span>;
  return <span className="chip chip-general"><Icon name="check" />General sale · no card needed</span>;
}

function FreshnessChip({ iso }: { iso: string }) {
  const f = freshness(iso, new Date('2026-12-21T08:00:00+02:00'));
  if (f === 'stale') return <span className="chip chip-stale"><Icon name="clock" />Stale check</span>;
  return <span className="chip chip-fresh"><Icon name="clock" />Fresh</span>;
}

function DealCard({ deal, onAdd, onCompare, inBasket, index }: { deal: Deal; onAdd: () => void; onCompare: () => void; inBasket: boolean; index: number }) {
  const sz = savingZar(deal);
  const sp = savingPct(deal);
  return (
    <article className="deal-card" aria-label={`${deal.brand} ${deal.productName} at ${deal.retailer}`} style={{ animationDelay: `${Math.min(index, 14) * 40}ms` }}>
      <div className="product-frame">
        <span className="product-category">{deal.category}</span>
        <img src={deal.image} alt={`${deal.brand} ${deal.productName} ${deal.size}`} width="132" height="132" />
      </div>
      <div className="deal-main">
        <div className="deal-top">
          <div className="deal-id">
            <div className="deal-eyebrow">{deal.brand} <span>·</span> {deal.size}</div>
            <h3 className="deal-name">{deal.productName}</h3>
          </div>
          <div className="deal-prices">
            {deal.normalPriceZar != null ? <span className="deal-was">Was {formatZar(deal.normalPriceZar)}</span> : null}
            <span className="deal-now">{formatZar(deal.dealPriceZar)}</span>
            {sz != null ? <strong className="deal-save">Save {formatZar(sz)}{sp != null ? ` (${sp.toFixed(1)}%)` : ''}</strong> : null}
          </div>
        </div>
        <div className="deal-line">
          <span>{deal.storeScope}</span>
          <span>·</span>
          <span>{fmtShort(deal.lastCheckedAt)}</span>
        </div>
        <div className="deal-meta">
          <DealTypeChip deal={deal} />
          {deal.promoCode ? <span className="chip chip-code">Code: {deal.promoCode}</span> : null}
          {deal.unitNote ? <span className="unit-note">{deal.unitNote}</span> : null}
          <FreshnessChip iso={deal.lastCheckedAt} />
        </div>
        <button className={`btn ${inBasket ? 'btn-tertiary' : 'btn-primary'}`} onClick={onAdd} aria-label={inBasket ? `Remove ${deal.productName} from basket` : `Add ${deal.productName} to basket`}>
          <Icon name={inBasket ? 'check' : 'cart'} />{inBasket ? 'Added' : 'Add to basket'}
        </button>
      </div>
    </article>
  );
}

function CompareSection({ category, deals }: { category: Category | null; deals: Deal[] }) {
  const items = deals.filter(d => d.category === category && d.confidence === 'confirmed');
  const best = items.reduce((acc, d) => {
    const sz = savingZar(d);
    if (sz == null) return acc;
    if (!acc || sz > acc.savingZar) return { dealId: d.dealId, savingZar: sz };
    return acc;
  }, null as { dealId: string; savingZar: number } | null);

  if (items.length === 0) return null;

  return (
    <section className="compare-section" aria-label={`Compare ${category}`}>
      <div className="panel-head">
        <div className="panel-kicker"><Icon name="tag" /> Compare category</div>
        <h2>{category}</h2>
        <p>Same-staple offers across Cape Town shops. Saving = was − now, per labelled pack size.</p>
      </div>
      <div className="compare-grid">
        {items.map(d => {
          const sz = savingZar(d); const sp = savingPct(d); const isBest = best?.dealId === d.dealId;
          return (
            <div key={d.dealId} className={`compare-card ${isBest ? 'best' : ''}`}>
              <div className="compare-best">{isBest ? <><Icon name="spark" /> Best saving in category</> : ''}</div>
              <ShopStamp retailer={d.retailer} />
              <div className="compare-name">{d.brand} {d.productName}</div>
              <div className="compare-line">{d.size}</div>
              <div className="compare-price">{formatZar(d.dealPriceZar)}</div>
              <div className="compare-save">{sz != null && sp != null ? `Save ${formatZar(sz)} (${sp.toFixed(1)}%)` : 'Saving unknown'}</div>
              <div className="compare-line">Was: {d.normalPriceZar != null ? formatZar(d.normalPriceZar) : 'Not confirmed'}</div>
              <div className="compare-line"><DealTypeChip deal={d} /></div>
              {d.promoCode ? <div className="compare-line"><span className="chip chip-code">Code: {d.promoCode}</span></div> : null}
              <div className="compare-line">Checked {fmtShort(d.lastCheckedAt)}</div>
              {d.unitNote ? <div className="unit-note">{d.unitNote}</div> : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function InstallButton() {
  const [prompt, setPrompt] = useState<Event | null>(null);
  const [installed, setInstalled] = useState(false);
  useEffect(() => {
    const onPrompt = (e: Event) => { e.preventDefault(); setPrompt(e); };
    const onInstalled = () => { setInstalled(true); setPrompt(null); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', onInstalled); };
  }, []);
  if (installed) return <span className="install-note"><Icon name="check" /> Installed</span>;
  if (!prompt) return null;
  return <button className="btn btn-install" onClick={async () => {
    const e = prompt as Event & { prompt?: () => Promise<void> };
    await e.prompt?.(); setPrompt(null);
  }}><Icon name="install" />Install app</button>;
}

function BudgetMetric({ label, value, note, accent = false }: { label: string; value: string; note: string; accent?: boolean }) {
  return (
    <div className={`budget-metric ${accent ? 'budget-metric--accent' : ''}`}>
      <div className="budget-metric-label">{label}</div>
      <div className="budget-metric-value">{value}</div>
      <div className="budget-metric-note">{note}</div>
    </div>
  );
}

function BudgetUsualRow({ line, onQtyChange, onRemove }: {
  line: MonthlyBudgetLine;
  onQtyChange: (dealId: string, delta: number) => void;
  onRemove: (dealId: string) => void;
}) {
  const label = `${line.deal.brand} ${line.deal.productName}`;
  return (
    <div className="budget-usual-row">
      <div>
        <div className="budget-usual-name">{label}</div>
        <div className="budget-usual-meta">
          <span>{line.deal.size}</span>
          <span>·</span>
          <span>{line.deal.retailer}</span>
          <span>·</span>
          <DealTypeChip deal={line.deal} />
        </div>
      </div>
      <div className="budget-usual-numbers">
        <span className="mono">{formatZar(line.normalMonthly / line.monthlyQty)} → {formatZar(line.dealMonthly / line.monthlyQty)}</span>
        <strong>Save {formatZar(line.savingMonthly)}/mth</strong>
        <div className="budget-qty-controls">
          <button type="button" className="budget-qty-btn" onClick={() => onQtyChange(line.deal.dealId, -1)} disabled={line.monthlyQty <= 1} aria-label={`Decrease ${label} monthly quantity`}><Icon name="minus" /></button>
          <span aria-live="polite">{line.monthlyQty}/mth</span>
          <button type="button" className="budget-qty-btn" onClick={() => onQtyChange(line.deal.dealId, 1)} aria-label={`Increase ${label} monthly quantity`}><Icon name="plus" /></button>
          <button type="button" className="budget-remove" onClick={() => onRemove(line.deal.dealId)} aria-label={`Remove ${label} from usual groceries`}>Remove</button>
        </div>
      </div>
    </div>
  );
}

function BudgetSection({ mode, notice, summary, budgetInput, addableDeals, onBudgetInput, onQtyChange, onAddUsual, onRemoveUsual, onEnter, onExit }: {
  mode: AccountMode;
  notice: string | null;
  summary: MonthlyBudgetSummary;
  budgetInput: string;
  addableDeals: Deal[];
  onBudgetInput: (value: string) => void;
  onQtyChange: (dealId: string, delta: number) => void;
  onAddUsual: (dealId: string) => void;
  onRemoveUsual: (dealId: string) => void;
  onEnter: (entry: BudgetEntry) => void;
  onExit: () => void;
}) {
  const monthlyBudget = Math.max(0, Number(budgetInput) || 0);
  const hasBudget = budgetInput.trim() !== '' && monthlyBudget > 0;
  const usedPct = hasBudget ? Math.min(100, (summary.dealMonthly / monthlyBudget) * 100) : 0;
  const remaining = monthlyBudget - summary.dealMonthly;
  const progressLabel = hasBudget
    ? `Tracked usual items use ${usedPct.toFixed(0)} percent of the monthly budget`
    : 'Enter a monthly budget above R 0 to see budget use';

  return (
    <section id="budget" className="budget-section" aria-labelledby="budget-title">
      <div className="budget-head">
        <div>
          <div className="panel-kicker"><Icon name="wallet" /> Household budget · preview</div>
          <h2 id="budget-title">Monthly Grocery Budget</h2>
          <p>Sample household, sample prices, local preview state. Compare as a guest, or open a sample account to see what current sales mean for usual groceries.</p>
        </div>
        <div className="budget-mode">
          <span className={`mode-pill ${mode === 'guest' ? 'mode-guest' : 'mode-signed'}`}>
            <Icon name={mode === 'guest' ? 'user' : 'check'} />
            {mode === 'guest' ? 'Guest mode' : 'Signed in · sample'}
          </span>
        </div>
      </div>

      {mode === 'guest' ? (
        <div className="budget-guest">
          <div>
            <h3>Compare now. Track later.</h3>
            <p>Guest mode is fully usable: deal comparison, was/now prices, source checks and the basket calculator need no account. Open the sample account view only if you want to see the monthly estimate.</p>
          </div>
          <div className="budget-guest-actions">
            <button className="btn btn-primary" onClick={() => document.getElementById('deals')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}><Icon name="tag" />Continue as guest</button>
            <button className="btn btn-secondary" onClick={() => onEnter('signin')}><Icon name="user" />Sign in (preview)</button>
            <button className="btn btn-tertiary" onClick={() => onEnter('signup')}>Create sample account</button>
            <span className="budget-disclaimer">Preview only · no real login · no details sent</span>
          </div>
        </div>
      ) : (
        <div className="budget-signed">
          <div className="budget-signed-top">
            <div className="panel-kicker"><Icon name="user" /> Signed-in advantage · sample household of 4</div>
            <button className="btn btn-tertiary btn-small" onClick={onExit}>Sign out</button>
          </div>
          {notice ? <div className="budget-notice" role="status"><Icon name="check" />{notice}</div> : null}

          <div className="budget-grid">
            <div className="budget-panel">
              <div className="panel-kicker">Monthly expenses</div>
              <h3>Your sample monthly plan</h3>
              <label className="budget-input-label" htmlFor="monthly-budget-input">
                <span>Monthly grocery budget</span>
                <span className="budget-input-shell">
                  <span aria-hidden="true">R</span>
                  <input id="monthly-budget-input" type="number" min="0" step="50" value={budgetInput} onChange={e => onBudgetInput(e.target.value)} aria-describedby="budget-input-help" />
                </span>
              </label>
              <div className="budget-progress-head">
                <span>{hasBudget
                  ? remaining >= 0
                    ? `${formatZar(remaining)} left for other groceries`
                    : `${formatZar(Math.abs(remaining))} over this budget`
                  : 'Enter a budget to see how your usual list fits'}</span>
                <strong>{formatZar(summary.dealMonthly)} / {hasBudget ? formatZar(monthlyBudget) : 'not set'}</strong>
              </div>
              <div className="budget-progress" role="img" aria-label={progressLabel}>
                <span style={{ width: `${usedPct}%` }} />
              </div>
              <p className="budget-small" id="budget-input-help">{hasBudget
                ? `${summary.trackedItems} tracked usual items are counted. Other groceries are outside this estimate.`
                : 'Add an amount above R 0 to calculate budget use. Your usual list still drives the savings below.'}</p>
            </div>

            <div className="budget-panel budget-metrics">
              <BudgetMetric label="Normal monthly cost" value={formatZar(summary.normalMonthly)} note={`${summary.trackedItems} usual items`} />
              <BudgetMetric label="Deal-price estimate" value={formatZar(summary.dealMonthly)} note="Sample deals, not live prices" />
              <BudgetMetric label="Estimated monthly saving" value={formatZar(summary.savingMonthly)} note={`${summary.savingPct.toFixed(1)}% of normal cost`} />
              <BudgetMetric label="6-month projection" value={formatZar(summary.projection6Month)} note="If the same deals repeat" accent />
            </div>
          </div>

          <div className="budget-usual">
            <div className="budget-usual-head">
              <div>
                <div className="panel-kicker"><Icon name="card" /> Usual groceries</div>
                <h3>On sale for your usual list</h3>
                <p className="budget-usual-sub">{summary.lines.length} sale alert{summary.lines.length === 1 ? '' : 's'} from your saved usual list. Change a quantity and the figures update.</p>
              </div>
              <span className="budget-estimate-tag">Estimate · sample data</span>
            </div>
            {summary.lines.length === 0
              ? <div className="budget-usual-empty">No usual items tracked yet. Add a sample staple below to see sale alerts.</div>
              : summary.lines.map(line => (
                  <BudgetUsualRow key={line.deal.dealId} line={line} onQtyChange={onQtyChange} onRemove={onRemoveUsual} />
                ))}
            <label className="budget-add-usual" htmlFor="add-usual-item">
              <span>Add a sample staple to your usual list</span>
              <select id="add-usual-item" value="" onChange={e => { if (e.target.value) onAddUsual(e.target.value); }}>
                <option value="">Choose a staple…</option>
                {addableDeals.map(d => <option key={d.dealId} value={d.dealId}>{d.brand} {d.productName} · {d.size} · {d.retailer}</option>)}
              </select>
            </label>
            <p className="budget-math"><Icon name="trend" /> Math: (normal price − deal price) × usual monthly quantity, summed. Change quantities or the monthly budget to recalculate. 6-month projection = monthly saving × 6, assuming the same deals repeat. No live scraping; store availability and reward terms may vary.</p>
          </div>
        </div>
      )}
    </section>
  );
}

export function App() {
  const [category, setCategory] = useState<'All deals' | Category>('All deals');
  const [sort, setSort] = useState<'saving' | 'price' | 'checked'>('saving');
  const [basket, setBasket] = useState<BasketLine[]>([]);
  const [compareCategory, setCompareCategory] = useState<Category | null>(null);
  const [copied, setCopied] = useState(false);
  const [accountMode, setAccountMode] = useState<AccountMode>('guest');
  const [budgetNotice, setBudgetNotice] = useState<string | null>(null);
  const [budgetState, setBudgetState] = useState<LocalBudgetState>(() => {
    if (typeof window === 'undefined') return defaultBudgetState();
    try {
      const saved = window.localStorage.getItem(BUDGET_STORAGE_KEY);
      return saved ? normalizeBudgetState(JSON.parse(saved)) : defaultBudgetState();
    } catch {
      return defaultBudgetState();
    }
  });

  const { budgetInput, usualGroceries } = budgetState;
  const budgetSummary = useMemo(() => monthlyBudgetSummary(sampleDeals, usualGroceries), [usualGroceries]);
  const addableDeals = useMemo(() => sampleDeals.filter(d =>
    d.confidence === 'confirmed' && d.normalPriceZar != null && !usualGroceries.some(u => u.dealId === d.dealId)
  ), [usualGroceries]);

  useEffect(() => {
    try { window.localStorage.setItem(BUDGET_STORAGE_KEY, JSON.stringify(budgetState)); } catch { /* local save is optional */ }
  }, [budgetState]);

  const visible = useMemo(() => {
    let list = sampleDeals.filter(d => d.confidence === 'confirmed');
    if (category !== 'All deals') list = list.filter(d => d.category === category);
    list = [...list].sort((a,b) => {
      if (sort === 'saving') return (savingZar(b) ?? -1) - (savingZar(a) ?? -1) || a.dealPriceZar - b.dealPriceZar;
      if (sort === 'price') return a.dealPriceZar - b.dealPriceZar || (savingZar(b) ?? -1) - (savingZar(a) ?? -1);
      return b.lastCheckedAt.localeCompare(a.lastCheckedAt);
    });
    return list;
  }, [category, sort]);

  const totals = useMemo(() => basketTotals(basket, sampleDeals), [basket]);

  function addToBasket(dealId: string) {
    setBasket(prev => {
      const found = prev.find(l => l.dealId === dealId);
      if (found) return prev.map(l => l.dealId === dealId ? { ...l, quantity: l.quantity + 1 } : l);
      return [...prev, { dealId, quantity: 1 }];
    });
  }
  function changeQty(dealId: string, delta: number) {
    setBasket(prev => prev.map(l => l.dealId === dealId ? { ...l, quantity: l.quantity + delta } : l).filter(l => l.quantity > 0));
  }
  function clearBasket() { setBasket([]); }

  function setBudgetInput(value: string) {
    setBudgetState(prev => ({ ...prev, budgetInput: value }));
  }
  function changeUsualQty(dealId: string, delta: number) {
    setBudgetState(prev => ({
      ...prev,
      usualGroceries: prev.usualGroceries
        .map(item => item.dealId === dealId ? { ...item, monthlyQty: Math.max(1, Math.min(24, item.monthlyQty + delta)) } : item)
        .filter(item => item.monthlyQty > 0),
    }));
  }
  function addUsualGrocery(dealId: string) {
    setBudgetState(prev => prev.usualGroceries.some(item => item.dealId === dealId)
      ? prev
      : { ...prev, usualGroceries: [...prev.usualGroceries, { dealId, monthlyQty: 1 }] });
  }
  function removeUsualGrocery(dealId: string) {
    setBudgetState(prev => ({ ...prev, usualGroceries: prev.usualGroceries.filter(item => item.dealId !== dealId) }));
  }

  function enterBudget(entry: BudgetEntry) {
    setAccountMode('signed-in');
    setBudgetNotice(entry === 'signup'
      ? 'Sample account created locally for this preview. No details were sent or stored.'
      : 'Preview session opened with a sample household. No real login was used.');
  }
  function exitBudget() { setAccountMode('guest'); setBudgetNotice(null); }

  async function copySummary() {
    const top = totals.ranking[0];
    const lines = basket.map(l => {
      const d = sampleDeals.find(x => x.dealId === l.dealId);
      if (!d) return null;
      const sz = savingZar(d);
      return `- ${d.brand} ${d.productName} (${d.size}) @ ${d.retailer}: ${formatZar(d.dealPriceZar)}${sz!=null?` (save ${formatZar(sz)})`:''}${l.quantity>1?` x${l.quantity}`:''}`;
    }).filter(Boolean);
    const text = [
      `IAG Cape Town Grocery Deals & Discounts (preview sample, ${fmtChecked(LAST_CHECKED)})`,
      top ? `Best for this basket: ${top.retailer} — save ${formatZar(top.savingZar)} on ${top.covered} item(s).` : 'Basket: no priced savings yet.',
      `Total saving: ${formatZar(totals.totalSaving)} (${totals.totalPct.toFixed(1)}%) on ${totals.knownLines} item(s) with known normal price.`,
      ...lines,
      'Source/last checked shown per item in the app. Sample data only.'
    ].join('\n');
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(()=>setCopied(false), 1800); }
    catch { window.prompt('Copy summary:', text); }
  }

  const bestOverall = totals.ranking[0];
  const dealCount = visible.length;

  return (
    <div className="page">
      <header className="masthead">
        <div className="brand-block">
          <h1><NameLockup /></h1>
          <p className="brand-sub">Compare Cape Town staple deals — was/now prices, reward labels, source and last checked. Sample data preview.</p>
        </div>
        <div className="masthead-meta">
          <span>{dealCount} deal{dealCount === 1 ? '' : 's'} checked {fmtChecked(LAST_CHECKED)}</span>
          <span>·</span>
          <span>Prices in ZAR · Cape Town scope</span>
        </div>
      </header>

      <main className="workspace">
        <aside className="filters" aria-label="Filters">
          <div className="panel-kicker"><Icon name="tag" /> The board</div>
          <h2>Deal stream</h2>
          <div className="section-meta">{visible.length} deal{visible.length===1?'':'s'} · {category === 'All deals' ? 'all staples' : category}</div>
          <div className="filter-group">
            <label>Category</label>
            <select value={category} onChange={e => setCategory(e.target.value as any)}>
              <option value="All deals">All staples</option>
              {CATEGORIES.map((c: Category) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="filter-group">
            <label>Sort by</label>
            <select value={sort} onChange={e => setSort(e.target.value as any)}>
              <option value="saving">Biggest saving first</option>
              <option value="price">Lowest deal price first</option>
              <option value="checked">Most recently checked</option>
            </select>
          </div>
        </aside>

        <div className="deal-list">
          {visible.map((deal, index) => (
            <DealCard key={deal.dealId} deal={deal} index={index} inBasket={basket.some(b=>b.dealId===deal.dealId)} onAdd={()=>addToBasket(deal.dealId)} onCompare={()=>setCompareCategory(deal.category)} />
          ))}
          {visible.length === 0 && <div className="basket-empty">No confirmed deals in this view. Try “All deals”.</div>}
        </div>

        {compareCategory && <CompareSection category={compareCategory} deals={sampleDeals} />}
      </main>

      <aside id="basket" className="basket" aria-label="My basket">
        <div className="basket-head">
          <div className="panel-kicker"><Icon name="cart" /> Your ledger</div>
          <h2>My basket</h2>
          <p>Add deals to see your total saving and the best shop for your basket.</p>
        </div>
        {basket.length === 0 ? (
          <div className="basket-empty">Your basket is empty. Tap “Add to basket” on any deal above.</div>
        ) : (
          <>
            <div className="basket-lines">
              {basket.map(line => {
                const d = sampleDeals.find(x => x.dealId === line.dealId);
                if (!d) return null;
                const sz = savingZar(d);
                return (
                  <div key={line.dealId} className="basket-line">
                    <div className="basket-line-info">
                      <div className="basket-line-name">{d.brand} {d.productName}</div>
                      <div className="basket-line-meta">{d.size} · {d.retailer}</div>
                    </div>
                    <div className="basket-line-controls">
                      <button type="button" className="basket-qty-btn" onClick={() => changeQty(line.dealId, -1)} aria-label={`Decrease ${d.productName} quantity`}><Icon name="minus" /></button>
                      <span>{line.quantity}</span>
                      <button type="button" className="basket-qty-btn" onClick={() => changeQty(line.dealId, 1)} aria-label={`Increase ${d.productName} quantity`}><Icon name="plus" /></button>
                    </div>
                    <div className="basket-line-price">{formatZar(d.dealPriceZar * line.quantity)}{sz != null ? ` · Save ${formatZar(sz * line.quantity)}` : ''}</div>
                  </div>
                );
              })}
            </div>
            <div className="basket-totals">
              <div className="basket-total-row"><span>Normal total</span><span>{formatZar(totals.totalNormal)}</span></div>
              <div className="basket-total-row"><span>Deal total</span><span>{formatZar(totals.totalDeal)}</span></div>
              <div className="basket-total-row basket-total-row--saving"><span>You save</span><span>{formatZar(totals.totalSaving)} ({totals.totalPct.toFixed(1)}%)</span></div>
            </div>
            <div className="basket-rank">
              <h3>Best shop for this basket</h3>
              {bestOverall ? (
                <div className="rank-item rank-item--best">
                  <span>{bestOverall.retailer}</span>
                  <span>save {formatZar(bestOverall.savingZar)} on {bestOverall.covered} item(s)</span>
                </div>
              ) : null}
              {totals.ranking.slice(1).map(r => (
                <div key={r.retailer} className="rank-item">
                  <span>{r.retailer}</span>
                  <span>save {formatZar(r.savingZar)} on {r.covered} item(s)</span>
                </div>
              ))}
            </div>
            <div className="basket-actions">
              <button className="btn btn-primary" onClick={copySummary}><Icon name="copy" />{copied ? 'Copied' : 'Copy summary'}</button>
              <button className="btn btn-tertiary" onClick={clearBasket}>Clear</button>
            </div>
          </>
        )}
      </aside>

      <BudgetSection
        mode={accountMode}
        notice={budgetNotice}
        summary={budgetSummary}
        budgetInput={budgetInput}
        addableDeals={addableDeals}
        onBudgetInput={setBudgetInput}
        onQtyChange={changeUsualQty}
        onAddUsual={addUsualGrocery}
        onRemoveUsual={removeUsualGrocery}
        onEnter={enterBudget}
        onExit={exitBudget}
      />

      <footer className="page-foot">
        <div>
          <div className="panel-kicker"><Icon name="pin" /> Provenance</div>
          <div className="footer-brand"><NameLockup compact /> <span>· Preview</span></div>
          <h3>Source & freshness (preview)</h3>
          <ul className="source-list">
            <li>Checkers: <a href="https://www.checkers.co.za/specials" target="_blank" rel="noreferrer">checkers.co.za/specials</a></li>
            <li>Pick n Pay: <a href="https://www.pnp.co.za/catalogues" target="_blank" rel="noreferrer">pnp.co.za/catalogues</a></li>
            <li>Shoprite: <a href="https://www.shoprite.co.za/specials" target="_blank" rel="noreferrer">shoprite.co.za/specials</a></li>
          </ul>
          <p>Rewards-card prices are labelled — sign up directly with the shop if you want those prices. Promo codes appear only when present. Cape Town/store availability may vary. The monthly budget account is local sample state only: no real accounts, personal data or checkout.</p>
        </div>
        <div>
          <div className="panel-kicker"><Icon name="card" /> Reward cards (sample art)</div>
          <h3>Loyalty cards unlock labelled savings</h3>
          <div className="sample-card-rail">
            {REWARD_SHOPS.map(s => <RewardCardVisual key={`${s.retailer}-${s.program}`} retailer={s.retailer} program={s.program} />)}
          </div>
          <p>Illustrative sample cards only — not official retailer artwork. Check shop terms for real card prices.</p>
          <InstallButton />
        </div>
      </footer>
    </div>
  );
}
