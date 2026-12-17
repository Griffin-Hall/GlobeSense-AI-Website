import { Link } from 'react-router-dom';
import { SignedIn, SignedOut, SignInButton, UserButton } from '@clerk/clerk-react';
import { Bookmark, LogIn } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Header sign-in / account controls. Render only when authEnabled. */
export function AccountControls({ className, onNavigate }: { className?: string; onNavigate?: () => void }) {
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <SignedOut>
        <SignInButton mode="modal">
          <button
            type="button"
            className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-slate-300 hover:text-white hover:bg-white/[0.04] transition-colors"
          >
            <LogIn className="h-4 w-4" />
            Sign in
          </button>
        </SignInButton>
      </SignedOut>
      <SignedIn>
        <Link
          to="/saved"
          onClick={onNavigate}
          className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-slate-300 hover:text-white hover:bg-white/[0.04] transition-colors"
        >
          <Bookmark className="h-4 w-4" />
          Saved
        </Link>
        <UserButton />
      </SignedIn>
    </div>
  );
}
