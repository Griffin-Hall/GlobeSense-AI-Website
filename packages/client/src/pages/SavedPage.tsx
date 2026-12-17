import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { SignedIn, SignedOut, SignInButton } from '@clerk/clerk-react';
import { Bookmark, History, MapPin, Search, SlidersHorizontal, Trash2 } from 'lucide-react';
import { VIBE_TAGS, type UpdatePreferencesRequest } from '@voyage-matcher/shared';
import { Badge, Button, Card, Image, Skeleton } from '@/components/ui';
import { authEnabled } from '@/lib/auth';
import { cn, formatScore } from '@/lib/utils';
import {
  useDeleteMatch,
  usePreferences,
  useSavedMatches,
  useSearchHistory,
  useUpdatePreferences,
} from '@/hooks/useAccount';

export function SavedPage() {
  return (
    <div className="min-h-screen">
      <div className="container-narrow py-16">
        <div className="flex items-center gap-2 mb-3">
          <Bookmark className="h-5 w-5 text-aurora-light" />
          <span className="text-sm text-slate-500 font-medium">Your account</span>
        </div>
        <h1 className="font-display text-4xl lg:text-5xl font-bold text-white tracking-tight">
          Saved trips
        </h1>

        {!authEnabled ? (
          <p className="mt-6 text-slate-400">Accounts are not enabled on this site.</p>
        ) : (
          <>
            <SignedOut>
              <div className="mt-8 space-y-4">
                <p className="text-slate-400">
                  Sign in to save destinations, set travel preferences and see your recent searches.
                </p>
                <SignInButton mode="modal">
                  <Button variant="ai">Sign in</Button>
                </SignInButton>
              </div>
            </SignedOut>
            <SignedIn>
              <div className="mt-10 space-y-14">
                <SavedTrips />
                <PreferencesForm />
                <RecentSearches />
              </div>
            </SignedIn>
          </>
        )}
      </div>
    </div>
  );
}

function SectionTitle({ icon: Icon, children }: { icon: typeof Bookmark; children: React.ReactNode }) {
  return (
    <h2 className="mb-5 flex items-center gap-2 font-display text-xl font-semibold text-white">
      <Icon className="h-5 w-5 text-voyage-400" />
      {children}
    </h2>
  );
}

function SavedTrips() {
  const { data, isLoading, isError } = useSavedMatches();
  const remove = useDeleteMatch();

  return (
    <section>
      <SectionTitle icon={Bookmark}>Saved destinations</SectionTitle>
      {isLoading ? (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-64 rounded-2xl" />
          ))}
        </div>
      ) : isError ? (
        <p className="text-red-300">Could not load your saved trips. Refresh to try again.</p>
      ) : !data?.length ? (
        <p className="text-slate-500">
          Nothing saved yet. Run a <Link to="/search" className="text-voyage-300 hover:underline">search</Link>{' '}
          and press Save on a match.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((match) => (
            <Card key={match.id} hover className="group relative overflow-hidden">
              <Link to={`/destinations/${match.destinationId}`} className="block">
                <div className="relative h-40 overflow-hidden">
                  {match.destination.imageUrl ? (
                    <Image
                      src={match.destination.imageUrl}
                      alt={`${match.destination.city}, ${match.destination.country}`}
                      className="h-full w-full"
                      aspectRatio="auto"
                      objectFit="cover"
                    />
                  ) : (
                    <div className="h-full w-full bg-gradient-to-br from-voyage-500/30 to-aurora/30" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-canvas via-canvas/30 to-transparent" />
                  <div className="absolute bottom-3 left-4">
                    <h3 className="font-display text-xl font-bold text-slate-50">{match.destination.city}</h3>
                    <div className="flex items-center gap-1 text-sm text-slate-100/90">
                      <MapPin className="h-3.5 w-3.5" />
                      {match.destination.country}
                    </div>
                  </div>
                  <div className="absolute right-3 top-3 rounded-full border border-white/10 bg-black/50 px-2.5 py-1 text-xs font-bold text-slate-50">
                    {formatScore(match.matchScore)}
                  </div>
                </div>
                <div className="p-4 text-xs text-slate-500">
                  From “<span className="text-slate-300">{match.searchQuery}</span>”
                </div>
              </Link>
              <button
                type="button"
                onClick={() => remove.mutate(match.id)}
                disabled={remove.isPending}
                className="absolute left-3 top-3 rounded-full border border-white/10 bg-black/50 p-1.5 text-slate-300 hover:text-red-300 disabled:opacity-50"
                aria-label={`Remove ${match.destination.city}`}
                title="Remove"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </Card>
          ))}
        </div>
      )}
    </section>
  );
}

const BUDGETS = [
  { value: 'budget', label: 'Budget' },
  { value: 'mid', label: 'Mid-range' },
  { value: 'luxury', label: 'Luxury' },
] as const;
const TEMPS = [
  { value: 'cold', label: 'Cold' },
  { value: 'mild', label: 'Mild' },
  { value: 'warm', label: 'Warm' },
  { value: 'hot', label: 'Hot' },
] as const;
const SAFETY = [
  { value: 'low', label: 'Not a concern' },
  { value: 'medium', label: 'Normal' },
  { value: 'high', label: 'Top priority' },
] as const;

function ChoiceRow<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: ReadonlyArray<{ value: T; label: string }>;
  value: T | null | undefined;
  onChange: (value: T | null) => void;
}) {
  return (
    <div>
      <div className="mb-2 text-sm font-medium text-slate-300">{label}</div>
      <div className="flex flex-wrap gap-2">
        <Chip active={!value} onClick={() => onChange(null)}>
          No preference
        </Chip>
        {options.map((option) => (
          <Chip key={option.value} active={value === option.value} onClick={() => onChange(option.value)}>
            {option.label}
          </Chip>
        ))}
      </div>
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
        active
          ? 'border-voyage-400/50 bg-voyage-500/20 text-voyage-100'
          : 'border-white/[0.1] text-slate-400 hover:text-white hover:border-white/[0.2]',
      )}
    >
      {children}
    </button>
  );
}

function PreferencesForm() {
  const { data, isLoading } = usePreferences();
  const update = useUpdatePreferences();
  const [form, setForm] = useState<UpdatePreferencesRequest>({ preferredVibes: [] });

  useEffect(() => {
    if (data) {
      setForm({
        budgetLevel: data.budgetLevel,
        tempPreference: data.tempPreference,
        safetyPriority: data.safetyPriority,
        preferredVibes: data.preferredVibes,
      });
    }
  }, [data]);

  const vibes = form.preferredVibes ?? [];
  const toggleVibe = (vibe: string) =>
    setForm((f) => ({
      ...f,
      preferredVibes: vibes.includes(vibe) ? vibes.filter((v) => v !== vibe) : [...vibes, vibe],
    }));

  return (
    <section>
      <SectionTitle icon={SlidersHorizontal}>Travel preferences</SectionTitle>
      <p className="mb-6 -mt-2 text-sm text-slate-500">
        Used when a search doesn't say otherwise. Anything you type in a search always wins.
      </p>
      {isLoading ? (
        <Skeleton className="h-64 rounded-2xl" />
      ) : (
        <Card className="space-y-6 p-6">
          <ChoiceRow
            label="Budget"
            options={BUDGETS}
            value={form.budgetLevel}
            onChange={(budgetLevel) => setForm((f) => ({ ...f, budgetLevel }))}
          />
          <ChoiceRow
            label="Weather"
            options={TEMPS}
            value={form.tempPreference}
            onChange={(tempPreference) => setForm((f) => ({ ...f, tempPreference }))}
          />
          <ChoiceRow
            label="Safety"
            options={SAFETY}
            value={form.safetyPriority}
            onChange={(safetyPriority) => setForm((f) => ({ ...f, safetyPriority }))}
          />
          <div>
            <div className="mb-2 text-sm font-medium text-slate-300">Favourite vibes</div>
            <div className="flex flex-wrap gap-2">
              {VIBE_TAGS.map((vibe) => (
                <Chip key={vibe} active={vibes.includes(vibe)} onClick={() => toggleVibe(vibe)}>
                  {vibe}
                </Chip>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-4">
            <Button onClick={() => update.mutate(form)} disabled={update.isPending}>
              {update.isPending ? 'Saving…' : 'Save preferences'}
            </Button>
            {update.isSuccess && <span className="text-sm text-emerald-300">Saved</span>}
            {update.isError && (
              <span className="text-sm text-red-300">Could not save. Try again.</span>
            )}
          </div>
        </Card>
      )}
    </section>
  );
}

function RecentSearches() {
  const { data, isLoading } = useSearchHistory();

  return (
    <section>
      <SectionTitle icon={History}>Recent searches</SectionTitle>
      {isLoading ? (
        <Skeleton className="h-32 rounded-2xl" />
      ) : !data?.length ? (
        <p className="text-slate-500">Searches you run while signed in will show up here.</p>
      ) : (
        <ul className="divide-y divide-white/[0.06] rounded-2xl border border-white/[0.06]">
          {data.slice(0, 15).map((entry) => (
            <li key={entry.id}>
              <Link
                to={`/search?q=${encodeURIComponent(entry.query)}`}
                className="flex items-center justify-between gap-4 px-5 py-3 text-sm hover:bg-white/[0.03]"
              >
                <span className="flex items-center gap-2 text-slate-300">
                  <Search className="h-3.5 w-3.5 text-slate-500" />
                  {entry.query}
                </span>
                <span className="flex shrink-0 items-center gap-3 text-xs text-slate-500">
                  <Badge variant="default" className="text-[10px]">
                    {entry.resultsCount} results
                  </Badge>
                  {new Date(entry.createdAt).toLocaleDateString()}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default SavedPage;
