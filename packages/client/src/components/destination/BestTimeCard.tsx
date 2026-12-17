import { CalendarDays } from 'lucide-react';
import {
  MONTH_SHORT,
  bestTimeToVisit,
  formatMonthRanges,
  type MonthWeather,
} from '@voyage-matcher/shared';
import { cn } from '@/lib/utils';

/** "Best time to visit", worked out from the city's monthly weather. */
export function BestTimeCard({ weather }: { weather: MonthWeather[] }) {
  if (weather.length < 12) return null;
  const { bestMonths, avoidMonths, scores } = bestTimeToVisit(weather);

  return (
    <div className="glass-card-premium p-5">
      <h3 className="mb-1 flex items-center gap-2 font-display font-semibold text-white">
        <CalendarDays className="h-4 w-4 text-aurora-light" />
        Best time to visit
      </h3>
      <p className="text-lg font-semibold text-emerald-300">{formatMonthRanges(bestMonths)}</p>
      {avoidMonths.length > 0 && (
        <p className="text-xs text-slate-400">Toughest: {formatMonthRanges(avoidMonths)}</p>
      )}

      <div className="mt-4 grid grid-cols-12 gap-1" role="list" aria-label="Comfort by month">
        {scores.map((score, i) => {
          const month = i + 1;
          const isBest = bestMonths.includes(month);
          const isAvoid = avoidMonths.includes(month);
          return (
            <div key={month} role="listitem" className="flex flex-col items-center gap-1">
              <div className="flex h-10 w-full items-end">
                <div
                  className={cn(
                    'w-full rounded-sm',
                    isBest ? 'bg-emerald-400' : isAvoid ? 'bg-red-400/70' : 'bg-voyage-400/60',
                  )}
                  style={{ height: `${Math.max(6, Math.round(score * 40))}px` }}
                  title={`${MONTH_SHORT[i]}: comfort ${Math.round(score * 100)}/100`}
                />
              </div>
              <span className="text-[9px] text-slate-500">{MONTH_SHORT[i][0]}</span>
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-[11px] text-slate-500">
        From average temperature, rainfall and sunshine for each month.
      </p>
    </div>
  );
}
