import { useState } from 'react';
import { Calculator } from 'lucide-react';
import { formatBudget } from '@/lib/utils';

/** Rough trip total for the chosen travel style: days × travellers × daily cost. Flights not included. */
export function TripCostCalculator({ dailyCost, styleLabel }: { dailyCost: number; styleLabel: string }) {
  const [days, setDays] = useState(7);
  const [people, setPeople] = useState(1);
  const total = dailyCost * days * people;

  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
      <div className="mb-3 flex items-center gap-2 text-sm font-medium text-white">
        <Calculator className="h-4 w-4 text-aurora-light" />
        Estimate your trip
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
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
        <label className="block text-xs text-slate-400">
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
        <div className="text-left sm:text-right">
          <p className="font-display text-2xl font-bold text-white">{formatBudget(total)}</p>
          <p className="text-[11px] text-slate-500">{styleLabel}, excluding flights</p>
        </div>
      </div>
    </div>
  );
}
