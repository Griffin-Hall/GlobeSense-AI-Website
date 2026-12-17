import { useState } from 'react';
import { Calculator } from 'lucide-react';
import type { DestinationCosts } from '@voyage-matcher/shared';
import { cn, formatBudget } from '@/lib/utils';

const TIERS = [
  { key: 'dailyBudgetLow', label: 'Budget' },
  { key: 'dailyBudgetMid', label: 'Mid-range' },
  { key: 'dailyBudgetHigh', label: 'Luxury' },
] as const;

/** Rough trip total: days × travellers × daily cost for a style. Flights not included. */
export function TripCostCalculator({ costs }: { costs: DestinationCosts }) {
  const [days, setDays] = useState(7);
  const [people, setPeople] = useState(1);
  const [tier, setTier] = useState<(typeof TIERS)[number]['key']>('dailyBudgetMid');

  const total = costs[tier] * days * people;

  return (
    <div className="glass-card-premium p-5">
      <h3 className="mb-4 flex items-center gap-2 font-display font-semibold text-white">
        <Calculator className="h-4 w-4 text-aurora-light" />
        Trip cost estimate
      </h3>

      <div className="mb-3 flex gap-1.5">
        {TIERS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTier(t.key)}
            aria-pressed={tier === t.key}
            className={cn(
              'flex-1 rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors',
              tier === t.key
                ? 'border-voyage-400/50 bg-voyage-500/20 text-voyage-100'
                : 'border-white/[0.08] text-slate-400 hover:text-white',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      <label className="block text-xs text-slate-400">
        Days: <span className="font-semibold text-white">{days}</span>
        <input
          type="range"
          min={1}
          max={30}
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
          className="mt-1 w-full accent-sky-400"
        />
      </label>

      <label className="mt-2 block text-xs text-slate-400">
        Travellers: <span className="font-semibold text-white">{people}</span>
        <input
          type="range"
          min={1}
          max={6}
          value={people}
          onChange={(e) => setPeople(Number(e.target.value))}
          className="mt-1 w-full accent-sky-400"
        />
      </label>

      <div className="mt-4 rounded-xl bg-white/[0.04] p-3 text-center">
        <p className="font-display text-2xl font-bold text-white">{formatBudget(total)}</p>
        <p className="text-[11px] text-slate-500">
          {formatBudget(costs[tier])}/day per person, excluding flights
        </p>
      </div>
    </div>
  );
}
