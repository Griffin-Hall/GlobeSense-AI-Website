import { useAuth, useClerk } from '@clerk/clerk-react';
import { Bookmark, BookmarkCheck, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useDeleteMatch, useSaveMatch, useSavedMatches } from '@/hooks/useAccount';

interface SaveMatchButtonProps {
  destinationId: string;
  searchQuery: string;
  matchScore: number;
  className?: string;
}

/** Save / unsave a destination. Signed-out visitors are asked to sign in. Requires authEnabled. */
export function SaveMatchButton({ destinationId, searchQuery, matchScore, className }: SaveMatchButtonProps) {
  const { isSignedIn } = useAuth();
  const clerk = useClerk();
  const { data: saved } = useSavedMatches();
  const save = useSaveMatch();
  const remove = useDeleteMatch();

  const existing = saved?.find((entry) => entry.destinationId === destinationId);
  const busy = save.isPending || remove.isPending;
  const failed = save.isError || remove.isError;

  return (
    <button
      type="button"
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        if (!isSignedIn) {
          clerk.openSignIn();
          return;
        }
        if (busy) return;
        if (existing) remove.mutate(existing.id);
        else save.mutate({ destinationId, searchQuery, matchScore });
      }}
      aria-pressed={!!existing}
      title={failed ? 'Could not update saved trips. Try again.' : undefined}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold backdrop-blur-md transition-all',
        existing
          ? 'border-emerald-400/45 bg-emerald-500/20 text-emerald-100'
          : 'border-white/[0.18] bg-canvas/65 text-slate-200 hover:border-emerald-300/40 hover:bg-emerald-500/10 hover:text-slate-100',
        failed && 'border-red-400/50',
        className,
      )}
    >
      {busy ? (
        <Loader2 className="h-3 w-3 animate-spin" />
      ) : existing ? (
        <BookmarkCheck className="h-3 w-3" />
      ) : (
        <Bookmark className="h-3 w-3" />
      )}
      {existing ? 'Saved' : 'Save'}
    </button>
  );
}
