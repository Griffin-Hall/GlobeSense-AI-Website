import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, CloudRain, Thermometer } from 'lucide-react';
import { MONTH_SHORT, type ApiResponse, type DestinationSummary } from '@voyage-matcher/shared';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { DestinationCard } from '@/components/destination/DestinationCard';
import { Skeleton } from '@/components/ui';

const MONTH_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const VIBES = [
  { tag: '', label: 'Anything' },
  { tag: 'beach', label: 'Beaches' },
  { tag: 'cultural', label: 'Culture' },
  { tag: 'foodie', label: 'Food' },
  { tag: 'nature', label: 'Nature' },
  { tag: 'adventure', label: 'Adventure' },
  { tag: 'nightlife', label: 'Nightlife' },
  { tag: 'romantic', label: 'Romance' },
  { tag: 'winter-sports', label: 'Snow' },
];

interface BestInMonth extends DestinationSummary {
  monthWeather: { avgTempC: number; avgRainfallMm: number; sunshineHours: number };
  comfortScore: number;
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'rounded-full border px-3 py-1.5 text-sm font-medium transition-colors',
        active
          ? 'border-voyage-400/50 bg-voyage-500/20 text-voyage-100'
          : 'border-white/[0.08] text-slate-400 hover:text-white hover:border-white/[0.15]',
      )}
    >
      {children}
    </button>
  );
}

/** "Where should I go in <month>?": destinations ranked by how pleasant that month is. */
export function WhenToGoPage() {
  const [params, setParams] = useSearchParams();
  const month = Math.min(12, Math.max(1, Number(params.get('month')) || new Date().getMonth() + 1));
  const tag = params.get('vibe') ?? '';

  const { data, isLoading, isError } = useQuery({
    queryKey: ['best-in', month, tag],
    queryFn: async () =>
      (
        await api.get<ApiResponse<BestInMonth[]>>(
          `/api/destinations/best-in/${month}${tag ? `?tag=${encodeURIComponent(tag)}` : ''}`,
        )
      ).data,
  });

  const update = (next: { month?: number; vibe?: string }) => {
    const p = new URLSearchParams(params);
    if (next.month) p.set('month', String(next.month));
    if (next.vibe !== undefined) {
      if (next.vibe) p.set('vibe', next.vibe);
      else p.delete('vibe');
    }
    setParams(p, { replace: true });
  };

  return (
    <div className="min-h-screen">
      <div className="container-narrow py-16">
        <div className="mb-3 flex items-center gap-2">
          <CalendarDays className="h-5 w-5 text-aurora-light" />
          <span className="text-sm font-medium text-slate-500">When to go</span>
        </div>
        <h1 className="font-display text-4xl font-bold tracking-tight text-white lg:text-5xl">
          Where to go in {MONTH_LONG[month - 1]}
        </h1>
        <p className="mt-3 max-w-xl text-slate-500">
          Ranked by how pleasant each place usually is that month: comfortable temperatures, little
          rain and plenty of sun.
        </p>

        <div className="mt-8 flex flex-wrap gap-2">
          {MONTH_SHORT.map((name, i) => (
            <Chip key={name} active={month === i + 1} onClick={() => update({ month: i + 1 })}>
              {name}
            </Chip>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {VIBES.map((v) => (
            <Chip key={v.label} active={tag === v.tag} onClick={() => update({ vibe: v.tag })}>
              {v.label}
            </Chip>
          ))}
        </div>

        <div className="mt-10">
          {isError ? (
            <p className="text-red-300">Could not load destinations. Refresh to try again.</p>
          ) : isLoading ? (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-72 rounded-2xl" />
              ))}
            </div>
          ) : !data?.length ? (
            <p className="text-slate-500">No destinations match that combination.</p>
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {data.map((destination, index) => (
                <div key={destination.id}>
                  <DestinationCard destination={destination} index={index} />
                  <div className="mt-2 flex items-center gap-4 px-1 text-xs text-slate-400">
                    <span className="flex items-center gap-1">
                      <Thermometer className="h-3.5 w-3.5 text-amber-400" />
                      {Math.round(destination.monthWeather.avgTempC)}°C
                    </span>
                    <span className="flex items-center gap-1">
                      <CloudRain className="h-3.5 w-3.5 text-voyage-400" />
                      {Math.round(destination.monthWeather.avgRainfallMm)} mm
                    </span>
                    <span
                      className={cn(
                        'ml-auto font-medium',
                        destination.comfortScore >= 0.95
                          ? 'text-emerald-300'
                          : destination.comfortScore >= 0.8
                            ? 'text-sky-300'
                            : 'text-slate-400',
                      )}
                    >
                      {destination.comfortScore >= 0.95
                        ? 'Ideal weather'
                        : destination.comfortScore >= 0.8
                          ? 'Great weather'
                          : destination.comfortScore >= 0.6
                            ? 'Good weather'
                            : 'Mixed weather'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default WhenToGoPage;
