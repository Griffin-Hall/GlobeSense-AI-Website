import { useMemo, useState } from 'react';
import { Award, CalendarDays, Shield, Sun, Wallet } from 'lucide-react';
import {
  MONTH_SHORT,
  bestTimeToVisit,
  monthComfortScore,
  type DestinationDetail,
} from '@voyage-matcher/shared';
import { cn, formatBudget } from '@/lib/utils';

const VIBES: Array<{ tag: string; label: string }> = [
  { tag: 'beach', label: 'Beaches' },
  { tag: 'cultural', label: 'Culture' },
  { tag: 'foodie', label: 'Food' },
  { tag: 'nightlife', label: 'Nightlife' },
  { tag: 'nature', label: 'Nature' },
  { tag: 'adventure', label: 'Adventure' },
  { tag: 'romantic', label: 'Romance' },
  { tag: 'family-friendly', label: 'Families' },
];

interface Verdict {
  icon: typeof Award;
  title: string;
  winner: string;
  detail: string;
}

/** Side-by-side verdicts computed from the destinations' own data. No AI involved. */
export function CompareVerdicts({ destinations }: { destinations: DestinationDetail[] }) {
  const [month, setMonth] = useState(() => new Date().getMonth() + 1);

  const verdicts = useMemo(() => {
    const result: Verdict[] = [];

    const withCosts = destinations.filter((d) => d.costs);
    if (withCosts.length >= 2) {
      const cheapest = [...withCosts].sort((a, b) => a.costs!.dailyBudgetMid - b.costs!.dailyBudgetMid)[0];
      result.push({
        icon: Wallet,
        title: 'Cheapest',
        winner: cheapest.city,
        detail: `${formatBudget(cheapest.costs!.dailyBudgetMid)}/day mid-range, about ${formatBudget(cheapest.costs!.dailyBudgetMid * 7)} a week`,
      });
    }

    const withSafety = destinations.filter((d) => d.safety);
    if (withSafety.length >= 2) {
      const safest = [...withSafety].sort((a, b) => b.safety!.safetyScore - a.safety!.safetyScore)[0];
      result.push({
        icon: Shield,
        title: 'Safest',
        winner: safest.city,
        detail: `Safety score ${safest.safety!.safetyScore}/100`,
      });
    }

    const inMonth = destinations
      .map((d) => ({ d, w: d.weather.find((entry) => entry.month === month) }))
      .filter((x) => x.w);
    if (inMonth.length >= 2) {
      const best = [...inMonth].sort((a, b) => monthComfortScore(b.w!) - monthComfortScore(a.w!))[0];
      result.push({
        icon: Sun,
        title: `Best weather in ${MONTH_SHORT[month - 1]}`,
        winner: best.d.city,
        detail: `${Math.round(best.w!.avgTempC)}°C, ${Math.round(best.w!.avgRainfallMm)} mm rain`,
      });
    }

    const withAll = destinations.filter((d) => d.costs && d.safety && d.weather.length === 12);
    if (withAll.length >= 2) {
      const score = (d: DestinationDetail) => {
        const comfort = bestTimeToVisit(d.weather).scores[month - 1];
        const cheapness = 1 - Math.min(1, d.costs!.dailyBudgetMid / 300);
        return 0.4 * comfort + 0.3 * cheapness + 0.3 * (d.safety!.safetyScore / 100);
      };
      const overall = [...withAll].sort((a, b) => score(b) - score(a))[0];
      result.push({
        icon: Award,
        title: `Best all-round in ${MONTH_SHORT[month - 1]}`,
        winner: overall.city,
        detail: 'Weather, cost and safety combined',
      });
    }

    return result;
  }, [destinations, month]);

  const vibeRows = VIBES.map(({ tag, label }) => ({
    label,
    cities: destinations.filter((d) => d.tags.some((t) => t.tag === tag)).map((d) => d.city),
  })).filter((row) => row.cities.length > 0 && row.cities.length < destinations.length);

  if (destinations.length < 2) return null;

  return (
    <section className="my-6 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-white">Quick verdicts</h2>
          <p className="text-xs text-slate-500">Worked out from weather, cost and safety data</p>
        </div>
        <label className="flex items-center gap-2 text-xs text-slate-400">
          <CalendarDays className="h-4 w-4" />
          Travelling in
          <select
            value={month}
            onChange={(event) => setMonth(Number(event.target.value))}
            className="rounded-lg border border-white/[0.1] bg-canvas px-2 py-1 text-slate-200"
          >
            {MONTH_SHORT.map((name, i) => (
              <option key={name} value={i + 1}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {verdicts.map(({ icon: Icon, title, winner, detail }) => (
          <div key={title} className="rounded-xl border border-white/[0.06] bg-white/[0.03] p-4">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-slate-500">
              <Icon className="h-3.5 w-3.5 text-voyage-400" />
              {title}
            </div>
            <p className="mt-2 font-display text-lg font-semibold text-white">{winner}</p>
            <p className="mt-1 text-xs text-slate-400">{detail}</p>
          </div>
        ))}
      </div>

      {vibeRows.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {vibeRows.map((row) => (
            <span
              key={row.label}
              className={cn('rounded-full border border-white/[0.08] px-3 py-1 text-xs text-slate-300')}
            >
              <span className="text-slate-500">{row.label}:</span> {row.cities.join(', ')}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
